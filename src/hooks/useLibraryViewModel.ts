import { useEffect, useMemo, type Dispatch, type SetStateAction } from 'react';
import type {
  Bookmark,
  ContentTypeCategory,
  NavSection,
  ParsedSearchIntent,
  SmartTopicGroup,
  SortOption,
} from '../types/bookmark';
import { getDisplayedBookmarks } from '../utils/bookmarkFilters';

interface UseLibraryViewModelOptions {
  bookmarks: Bookmark[];
  activeNav: NavSection;
  activeSmartGroup: SmartTopicGroup | null;
  activeSmartGroupId: string | null;
  filterTopic: string;
  filterType: ContentTypeCategory | 'all';
  filterDomain: string;
  filterReadStatus: 'all' | 'read' | 'unread';
  filterDateRange: 'all' | '7d' | '30d' | '90d';
  activeIntent: ParsedSearchIntent | null;
  searchInput: string;
  sortBy: SortOption;
  editingBookmarkId: string | null;
  readerBookmarkId: string | null;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
}

export function useLibraryViewModel({
  bookmarks,
  activeNav,
  activeSmartGroup,
  activeSmartGroupId,
  filterTopic,
  filterType,
  filterDomain,
  filterReadStatus,
  filterDateRange,
  activeIntent,
  searchInput,
  sortBy,
  editingBookmarkId,
  readerBookmarkId,
  setSelectedIds,
}: UseLibraryViewModelOptions) {
  useEffect(() => {
    setSelectedIds([]);
  }, [
    activeNav,
    filterTopic,
    filterType,
    filterDomain,
    filterReadStatus,
    filterDateRange,
    activeSmartGroupId,
    activeIntent,
    setSelectedIds,
  ]);

  const displayedResults = useMemo(
    () =>
      getDisplayedBookmarks({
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
      }),
    [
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
    ]
  );

  const editingBookmark = useMemo(
    () => bookmarks.find((bookmark) => bookmark.id === editingBookmarkId) || null,
    [bookmarks, editingBookmarkId]
  );

  const readerBookmark = useMemo(
    () => bookmarks.find((bookmark) => bookmark.id === readerBookmarkId) || null,
    [bookmarks, readerBookmarkId]
  );

  return { displayedResults, editingBookmark, readerBookmark };
}
