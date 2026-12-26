import { useCallback, type Dispatch, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type {
  Bookmark,
  NavSection,
  ParsedSearchIntent,
  SearchHistoryItem,
  UserPreferences,
  ViewMode,
} from '../types/bookmark';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseLibraryRouteActionsOptions {
  activeIntent: ParsedSearchIntent | null;
  addToast: AddToast;
  bookmarksById: Map<string, Bookmark>;
  hasActiveFilters: boolean;
  navigateTo: (section: NavSection) => void;
  openSynthesisBrief: (bookmarks: Bookmark[], sourceLabel: string) => Promise<void>;
  pageSize: number;
  resetFilters: () => void;
  clearSearch: () => void;
  searchInput: string;
  selectedIds: string[];
  setActiveSmartGroupId: Dispatch<SetStateAction<string | null>>;
  setDismissedResurfaceIds: Dispatch<SetStateAction<string[]>>;
  setFilterTopic: Dispatch<SetStateAction<string>>;
  setPreferences: Dispatch<SetStateAction<UserPreferences>>;
  setSearchHistory: Dispatch<SetStateAction<SearchHistoryItem[]>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  setViewMode: Dispatch<SetStateAction<ViewMode>>;
  setVisibleLimit: Dispatch<SetStateAction<number>>;
}

export function useLibraryRouteActions({
  activeIntent,
  addToast,
  bookmarksById,
  hasActiveFilters,
  navigateTo,
  openSynthesisBrief,
  pageSize,
  resetFilters,
  clearSearch,
  searchInput,
  selectedIds,
  setActiveSmartGroupId,
  setDismissedResurfaceIds,
  setFilterTopic,
  setPreferences,
  setSearchHistory,
  setSelectedIds,
  setViewMode,
  setVisibleLimit,
}: UseLibraryRouteActionsOptions) {
  const onShowMore = useCallback(
    () => setVisibleLimit((previous) => previous + pageSize),
    [pageSize, setVisibleLimit]
  );

  const onDismissResurface = useCallback(
    (bookmarkId: string) =>
      setDismissedResurfaceIds((previous) =>
        previous.includes(bookmarkId) ? previous : [...previous, bookmarkId]
      ),
    [setDismissedResurfaceIds]
  );

  const onDashboardTagClick = useCallback(
    (tag: string) => {
      setActiveSmartGroupId(null);
      setFilterTopic(tag);
      navigateTo('all');
    },
    [navigateTo, setActiveSmartGroupId, setFilterTopic]
  );

  const onClearHistory = useCallback(() => {
    setSearchHistory([]);
    addToast('info', 'Search history cleared');
  }, [setSearchHistory, addToast]);

  const onExitSmartGroup = useCallback(
    () => setActiveSmartGroupId(null),
    [setActiveSmartGroupId]
  );

  const onClearSelection = useCallback(
    () => setSelectedIds([]),
    [setSelectedIds]
  );

  const onSynthesizeSelected = useCallback(() => {
    const selectedBookmarks = selectedIds
      .map((id) => bookmarksById.get(id))
      .filter((bookmark): bookmark is Bookmark => Boolean(bookmark));
    void openSynthesisBrief(
      selectedBookmarks,
      `${selectedBookmarks.length} selected bookmarks`
    );
  }, [selectedIds, bookmarksById, openSynthesisBrief]);

  const onViewModeChange = useCallback(
    (mode: ViewMode) => {
      setViewMode(mode);
      setPreferences((previous) => ({ ...previous, defaultViewMode: mode }));
    },
    [setViewMode, setPreferences]
  );

  const onEmptyAction = useCallback(() => {
    if (hasActiveFilters || searchInput.trim() || activeIntent) {
      resetFilters();
      clearSearch();
    } else {
      navigateTo('all');
    }
  }, [hasActiveFilters, searchInput, activeIntent, resetFilters, clearSearch, navigateTo]);

  return {
    onShowMore,
    onDismissResurface,
    onDashboardTagClick,
    onClearHistory,
    onExitSmartGroup,
    onClearSelection,
    onSynthesizeSelected,
    onViewModeChange,
    onEmptyAction,
  };
}
