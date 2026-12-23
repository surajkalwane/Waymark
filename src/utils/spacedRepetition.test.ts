import test from 'node:test';
import assert from 'node:assert';
import { computeNextReview, selectDueReviewBookmarks } from './spacedRepetition';
import type { Bookmark } from '../types/bookmark';

test('computeNextReview schedules intervals correctly based on user response', () => {
  const initial = {
    bookmarkId: 'bm-1',
    intervalDays: 1,
    repetitions: 1,
    easeFactor: 2.5,
    nextReviewAt: new Date().toISOString(),
  };

  const goodRes = computeNextReview(initial, 'good');
  assert.strictEqual(goodRes.repetitions, 2);
  assert.strictEqual(goodRes.intervalDays, 6);

  const againRes = computeNextReview(initial, 'again');
  assert.strictEqual(againRes.repetitions, 0);
  assert.strictEqual(againRes.intervalDays, 1);
});

test('selectDueReviewBookmarks picks unreviewed or overdue bookmarks', () => {
  const bookmarks: Bookmark[] = [
    {
      id: 'bm-1',
      url: 'https://example.com/1',
      normalizedUrl: 'example.com/1',
      domain: 'example.com',
      title: 'Item 1',
      description: '',
      summary: null,
      thumbnail: null,
      favicon: null,
      tags: [],
      contentType: 'article',
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      notes: '',
      isRead: false,
      isFavorite: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastViewedAt: null,
      analysisSource: 'manual',
      extractionStatus: 'ok',
    },
  ];

  const due = selectDueReviewBookmarks(bookmarks, {}, new Date().toISOString());
  assert.strictEqual(due.length, 1);
  assert.strictEqual(due[0].id, 'bm-1');
});
