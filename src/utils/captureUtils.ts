import { validateAndPrepareUrl } from './urlUtils';

export interface ParsedBatchUrls {
  validUrls: Array<{ url: string; normalizedUrl: string; domain: string }>;
  invalidTokens: string[];
  duplicateInInputCount: number;
}

/**
 * Extracts and validates multiple HTTP/HTTPS URLs from pasted text (lines,
 * comma-separated lists, Markdown links, or plain prose) while deduplicating
 * normalized URLs cleanly.
 */
export function extractUrlsFromText(input: string, maxUrls = 20): ParsedBatchUrls {
  const validUrls: Array<{ url: string; normalizedUrl: string; domain: string }> = [];
  const invalidTokens: string[] = [];
  const seen = new Set<string>();
  let duplicateInInputCount = 0;

  if (!input.trim()) {
    return { validUrls, invalidTokens, duplicateInInputCount };
  }

  // First extract explicit http/https URLs from prose or markdown `[label](https://...)`
  const explicitMatches = input.match(/https?:\/\/[^\s<>"')\]]+/gi) ?? [];
  const candidateTokens =
    explicitMatches.length > 0
      ? explicitMatches
      : input
          .split(/[\n,;]+|\s+/)
          .map((t) => t.trim())
          .filter(Boolean);

  for (const raw of candidateTokens) {
    // Trim trailing punctuation commonly left in prose (.,;:)
    const cleaned = raw.replace(/[.,;:!?)\]]+$/, '');
    if (!cleaned) continue;

    const check = validateAndPrepareUrl(cleaned);
    if (!check.valid) {
      if (cleaned.includes('://') || cleaned.includes('.')) {
        invalidTokens.push(cleaned);
      }
      continue;
    }

    if (seen.has(check.normalizedUrl)) {
      duplicateInInputCount += 1;
      continue;
    }
    seen.add(check.normalizedUrl);
    validUrls.push({
      url: check.url,
      normalizedUrl: check.normalizedUrl,
      domain: check.domain,
    });

    if (validUrls.length >= maxUrls) break;
  }

  return { validUrls, invalidTokens, duplicateInInputCount };
}

/**
 * Builds a single-line JavaScript bookmarklet URI that saves the active tab's
 * URL directly into this Waymark instance via `/?save=<encodedUrl>`.
 */
export function buildBookmarkletHref(appOrigin: string): string {
  const safeOrigin = appOrigin.replace(/\/+$/, '');
  const script = `(function(){var u=location.href;if(!/^https?:/i.test(u)){alert('Waymark can only save http:// or https:// pages.');return;}window.open(${JSON.stringify(
    safeOrigin + '/?save='
  )}+encodeURIComponent(u),'_blank','noopener');})();`;
  return `javascript:${encodeURIComponent(script)}`;
}
