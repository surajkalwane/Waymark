import { validatePublicUrl } from './ssrf';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

export const MAX_IMAGE_BYTES = 4_500_000; // ~4.5 MB decoded binary limit

export interface ParsedImagePayload {
  ok: true;
  mimeType: string;
  base64Data: string;
  byteLength: number;
}

export interface InvalidImagePayload {
  ok: false;
  error: string;
}

export interface ExtractedImageLinkItem {
  url: string;
  domain: string;
  title: string;
  confidence: 'exact' | 'inferred';
  note: string;
}

export function normalizeImageMimeType(raw: string): string {
  const cleaned = raw.trim().toLowerCase().split(';')[0].trim();
  if (cleaned === 'image/jpg') return 'image/jpeg';
  return cleaned;
}

export function parseImageUploadPayload(input: {
  mimeType?: unknown;
  base64Data?: unknown;
}): ParsedImagePayload | InvalidImagePayload {
  const rawData = typeof input.base64Data === 'string' ? input.base64Data.trim() : '';
  let rawMime = typeof input.mimeType === 'string' ? normalizeImageMimeType(input.mimeType) : '';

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
      error: 'Unsupported image format. Upload a PNG, JPEG, WebP, or GIF image.',
    };
  }

  const compactBase64 = base64Body.replace(/\s+/g, '');
  if (!compactBase64 || !/^[A-Za-z0-9+/]+=*$/.test(compactBase64)) {
    return {
      ok: false,
      error: 'The uploaded image data was empty or malformed.',
    };
  }

  const padding = compactBase64.endsWith('==') ? 2 : compactBase64.endsWith('=') ? 1 : 0;
  const byteLength = Math.floor((compactBase64.length * 3) / 4) - padding;

  if (byteLength <= 0) {
    return {
      ok: false,
      error: 'The uploaded image appears to be empty.',
    };
  }

  if (byteLength > MAX_IMAGE_BYTES) {
    return {
      ok: false,
      error: 'Image is too large after compression (limit 4.5 MB). Try cropping or choosing a smaller screenshot.',
    };
  }

  return {
    ok: true,
    mimeType: rawMime,
    base64Data: compactBase64,
    byteLength,
  };
}

function dedupKeyForServerUrl(parsed: URL): string {
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const portPart =
    parsed.port &&
    !((parsed.protocol === 'https:' && parsed.port === '443') || (parsed.protocol === 'http:' && parsed.port === '80'))
      ? `:${parsed.port}`
      : '';
  let pathname = parsed.pathname.replace(/\/{2,}/g, '/');
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  const search = parsed.searchParams.toString();
  return `https://${host}${portPart}${pathname === '/' ? '' : pathname}${search ? `?${search}` : ''}`;
}

export function sanitizeExtractedImageLinks(rawLinks: unknown, maxLinks = 15): ExtractedImageLinkItem[] {
  if (!Array.isArray(rawLinks)) return [];

  const seen = new Set<string>();
  const results: ExtractedImageLinkItem[] = [];

  for (const item of rawLinks) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const rawUrl = typeof rec.url === 'string' ? rec.url.trim() : '';
    if (!rawUrl || /\s/.test(rawUrl)) continue;

    let candidate = rawUrl.replace(/[.,;:!?)\]]+$/, '');
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
      if (candidate.includes('.') && !candidate.startsWith('.')) {
        candidate = `https://${candidate}`;
      } else {
        continue;
      }
    }

    let validated: URL;
    try {
      validated = validatePublicUrl(candidate);
    } catch {
      continue;
    }

    const host = validated.hostname.toLowerCase().replace(/^www\./, '');
    if (!host.includes('.')) continue;

    const dedupKey = dedupKeyForServerUrl(validated);
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const rawTitle = typeof rec.title === 'string' ? rec.title.trim().replace(/\s+/g, ' ') : '';
    const rawNote = typeof rec.note === 'string' ? rec.note.trim().replace(/\s+/g, ' ') : '';
    const confidence: 'exact' | 'inferred' = rec.confidence === 'inferred' ? 'inferred' : 'exact';

    results.push({
      url: validated.toString(),
      domain: host,
      title: (rawTitle || host).slice(0, 140),
      confidence,
      note: rawNote.slice(0, 200),
    });

    if (results.length >= maxLinks) break;
  }

  return results;
}
