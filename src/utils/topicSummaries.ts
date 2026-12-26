import type { Bookmark } from '../types/bookmark';

export interface TopicSummary {
  name: string;
  count: number;
  unreadCount: number;
  lastSavedAt: string;
  sampleTitles: string[];
}

export function buildTopicSummaries(bookmarks: Bookmark[]): TopicSummary[] {
  const map = new Map<
    string,
    {
      name: string;
      count: number;
      unreadCount: number;
      lastSavedAt: string;
      sampleTitles: string[];
    }
  >();

  for (const bm of bookmarks) {
    for (const rawTag of bm.tags) {
      const key = rawTag.trim().toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: rawTag.trim(),
          count: 1,
          unreadCount: bm.isRead ? 0 : 1,
          lastSavedAt: bm.createdAt,
          sampleTitles: [bm.title],
        });
      } else {
        existing.count += 1;
        if (!bm.isRead) existing.unreadCount += 1;
        if (bm.createdAt > existing.lastSavedAt) {
          existing.lastSavedAt = bm.createdAt;
        }
        if (existing.sampleTitles.length < 2) {
          existing.sampleTitles.push(bm.title);
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.lastSavedAt.localeCompare(a.lastSavedAt);
  });
}
