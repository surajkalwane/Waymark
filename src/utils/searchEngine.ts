import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type ParsedSearchIntent,
  type SearchResultItem,
} from '../types/bookmark';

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

export { parseNaturalQueryLocal } from './searchQueryParser';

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
