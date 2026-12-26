import dns from 'node:dns/promises';
import net from 'node:net';
import { isBlockedHostname, isBlockedIp } from './ipAddressSafety';
export { isBlockedHostname, isBlockedIp } from './ipAddressSafety';

export interface SafeFetchResult {
  finalUrl: string;
  statusCode: number;
  contentType: string;
  html: string;
  redirectCount: number;
  bytesRead: number;
}

export function validatePublicUrl(input: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(input.trim());
  } catch {
    throw new Error('Please enter a valid web address starting with https:// or http://.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only public http:// and https:// web links can be saved.');
  }

  if (parsed.username || parsed.password) {
    throw new Error('URLs containing embedded login credentials are not allowed.');
  }

  if (isBlockedHostname(parsed.hostname)) {
    throw new Error('Private network, local, and internal addresses cannot be fetched.');
  }

  const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
  if (Number.isNaN(port) || port < 1 || port > 65535) {
    throw new Error('The URL contains an invalid port number.');
  }
  if (port !== 80 && port !== 443 && port !== 8080 && port !== 8443) {
    throw new Error('Only standard web ports (80, 443, 8080, 8443) are permitted.');
  }

  return parsed;
}

async function assertHostnameResolvesPublic(hostname: string): Promise<void> {
  const cleanHost = hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(cleanHost) !== 0) {
    if (isBlockedIp(cleanHost)) {
      throw new Error('Private network, local, and internal addresses cannot be fetched.');
    }
    return;
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await dns.lookup(cleanHost, { all: true, verbatim: true });
  } catch {
    throw new Error(`Could not resolve the domain "${cleanHost}". Check the spelling and try again.`);
  }

  if (!addresses.length) {
    throw new Error(`No public network address was found for "${cleanHost}".`);
  }

  for (const entry of addresses) {
    if (isBlockedIp(entry.address)) {
      throw new Error('This address resolves to a restricted private or internal network.');
    }
  }
}

const MAX_REDIRECTS = 5;
const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap
const REQUEST_TIMEOUT_MS = 8500;

export async function safeFetchWebpage(rawUrl: string): Promise<SafeFetchResult> {
  let currentUrl = validatePublicUrl(rawUrl);
  let redirectCount = 0;

  while (redirectCount <= MAX_REDIRECTS) {
    await assertHostnameResolvesPublic(currentUrl.hostname);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (compatible; WaymarkBot/1.0; +https://waymark.app) AppleWebKit/537.36',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5',
          'Accept-Language': 'en-US,en;q=0.8',
        },
      });
    } catch (err) {
      clearTimeout(timeout);
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error('The website took too long to respond (timed out after 8.5 seconds).');
      }
      throw new Error('Could not reach the website. It may be offline or blocking automated access.');
    }

    // Handle redirects manually so every hop is re-validated against SSRF rules
    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timeout);
      const location = response.headers.get('location');
      if (!location) {
        throw new Error('The website returned an incomplete redirect response.');
      }
      redirectCount += 1;
      if (redirectCount > MAX_REDIRECTS) {
        throw new Error('The website redirected too many times (more than 5 redirects).');
      }
      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        throw new Error('The website redirected to an invalid URL.');
      }
      currentUrl = validatePublicUrl(nextUrl.toString());
      continue;
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const contentLengthHeader = response.headers.get('content-length');
    if (contentLengthHeader) {
      const length = Number(contentLengthHeader);
      if (!Number.isNaN(length) && length > MAX_RESPONSE_BYTES * 2) {
        clearTimeout(timeout);
        throw new Error('This page is too large to analyze automatically (exceeds size limit).');
      }
    }

    if (!response.ok) {
      clearTimeout(timeout);
      throw new Error(`The website responded with HTTP ${response.status}. You can still save the link manually.`);
    }

    const isReadableType =
      !contentType ||
      contentType.includes('text/html') ||
      contentType.includes('application/xhtml') ||
      contentType.includes('text/plain');

    if (!isReadableType) {
      clearTimeout(timeout);
      return {
        finalUrl: currentUrl.toString(),
        statusCode: response.status,
        contentType,
        html: '',
        redirectCount,
        bytesRead: 0,
      };
    }

    const reader = response.body?.getReader();
    const chunks: Uint8Array[] = [];
    let bytesRead = 0;

    try {
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          const remaining = MAX_RESPONSE_BYTES - bytesRead;
          if (remaining <= 0) {
            await reader.cancel().catch(() => {});
            break;
          }
          if (value.byteLength > remaining) {
            chunks.push(value.subarray(0, remaining));
            bytesRead += remaining;
            await reader.cancel().catch(() => {});
            break;
          }
          chunks.push(value);
          bytesRead += value.byteLength;
        }
      }
    } finally {
      clearTimeout(timeout);
    }

    const merged = new Uint8Array(bytesRead);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }

    const html = new TextDecoder('utf-8', { fatal: false }).decode(merged);
    return {
      finalUrl: currentUrl.toString(),
      statusCode: response.status,
      contentType: contentType || 'text/html',
      html,
      redirectCount,
      bytesRead,
    };
  }

  throw new Error('The website redirected too many times.');
}

export interface LinkHealthCheckResult {
  status: 'ok' | 'broken' | 'blocked';
  statusCode?: number;
  finalUrl: string;
  message: string;
}

export async function safeCheckLinkHealth(rawUrl: string): Promise<LinkHealthCheckResult> {
  let currentUrl = validatePublicUrl(rawUrl);
  let redirectCount = 0;

  while (redirectCount <= MAX_REDIRECTS) {
    try {
      await assertHostnameResolvesPublic(currentUrl.hostname);
    } catch (err) {
      return {
        status: 'broken',
        finalUrl: currentUrl.toString(),
        message: err instanceof Error ? err.message : 'Domain could not be resolved.',
      };
    }

    const runMethod = async (method: 'HEAD' | 'GET') => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      try {
        const res = await fetch(currentUrl.toString(), {
          method,
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            'User-Agent':
              'Mozilla/5.0 (compatible; WaymarkBot/1.0; +https://waymark.app) AppleWebKit/537.36',
            Accept: 'text/html,application/xhtml+xml,*/*;q=0.5',
          },
        });
        await res.body?.cancel().catch(() => {});
        return res;
      } finally {
        clearTimeout(timeout);
      }
    };

    let response: Response;
    try {
      response = await runMethod('HEAD');
      if (response.status === 405 || response.status === 501) {
        response = await runMethod('GET');
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        status: 'broken',
        finalUrl: currentUrl.toString(),
        message: isTimeout ? 'Timed out while waiting for server response.' : 'Website could not be reached.',
      };
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return {
          status: 'broken',
          statusCode: response.status,
          finalUrl: currentUrl.toString(),
          message: `Redirect response (HTTP ${response.status}) was missing a location header.`,
        };
      }
      redirectCount += 1;
      if (redirectCount > MAX_REDIRECTS) {
        return {
          status: 'broken',
          statusCode: response.status,
          finalUrl: currentUrl.toString(),
          message: 'Too many redirects (exceeded 5 hops).',
        };
      }
      try {
        const nextUrl = new URL(location, currentUrl);
        currentUrl = validatePublicUrl(nextUrl.toString());
        continue;
      } catch (err) {
        return {
          status: 'broken',
          statusCode: response.status,
          finalUrl: currentUrl.toString(),
          message: err instanceof Error ? err.message : 'Redirected to an invalid or restricted URL.',
        };
      }
    }

    if (response.ok) {
      return {
        status: 'ok',
        statusCode: response.status,
        finalUrl: currentUrl.toString(),
        message: `Reachable (HTTP ${response.status})`,
      };
    }

    if (response.status === 401 || response.status === 403 || response.status === 429) {
      return {
        status: 'blocked',
        statusCode: response.status,
        finalUrl: currentUrl.toString(),
        message: `Automated checks restricted by site (HTTP ${response.status}).`,
      };
    }

    return {
      status: 'broken',
      statusCode: response.status,
      finalUrl: currentUrl.toString(),
      message: `Returned HTTP ${response.status}.`,
    };
  }

  return {
    status: 'broken',
    finalUrl: currentUrl.toString(),
    message: 'Too many redirects.',
  };
}

