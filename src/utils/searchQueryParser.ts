import type {
  ContentTypeCategory,
  ParsedSearchIntent,
} from '../types/bookmark';

const STOP_WORDS = new Set([
  'show',
  'me',
  'the',
  'find',
  'that',
  'this',
  'those',
  'these',
  'a',
  'an',
  'of',
  'about',
  'on',
  'for',
  'with',
  'from',
  'in',
  'to',
  'i',
  'my',
  'we',
  'you',
  'saved',
  'bookmarked',
  'bookmark',
  'bookmarks',
  'link',
  'links',
  'page',
  'pages',
  'website',
  'websites',
  'site',
  'sites',
  'article',
  'articles',
  'video',
  'videos',
  'post',
  'posts',
  'doc',
  'docs',
  'documentation',
  'tool',
  'tools',
  'tutorial',
  'tutorials',
  'guide',
  'guides',
  'but',
  'and',
  'or',
  'not',
  'haven',
  'havent',
  'read',
  'unread',
  'yet',
  'last',
  'week',
  'month',
  'year',
  'today',
  'yesterday',
  'favorite',
  'favorites',
  'starred',
  'liked',
  'all',
  'please',
  'give',
  'list',
  'get',
  'what',
  'where',
  'was',
  'is',
  'are',
  'have',
  'has',
  'been',
]);

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseNaturalQueryLocal(
  rawQuery: string,
  availableTopics: string[] = [],
  referenceDate = new Date()
): ParsedSearchIntent {
  const q = rawQuery.trim();
  const lower = q.toLowerCase();

  // Detect read status
  let readStatus: 'all' | 'read' | 'unread' = 'all';
  if (/\b(unread|haven'?t read|not read|to read|still need to read|to-read)\b/i.test(lower)) {
    readStatus = 'unread';
  } else if (/\b(already read|finished reading|completed reading|i'?ve read)\b/i.test(lower)) {
    readStatus = 'read';
  }

  // Detect favorites
  const favoritesOnly = /\b(favorite|favorites|favourite|favourites|starred|loved)\b/i.test(lower);

  // Detect content types
  const contentTypes: ContentTypeCategory[] = [];
  if (/\b(articles?|blog posts?|essays?|reads?)\b/i.test(lower) && !/\b(unread|haven'?t read|already read)\b/i.test(lower.replace(/\barticles?\b/g, ''))) {
    contentTypes.push('article');
  } else if (/\b(articles?|blog posts?|essays?)\b/i.test(lower)) {
    contentTypes.push('article');
  }
  if (/\b(videos?|youtube|talks?|tutorials? video|watch)\b/i.test(lower)) {
    contentTypes.push('video');
  }
  if (/\b(docs?|documentation|reference|manuals?|guides?)\b/i.test(lower)) {
    contentTypes.push('documentation');
  }
  if (/\b(tools?|apps?|utilities?|free .+ tools?|libraries)\b/i.test(lower)) {
    contentTypes.push('tool');
  }
  if (/\b(social|tweets?|threads?|reddit|posts? on x|linkedin)\b/i.test(lower)) {
    contentTypes.push('social');
  }

  // Detect relative date range
  let dateAfter: string | null = null;
  let dateBefore: string | null = null;
  let dateLabel: string | null = null;

  if (/\btoday\b/i.test(lower)) {
    const start = new Date(referenceDate);
    dateAfter = toIsoDate(start);
    dateBefore = toIsoDate(start);
    dateLabel = 'Today';
  } else if (/\byesterday\b/i.test(lower)) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - 1);
    dateAfter = toIsoDate(d);
    dateBefore = toIsoDate(d);
    dateLabel = 'Yesterday';
  } else if (/\b(this week|past week|last 7 days|past 7 days)\b/i.test(lower)) {
    const start = new Date(referenceDate);
    start.setDate(start.getDate() - 7);
    dateAfter = toIsoDate(start);
    dateBefore = toIsoDate(referenceDate);
    dateLabel = 'Past 7 days';
  } else if (/\blast week\b/i.test(lower)) {
    const start = new Date(referenceDate);
    start.setDate(start.getDate() - 14);
    const end = new Date(referenceDate);
    end.setDate(end.getDate() - 6);
    dateAfter = toIsoDate(start);
    dateBefore = toIsoDate(end);
    dateLabel = 'Last week';
  } else if (/\b(last month|past month|past 30 days|this month)\b/i.test(lower)) {
    if (/\bthis month\b/i.test(lower)) {
      const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 1);
      dateAfter = toIsoDate(start);
      dateBefore = toIsoDate(referenceDate);
      dateLabel = 'This month';
    } else if (/\bpast (month|30 days)\b/i.test(lower)) {
      const start = new Date(referenceDate);
      start.setDate(start.getDate() - 30);
      dateAfter = toIsoDate(start);
      dateBefore = toIsoDate(referenceDate);
      dateLabel = 'Past 30 days';
    } else {
      const start = new Date(referenceDate.getFullYear(), referenceDate.getMonth() - 1, 1);
      const end = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), 0);
      dateAfter = toIsoDate(start);
      dateBefore = toIsoDate(end);
      dateLabel = 'Last month';
    }
  } else if (/\b(this year|last year)\b/i.test(lower)) {
    if (/\blast year\b/i.test(lower)) {
      const y = referenceDate.getFullYear() - 1;
      dateAfter = `${y}-01-01`;
      dateBefore = `${y}-12-31`;
      dateLabel = 'Last year';
    } else {
      const y = referenceDate.getFullYear();
      dateAfter = `${y}-01-01`;
      dateBefore = toIsoDate(referenceDate);
      dateLabel = 'This year';
    }
  }

  // Detect explicit domains
  const domains: string[] = [];
  const domainMatches = lower.match(/\b([a-z0-9-]+\.(?:com|org|dev|io|net|ai|app|edu|co|uk))\b/g);
  if (domainMatches) {
    for (const d of domainMatches) {
      if (!domains.includes(d)) domains.push(d);
    }
  }
  const knownSites: Array<[RegExp, string]> = [
    [/\bgithub\b/i, 'github.com'],
    [/\byoutube\b/i, 'youtube.com'],
    [/\bmdn\b/i, 'developer.mozilla.org'],
    [/\breddit\b/i, 'reddit.com'],
  ];
  for (const [pattern, domain] of knownSites) {
    if (pattern.test(lower) && !domains.includes(domain)) {
      domains.push(domain);
    }
  }

  // Match available library topics mentioned in query
  const topics: string[] = [];
  for (const topic of availableTopics) {
    const tLower = topic.toLowerCase();
    if (tLower.length >= 2 && lower.includes(tLower) && !topics.includes(topic)) {
      topics.push(topic);
    }
  }

  // Extract meaningful keywords (preserve short tech terms like "ai", "ml", "ui", "ux", "go", "js", "ts", "css")
  const tokens = lower
    .replace(/[^a-z0-9.#+-]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const TECH_SHORT = new Set(['ai', 'ml', 'ui', 'ux', 'go', 'js', 'ts', 'py', 'db', 'ci', 'cd', 'css', 'sql', 'api', 'llm']);
  const keywords = Array.from(
    new Set(
      tokens.filter((tok) => {
        if (TECH_SHORT.has(tok)) return true;
        if (tok.length < 3) return false;
        if (STOP_WORDS.has(tok)) return false;
        if (domains.some((d) => d.includes(tok))) return false;
        return true;
      })
    )
  ).slice(0, 10);

  return {
    rawQuery: q,
    semanticQuery: keywords.join(' ') || q,
    keywords,
    topics,
    contentTypes,
    domains,
    readStatus,
    favoritesOnly,
    dateAfter,
    dateBefore,
    dateLabel,
    usedAi: false,
    usedSemanticEmbeddings: false,
    embedding: null,
  };
}

