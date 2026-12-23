export type ContentTypeCategory =
  | 'article'
  | 'video'
  | 'social'
  | 'documentation'
  | 'tool'
  | 'website';

export interface ExtractedWebpage {
  url: string;
  domain: string;
  title: string;
  description: string;
  thumbnail: string | null;
  favicon: string | null;
  siteName: string | null;
  author: string | null;
  publishedAt: string | null;
  mainText: string;
  wordCount: number;
  detectedTypeHint: ContentTypeCategory;
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&ndash;': '–',
  '&mdash;': '—',
  '&hellip;': '…',
  '&lsquo;': "'",
  '&rsquo;': "'",
  '&ldquo;': '"',
  '&rdquo;': '"',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(?:amp|lt|gt|quot|#39|apos|nbsp|ndash|mdash|hellip|lsquo|rsquo|ldquo|rdquo);/gi, (m) => {
      return HTML_ENTITIES[m.toLowerCase()] ?? m;
    })
    .replace(/&#(\d+);/g, (_, num) => {
      const code = Number(num);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code < 1114111 ? String.fromCodePoint(code) : '';
    });
}

function getAttribute(tag: string, attrName: string): string | null {
  const regex = new RegExp(`(?:^|\\s)${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const match = tag.match(regex);
  if (!match) return null;
  const val = match[1] ?? match[2] ?? match[3] ?? '';
  return decodeHtmlEntities(val.trim()) || null;
}

function hostMatches(hostname: string, base: string): boolean {
  return hostname === base || hostname.endsWith(`.${base}`);
}

function resolveSafeHttpUrl(candidate: string | null | undefined, baseUrl: string): string | null {
  if (!candidate) return null;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return null;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'https:' && resolved.protocol !== 'http:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

export function detectContentTypeHint(urlString: string, title: string, ogType: string | null): ContentTypeCategory {
  let hostname = '';
  let pathname = '';
  try {
    const parsed = new URL(urlString);
    hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
    pathname = parsed.pathname.toLowerCase();
  } catch {
    return 'website';
  }

  if (
    hostMatches(hostname, 'youtube.com') ||
    hostMatches(hostname, 'youtu.be') ||
    hostMatches(hostname, 'vimeo.com') ||
    hostMatches(hostname, 'loom.com') ||
    hostMatches(hostname, 'twitch.tv') ||
    ogType?.toLowerCase().includes('video')
  ) {
    return 'video';
  }

  if (
    hostMatches(hostname, 'x.com') ||
    hostMatches(hostname, 'twitter.com') ||
    hostMatches(hostname, 'reddit.com') ||
    hostMatches(hostname, 'linkedin.com') ||
    hostMatches(hostname, 'threads.net') ||
    hostMatches(hostname, 'bsky.app') ||
    hostMatches(hostname, 'news.ycombinator.com') ||
    hostMatches(hostname, 'mastodon.social')
  ) {
    return 'social';
  }

  if (
    hostname.startsWith('docs.') ||
    hostMatches(hostname, 'developer.mozilla.org') ||
    hostMatches(hostname, 'devdocs.io') ||
    pathname.startsWith('/docs') ||
    pathname.startsWith('/doc/') ||
    pathname.startsWith('/reference') ||
    pathname.startsWith('/api/') ||
    pathname.includes('/documentation') ||
    /documentation|api reference|handbook|manual|specification/i.test(title)
  ) {
    return 'documentation';
  }

  if (
    hostMatches(hostname, 'github.com') ||
    hostMatches(hostname, 'gitlab.com') ||
    hostMatches(hostname, 'npmjs.com') ||
    hostMatches(hostname, 'pypi.org') ||
    hostMatches(hostname, 'figma.com') ||
    hostMatches(hostname, 'codepen.io') ||
    hostMatches(hostname, 'codesandbox.io')
  ) {
    return 'tool';
  }

  if (
    ogType?.toLowerCase() === 'article' ||
    pathname.includes('/blog') ||
    pathname.includes('/article') ||
    pathname.includes('/post') ||
    pathname.includes('/news') ||
    pathname.includes('/guides/') ||
    pathname.includes('/guide/') ||
    hostMatches(hostname, 'medium.com') ||
    hostMatches(hostname, 'substack.com') ||
    hostMatches(hostname, 'dev.to') ||
    hostMatches(hostname, 'hashnode.com') ||
    hostMatches(hostname, 'hashnode.dev') ||
    hostMatches(hostname, 'smashingmagazine.com') ||
    hostMatches(hostname, 'arstechnica.com') ||
    hostMatches(hostname, 'theverge.com') ||
    hostMatches(hostname, 'wikipedia.org')
  ) {
    return 'article';
  }

  return 'website';
}

export function extractWebpageMetadata(html: string, finalUrl: string): ExtractedWebpage {
  const parsedUrl = new URL(finalUrl);
  const domain = parsedUrl.hostname.toLowerCase().replace(/^www\./, '');

  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const metaMap = new Map<string, string>();
  for (const tag of metaTags) {
    const key = (getAttribute(tag, 'property') || getAttribute(tag, 'name') || getAttribute(tag, 'itemprop') || '').toLowerCase();
    const content = getAttribute(tag, 'content');
    if (key && content && !metaMap.has(key)) {
      metaMap.set(key, content);
    }
  }

  const linkTags = html.match(/<link\b[^>]*>/gi) ?? [];
  let faviconCandidate: string | null = null;
  let canonicalCandidate: string | null = null;
  for (const tag of linkTags) {
    const rel = (getAttribute(tag, 'rel') || '').toLowerCase();
    const href = getAttribute(tag, 'href');
    if (!href) continue;
    if (rel === 'canonical' && !canonicalCandidate) {
      canonicalCandidate = href;
    }
    if ((rel.includes('apple-touch-icon') || rel.includes('icon')) && !faviconCandidate) {
      faviconCandidate = href;
    }
  }

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle =
    metaMap.get('og:title') ||
    metaMap.get('twitter:title') ||
    (titleMatch ? decodeHtmlEntities(titleMatch[1].replace(/<[^>]+>/g, '')) : '') ||
    domain;
  const title = rawTitle.replace(/\s+/g, ' ').trim().slice(0, 220) || domain;

  const description = (
    metaMap.get('og:description') ||
    metaMap.get('twitter:description') ||
    metaMap.get('description') ||
    ''
  )
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);

  const thumbnail = resolveSafeHttpUrl(
    metaMap.get('og:image:secure_url') ||
      metaMap.get('og:image') ||
      metaMap.get('twitter:image:src') ||
      metaMap.get('twitter:image'),
    finalUrl
  );

  const favicon =
    resolveSafeHttpUrl(faviconCandidate, finalUrl) ||
    `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`;

  const siteName = metaMap.get('og:site_name')?.trim().slice(0, 80) || null;
  const author = (metaMap.get('author') || metaMap.get('article:author') || '').trim().slice(0, 120) || null;
  const publishedAt =
    metaMap.get('article:published_time') ||
    metaMap.get('og:published_time') ||
    metaMap.get('date') ||
    null;

  // Strip non-content elements to extract clean main text
  let bodyHtml = html;
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  if (bodyMatch) {
    bodyHtml = bodyMatch[1];
  }

  // Prefer <article> or <main> if substantial
  const articleMatch = bodyHtml.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = bodyHtml.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  if (articleMatch && articleMatch[1].length > 500) {
    bodyHtml = articleMatch[1];
  } else if (mainMatch && mainMatch[1].length > 500) {
    bodyHtml = mainMatch[1];
  }

  const stripped = bodyHtml
    .replace(/<(script|style|noscript|svg|iframe|canvas|nav|footer|aside|header|form)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|blockquote|section|tr|br)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');

  const decoded = decodeHtmlEntities(stripped)
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line.length >= 25)
    .join('\n');

  const mainText = decoded.slice(0, 12000);
  const wordCount = mainText ? mainText.split(/\s+/).filter(Boolean).length : 0;

  const detectedTypeHint = detectContentTypeHint(
    canonicalCandidate ? resolveSafeHttpUrl(canonicalCandidate, finalUrl) || finalUrl : finalUrl,
    title,
    metaMap.get('og:type') || null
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
    detectedTypeHint,
  };
}
