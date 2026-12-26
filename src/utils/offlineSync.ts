import type { Bookmark, ContentTypeCategory } from '../types/bookmark';

export function isNetworkOfflineError(
  err: unknown,
  onlineFlag: boolean = typeof navigator !== 'undefined' ? navigator.onLine : true
): boolean {
  if (!onlineFlag) return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err || '').toLowerCase();
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('could not reach waymark server')
  );
}

export function inferOfflineContentType(url: string): ContentTypeCategory {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const pathname = parsed.pathname.toLowerCase();

    if (
      host === 'youtube.com' ||
      host === 'youtu.be' ||
      host === 'm.youtube.com' ||
      host === 'vimeo.com' ||
      host === 'loom.com'
    ) {
      return 'video';
    }
    if (
      host.startsWith('docs.') ||
      host === 'developer.mozilla.org' ||
      host === 'devdocs.io' ||
      pathname.startsWith('/docs') ||
      pathname.includes('/documentation') ||
      pathname.includes('/reference')
    ) {
      return 'documentation';
    }
    if (
      host === 'github.com' ||
      host === 'gitlab.com' ||
      host === 'npmjs.com' ||
      host === 'codepen.io' ||
      host === 'codesandbox.io'
    ) {
      return 'tool';
    }
    if (
      host === 'x.com' ||
      host === 'twitter.com' ||
      host === 'reddit.com' ||
      host === 'news.ycombinator.com' ||
      host === 'linkedin.com' ||
      host === 'threads.net'
    ) {
      return 'social';
    }
    if (
      host.includes('medium.com') ||
      host.includes('substack.com') ||
      host.includes('dev.to') ||
      pathname.includes('/blog') ||
      pathname.includes('/article') ||
      pathname.includes('/posts/')
    ) {
      return 'article';
    }
  } catch {
    return 'website';
  }
  return 'website';
}

export function formatOfflineTitle(url: string, domain: string): string {
  try {
    const parsed = new URL(url);
    const segments = parsed.pathname
      .split('/')
      .map((s) => s.trim())
      .filter(Boolean);
    if (segments.length === 0) return domain;

    const last = decodeURIComponent(segments[segments.length - 1])
      .replace(/\.(html?|php|aspx?|md)$/i, '')
      .replace(/[-_]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!last || last.length < 2 || /^\d+$/.test(last)) {
      return domain;
    }

    const titled = last
      .split(' ')
      .slice(0, 8)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    return `${titled} — ${domain}`.slice(0, 180);
  } catch {
    return domain;
  }
}

export function buildOfflineBookmarkDraft(params: {
  url: string;
  normalizedUrl: string;
  domain: string;
  tags: string[];
  note?: string;
  nowIso?: string;
}): Bookmark {
  const now = params.nowIso || new Date().toISOString();
  return {
    id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    url: params.url,
    normalizedUrl: params.normalizedUrl,
    domain: params.domain,
    title: formatOfflineTitle(params.url, params.domain),
    description: '',
    summary: null,
    thumbnail: null,
    favicon: null,
    tags: params.tags,
    contentType: inferOfflineContentType(params.url),
    keyTakeaways: [],
    suggestedSearchPhrases: [],
    notes: params.note || '',
    isRead: false,
    isFavorite: false,
    createdAt: now,
    updatedAt: now,
    lastViewedAt: null,
    author: null,
    publishedAt: null,
    highlights: [],
    analysisSource: 'manual',
    analysisStatus: 'idle',
    analysisWarning: null,
    extractionStatus: 'partial',
    extractionMessage: 'Saved offline — webpage details and AI summary will sync automatically when online.',
    pendingOfflineSync: true,
    mainTextExcerpt: '',
    embedding: null,
  };
}

/** Keep failed webpage captures queued so users can retry them later. */
export function shouldRetryOfflineSync(previewOk: boolean): boolean {
  return !previewOk;
}

export function getPendingOfflineSyncBookmarks(bookmarks: Bookmark[]): Bookmark[] {
  return bookmarks.filter((b) => Boolean(b.pendingOfflineSync));
}
