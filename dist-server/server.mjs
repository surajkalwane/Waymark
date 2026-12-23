// server.ts
import "dotenv/config";
import express2 from "express";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";

// server/app.ts
import express from "express";

// server/extractor.ts
var HTML_ENTITIES = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "\u2013",
  "&mdash;": "\u2014",
  "&hellip;": "\u2026",
  "&lsquo;": "'",
  "&rsquo;": "'",
  "&ldquo;": '"',
  "&rdquo;": '"'
};
function decodeHtmlEntities(input) {
  return input.replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|ndash|mdash|hellip|lsquo|rsquo|ldquo|rdquo);/gi, (m) => {
    return HTML_ENTITIES[m.toLowerCase()] ?? m;
  }).replace(/&#(\d+);/g, (_, num) => {
    const code = Number(num);
    return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCodePoint(code) : "";
  }).replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
    const code = parseInt(hex, 16);
    return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCodePoint(code) : "";
  });
}
function getAttribute(tag, attrName) {
  const regex = new RegExp(`(?:^|\\s)${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(regex);
  if (!match) return null;
  const val = match[1] ?? match[2] ?? match[3] ?? "";
  return decodeHtmlEntities(val.trim()) || null;
}
function hostMatches(hostname, base) {
  return hostname === base || hostname.endsWith(`.${base}`);
}
function resolveSafeHttpUrl(candidate, baseUrl) {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.startsWith("javascript:")) return null;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== "https:" && resolved.protocol !== "http:") return null;
    return resolved.toString();
  } catch {
    return null;
  }
}
function detectContentTypeHint(urlString, title, ogType) {
  let hostname = "";
  let pathname = "";
  try {
    const parsed = new URL(urlString);
    hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");
    pathname = parsed.pathname.toLowerCase();
  } catch {
    return "website";
  }
  if (hostMatches(hostname, "youtube.com") || hostMatches(hostname, "youtu.be") || hostMatches(hostname, "vimeo.com") || hostMatches(hostname, "loom.com") || hostMatches(hostname, "twitch.tv") || ogType?.toLowerCase().includes("video")) {
    return "video";
  }
  if (hostMatches(hostname, "x.com") || hostMatches(hostname, "twitter.com") || hostMatches(hostname, "reddit.com") || hostMatches(hostname, "linkedin.com") || hostMatches(hostname, "threads.net") || hostMatches(hostname, "bsky.app") || hostMatches(hostname, "news.ycombinator.com") || hostMatches(hostname, "mastodon.social")) {
    return "social";
  }
  if (hostname.startsWith("docs.") || hostMatches(hostname, "developer.mozilla.org") || hostMatches(hostname, "devdocs.io") || pathname.startsWith("/docs") || pathname.startsWith("/doc/") || pathname.startsWith("/reference") || pathname.startsWith("/api/") || pathname.includes("/documentation") || /documentation|api reference|handbook|manual|specification/i.test(title)) {
    return "documentation";
  }
  if (hostMatches(hostname, "github.com") || hostMatches(hostname, "gitlab.com") || hostMatches(hostname, "npmjs.com") || hostMatches(hostname, "pypi.org") || hostMatches(hostname, "figma.com") || hostMatches(hostname, "codepen.io") || hostMatches(hostname, "codesandbox.io")) {
    return "tool";
  }
  if (ogType?.toLowerCase() === "article" || pathname.includes("/blog") || pathname.includes("/article") || pathname.includes("/post") || pathname.includes("/news") || pathname.includes("/guides/") || pathname.includes("/guide/") || hostMatches(hostname, "medium.com") || hostMatches(hostname, "substack.com") || hostMatches(hostname, "dev.to") || hostMatches(hostname, "hashnode.com") || hostMatches(hostname, "hashnode.dev") || hostMatches(hostname, "smashingmagazine.com") || hostMatches(hostname, "arstechnica.com") || hostMatches(hostname, "theverge.com") || hostMatches(hostname, "wikipedia.org")) {
    return "article";
  }
  return "website";
}
function extractWebpageMetadata(html, finalUrl) {
  const parsedUrl = new URL(finalUrl);
  const domain = parsedUrl.hostname.toLowerCase().replace(/^www\./, "");
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const metaMap = /* @__PURE__ */ new Map();
  for (const tag of metaTags) {
    const key = (getAttribute(tag, "property") || getAttribute(tag, "name") || getAttribute(tag, "itemprop") || "").toLowerCase();
    const content = getAttribute(tag, "content");
    if (key && content && !metaMap.has(key)) {
      metaMap.set(key, content);
    }
  }
  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  let faviconCandidate = null;
  let canonicalCandidate = null;
  for (const tag of linkTags) {
    const rel = (getAttribute(tag, "rel") || "").toLowerCase();
    const href = getAttribute(tag, "href");
    if (!href) continue;
    if (rel === "canonical" && !canonicalCandidate) {
      canonicalCandidate = href;
    }
    if ((rel.includes("apple-touch-icon") || rel.includes("icon")) && !faviconCandidate) {
      faviconCandidate = href;
    }
  }
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = metaMap.get("og:title") || metaMap.get("twitter:title") || (titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, "")) : "") || domain;
  const title = rawTitle.replace(/\s+/g, " ").trim().slice(0, 220) || domain;
  const description = (metaMap.get("og:description") || metaMap.get("twitter:description") || metaMap.get("description") || "").replace(/\s+/g, " ").trim().slice(0, 600);
  const thumbnail = resolveSafeHttpUrl(
    metaMap.get("og:image:secure_url") || metaMap.get("og:image") || metaMap.get("twitter:image:src") || metaMap.get("twitter:image"),
    finalUrl
  );
  const favicon = resolveSafeHttpUrl(faviconCandidate, finalUrl) || `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;
  const siteName = metaMap.get("og:site_name")?.trim().slice(0, 80) || null;
  const author = (metaMap.get("author") || metaMap.get("article:author") || "").trim().slice(0, 120) || null;
  const publishedAt = metaMap.get("article:published_time") || metaMap.get("og:published_time") || metaMap.get("date") || null;
  let bodyHtml = html;
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    bodyHtml = bodyMatch[1];
  }
  const articleMatch = bodyHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = bodyHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (articleMatch && articleMatch[1].length > 500) {
    bodyHtml = articleMatch[1];
  } else if (mainMatch && mainMatch[1].length > 500) {
    bodyHtml = mainMatch[1];
  }
  const stripped = bodyHtml.replace(/<(script|style|noscript|svg|iframe|canvas|nav|footer|aside|header|form)\b[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote|section|tr|br)>/gi, "\n").replace(/<[^>]+>/g, " ");
  const decoded = decodeHtmlEntities(stripped).split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line.length >= 25).join("\n");
  const mainText = decoded.slice(0, 12e3);
  const wordCount = mainText ? mainText.split(/\s+/).filter(Boolean).length : 0;
  const detectedTypeHint = detectContentTypeHint(
    canonicalCandidate ? resolveSafeHttpUrl(canonicalCandidate, finalUrl) || finalUrl : finalUrl,
    title,
    metaMap.get("og:type") || null
  );
  return {
    url: finalUrl,
    domain,
    title,
    description,
    thumbnail,
    favicon,
    siteName,
    author,
    publishedAt,
    mainText,
    wordCount,
    detectedTypeHint
  };
}

// server/gemini.ts
import { GoogleGenAI } from "@google/genai";

// server/ssrf.ts
import dns from "node:dns/promises";
import net from "node:net";
var BLOCKED_HOSTNAMES = /* @__PURE__ */ new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "instance-data"
]);
function ipv4WordsToString(hi, lo) {
  return `${hi >> 8 & 255}.${hi & 255}.${lo >> 8 & 255}.${lo & 255}`;
}
function expandIpv6ToWords(rawIp) {
  const withoutZone = rawIp.split("%")[0];
  if (!withoutZone || !net.isIPv6(withoutZone)) return null;
  let working = withoutZone.toLowerCase();
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.slice(lastColon + 1).includes(".")) {
    const ipv4Part = working.slice(lastColon + 1);
    if (!net.isIPv4(ipv4Part)) return null;
    const octets = ipv4Part.split(".").map(Number);
    const hi = (octets[0] << 8 | octets[1]).toString(16);
    const lo = (octets[2] << 8 | octets[3]).toString(16);
    working = `${working.slice(0, lastColon + 1)}${hi}:${lo}`;
  }
  const doubleColonParts = working.split("::");
  if (doubleColonParts.length > 2) return null;
  let groups;
  if (doubleColonParts.length === 2) {
    const left = doubleColonParts[0] ? doubleColonParts[0].split(":") : [];
    const right = doubleColonParts[1] ? doubleColonParts[1].split(":") : [];
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    groups = [...left, ...Array(missing).fill("0"), ...right];
  } else {
    groups = working.split(":");
  }
  if (groups.length !== 8) return null;
  const words = groups.map((g) => /^[0-9a-f]{1,4}$/.test(g) ? parseInt(g, 16) : NaN);
  if (words.some((w) => Number.isNaN(w) || w < 0 || w > 65535)) return null;
  return words;
}
function isBlockedIp(rawIp) {
  const cleaned = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const zoneIdx = cleaned.indexOf("%");
  const ip = zoneIdx === -1 ? cleaned : cleaned.slice(0, zoneIdx);
  if (net.isIPv4(ip)) {
    const octets = ip.split(".").map((part) => Number(part));
    if (octets.length !== 4 || octets.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b, c] = octets;
    if (a === 0) return true;
    if (a === 10) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 0 && c === 0) return true;
    if (a === 192 && b === 0 && c === 2) return true;
    if (a === 192 && b === 168) return true;
    if (a === 198 && (b === 18 || b === 19)) return true;
    if (a === 198 && b === 51 && c === 100) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true;
    return false;
  }
  const words = expandIpv6ToWords(ip);
  if (words) {
    const isAllZeroPrefix = words.slice(0, 5).every((w) => w === 0);
    if (isAllZeroPrefix && words[5] === 0 && words[6] === 0 && (words[7] === 0 || words[7] === 1)) {
      return true;
    }
    if (isAllZeroPrefix && words[5] === 0) {
      return isBlockedIp(ipv4WordsToString(words[6], words[7]));
    }
    if (isAllZeroPrefix && words[5] === 65535) {
      return isBlockedIp(ipv4WordsToString(words[6], words[7]));
    }
    if (words[0] === 100 && words[1] === 65435) {
      if (words[2] === 1) return true;
      if (words[2] === 0 && words[3] === 0 && words[4] === 0 && words[5] === 0) {
        return isBlockedIp(ipv4WordsToString(words[6], words[7]));
      }
    }
    if (words[0] === 8194) {
      return isBlockedIp(ipv4WordsToString(words[1], words[2]));
    }
    if ((words[0] & 65024) === 64512) return true;
    if ((words[0] & 65472) === 65152) return true;
    if ((words[0] & 65472) === 65216) return true;
    if ((words[0] & 65280) === 65280) return true;
    if (words[0] === 8193 && words[1] === 3512) return true;
    if (words[0] === 8193 && words[1] === 2 && words[2] === 0) return true;
    if (words[0] === 256 && words[1] === 0 && words[2] === 0 && words[3] === 0) return true;
    return false;
  }
  return true;
}
function isBlockedHostname(hostname) {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  if (host.endsWith(".local") || host.endsWith(".internal") || host.endsWith(".localhost")) {
    return true;
  }
  const stripped = host.replace(/^\[|\]$/g, "").split("%")[0];
  if (net.isIP(stripped) !== 0) {
    return isBlockedIp(host);
  }
  return false;
}
function validatePublicUrl(input) {
  let parsed;
  try {
    parsed = new URL(input.trim());
  } catch {
    throw new Error("Please enter a valid web address starting with https:// or http://.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only public http:// and https:// web links can be saved.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("URLs containing embedded login credentials are not allowed.");
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error("Private network, local, and internal addresses cannot be fetched.");
  }
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80;
  if (Number.isNaN(port) || port < 1 || port > 65535) {
    throw new Error("The URL contains an invalid port number.");
  }
  if (port !== 80 && port !== 443 && port !== 8080 && port !== 8443) {
    throw new Error("Only standard web ports (80, 443, 8080, 8443) are permitted.");
  }
  return parsed;
}
async function assertHostnameResolvesPublic(hostname) {
  const cleanHost = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(cleanHost) !== 0) {
    if (isBlockedIp(cleanHost)) {
      throw new Error("Private network, local, and internal addresses cannot be fetched.");
    }
    return;
  }
  let addresses;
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
      throw new Error("This address resolves to a restricted private or internal network.");
    }
  }
}
var MAX_REDIRECTS = 5;
var MAX_RESPONSE_BYTES = 2 * 1024 * 1024;
var REQUEST_TIMEOUT_MS = 8500;
async function safeFetchWebpage(rawUrl) {
  let currentUrl = validatePublicUrl(rawUrl);
  let redirectCount = 0;
  while (redirectCount <= MAX_REDIRECTS) {
    await assertHostnameResolvesPublic(currentUrl.hostname);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    let response;
    try {
      response = await fetch(currentUrl.toString(), {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; WaymarkBot/1.0; +https://waymark.app) AppleWebKit/537.36",
          Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.5",
          "Accept-Language": "en-US,en;q=0.8"
        }
      });
    } catch (err) {
      clearTimeout(timeout);
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error("The website took too long to respond (timed out after 8.5 seconds).");
      }
      throw new Error("Could not reach the website. It may be offline or blocking automated access.");
    }
    if (response.status >= 300 && response.status < 400) {
      clearTimeout(timeout);
      const location = response.headers.get("location");
      if (!location) {
        throw new Error("The website returned an incomplete redirect response.");
      }
      redirectCount += 1;
      if (redirectCount > MAX_REDIRECTS) {
        throw new Error("The website redirected too many times (more than 5 redirects).");
      }
      let nextUrl;
      try {
        nextUrl = new URL(location, currentUrl);
      } catch {
        throw new Error("The website redirected to an invalid URL.");
      }
      currentUrl = validatePublicUrl(nextUrl.toString());
      continue;
    }
    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    const contentLengthHeader = response.headers.get("content-length");
    if (contentLengthHeader) {
      const length = Number(contentLengthHeader);
      if (!Number.isNaN(length) && length > MAX_RESPONSE_BYTES * 2) {
        clearTimeout(timeout);
        throw new Error("This page is too large to analyze automatically (exceeds size limit).");
      }
    }
    if (!response.ok) {
      clearTimeout(timeout);
      throw new Error(`The website responded with HTTP ${response.status}. You can still save the link manually.`);
    }
    const isReadableType = !contentType || contentType.includes("text/html") || contentType.includes("application/xhtml") || contentType.includes("text/plain");
    if (!isReadableType) {
      clearTimeout(timeout);
      return {
        finalUrl: currentUrl.toString(),
        statusCode: response.status,
        contentType,
        html: "",
        redirectCount,
        bytesRead: 0
      };
    }
    const reader = response.body?.getReader();
    const chunks = [];
    let bytesRead = 0;
    try {
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (!value) continue;
          const remaining = MAX_RESPONSE_BYTES - bytesRead;
          if (remaining <= 0) {
            await reader.cancel().catch(() => {
            });
            break;
          }
          if (value.byteLength > remaining) {
            chunks.push(value.subarray(0, remaining));
            bytesRead += remaining;
            await reader.cancel().catch(() => {
            });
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
    const html = new TextDecoder("utf-8", { fatal: false }).decode(merged);
    return {
      finalUrl: currentUrl.toString(),
      statusCode: response.status,
      contentType: contentType || "text/html",
      html,
      redirectCount,
      bytesRead
    };
  }
  throw new Error("The website redirected too many times.");
}
async function safeCheckLinkHealth(rawUrl) {
  let currentUrl = validatePublicUrl(rawUrl);
  let redirectCount = 0;
  while (redirectCount <= MAX_REDIRECTS) {
    try {
      await assertHostnameResolvesPublic(currentUrl.hostname);
    } catch (err) {
      return {
        status: "broken",
        finalUrl: currentUrl.toString(),
        message: err instanceof Error ? err.message : "Domain could not be resolved."
      };
    }
    const runMethod = async (method) => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7e3);
      try {
        const res = await fetch(currentUrl.toString(), {
          method,
          redirect: "manual",
          signal: controller.signal,
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; WaymarkBot/1.0; +https://waymark.app) AppleWebKit/537.36",
            Accept: "text/html,application/xhtml+xml,*/*;q=0.5"
          }
        });
        await res.body?.cancel().catch(() => {
        });
        return res;
      } finally {
        clearTimeout(timeout);
      }
    };
    let response;
    try {
      response = await runMethod("HEAD");
      if (response.status === 405 || response.status === 501) {
        response = await runMethod("GET");
      }
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      return {
        status: "broken",
        finalUrl: currentUrl.toString(),
        message: isTimeout ? "Timed out while waiting for server response." : "Website could not be reached."
      };
    }
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        return {
          status: "broken",
          statusCode: response.status,
          finalUrl: currentUrl.toString(),
          message: `Redirect response (HTTP ${response.status}) was missing a location header.`
        };
      }
      redirectCount += 1;
      if (redirectCount > MAX_REDIRECTS) {
        return {
          status: "broken",
          statusCode: response.status,
          finalUrl: currentUrl.toString(),
          message: "Too many redirects (exceeded 5 hops)."
        };
      }
      try {
        const nextUrl = new URL(location, currentUrl);
        currentUrl = validatePublicUrl(nextUrl.toString());
        continue;
      } catch (err) {
        return {
          status: "broken",
          statusCode: response.status,
          finalUrl: currentUrl.toString(),
          message: err instanceof Error ? err.message : "Redirected to an invalid or restricted URL."
        };
      }
    }
    if (response.ok) {
      return {
        status: "ok",
        statusCode: response.status,
        finalUrl: currentUrl.toString(),
        message: `Reachable (HTTP ${response.status})`
      };
    }
    if (response.status === 401 || response.status === 403 || response.status === 429) {
      return {
        status: "blocked",
        statusCode: response.status,
        finalUrl: currentUrl.toString(),
        message: `Automated checks restricted by site (HTTP ${response.status}).`
      };
    }
    return {
      status: "broken",
      statusCode: response.status,
      finalUrl: currentUrl.toString(),
      message: `Returned HTTP ${response.status}.`
    };
  }
  return {
    status: "broken",
    finalUrl: currentUrl.toString(),
    message: "Too many redirects."
  };
}

// server/imageLinks.ts
var ALLOWED_IMAGE_MIME_TYPES = /* @__PURE__ */ new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif"
]);
var MAX_IMAGE_BYTES = 45e5;
function normalizeImageMimeType(raw) {
  const cleaned = raw.trim().toLowerCase().split(";")[0].trim();
  if (cleaned === "image/jpg") return "image/jpeg";
  return cleaned;
}
function parseImageUploadPayload(input) {
  const rawData = typeof input.base64Data === "string" ? input.base64Data.trim() : "";
  let rawMime = typeof input.mimeType === "string" ? normalizeImageMimeType(input.mimeType) : "";
  let base64Body = rawData;
  const dataUrlMatch = rawData.match(/^data:([^;]+);base64,(.+)$/i);
  if (dataUrlMatch) {
    if (!rawMime) {
      rawMime = normalizeImageMimeType(dataUrlMatch[1]);
    }
    base64Body = dataUrlMatch[2];
  }
  if (!ALLOWED_IMAGE_MIME_TYPES.has(rawMime)) {
    return {
      ok: false,
      error: "Unsupported image format. Upload a PNG, JPEG, WebP, or GIF image."
    };
  }
  const compactBase64 = base64Body.replace(/\s+/g, "");
  if (!compactBase64 || !/^[A-Za-z0-9+/]+=*$/.test(compactBase64)) {
    return {
      ok: false,
      error: "The uploaded image data was empty or malformed."
    };
  }
  const padding = compactBase64.endsWith("==") ? 2 : compactBase64.endsWith("=") ? 1 : 0;
  const byteLength = Math.floor(compactBase64.length * 3 / 4) - padding;
  if (byteLength <= 0) {
    return {
      ok: false,
      error: "The uploaded image appears to be empty."
    };
  }
  if (byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: "Image is too large after compression (limit 4.5 MB). Try cropping or choosing a smaller screenshot."
    };
  }
  return {
    ok: true,
    mimeType: rawMime,
    base64Data: compactBase64,
    byteLength
  };
}
function dedupKeyForServerUrl(parsed) {
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const portPart = parsed.port && !(parsed.protocol === "https:" && parsed.port === "443" || parsed.protocol === "http:" && parsed.port === "80") ? `:${parsed.port}` : "";
  let pathname = parsed.pathname.replace(/\/{2,}/g, "/");
  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.slice(0, -1);
  }
  const search = parsed.searchParams.toString();
  return `https://${host}${portPart}${pathname === "/" ? "" : pathname}${search ? `?${search}` : ""}`;
}
function sanitizeExtractedImageLinks(rawLinks, maxLinks = 15) {
  if (!Array.isArray(rawLinks)) return [];
  const seen = /* @__PURE__ */ new Set();
  const results = [];
  for (const item of rawLinks) {
    if (!item || typeof item !== "object") continue;
    const rec = item;
    const rawUrl = typeof rec.url === "string" ? rec.url.trim() : "";
    if (!rawUrl || /\s/.test(rawUrl)) continue;
    let candidate = rawUrl.replace(/[.,;:!?)\]]+$/, "");
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      if (candidate.includes(".") && !candidate.startsWith(".")) {
        candidate = `https://${candidate}`;
      } else {
        continue;
      }
    }
    let validated;
    try {
      validated = validatePublicUrl(candidate);
    } catch {
      continue;
    }
    const host = validated.hostname.toLowerCase().replace(/^www\./, "");
    if (!host.includes(".")) continue;
    const dedupKey = dedupKeyForServerUrl(validated);
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);
    const rawTitle = typeof rec.title === "string" ? rec.title.trim().replace(/\s+/g, " ") : "";
    const rawNote = typeof rec.note === "string" ? rec.note.trim().replace(/\s+/g, " ") : "";
    const confidence = rec.confidence === "inferred" ? "inferred" : "exact";
    results.push({
      url: validated.toString(),
      domain: host,
      title: (rawTitle || host).slice(0, 140),
      confidence,
      note: rawNote.slice(0, 200)
    });
    if (results.length >= maxLinks) break;
  }
  return results;
}

// server/gemini.ts
var TEXT_MODEL = "gemini-helium";
var EMBEDDING_MODEL = "gemini-embedding-2";
var cachedClient = null;
var cachedKey;
function isGeminiConfigured() {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== "MY_GEMINI_API_KEY");
}
function getClient() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === "MY_GEMINI_API_KEY") return null;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
    cachedKey = key;
  }
  return cachedClient;
}
var VALID_CONTENT_TYPES = [
  "article",
  "video",
  "social",
  "documentation",
  "tool",
  "website"
];
function sanitizeTagList(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const cleaned = item.trim().replace(/\s+/g, " ").slice(0, 36);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 6) break;
  }
  return out;
}
async function analyzeWebpageContent(input) {
  const combinedSource = [input.title, input.description, input.mainText].filter(Boolean).join("\n").trim();
  const meaningfulContentLength = (input.description + " " + input.mainText).trim().length;
  if (meaningfulContentLength < 40) {
    return {
      status: "insufficient_content",
      summary: null,
      topics: [],
      contentType: input.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: "The webpage did not expose enough readable text to generate a grounded summary."
    };
  }
  const ai = getClient();
  if (!ai) {
    return {
      status: "unavailable",
      summary: null,
      topics: [],
      contentType: input.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: "AI analysis is currently unavailable because GEMINI_API_KEY is not configured on the server."
    };
  }
  try {
    const prompt = [
      "Analyze the following webpage strictly using only the provided text.",
      "Do not invent facts, features, quotes, or claims that are absent from the source.",
      `URL: ${input.url}`,
      `Domain: ${input.domain}`,
      `Title: ${input.title}`,
      `Meta Description: ${input.description || "(none)"}`,
      `Type Hint: ${input.detectedTypeHint}`,
      "Page Content Excerpt:",
      combinedSource.slice(0, 8500)
    ].join("\n");
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: 'You are a careful research librarian indexing a personal bookmark library. Base every word strictly on the supplied webpage content. Write a clear 2 to 4 sentence summary, assign 3 to 6 concise topic tags (title case, e.g. "Web Development", "Python", "Machine Learning", "Design"), classify contentType into exactly one of: article, video, social, documentation, tool, website, list up to 3 concise key takeaways supported directly by the page, and provide 3 natural-language search phrases a reader might later type to rediscover this page.',
      input: prompt,
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: {
              type: "string",
              description: "Two to four clear sentences summarizing the actual page content."
            },
            topics: {
              type: "array",
              items: { type: "string" },
              description: "Three to six concise topic tags."
            },
            contentType: {
              type: "string",
              enum: VALID_CONTENT_TYPES,
              description: "Single content classification."
            },
            keyTakeaways: {
              type: "array",
              items: { type: "string" },
              description: "Up to three concise bullet takeaways from the content."
            },
            suggestedSearchPhrases: {
              type: "array",
              items: { type: "string" },
              description: "Up to four natural-language phrases to rediscover this bookmark."
            }
          },
          required: ["summary", "topics", "contentType", "keyTakeaways", "suggestedSearchPhrases"]
        }
      }
    });
    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      throw new Error("The AI service returned an empty response.");
    }
    const parsed = JSON.parse(rawJson);
    const summary = typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim().slice(0, 1200) : null;
    const topics = sanitizeTagList(parsed.topics);
    const contentTypeRaw = typeof parsed.contentType === "string" ? parsed.contentType.toLowerCase() : "";
    const contentType = VALID_CONTENT_TYPES.includes(contentTypeRaw) ? contentTypeRaw : input.detectedTypeHint;
    const keyTakeaways = Array.isArray(parsed.keyTakeaways) ? parsed.keyTakeaways.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 240)).slice(0, 3) : [];
    const suggestedSearchPhrases = Array.isArray(parsed.suggestedSearchPhrases) ? parsed.suggestedSearchPhrases.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 100)).slice(0, 4) : [];
    if (!summary) {
      return {
        status: "error",
        summary: null,
        topics,
        contentType,
        keyTakeaways,
        suggestedSearchPhrases,
        reason: "Could not extract a summary from the AI response."
      };
    }
    return {
      status: "ok",
      summary,
      topics,
      contentType,
      keyTakeaways,
      suggestedSearchPhrases
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected AI service error.";
    return {
      status: "error",
      summary: null,
      topics: [],
      contentType: input.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: `AI analysis could not finish: ${message.slice(0, 220)}`
    };
  }
}
function compactNormalizeVector(values, targetDims = 256) {
  const sliced = values.slice(0, targetDims);
  let normSq = 0;
  for (const v of sliced) normSq += v * v;
  const norm = Math.sqrt(normSq) || 1;
  return sliced.map((v) => Math.round(v / norm * 1e4) / 1e4);
}
async function generateTextEmbedding(text) {
  const cleaned = text.trim().slice(0, 6e3);
  if (!cleaned) {
    return { status: "error", embedding: null, reason: "No text provided for embedding." };
  }
  const ai = getClient();
  if (!ai) {
    return {
      status: "unavailable",
      embedding: null,
      reason: "Semantic embeddings are unavailable because GEMINI_API_KEY is not configured."
    };
  }
  try {
    const result = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: [cleaned]
    });
    const values = result.embeddings?.[0]?.values;
    if (!values || !values.length) {
      return { status: "error", embedding: null, reason: "Embedding response was empty." };
    }
    return {
      status: "ok",
      embedding: compactNormalizeVector(values, 256)
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Embedding request failed.";
    return {
      status: "error",
      embedding: null,
      reason: message.slice(0, 200)
    };
  }
}
async function understandSearchQuery(input) {
  const ai = getClient();
  if (!ai) return null;
  const [intentRes, embedRes] = await Promise.allSettled([
    ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You parse natural-language bookmark library queries into structured filters. Today's ISO date is ${input.currentDateIso}. Available library topics: ${input.availableTopics.slice(0, 40).join(", ") || "(none)"}. Return clean filters strictly derived from the user query. Leave arrays empty and nullable fields null when not mentioned. For readStatus, use "unread" when user says unread / haven't read / to read, "read" when user says already read / finished, otherwise "all".`,
      input: input.query.trim().slice(0, 400),
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            semanticQuery: {
              type: "string",
              description: 'Core topic/concept phrase for semantic matching, stripped of meta-commands like "show me links I saved".'
            },
            keywords: {
              type: "array",
              items: { type: "string" },
              description: "Specific keywords or technologies mentioned."
            },
            topics: {
              type: "array",
              items: { type: "string" },
              description: "Matching topic tags from the library or inferred topic names."
            },
            contentTypes: {
              type: "array",
              items: { type: "string", enum: VALID_CONTENT_TYPES },
              description: "Content types requested (article, video, social, documentation, tool, website)."
            },
            domains: {
              type: "array",
              items: { type: "string" },
              description: "Specific domains or site names mentioned (e.g. github.com, youtube.com)."
            },
            readStatus: {
              type: "string",
              enum: ["all", "read", "unread"]
            },
            favoritesOnly: { type: "boolean" },
            dateAfter: { type: ["string", "null"], description: "ISO date YYYY-MM-DD lower bound or null." },
            dateBefore: { type: ["string", "null"], description: "ISO date YYYY-MM-DD upper bound or null." },
            dateLabel: { type: ["string", "null"], description: 'Human label like "Last month" or "This week" or null.' }
          },
          required: [
            "semanticQuery",
            "keywords",
            "topics",
            "contentTypes",
            "domains",
            "readStatus",
            "favoritesOnly",
            "dateAfter",
            "dateBefore",
            "dateLabel"
          ]
        }
      }
    }),
    generateTextEmbedding(input.query)
  ]);
  const embedding = embedRes.status === "fulfilled" && embedRes.value.status === "ok" ? embedRes.value.embedding : null;
  if (intentRes.status !== "fulfilled") {
    return embedding ? {
      semanticQuery: input.query.trim(),
      keywords: [],
      topics: [],
      contentTypes: [],
      domains: [],
      readStatus: "all",
      favoritesOnly: false,
      dateAfter: null,
      dateBefore: null,
      dateLabel: null,
      usedAi: false,
      embedding
    } : null;
  }
  try {
    const raw = intentRes.value.output_text?.trim();
    if (!raw) return null;
    const p = JSON.parse(raw);
    const contentTypes = Array.isArray(p.contentTypes) ? p.contentTypes.filter(
      (x) => typeof x === "string" && VALID_CONTENT_TYPES.includes(x)
    ) : [];
    const readStatus = p.readStatus === "read" || p.readStatus === "unread" ? p.readStatus : "all";
    const isIsoDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);
    return {
      semanticQuery: typeof p.semanticQuery === "string" && p.semanticQuery.trim() ? p.semanticQuery.trim() : input.query.trim(),
      keywords: Array.isArray(p.keywords) ? p.keywords.filter((x) => typeof x === "string" && x.trim().length > 0).slice(0, 8) : [],
      topics: Array.isArray(p.topics) ? p.topics.filter((x) => typeof x === "string" && x.trim().length > 0).slice(0, 6) : [],
      contentTypes,
      domains: Array.isArray(p.domains) ? p.domains.filter((x) => typeof x === "string" && x.trim().length > 0).slice(0, 5) : [],
      readStatus,
      favoritesOnly: Boolean(p.favoritesOnly),
      dateAfter: isIsoDate(p.dateAfter) ? p.dateAfter.slice(0, 10) : null,
      dateBefore: isIsoDate(p.dateBefore) ? p.dateBefore.slice(0, 10) : null,
      dateLabel: typeof p.dateLabel === "string" && p.dateLabel.trim() ? p.dateLabel.trim().slice(0, 40) : null,
      usedAi: true,
      embedding
    };
  } catch {
    return embedding ? {
      semanticQuery: input.query.trim(),
      keywords: [],
      topics: [],
      contentTypes: [],
      domains: [],
      readStatus: "all",
      favoritesOnly: false,
      dateAfter: null,
      dateBefore: null,
      dateLabel: null,
      usedAi: false,
      embedding
    } : null;
  }
}
async function answerLibraryQuestion(input) {
  if (!input.sources.length) {
    return {
      status: "insufficient",
      answer: null,
      citedIds: [],
      reason: "No matching saved links were found to answer this question."
    };
  }
  const ai = getClient();
  if (!ai) {
    return {
      status: "unavailable",
      answer: null,
      citedIds: [],
      reason: "AI answers are unavailable because GEMINI_API_KEY is not configured on the server."
    };
  }
  const contextBlock = input.sources.slice(0, 8).map(
    (s, idx) => `[${idx + 1}] ID: ${s.id}
Title: ${s.title}
Domain: ${s.domain} | Type: ${s.contentType} | Saved: ${s.savedDate} | Status: ${s.isRead ? "Read" : "Unread"}${s.isFavorite ? " | Favorite" : ""}
Tags: ${s.tags.join(", ") || "none"}
Summary: ${s.summary || "(no summary)"}
Notes: ${s.notes || "(none)"}`
  ).join("\n\n");
  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: "You answer questions strictly using the provided saved bookmarks from the user library. Do not invent facts, tools, or links outside the provided list. Write a concise, helpful 2 to 4 sentence answer referencing relevant sources naturally (e.g., by title or domain), and return the exact IDs of the bookmarks you actually relied on in citedIds. If the saved links do not contain enough information to answer, set sufficient to false and state that clearly.",
      input: `Question: ${input.query.trim().slice(0, 400)}

Saved Bookmarks:
${contextBlock}`,
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            sufficient: { type: "boolean" },
            answer: { type: "string" },
            citedIds: {
              type: "array",
              items: { type: "string" },
              description: "Exact bookmark IDs used in the answer."
            }
          },
          required: ["sufficient", "answer", "citedIds"]
        }
      }
    });
    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error("Empty AI answer response.");
    const parsed = JSON.parse(raw);
    const validIdSet = new Set(input.sources.map((s) => s.id));
    const citedIds = Array.isArray(parsed.citedIds) ? parsed.citedIds.filter((id) => typeof id === "string" && validIdSet.has(id)) : [];
    if (!parsed.sufficient || !parsed.answer?.trim()) {
      return {
        status: "insufficient",
        answer: parsed.answer?.trim() || null,
        citedIds,
        reason: "Your matching links do not contain enough detail for a direct answer."
      };
    }
    return {
      status: "ok",
      answer: parsed.answer.trim().slice(0, 1200),
      citedIds
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected AI error.";
    return {
      status: "error",
      answer: null,
      citedIds: [],
      reason: `Could not generate an answer: ${message.slice(0, 200)}`
    };
  }
}
async function generateSmartTopicGroups(bookmarks) {
  if (bookmarks.length < 2) {
    return {
      status: "insufficient",
      groups: [],
      reason: "Save at least two bookmarks so Waymark can organize them into smart themes."
    };
  }
  const ai = getClient();
  if (!ai) {
    return {
      status: "unavailable",
      groups: [],
      reason: "Smart grouping is unavailable because GEMINI_API_KEY is not configured on the server."
    };
  }
  const catalog = bookmarks.slice(0, 80).map(
    (b) => `ID: ${b.id} | Title: ${b.title} | Domain: ${b.domain} | Type: ${b.contentType} | Tags: ${b.tags.join(", ") || "none"} | Summary: ${(b.summary || "").slice(0, 180)}`
  ).join("\n");
  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: "You organize a personal bookmark library into 2 to 6 cohesive, high-level smart groups (themes) strictly based on the provided bookmarks. Give each group a concise human title (2\u20134 words, title case) and a single-sentence description. Assign each bookmark ID to at least one matching group and never invent IDs.",
      input: `Bookmarks to organize:
${catalog}`,
      generation_config: { thinking_level: "minimal" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            groups: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  description: { type: "string" },
                  bookmarkIds: {
                    type: "array",
                    items: { type: "string" }
                  }
                },
                required: ["name", "description", "bookmarkIds"]
              }
            }
          },
          required: ["groups"]
        }
      }
    });
    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error("Empty smart grouping response.");
    const parsed = JSON.parse(raw);
    const validIds = new Set(bookmarks.map((b) => b.id));
    const groups = Array.isArray(parsed.groups) ? parsed.groups.map((g, idx) => {
      const item = g;
      const name = typeof item.name === "string" ? item.name.trim().slice(0, 48) : "";
      const description = typeof item.description === "string" ? item.description.trim().slice(0, 200) : "";
      const bookmarkIds = Array.isArray(item.bookmarkIds) ? Array.from(
        new Set(
          item.bookmarkIds.filter(
            (id) => typeof id === "string" && validIds.has(id)
          )
        )
      ) : [];
      return {
        id: `sg-${idx}-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        name,
        description,
        bookmarkIds
      };
    }).filter((g) => g.name && g.bookmarkIds.length > 0).slice(0, 8) : [];
    if (!groups.length) {
      return {
        status: "insufficient",
        groups: [],
        reason: "Could not derive cohesive groups from your current links."
      };
    }
    return { status: "ok", groups };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected AI error.";
    return {
      status: "error",
      groups: [],
      reason: `Smart grouping failed: ${message.slice(0, 200)}`
    };
  }
}
async function synthesizeComparisonBrief(input) {
  if (input.bookmarks.length < 2) {
    return {
      status: "insufficient",
      brief: null,
      reason: "Select at least 2 bookmarks to synthesize a comparison brief."
    };
  }
  const ai = getClient();
  if (!ai) {
    return {
      status: "unavailable",
      brief: null,
      reason: "Comparison briefs are unavailable because GEMINI_API_KEY is not configured on the server."
    };
  }
  const sources = input.bookmarks.slice(0, 12);
  const catalog = sources.map(
    (b, idx) => `[${idx + 1}] ID: ${b.id}
Title: ${b.title}
Domain: ${b.domain} | Type: ${b.contentType}
Tags: ${b.tags.join(", ") || "none"}
Summary: ${b.summary || "(no summary)"}
Key Takeaways: ${b.keyTakeaways.join(" ; ") || "(none)"}
Highlights: ${b.highlights.join(" ; ") || "(none)"}
Notes: ${b.notes || "(none)"}`
  ).join("\n\n");
  const focusInstruction = input.focusPrompt?.trim() ? `User focus question: "${input.focusPrompt.trim().slice(0, 240)}"` : "Provide a clear side-by-side comparison and practical synthesis across these saved resources.";
  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: "You synthesize structured comparison briefs strictly from the provided bookmarks. Do not invent facts, features, or links absent from the sources. Return one comparison row per provided bookmark using its exact ID, title, and domain, highlighting its primary focus, who/what it is best for, and any key limitation or trade-off evident from the source.",
      input: `${focusInstruction}

Saved Bookmarks:
${catalog}`,
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            overview: { type: "string" },
            commonThemes: {
              type: "array",
              items: { type: "string" }
            },
            keyDifferences: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  label: { type: "string" },
                  detail: { type: "string" }
                },
                required: ["label", "detail"]
              }
            },
            comparisonRows: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  bookmarkId: { type: "string" },
                  focus: { type: "string" },
                  bestFor: { type: "string" },
                  tradeOff: { type: "string" }
                },
                required: ["bookmarkId", "focus", "bestFor", "tradeOff"]
              }
            },
            nextSteps: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: [
            "title",
            "overview",
            "commonThemes",
            "keyDifferences",
            "comparisonRows",
            "nextSteps"
          ]
        }
      }
    });
    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error("Empty synthesis response.");
    const parsed = JSON.parse(raw);
    const byId = new Map(sources.map((s) => [s.id, s]));
    const title = typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim().slice(0, 120) : "Comparison Brief";
    const overview = typeof parsed.overview === "string" ? parsed.overview.trim().slice(0, 900) : "";
    const commonThemes = Array.isArray(parsed.commonThemes) ? parsed.commonThemes.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 200)).slice(0, 5) : [];
    const keyDifferences = Array.isArray(parsed.keyDifferences) ? parsed.keyDifferences.map((d) => {
      const obj = d;
      const label = typeof obj.label === "string" ? obj.label.trim().slice(0, 60) : "";
      const detail = typeof obj.detail === "string" ? obj.detail.trim().slice(0, 240) : "";
      return label && detail ? { label, detail } : null;
    }).filter((x) => Boolean(x)).slice(0, 5) : [];
    const comparisonRows = Array.isArray(parsed.comparisonRows) ? parsed.comparisonRows.map((r) => {
      const obj = r;
      const bookmarkId = typeof obj.bookmarkId === "string" ? obj.bookmarkId : "";
      const src = byId.get(bookmarkId);
      if (!src) return null;
      return {
        bookmarkId,
        title: src.title,
        domain: src.domain,
        focus: typeof obj.focus === "string" ? obj.focus.trim().slice(0, 180) : "",
        bestFor: typeof obj.bestFor === "string" ? obj.bestFor.trim().slice(0, 180) : "",
        tradeOff: typeof obj.tradeOff === "string" ? obj.tradeOff.trim().slice(0, 180) : ""
      };
    }).filter(
      (x) => Boolean(x && x.focus)
    ) : [];
    const nextSteps = Array.isArray(parsed.nextSteps) ? parsed.nextSteps.filter((x) => typeof x === "string" && x.trim().length > 0).map((x) => x.trim().slice(0, 200)).slice(0, 4) : [];
    if (!overview) {
      throw new Error("Could not build comparison overview from the AI response.");
    }
    return {
      status: "ok",
      brief: {
        title,
        overview,
        commonThemes,
        keyDifferences,
        comparisonRows,
        nextSteps
      }
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected AI synthesis error.";
    return {
      status: "error",
      brief: null,
      reason: `Could not synthesize comparison brief: ${message.slice(0, 200)}`
    };
  }
}
async function extractLinksFromImageWithGemini(input) {
  const ai = getClient();
  if (!ai) {
    return {
      status: "unavailable",
      detectedContext: "",
      links: [],
      reason: "Image link extraction is unavailable because GEMINI_API_KEY is not configured on the server."
    };
  }
  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: 'You inspect photos and screenshots (such as browser windows, address bars, terminal output, slides, documents, notes, posters, social media posts, or mobile screens) and extract real, public web URLs or unambiguously identifiable websites visible in the image. Never invent, guess, or fabricate URLs that are not supported by what is visibly shown. Prefer exact full URLs visible in the image (confidence: "exact"). Only use confidence: "inferred" when a well-known website, documentation portal, or public repository is clearly named or shown on screen without a full scheme/URL so its canonical public homepage or exact repo URL is unmistakable. Return an empty links array if no links or clear web references are visible.',
      input: [
        {
          type: "image",
          mime_type: input.mimeType,
          data: input.base64Data
        },
        {
          type: "text",
          text: 'Inspect this image and extract all visible URLs and clearly shown public web links. Provide a brief 1-sentence description of what the image shows in detectedContext, and list each extracted link with its normalized URL, short readable title, confidence ("exact" if the URL/domain is explicitly visible, "inferred" if identified from a visible site/repo/page header), and a brief note explaining where it appeared in the image.'
        }
      ],
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            detectedContext: {
              type: "string",
              description: "Short 1-sentence description of what the screenshot or photo shows."
            },
            links: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  url: {
                    type: "string",
                    description: "Full https:// or http:// URL extracted from the image."
                  },
                  title: {
                    type: "string",
                    description: "Short descriptive title for this link based on the image."
                  },
                  confidence: {
                    type: "string",
                    enum: ["exact", "inferred"]
                  },
                  note: {
                    type: "string",
                    description: "Short clue on where in the image this link appeared."
                  }
                },
                required: ["url", "title", "confidence", "note"]
              }
            }
          },
          required: ["detectedContext", "links"]
        }
      }
    });
    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new Error("The AI scanner returned an empty response.");
    }
    const parsed = JSON.parse(raw);
    const detectedContext = typeof parsed.detectedContext === "string" ? parsed.detectedContext.trim().slice(0, 220) : "";
    const links = sanitizeExtractedImageLinks(parsed.links, 15);
    if (links.length === 0) {
      return {
        status: "empty",
        detectedContext: detectedContext || "No valid web URLs or recognizable websites were detected in this image.",
        links: [],
        reason: "No public URLs or recognizable web links were found in this image."
      };
    }
    return {
      status: "ok",
      detectedContext,
      links
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected image scanning error.";
    return {
      status: "error",
      detectedContext: "",
      links: [],
      reason: `Could not scan this image: ${message.slice(0, 200)}`
    };
  }
}
var AI_MODELS = {
  textModel: TEXT_MODEL,
  embeddingModel: EMBEDDING_MODEL
};

// server/app.ts
function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  const apiRouter = express.Router();
  const rateBuckets = /* @__PURE__ */ new Map();
  const checkRateLimit = (req, res, maxPerMinute = 45) => {
    const key = req.ip || "local";
    const now = Date.now();
    if (rateBuckets.size > 500) {
      for (const [bucketKey, bucket] of rateBuckets.entries()) {
        if (now > bucket.resetAt) rateBuckets.delete(bucketKey);
      }
    }
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + 6e4 });
      return true;
    }
    if (entry.count >= maxPerMinute) {
      res.status(429).json({ error: "Too many requests in a short time. Please wait a moment and try again." });
      return false;
    }
    entry.count += 1;
    return true;
  };
  apiRouter.get("/", (_req, res) => {
    res.json({
      name: "Waymark API",
      status: "online",
      version: "1.0.0",
      aiConfigured: isGeminiConfigured()
    });
  });
  apiRouter.post(
    "/links/extract-from-image",
    express.json({ limit: "6mb" }),
    async (req, res) => {
      if (!checkRateLimit(req, res, 20)) return;
      const parsed = parseImageUploadPayload({
        mimeType: req.body?.mimeType,
        base64Data: req.body?.base64Data
      });
      if (!parsed.ok) {
        res.status(400).json({
          status: "error",
          detectedContext: "",
          links: [],
          reason: parsed.error
        });
        return;
      }
      const result = await extractLinksFromImageWithGemini({
        mimeType: parsed.mimeType,
        base64Data: parsed.base64Data
      });
      res.json(result);
    }
  );
  apiRouter.use(express.json({ limit: "512kb" }));
  apiRouter.get("/health", (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: isGeminiConfigured(),
      textModel: AI_MODELS.textModel,
      embeddingModel: AI_MODELS.embeddingModel
    });
  });
  apiRouter.post("/links/preview", async (req, res) => {
    if (!checkRateLimit(req, res, 40)) return;
    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!rawUrl) {
      res.status(400).json({ error: "Please provide a URL to fetch." });
      return;
    }
    let normalizedUrl;
    try {
      normalizedUrl = validatePublicUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : "Invalid URL.",
        code: "INVALID_URL"
      });
      return;
    }
    try {
      const fetched = await safeFetchWebpage(normalizedUrl.toString());
      if (!fetched.html) {
        const domain = new URL(fetched.finalUrl).hostname.replace(/^www\./, "");
        res.json({
          ok: true,
          partial: true,
          warning: `This URL points to non-HTML content (${fetched.contentType || "binary file"}). Basic metadata was saved.`,
          metadata: {
            url: fetched.finalUrl,
            domain,
            title: decodeURIComponent(new URL(fetched.finalUrl).pathname.split("/").filter(Boolean).pop() || domain),
            description: "",
            thumbnail: null,
            favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
            siteName: null,
            author: null,
            publishedAt: null,
            mainText: "",
            wordCount: 0,
            detectedTypeHint: detectContentTypeHint(fetched.finalUrl, "", null)
          }
        });
        return;
      }
      const extracted = extractWebpageMetadata(fetched.html, fetched.finalUrl);
      res.json({
        ok: true,
        partial: extracted.wordCount < 15,
        warning: extracted.wordCount < 15 ? "This page exposed very little readable text (it may require JavaScript or sign-in)." : null,
        metadata: extracted
      });
    } catch (err) {
      const domain = normalizedUrl.hostname.replace(/^www\./, "");
      res.status(200).json({
        ok: false,
        partial: true,
        error: err instanceof Error ? err.message : "Could not fetch this webpage.",
        metadata: {
          url: normalizedUrl.toString(),
          domain,
          title: domain,
          description: "",
          thumbnail: null,
          favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
          siteName: null,
          author: null,
          publishedAt: null,
          mainText: "",
          wordCount: 0,
          detectedTypeHint: detectContentTypeHint(normalizedUrl.toString(), "", null)
        }
      });
    }
  });
  apiRouter.post("/links/analyze", async (req, res) => {
    if (!checkRateLimit(req, res, 30)) return;
    const body = req.body ?? {};
    const url = typeof body.url === "string" ? body.url.trim().slice(0, 2e3) : "";
    const domain = typeof body.domain === "string" ? body.domain.trim().slice(0, 255) : "";
    const title = typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 1e3) : "";
    const mainText = typeof body.mainText === "string" ? body.mainText.trim().slice(0, 12e3) : "";
    const validTypes = ["article", "video", "social", "documentation", "tool", "website"];
    const detectedTypeHint = validTypes.includes(body.detectedTypeHint) ? body.detectedTypeHint : "website";
    if (!url || !domain) {
      res.status(400).json({ error: "Missing required url or domain fields." });
      return;
    }
    const analysis = await analyzeWebpageContent({
      url,
      domain,
      title,
      description,
      mainText,
      detectedTypeHint
    });
    res.json(analysis);
  });
  apiRouter.post("/links/embed", async (req, res) => {
    if (!checkRateLimit(req, res, 45)) return;
    const text = typeof req.body?.text === "string" ? req.body.text : "";
    if (!text.trim()) {
      res.status(400).json({ error: "Text is required to generate an embedding." });
      return;
    }
    const result = await generateTextEmbedding(text);
    res.json(result);
  });
  apiRouter.post("/search/understand", async (req, res) => {
    if (!checkRateLimit(req, res, 60)) return;
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    if (!query) {
      res.status(400).json({ error: "Search query is required." });
      return;
    }
    const availableTopics = Array.isArray(req.body?.availableTopics) ? req.body.availableTopics.filter((x) => typeof x === "string").slice(0, 50) : [];
    const currentDateIso = typeof req.body?.currentDateIso === "string" && /^\d{4}-\d{2}-\d{2}/.test(req.body.currentDateIso) ? req.body.currentDateIso.slice(0, 10) : (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
    const result = await understandSearchQuery({ query, availableTopics, currentDateIso });
    if (!result) {
      res.json({ ok: false, intent: null, reason: "Using local natural-language search fallback." });
      return;
    }
    res.json({ ok: true, intent: result });
  });
  apiRouter.post("/search/answer", async (req, res) => {
    if (!checkRateLimit(req, res, 35)) return;
    const query = typeof req.body?.query === "string" ? req.body.query.trim() : "";
    const rawSources = Array.isArray(req.body?.sources) ? req.body.sources : [];
    if (!query) {
      res.status(400).json({ error: "Question query is required." });
      return;
    }
    const sources = rawSources.filter((s) => Boolean(s && typeof s === "object")).slice(0, 8).map((s) => ({
      id: typeof s.id === "string" ? s.id.slice(0, 120) : "",
      title: typeof s.title === "string" ? s.title.slice(0, 220) : "",
      domain: typeof s.domain === "string" ? s.domain.slice(0, 120) : "",
      contentType: typeof s.contentType === "string" ? s.contentType.slice(0, 40) : "website",
      summary: typeof s.summary === "string" ? s.summary.slice(0, 800) : "",
      tags: Array.isArray(s.tags) ? s.tags.filter((t) => typeof t === "string").slice(0, 8) : [],
      notes: typeof s.notes === "string" ? s.notes.slice(0, 400) : "",
      savedDate: typeof s.savedDate === "string" ? s.savedDate.slice(0, 20) : "",
      isRead: Boolean(s.isRead),
      isFavorite: Boolean(s.isFavorite)
    })).filter((s) => s.id && s.title);
    const result = await answerLibraryQuestion({ query, sources });
    res.json(result);
  });
  apiRouter.post("/topics/cluster", async (req, res) => {
    if (!checkRateLimit(req, res, 15)) return;
    const rawItems = Array.isArray(req.body?.bookmarks) ? req.body.bookmarks : [];
    const bookmarks = rawItems.filter((b) => Boolean(b && typeof b === "object")).slice(0, 80).map((b) => ({
      id: typeof b.id === "string" ? b.id.slice(0, 120) : "",
      title: typeof b.title === "string" ? b.title.slice(0, 200) : "",
      domain: typeof b.domain === "string" ? b.domain.slice(0, 120) : "",
      tags: Array.isArray(b.tags) ? b.tags.filter((t) => typeof t === "string").slice(0, 8) : [],
      contentType: typeof b.contentType === "string" ? b.contentType.slice(0, 40) : "website",
      summary: typeof b.summary === "string" ? b.summary.slice(0, 220) : ""
    })).filter((b) => b.id && b.title);
    const result = await generateSmartTopicGroups(bookmarks);
    res.json(result);
  });
  apiRouter.post("/links/check-health", async (req, res) => {
    if (!checkRateLimit(req, res, 60)) return;
    const rawUrl = typeof req.body?.url === "string" ? req.body.url.trim() : "";
    if (!rawUrl) {
      res.status(400).json({ error: "Please provide a URL to check." });
      return;
    }
    try {
      validatePublicUrl(rawUrl);
    } catch (err) {
      res.status(400).json({
        status: "broken",
        message: err instanceof Error ? err.message : "Invalid URL."
      });
      return;
    }
    const result = await safeCheckLinkHealth(rawUrl);
    res.json(result);
  });
  apiRouter.post("/links/synthesize", async (req, res) => {
    if (!checkRateLimit(req, res, 15)) return;
    const rawItems = Array.isArray(req.body?.bookmarks) ? req.body.bookmarks : [];
    const focusPrompt = typeof req.body?.focusPrompt === "string" ? req.body.focusPrompt.trim().slice(0, 240) : "";
    const bookmarks = rawItems.filter((b) => Boolean(b && typeof b === "object")).slice(0, 12).map((b) => ({
      id: typeof b.id === "string" ? b.id.slice(0, 120) : "",
      title: typeof b.title === "string" ? b.title.slice(0, 220) : "",
      domain: typeof b.domain === "string" ? b.domain.slice(0, 120) : "",
      contentType: typeof b.contentType === "string" ? b.contentType.slice(0, 40) : "website",
      tags: Array.isArray(b.tags) ? b.tags.filter((t) => typeof t === "string").slice(0, 10) : [],
      summary: typeof b.summary === "string" ? b.summary.slice(0, 800) : "",
      keyTakeaways: Array.isArray(b.keyTakeaways) ? b.keyTakeaways.filter((k) => typeof k === "string").slice(0, 5) : [],
      notes: typeof b.notes === "string" ? b.notes.slice(0, 500) : "",
      highlights: Array.isArray(b.highlights) ? b.highlights.filter((h) => typeof h === "string").slice(0, 6) : []
    })).filter((b) => b.id && b.title);
    const result = await synthesizeComparisonBrief({ bookmarks, focusPrompt });
    res.json(result);
  });
  const apiErrorHandler = (err, _req, res, next) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const errObj = err;
    const statusCode = errObj?.type === "entity.too.large" ? 413 : typeof errObj?.status === "number" ? errObj.status : typeof errObj?.statusCode === "number" ? errObj.statusCode : 400;
    const message = errObj?.type === "entity.too.large" ? "Image payload is too large. Please upload or paste a smaller image." : errObj?.type === "entity.parse.failed" ? "Invalid JSON request body." : errObj?.message || "Unexpected API error.";
    res.status(statusCode).json({
      status: "error",
      error: message,
      reason: message,
      detectedContext: "",
      links: []
    });
  };
  apiRouter.use(apiErrorHandler);
  app.use("/api", apiRouter);
  app.use(apiRouter);
  app.use("/api", apiErrorHandler);
  return app;
}

// server.ts
var __filename = fileURLToPath(import.meta.url);
var __dirname = path.dirname(__filename);
var projectRoot = fs.existsSync(path.resolve(__dirname, "dist")) ? __dirname : path.resolve(__dirname, "..");
var PORT = Number(process.env.PORT) || 3e3;
var isProd = process.env.NODE_ENV === "production";
async function startServer() {
  const app = createApp();
  const httpServer = http.createServer(app);
  if (isProd) {
    const distDir = path.resolve(projectRoot, "dist");
    app.use(express2.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  } else {
    const hmrDisabled = process.env.DISABLE_HMR === "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : { server: httpServer }
      },
      appType: "spa"
    });
    if (hmrDisabled) {
      app.get("/@vite/client", async (req, res, next) => {
        try {
          const transformed = await vite.transformRequest(req.originalUrl || "/@vite/client");
          if (!transformed) {
            next();
            return;
          }
          const patched = transformed.code.replace(
            "transport.connect(createHMRHandler(handleMessage));",
            "/* HMR disabled (DISABLE_HMR=true): WebSocket connection skipped */"
          );
          res.setHeader("Content-Type", "application/javascript; charset=utf-8");
          res.setHeader("Cache-Control", "no-cache");
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
      app.get("/@vite-plugin-pwa/pwa-entry-point-loaded", (_req, res) => {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.setHeader("Cache-Control", "no-cache");
        res.send("export default function registerDevSW() {}\n");
      });
    }
    app.get("/sw.js", (_req, res) => {
      const distSw = path.resolve(projectRoot, "dist/sw.js");
      if (fs.existsSync(distSw)) {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.sendFile(distSw);
        return;
      }
      res.setHeader("Content-Type", "application/javascript; charset=utf-8");
      res.send(
        'self.addEventListener("install", () => self.skipWaiting());\nself.addEventListener("activate", () => self.clients.claim());\n'
      );
    });
    app.get(/^\/workbox-[a-f0-9]+\.js$/, (req, res, next) => {
      const filename = req.path.replace(/^\//, "");
      const filePath = path.resolve(projectRoot, "dist", filename);
      if (fs.existsSync(filePath)) {
        res.setHeader("Content-Type", "application/javascript; charset=utf-8");
        res.sendFile(filePath);
        return;
      }
      next();
    });
    app.use(vite.middlewares);
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Waymark server listening on http://localhost:${PORT}`);
  });
}
startServer().catch((err) => {
  console.error("Failed to start Waymark server:", err);
  process.exit(1);
});
