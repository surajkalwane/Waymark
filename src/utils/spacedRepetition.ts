import type { Bookmark } from '../types/bookmark';

export interface SpacedRepetitionItem {
  bookmarkId: string;
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
  nextReviewAt: string; // ISO string
  lastReviewedAt?: string;
}

export function computeNextReview(
  current: SpacedRepetitionItem | undefined,
  rating: 'again' | 'good' | 'easy'
): SpacedRepetitionItem {
  const now = new Date();
  const reps = current ? current.repetitions : 0;
  const interval = current ? current.intervalDays : 1;
  const ease = current ? current.easeFactor : 2.5;

  let nextInterval = 1;
  let nextReps = reps;
  let nextEase = ease;

  if (rating === 'again') {
    nextInterval = 1;
    nextReps = 0;
    nextEase = Math.max(1.3, ease - 0.2);
  } else if (rating === 'good') {
    nextInterval = reps === 0 ? 1 : reps === 1 ? 6 : Math.round(interval * ease);
    nextReps = reps + 1;
  } else if (rating === 'easy') {
    nextInterval = reps === 0 ? 4 : Math.round(interval * ease * 1.3);
    nextReps = reps + 1;
    nextEase = ease + 0.15;
  }

  const reviewDate = new Date(now.getTime() + nextInterval * 24 * 60 * 60 * 1000);

  return {
    bookmarkId: current?.bookmarkId || '',
    intervalDays: nextInterval,
    repetitions: nextReps,
    easeFactor: Number(nextEase.toFixed(2)),
    nextReviewAt: reviewDate.toISOString(),
    lastReviewedAt: now.toISOString(),
  };
}

export function selectDueReviewBookmarks(
  bookmarks: Bookmark[],
  reviews: Record<string, SpacedRepetitionItem>,
  nowIso: string = new Date().toISOString()
): Bookmark[] {
  const nowTime = new Date(nowIso).getTime();
  const due: Bookmark[] = [];

  for (const bm of bookmarks) {
    const rev = reviews[bm.id];
    if (!rev || new Date(rev.nextReviewAt).getTime() <= nowTime) {
      due.push(bm);
    }
  }

  return due.sort((a, b) => {
    const timeA = reviews[a.id] ? new Date(reviews[a.id].nextReviewAt).getTime() : 0;
    const timeB = reviews[b.id] ? new Date(reviews[b.id].nextReviewAt).getTime() : 0;
    return timeA - timeB;
  });
}
