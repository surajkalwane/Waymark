import type { Bookmark } from '../types/bookmark';

export interface ResurfacedBookmark {
  bookmark: Bookmark;
  reason: string;
  score: number;
}

export interface DuplicateTagCandidate {
  id: string;
  sourceTag: string;
  targetTag: string;
  sourceCount: number;
  targetCount: number;
  reason: string;
}

const SYNONYM_GROUPS: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Artificial Intelligence', aliases: ['ai', 'a.i.', 'artificial-intelligence'] },
  { canonical: 'Machine Learning', aliases: ['ml', 'machine-learning'] },
  { canonical: 'JavaScript', aliases: ['js', 'ecmascript'] },
  { canonical: 'TypeScript', aliases: ['ts'] },
  { canonical: 'Developer Tools', aliases: ['dev tools', 'devtools', 'developer tool'] },
  { canonical: 'Documentation', aliases: ['docs', 'doc', 'reference docs'] },
  { canonical: 'Web Development', aliases: ['web dev', 'webdev', 'frontend dev'] },
  { canonical: 'User Experience', aliases: ['ux'] },
  { canonical: 'User Interface', aliases: ['ui'] },
  { canonical: 'Database', aliases: ['db', 'databases'] },
];

function normalizeTagShape(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[-_./]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function singularizeSimple(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies') && word.length > 4) return `${word.slice(0, -3)}y`;
  if (word.endsWith('ses') || word.endsWith('ches') || word.endsWith('shes') || word.endsWith('xes')) {
    return word.slice(0, -2);
  }
  if (word.endsWith('s') && !word.endsWith('ss') && !word.endsWith('us')) {
    return word.slice(0, -1);
  }
  return word;
}

/**
 * Selects up to `limit` high-value saved links for the Dashboard "Worth revisiting"
 * strip — favoring older unread links and older favorites that have not been viewed
 * in the last 48 hours.
 */
export function selectResurfacedBookmarks(
  bookmarks: Bookmark[],
  nowMs = Date.now(),
  limit = 3,
  dismissedIds: string[] = []
): ResurfacedBookmark[] {
  const dismissed = new Set(dismissedIds);
  const twoDaysMs = 48 * 60 * 60 * 1000;
  const candidates: ResurfacedBookmark[] = [];

  for (const bm of bookmarks) {
    if (dismissed.has(bm.id)) continue;
    const createdMs = new Date(bm.createdAt).getTime();
    if (Number.isNaN(createdMs)) continue;

    const ageDays = Math.max(0, Math.floor((nowMs - createdMs) / (24 * 60 * 60 * 1000)));
    const lastViewedMs = bm.lastViewedAt ? new Date(bm.lastViewedAt).getTime() : null;
    if (lastViewedMs && nowMs - lastViewedMs < twoDaysMs) {
      // Recently opened links do not need resurfacing yet
      continue;
    }

    const unviewedDays = lastViewedMs
      ? Math.max(0, Math.floor((nowMs - lastViewedMs) / (24 * 60 * 60 * 1000)))
      : ageDays;

    if (ageDays < 3 && !bm.isFavorite) continue;

    let score = 0;
    let reason = '';

    if (!bm.isRead) {
      score += 32 + Math.min(ageDays, 45) * 1.1;
      if (bm.isFavorite) score += 16;
      if (!lastViewedMs) {
        score += 12;
        reason = ageDays >= 1 ? `Unread · Saved ${ageDays}d ago` : 'Unread in reading list';
      } else {
        reason = `Unread · Last opened ${unviewedDays}d ago`;
      }
    } else if (bm.isFavorite && unviewedDays >= 3) {
      score += 24 + Math.min(unviewedDays, 45) * 0.8;
      reason = `Favorite · Revisit after ${unviewedDays}d`;
    } else {
      continue;
    }

    if (bm.notes.trim()) score += 4;
    if ((bm.highlights?.length || 0) > 0) score += 4;

    candidates.push({ bookmark: bm, reason, score });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, limit);
}

/**
 * Finds near-duplicate or synonymous tags across the library (case/punctuation
 * variants, singular/plural forms, and standard tech abbreviations) and proposes
 * canonical merges.
 */
export function findDuplicateTagCandidates(bookmarks: Bookmark[]): DuplicateTagCandidate[] {
  const tagCounts = new Map<string, { display: string; count: number }>();

  for (const bm of bookmarks) {
    for (const raw of bm.tags) {
      const cleaned = raw.trim();
      if (!cleaned) continue;
      const existing = tagCounts.get(cleaned);
      if (existing) {
        existing.count += 1;
      } else {
        tagCounts.set(cleaned, { display: cleaned, count: 1 });
      }
    }
  }

  const entries = Array.from(tagCounts.values());
  const candidates: DuplicateTagCandidate[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < entries.length; i += 1) {
    for (let j = i + 1; j < entries.length; j += 1) {
      const a = entries[i];
      const b = entries[j];

      const normA = normalizeTagShape(a.display);
      const normB = normalizeTagShape(b.display);
      let matchReason: string | null = null;
      let preferredCanonical: string | null = null;

      if (normA === normB) {
        matchReason = 'Formatting / spacing variant';
      } else if (singularizeSimple(normA) === singularizeSimple(normB)) {
        matchReason = 'Singular / plural variant';
      } else {
        for (const group of SYNONYM_GROUPS) {
          const allForms = [group.canonical.toLowerCase(), ...group.aliases];
          if (allForms.includes(normA) && allForms.includes(normB)) {
            matchReason = 'Abbreviation / synonym match';
            preferredCanonical = group.canonical;
            break;
          }
        }
      }

      if (!matchReason) continue;

      let target = a;
      let source = b;
      if (preferredCanonical) {
        if (b.display.toLowerCase() === preferredCanonical.toLowerCase()) {
          target = b;
          source = a;
        } else if (a.display.toLowerCase() !== preferredCanonical.toLowerCase() && b.count > a.count) {
          target = b;
          source = a;
        }
      } else if (
        b.count > a.count ||
        (b.count === a.count && b.display.length > a.display.length)
      ) {
        target = b;
        source = a;
      }

      const pairKey = `${source.display.toLowerCase()}->${target.display.toLowerCase()}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      candidates.push({
        id: pairKey,
        sourceTag: source.display,
        targetTag: target.display,
        sourceCount: source.count,
        targetCount: target.count,
        reason: matchReason,
      });
    }
  }

  return candidates.sort((a, b) => b.sourceCount + b.targetCount - (a.sourceCount + a.targetCount));
}

export function estimateReadingMinutes(text: string | undefined | null): number {
  if (!text || !text.trim()) return 1;
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}
