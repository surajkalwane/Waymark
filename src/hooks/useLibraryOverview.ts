import { useMemo } from 'react';
import type { Bookmark, SmartTopicGroup } from '../types/bookmark';
import { buildTopicSummaries } from '../utils/topicSummaries';
import { getPendingOfflineSyncBookmarks } from '../utils/offlineSync';
import { selectResurfacedBookmarks } from '../utils/libraryInsights';

interface UseLibraryOverviewOptions {
  bookmarks: Bookmark[];
  smartGroups: SmartTopicGroup[];
  activeSmartGroupId: string | null;
  dismissedResurfaceIds: string[];
}

export function useLibraryOverview({
  bookmarks,
  smartGroups,
  activeSmartGroupId,
  dismissedResurfaceIds,
}: UseLibraryOverviewOptions) {
  const bookmarksById = useMemo(
    () => new Map(bookmarks.map((bookmark) => [bookmark.id, bookmark])),
    [bookmarks]
  );

  const existingNormalizedUrls = useMemo(
    () => new Set(bookmarks.map((bookmark) => bookmark.normalizedUrl)),
    [bookmarks]
  );

  const activeSmartGroup = useMemo(
    () => smartGroups.find((group) => group.id === activeSmartGroupId) || null,
    [smartGroups, activeSmartGroupId]
  );

  const pendingOfflineBookmarks = useMemo(
    () => getPendingOfflineSyncBookmarks(bookmarks),
    [bookmarks]
  );

  const topicSummaries = useMemo(() => buildTopicSummaries(bookmarks), [bookmarks]);
  const allTopics = useMemo(() => topicSummaries.map((topic) => topic.name), [topicSummaries]);

  const allDomains = useMemo(() => {
    const counts = new Map<string, number>();
    for (const bookmark of bookmarks) {
      counts.set(bookmark.domain, (counts.get(bookmark.domain) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([domain]) => domain);
  }, [bookmarks]);

  const stats = useMemo(() => {
    const unread = bookmarks.filter((bookmark) => !bookmark.isRead).length;
    const favorites = bookmarks.filter((bookmark) => bookmark.isFavorite).length;
    return {
      total: bookmarks.length,
      unread,
      favorites,
      topics: topicSummaries.length,
    };
  }, [bookmarks, topicSummaries.length]);

  const resurfacedPicks = useMemo(
    () => selectResurfacedBookmarks(bookmarks, Date.now(), 3, dismissedResurfaceIds),
    [bookmarks, dismissedResurfaceIds]
  );

  const recentlyViewed = useMemo(
    () =>
      bookmarks
        .filter((bookmark) => Boolean(bookmark.lastViewedAt))
        .sort((a, b) => (b.lastViewedAt || '').localeCompare(a.lastViewedAt || ''))
        .slice(0, 3),
    [bookmarks]
  );

  const recentlySaved = useMemo(
    () =>
      [...bookmarks]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
    [bookmarks]
  );

  return {
    bookmarksById,
    existingNormalizedUrls,
    activeSmartGroup,
    pendingOfflineBookmarks,
    topicSummaries,
    allTopics,
    allDomains,
    stats,
    resurfacedPicks,
    recentlyViewed,
    recentlySaved,
  };
}
