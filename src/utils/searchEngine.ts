import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type ContentTypeCategory,
  type ParsedSearchIntent,
  type SearchResultItem,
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

export function cosineSimilarity(a?: number[] | null, b?: number[] | null): number {
  if (!a || !b || a.length === 0 || b.length === 0) return 0;
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  if (denom === 0) return 0;
  return Math.max(0, Math.min(1, dot / denom));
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

function synonymExpand(term: string): string[] {
  const map: Record<string, string[]> = {
    ai: ['artificial intelligence', 'llm', 'machine learning', 'model', 'gemini', 'neural'],
    ml: ['machine learning', 'neural', 'ai', 'training', 'model'],
    'machine learning': ['ml', 'neural', 'ai', 'deep learning', 'model'],
    coding: ['programming', 'code', 'developer', 'software', 'engineering'],
    programming: ['coding', 'code', 'developer', 'software'],
    website: ['web', 'frontend', 'html', 'css', 'react', 'web development'],
    websites: ['web', 'frontend', 'html', 'css', 'react', 'web development'],
    building: ['create', 'tutorial', 'develop', 'architecture', 'design'],
    free: ['open source', 'free', 'gratis'],
    python: ['python', 'pypi', 'fastapi', 'django'],
    design: ['design', 'ui', 'ux', 'typography', 'figma', 'layout'],
    productivity: ['workflow', 'notes', 'tasks', 'focus', 'planning'],
  };
  return map[term.toLowerCase()] ?? [];
}

export function rankBookmarksWithIntent(
  bookmarks: Bookmark[],
  intent: ParsedSearchIntent
): SearchResultItem[] {
  const results: SearchResultItem[] = [];
  const hasAnyFilter =
    intent.topics.length > 0 ||
    intent.contentTypes.length > 0 ||
    intent.domains.length > 0 ||
    intent.readStatus !== 'all' ||
    intent.favoritesOnly ||
    Boolean(intent.dateAfter) ||
    Boolean(intent.dateBefore);

  for (const bookmark of bookmarks) {
    const reasons: string[] = [];

    // Hard metadata constraints (read status, favorite, date, domain, content type)
    if (intent.readStatus === 'unread' && bookmark.isRead) continue;
    if (intent.readStatus === 'read' && !bookmark.isRead) continue;
    if (intent.favoritesOnly && !bookmark.isFavorite) continue;

    if (intent.contentTypes.length > 0 && !intent.contentTypes.includes(bookmark.contentType)) {
      continue;
    }

    if (
      intent.domains.length > 0 &&
      !intent.domains.some((d) => bookmark.domain.toLowerCase().includes(d.toLowerCase()))
    ) {
      continue;
    }

    const savedDate = bookmark.createdAt.slice(0, 10);
    if (intent.dateAfter && savedDate < intent.dateAfter) continue;
    if (intent.dateBefore && savedDate > intent.dateBefore) continue;

    if (intent.readStatus === 'unread') reasons.push('Unread in your reading list');
    if (intent.readStatus === 'read') reasons.push('Marked as read');
    if (intent.favoritesOnly) reasons.push('Saved to Favorites');
    if (intent.contentTypes.length > 0) {
      reasons.push(`Type: ${CONTENT_TYPE_LABELS[bookmark.contentType]}`);
    }
    if (intent.domains.length > 0) {
      reasons.push(`Domain: ${bookmark.domain}`);
    }
    if (intent.dateLabel) {
      reasons.push(`Saved ${intent.dateLabel.toLowerCase()}`);
    }

    // Topic overlap
    let topicBoost = 0;
    const matchedTopics: string[] = [];
    for (const wantedTopic of intent.topics) {
      const wt = wantedTopic.toLowerCase();
      const hit = bookmark.tags.find((t) => t.toLowerCase().includes(wt) || wt.includes(t.toLowerCase()));
      if (hit && !matchedTopics.includes(hit)) {
        matchedTopics.push(hit);
        topicBoost += 22;
      }
    }
    if (matchedTopics.length > 0) {
      reasons.push(`Topic match: ${matchedTopics.join(', ')}`);
    }

    // Field-weighted keyword scoring
    const titleLower = bookmark.title.toLowerCase();
    const summaryLower = (bookmark.summary || bookmark.description || '').toLowerCase();
    const tagsLower = bookmark.tags.join(' ').toLowerCase();
    const domainLower = bookmark.domain.toLowerCase();
    const notesLower = bookmark.notes.toLowerCase();
    const highlightsLower = (bookmark.highlights || [])
      .map((h) => `${h.text} ${h.note || ''}`)
      .join(' ')
      .toLowerCase();
    const phrasesLower = bookmark.suggestedSearchPhrases.join(' ').toLowerCase();
    const takeawaysLower = bookmark.keyTakeaways.join(' ').toLowerCase();
    const excerptLower = (bookmark.mainTextExcerpt || '').toLowerCase();

    let keywordScore = 0;
    const matchedTerms: string[] = [];

    for (const term of intent.keywords) {
      const t = term.toLowerCase();
      const expanded = [t, ...synonymExpand(t)];
      let bestHit = 0;
      let hitSource = '';

      for (const candidate of expanded) {
        const isExact = candidate === t;
        const mult = isExact ? 1 : 0.55;
        if (titleLower.includes(candidate)) {
          if (24 * mult > bestHit) {
            bestHit = 24 * mult;
            hitSource = 'title';
          }
        }
        if (tagsLower.includes(candidate)) {
          if (20 * mult > bestHit) {
            bestHit = 20 * mult;
            hitSource = 'tags';
          }
        }
        if (phrasesLower.includes(candidate)) {
          if (18 * mult > bestHit) {
            bestHit = 18 * mult;
            hitSource = 'suggested phrase';
          }
        }
        if (summaryLower.includes(candidate)) {
          if (16 * mult > bestHit) {
            bestHit = 16 * mult;
            hitSource = 'summary';
          }
        }
        if (highlightsLower.includes(candidate)) {
          if (15 * mult > bestHit) {
            bestHit = 15 * mult;
            hitSource = 'highlights';
          }
        }
        if (takeawaysLower.includes(candidate)) {
          if (14 * mult > bestHit) {
            bestHit = 14 * mult;
            hitSource = 'key takeaways';
          }
        }
        if (notesLower.includes(candidate)) {
          if (14 * mult > bestHit) {
            bestHit = 14 * mult;
            hitSource = 'your notes';
          }
        }
        if (domainLower.includes(candidate)) {
          if (12 * mult > bestHit) {
            bestHit = 12 * mult;
            hitSource = 'domain';
          }
        }
        if (excerptLower.includes(candidate)) {
          if (8 * mult > bestHit) {
            bestHit = 8 * mult;
            hitSource = 'page text';
          }
        }
      }

      if (bestHit > 0) {
        keywordScore += bestHit;
        matchedTerms.push(`${term} (${hitSource})`);
      }
    }

    if (matchedTerms.length > 0) {
      reasons.push(`Matched ${matchedTerms.slice(0, 3).join(', ')}`);
    }

    // Semantic embedding similarity
    let semanticScore = 0;
    if (intent.embedding && bookmark.embedding && intent.embedding.length && bookmark.embedding.length) {
      const cos = cosineSimilarity(intent.embedding, bookmark.embedding);
      if (cos >= 0.45) {
        semanticScore = (cos - 0.35) * 65;
        reasons.push(`Semantic similarity ${Math.round(cos * 100)}%`);
      }
    }

    // Exact phrase bonus
    const fullQueryLower = intent.semanticQuery.toLowerCase();
    if (fullQueryLower.length >= 4 && (titleLower.includes(fullQueryLower) || summaryLower.includes(fullQueryLower))) {
      keywordScore += 18;
    }

    const totalScore = keywordScore + topicBoost + semanticScore;

    // Require textual/semantic match when keywords exist
    const requiresContentMatch = intent.keywords.length > 0;
    if (requiresContentMatch && totalScore < 4) {
      continue;
    }
    if (!requiresContentMatch && !hasAnyFilter && totalScore <= 0) {
      continue;
    }

    results.push({
      bookmark,
      score: Math.round(totalScore * 10) / 10,
      semanticScore: Math.round(semanticScore * 10) / 10,
      keywordScore: Math.round(keywordScore * 10) / 10,
      matchReasons: Array.from(new Set(reasons)).slice(0, 4),
    });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.bookmark.createdAt).getTime() - new Date(a.bookmark.createdAt).getTime();
  });

  return results;
}
