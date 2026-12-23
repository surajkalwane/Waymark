const TRACKING_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'igshid',
  'mc_cid',
  'mc_eid',
  'ref',
  'ref_src',
  'si',
];

export interface UrlValidationResult {
  valid: boolean;
  url: string;
  normalizedUrl: string;
  domain: string;
  error?: string;
}

/**
 * Normalizes a URL for duplicate detection by standardizing protocol,
 * stripping tracking parameters, removing fragments, lowercasing host,
 * and trimming trailing slashes on non-root paths.
 */
export function normalizeUrlForDedup(input: string): string {
  const parsed = new URL(input);
  parsed.hash = '';
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  parsed.hostname = host;

  if (
    (parsed.protocol === 'https:' && parsed.port === '443') ||
    (parsed.protocol === 'http:' && parsed.port === '80')
  ) {
    parsed.port = '';
  }

  for (const param of TRACKING_PARAMS) {
    parsed.searchParams.delete(param);
  }
  parsed.searchParams.sort();

  let pathname = parsed.pathname.replace(/\/{2,}/g, '/');
  if (pathname.length > 1 && pathname.endsWith('/')) {
    pathname = pathname.slice(0, -1);
  }
  parsed.pathname = pathname;

  const query = parsed.searchParams.toString();
  const portPart = parsed.port ? `:${parsed.port}` : '';
  return `https://${host}${portPart}${pathname === '/' ? '' : pathname}${query ? `?${query}` : ''}`;
}

export function extractDomain(input: string): string {
  try {
    return new URL(input).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

export function isSafeHttpHref(input: string | null | undefined): boolean {
  if (!input) return false;
  try {
    const parsed = new URL(input);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateAndPrepareUrl(rawInput: string): UrlValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'Paste a webpage URL starting with https:// (for example, https://example.com).',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'URLs cannot contain spaces. Remove any extra text before or after the link.',
    };
  }

  // Allow users to omit https:// when pasting a clean domain like docs.python.org/3/
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(candidate)) {
    if (candidate.includes('.') && !candidate.startsWith('.')) {
      candidate = `https://${candidate}`;
    } else {
      return {
        valid: false,
        url: '',
        normalizedUrl: '',
        domain: '',
        error: 'Enter a complete web address such as https://docs.python.org/3/.',
      };
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'This does not look like a valid URL. Check the spelling and include https://.',
    };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'Only http:// and https:// links can be saved.',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'URLs with embedded login credentials cannot be saved.',
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const isBracketedIpv6 = host.startsWith('[') && host.endsWith(']');
  if (
    host === 'localhost' ||
    host === 'localhost.localdomain' ||
    host === 'ip6-localhost' ||
    host === 'ip6-loopback' ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    host === 'instance-data' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost') ||
    /^0\./.test(host) ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    isBracketedIpv6
  ) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'Local and private network addresses cannot be saved or fetched.',
    };
  }

  if (!host.includes('.')) {
    return {
      valid: false,
      url: '',
      normalizedUrl: '',
      domain: '',
      error: 'Include a valid domain name ending like .com, .org, or .dev.',
    };
  }

  const finalUrl = parsed.toString();
  return {
    valid: true,
    url: finalUrl,
    normalizedUrl: normalizeUrlForDedup(finalUrl),
    domain: host.replace(/^www\./, ''),
  };
}

export function formatRelativeDate(iso: string, nowMs = Date.now()): string {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.floor((nowMs - ts) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: new Date(ts).getFullYear() !== new Date(nowMs).getFullYear() ? 'numeric' : undefined,
  });
}

export function buildEmbeddingDocumentText(bookmark: Pick<BookmarkLike, 'title' | 'domain' | 'summary' | 'description' | 'tags' | 'contentType' | 'keyTakeaways' | 'suggestedSearchPhrases' | 'notes' | 'highlights'>): string {
  const highlightsText = (bookmark.highlights || [])
    .map((h) => [h.text, h.note].filter(Boolean).join(' — '))
    .join(' ');
  return [
    bookmark.title,
    `Type: ${bookmark.contentType}`,
    `Domain: ${bookmark.domain}`,
    bookmark.tags.length ? `Topics: ${bookmark.tags.join(', ')}` : '',
    bookmark.summary || bookmark.description || '',
    bookmark.keyTakeaways.length ? `Key points: ${bookmark.keyTakeaways.join(' ')}` : '',
    bookmark.suggestedSearchPhrases.length ? `Related queries: ${bookmark.suggestedSearchPhrases.join(', ')}` : '',
    highlightsText ? `Highlights: ${highlightsText}` : '',
    bookmark.notes ? `Notes: ${bookmark.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 6000);
}

interface BookmarkLike {
  title: string;
  domain: string;
  summary: string | null;
  description: string;
  tags: string[];
  contentType: string;
  keyTakeaways: string[];
  suggestedSearchPhrases: string[];
  notes: string;
  highlights?: Array<{ text: string; note?: string }>;
}
