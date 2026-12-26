import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type ContentTypeCategory,
  type NavSection,
  type ParsedSearchIntent,
  type SearchResultItem,
  type SmartTopicGroup,
  type SortOption,
} from '../types/bookmark';
import { rankBookmarksWithIntent } from './searchEngine';

export interface BookmarkFilterOptions {
  bookmarks: Bookmark[];
  activeNav: NavSection;
  activeSmartGroup: SmartTopicGroup | null;
  filterTopic: string;
  filterType: ContentTypeCategory | 'all';
  filterDomain: string;
  filterReadStatus: 'all' | 'read' | 'unread';
  filterDateRange: 'all' | '7d' | '30d' | '90d';
  activeIntent: ParsedSearchIntent | null;
  searchInput: string;
  sortBy: SortOption;
  now?: Date;
}

type DisplayedBookmark = SearchResultItem | { bookmark: Bookmark; matchReasons: undefined };

export function getDisplayedBookmarks(options: BookmarkFilterOptions): DisplayedBookmark[] {
  const {
    bookmarks,
    activeNav,
    activeSmartGroup,
    filterTopic,
    filterType,
    filterDomain,
    filterReadStatus,
    filterDateRange,
    activeIntent,
    searchInput,
    sortBy,
  } = options;
  const isLibraryNav = activeNav === 'all' || activeNav === 'favorites' || activeNav === 'reading-list';
  let base = bookmarks;

  if (activeNav === 'favorites') {
    base = base.filter((bookmark) => bookmark.isFavorite);
  } else if (activeNav === 'reading-list') {
    base = base.filter((bookmark) => !bookmark.isRead);
  }

  if (isLibraryNav) {
    if (activeSmartGroup) {
      const ids = new Set(activeSmartGroup.bookmarkIds);
      base = base.filter((bookmark) => ids.has(bookmark.id));
    }
    if (filterTopic !== 'all') {
      const topic = filterTopic.toLowerCase();
      base = base.filter((bookmark) => bookmark.tags.some((tag) => tag.toLowerCase() === topic));
    }
    if (filterType !== 'all') {
      base = base.filter((bookmark) => bookmark.contentType === filterType);
    }
    if (filterDomain !== 'all') {
      base = base.filter((bookmark) => bookmark.domain === filterDomain);
    }
    if (activeNav === 'all') {
      if (filterReadStatus === 'read') {
        base = base.filter((bookmark) => bookmark.isRead);
      } else if (filterReadStatus === 'unread') {
        base = base.filter((bookmark) => !bookmark.isRead);
      }
    }
    if (filterDateRange !== 'all') {
      const days = filterDateRange === '7d' ? 7 : filterDateRange === '30d' ? 30 : 90;
      const cutoff = new Date(options.now ?? new Date());
      cutoff.setDate(cutoff.getDate() - days);
      const cutoffIso = cutoff.toISOString();
      base = base.filter((bookmark) => bookmark.createdAt >= cutoffIso);
    }
  }

  if (activeIntent) {
    const ranked = rankBookmarksWithIntent(base, activeIntent);
    if (sortBy === 'newest') {
      return [...ranked].sort((a, b) => b.bookmark.createdAt.localeCompare(a.bookmark.createdAt));
    }
    if (sortBy === 'oldest') {
      return [...ranked].sort((a, b) => a.bookmark.createdAt.localeCompare(b.bookmark.createdAt));
    }
    if (sortBy === 'title') {
      return [...ranked].sort((a, b) => a.bookmark.title.localeCompare(b.bookmark.title));
    }
    return ranked;
  }

  const quick = searchInput.trim().toLowerCase();
  if (quick) {
    base = base.filter((bookmark) => {
      const haystack = [
        bookmark.title,
        bookmark.domain,
        bookmark.summary || '',
        bookmark.description || '',
        bookmark.notes,
        bookmark.tags.join(' '),
        CONTENT_TYPE_LABELS[bookmark.contentType],
      ].join(' ').toLowerCase();
      return haystack.includes(quick);
    });
  }

  const sorted = [...base].sort((a, b) => {
    if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
    if (sortBy === 'title') return a.title.localeCompare(b.title);
    return b.createdAt.localeCompare(a.createdAt);
  });
  return sorted.map((bookmark) => ({ bookmark, matchReasons: undefined }));
}
