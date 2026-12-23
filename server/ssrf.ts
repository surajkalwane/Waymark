import dns from 'node:dns/promises';
import net from 'node:net';

export interface SafeFetchResult {
  finalUrl: string;
  statusCode: number;
  contentType: string;
  html: string;
  redirectCount: number;
  bytesRead: number;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

function ipv4WordsToString(hi: number, lo: number): string {
  return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
}

/**
 * Expands any valid IPv6 address (including compressed `::`, padded hex, and
 * embedded IPv4 tail like `::ffff:127.0.0.1` or `0:0:0:0:0:ffff:127.0.0.1`)
 * into eight 16-bit integer words. Returns null if malformed.
 */
function expandIpv6ToWords(rawIp: string): number[] | null {
  const withoutZone = rawIp.split('%')[0];
  if (!withoutZone || !net.isIPv6(withoutZone)) return null;

  let working = withoutZone.toLowerCase();

  // Convert trailing dotted IPv4 segment (e.g. ::ffff:127.0.0.1) to two hex groups
  const lastColon = working.lastIndexOf(':');
  if (lastColon !== -1 && working.slice(lastColon + 1).includes('.')) {
    const ipv4Part = working.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split('.').map(Number);
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    working = `${working.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const doubleColonParts = working.split('::');
  if (doubleColonParts.length > 2) return null;

  let groups: string[];
  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ? doubleColonParts[0].split(':') : [];
    const right = doubleColonParts[1] ? doubleColonParts[1].split(':') : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill('0'), ...right];
  } else {
    groups = working.split(':');
  }

  if (groups.length !== 8) return null;
  const words = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN));
  if (words.some((w) => Number.isNaN(w) || w < 0 || w > 0xffff)) return null;
  return words;
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, multicast, or reserved address range.
 */
export function isBlockedIp(rawIp: string): boolean {
  const cleaned = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const zoneIdx = cleaned.indexOf('%');
  const ip = zoneIdx === -1 ? cleaned : cleaned.slice(0, zoneIdx);

  if (net.isIPv4(ip)) {
    const octets = ip.split('.').map((part) => Number(part));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b, c] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8 private
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 127) return true; // Loopback 127.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16.0.0/12
    if (a === 192 && b === 0 && c === 0) return true; // IETF protocol assignments
    if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // Private 192.168.0.0/16
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  const words = expandIpv6ToWords(ip);
  if (words) {
    const isAllZeroPrefix = words.slice(0, 5).every((w) => w === 0);

    // Unspecified (::) and loopback (::1) in any representation
    if (isAllZeroPrefix && words[5] === 0 && words[6] === 0 && (words[7] === 0 || words[7] === 1)) {
      return true;
    }

    // Deprecated IPv4-compatible IPv6 (::/96)
    if (isAllZeroPrefix && words[5] === 0) {
      return isBlockedIp(ipv4WordsToString(words[6], words[7]));
    }

    // IPv4-mapped IPv6 (::ffff:0:0/96) in compressed or expanded form
    if (isAllZeroPrefix && words[5] === 0xffff) {
      return isBlockedIp(ipv4WordsToString(words[6], words[7]));
    }

    // NAT64 local-use (64:ff9b:1::/48) and well-known (64:ff9b::/96)
    if (words[0] === 0x0064 && words[1] === 0xff9b) {
      if (words[2] === 1) return true;
      if (words[2] === 0 && words[3] === 0 && words[4] === 0 && words[5] === 0) {
        return isBlockedIp(ipv4WordsToString(words[6], words[7]));
      }
    }

    // 6to4 (2002::/16) carrying embedded IPv4 in words 1..2
    if (words[0] === 0x2002) {
      return isBlockedIp(ipv4WordsToString(words[1], words[2]));
    }

    if ((words[0] & 0xfe00) === 0xfc00) return true; // Unique local fc00::/7
    if ((words[0] & 0xffc0) === 0xfe80) return true; // Link-local fe80::/10
    if ((words[0] & 0xffc0) === 0xfec0) return true; // Deprecated site-local fec0::/10
    if ((words[0] & 0xff00) === 0xff00) return true; // Multicast ff00::/8
    if (words[0] === 0x2001 && words[1] === 0x0db8) return true; // Documentation 2001:db8::/32
    if (words[0] === 0x2001 && words[1] === 0x0002 && words[2] === 0) return true; // Benchmarking
    if (words[0] === 0x0100 && words[1] === 0 && words[2] === 0 && words[3] === 0) return true; // Discard 100::/64
    return false;
  }

  // Reject unparseable addresses defensively
  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (host.endsWith('.local') || host.endsWith('.internal') || host.endsWith('.localhost')) {
    return true;
  }
  const stripped = host.replace(/^\[|\]$/g, '').split('%')[0];
  if (net.isIP(stripped) !== 0) {
    return isBlockedIp(host);
  }
  return false;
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

