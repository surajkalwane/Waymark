import type { ComponentProps } from 'react';
import { BookmarkCard } from './BookmarkCard';
import { EmptyLibraryState } from './EmptyLibraryState';
import { LibraryAnswerCard } from './LibraryAnswerCard';
import { SaveLinkBar } from './SaveLinkBar';
import { SearchBar } from './SearchBar';
import { LibraryToolbar } from './LibraryToolbar';
import { ALL_CONTENT_TYPES, CONTENT_TYPE_LABELS } from '../types/bookmark';
import type {
  Bookmark,
  ContentTypeCategory,
  LibraryAnswerState,
  NavSection,
  ParsedSearchIntent,
  SmartTopicGroup,
  SortOption,
  ViewMode,
} from '../types/bookmark';
type DisplayedBookmark = ReturnType<
  typeof import('../utils/bookmarkFilters').getDisplayedBookmarks
>[number];

type SaveLinkBarProps = ComponentProps<typeof SaveLinkBar>;
type SearchBarProps = ComponentProps<typeof SearchBar>;
type BookmarkCardProps = ComponentProps<typeof BookmarkCard>;

type BookmarkCardActions = Pick<
  BookmarkCardProps,
  | 'onToggleSelect'
  | 'onToggleFavorite'
  | 'onToggleRead'
  | 'onEdit'
  | 'onOpenReader'
  | 'onDelete'
  | 'onReanalyze'
  | 'onOpenExternal'
  | 'onCopyUrl'
  | 'onTagClick'
>;

interface LibraryViewData {
  allTopics: string[];
  allDomains: string[];
  activeIntent: ParsedSearchIntent | null;
  libraryAnswer: LibraryAnswerState | null;
  bookmarksById: Map<string, Bookmark>;
  activeSmartGroup: SmartTopicGroup | null;
  filterTopic: string;
  filterType: ContentTypeCategory | 'all';
  filterDomain: string;
  filterDateRange: 'all' | '7d' | '30d' | '90d';
  filterReadStatus: 'all' | 'read' | 'unread';
  hasActiveFilters: boolean;
  sortBy: SortOption;
  viewMode: ViewMode;
  selectedIds: string[];
  bulkTagInput: string;
  displayedResults: DisplayedBookmark[];
  visibleLimit: number;
  searchInput: string;
  justSavedId: string | null;
  reanalyzingIds: string[];
  aiConfigured: boolean;
}

interface LibraryViewActions {
  onExitSmartGroup: () => void;
  onFilterTopicChange: (value: string) => void;
  onFilterTypeChange: (value: ContentTypeCategory | 'all') => void;
  onFilterDomainChange: (value: string) => void;
  onFilterDateRangeChange: (value: 'all' | '7d' | '30d' | '90d') => void;
  onFilterReadStatusChange: (value: 'all' | 'read' | 'unread') => void;
  onResetFilters: () => void;
  onSortChange: (value: SortOption) => void;
  onViewModeChange: (value: ViewMode) => void;
  onSelectVisible: (ids: string[]) => void;
  onClearSelection: () => void;
  onSynthesizeSelected: () => void;
  onBulkMarkRead: (read: boolean) => void;
  onBulkAddTag: () => void;
  onBulkTagInputChange: (value: string) => void;
  onRequestBulkDelete: () => void;
  onEmptyAction: () => void;
  onShowMore: () => void;
  cardActions: BookmarkCardActions;
  onOpenReader: (bookmark: Bookmark) => void;
}

interface BookmarksLibraryViewProps {
  activeNav: NavSection;
  saveLinkBarProps: SaveLinkBarProps;
  searchBarProps: SearchBarProps;
  data: LibraryViewData;
  actions: LibraryViewActions;
}

export function BookmarksLibraryView({
  activeNav,
  saveLinkBarProps,
  searchBarProps,
  data,
  actions,
}: BookmarksLibraryViewProps) {
  const {
    allTopics,
    allDomains,
    activeIntent,
    libraryAnswer,
    bookmarksById,
    activeSmartGroup,
    filterTopic,
    filterType,
    filterDomain,
    filterDateRange,
    filterReadStatus,
    hasActiveFilters,
    sortBy,
    viewMode,
    selectedIds,
    bulkTagInput,
    displayedResults,
    visibleLimit,
    searchInput,
    justSavedId,
    reanalyzingIds,
    aiConfigured,
  } = data;
  const {
    onExitSmartGroup,
    onFilterTopicChange,
    onFilterTypeChange,
    onFilterDomainChange,
    onFilterDateRangeChange,
    onFilterReadStatusChange,
    onResetFilters,
    onSortChange,
    onViewModeChange,
    onSelectVisible,
    onClearSelection,
    onSynthesizeSelected,
    onBulkMarkRead,
    onBulkAddTag,
    onBulkTagInputChange,
    onRequestBulkDelete,
    onEmptyAction,
    onShowMore,
    cardActions,
    onOpenReader,
  } = actions;
  const {
    onToggleSelect,
    onToggleFavorite,
    onToggleRead,
    onEdit,
    onOpenReader: onOpenCardReader,
    onDelete,
    onReanalyze,
    onOpenExternal,
    onCopyUrl,
    onTagClick,
  } = cardActions;
  const visibleSlice = displayedResults.slice(0, visibleLimit);

  return (
    <div className="space-y-6">
                {activeNav === 'all' && (
                  <SaveLinkBar {...saveLinkBarProps} />
                )}

                <SearchBar {...searchBarProps} />

                {activeIntent && (
                  <LibraryAnswerCard
                    query={activeIntent.rawQuery}
                    answerState={libraryAnswer}
                    bookmarksById={bookmarksById}
                    onOpenBookmark={onOpenReader}
                  />
                )}

                {activeSmartGroup && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2553D6]/25 dark:border-[#4F7DF3]/30 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2.5 text-xs">
                    <div className="text-[#11141A] dark:text-[#F2F4F8]">
                      <span className="font-semibold">Smart group: {activeSmartGroup.name}</span>
                      <span className="mx-2 text-[#6B7585]">·</span>
                      <span className="text-[#525C6B] dark:text-[#9DA5B4]">
                        {activeSmartGroup.description}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onExitSmartGroup()}
                      className="btn-press font-medium text-[#2553D6] dark:text-[#84A5FA] hover:underline whitespace-nowrap"
                    >
                      Exit group
                    </button>
                  </div>
                )}

                <LibraryToolbar
                  activeNav={activeNav}
                  allTopics={allTopics}
                  allDomains={allDomains}
                  activeIntent={activeIntent}
                  filterTopic={filterTopic}
                  filterType={filterType}
                  filterDomain={filterDomain}
                  filterDateRange={filterDateRange}
                  filterReadStatus={filterReadStatus}
                  hasActiveFilters={hasActiveFilters}
                  sortBy={sortBy}
                  viewMode={viewMode}
                  selectedIds={selectedIds}
                  bulkTagInput={bulkTagInput}
                  visibleSlice={visibleSlice}
                  aiConfigured={aiConfigured}
                  onFilterTopicChange={onFilterTopicChange}
                  onFilterTypeChange={onFilterTypeChange}
                  onFilterDomainChange={onFilterDomainChange}
                  onFilterDateRangeChange={onFilterDateRangeChange}
                  onFilterReadStatusChange={onFilterReadStatusChange}
                  onResetFilters={onResetFilters}
                  onSortChange={onSortChange}
                  onViewModeChange={onViewModeChange}
                  onSelectVisible={onSelectVisible}
                  onClearSelection={onClearSelection}
                  onSynthesizeSelected={onSynthesizeSelected}
                  onBulkMarkRead={onBulkMarkRead}
                  onBulkAddTag={onBulkAddTag}
                  onBulkTagInputChange={onBulkTagInputChange}
                  onRequestBulkDelete={onRequestBulkDelete}
                />

                {/* Result count */}
                <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                  Showing {visibleSlice.length} of {displayedResults.length}{' '}
                  {displayedResults.length === 1 ? 'bookmark' : 'bookmarks'}
                </p>

                {visibleSlice.length === 0 ? (
                  <EmptyLibraryState
                    title={
                      activeNav === 'favorites'
                        ? 'No favorite links yet'
                        : activeNav === 'reading-list'
                        ? 'All caught up on reading'
                        : hasActiveFilters || searchInput.trim() || activeIntent
                        ? 'No bookmarks match your filters'
                        : 'No bookmarks saved yet'
                    }
                    description={
                      activeNav === 'favorites'
                        ? 'Tap the heart icon on any bookmark card to keep your best references right here.'
                        : activeNav === 'reading-list'
                        ? 'Every saved link has been marked as read. Save something new whenever you find an interesting page.'
                        : hasActiveFilters || searchInput.trim() || activeIntent
                        ? 'Try clearing your search or filters to see your full library again.'
                        : 'Paste a URL on the Dashboard or above to add your first bookmark.'
                    }
                    actionLabel={
                      hasActiveFilters || searchInput.trim() || activeIntent
                        ? 'Clear search & filters'
                        : 'Browse All Bookmarks'
                    }
                    onAction={onEmptyAction}
                  />
                ) : (
                  <>
                    <div
                      className={
                        viewMode === 'grid'
                          ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5'
                          : 'space-y-2.5'
                      }
                    >
                      {visibleSlice.map((item) => (
                        <BookmarkCard
                          key={item.bookmark.id}
                          bookmark={item.bookmark}
                          viewMode={viewMode}
                          isSelected={selectedIds.includes(item.bookmark.id)}
                          isJustSaved={justSavedId === item.bookmark.id}
                          matchReasons={item.matchReasons}
                          isReanalyzing={reanalyzingIds.includes(item.bookmark.id)}
                          onToggleSelect={onToggleSelect}
                          onToggleFavorite={onToggleFavorite}
                          onToggleRead={onToggleRead}
                          onEdit={onEdit}
                          onOpenReader={onOpenCardReader}
                          onDelete={onDelete}
                          onReanalyze={onReanalyze}
                          onOpenExternal={onOpenExternal}
                          onCopyUrl={onCopyUrl}
                          onTagClick={onFilterTopicChange}
                        />
                      ))}
                    </div>

                    {displayedResults.length > visibleLimit && (
                      <div className="pt-2 text-center">
                        <button
                          type="button"
                          onClick={() => onShowMore()}
                          className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-5 py-2.5 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          Show more ({displayedResults.length - visibleLimit} remaining)
                        </button>
                      </div>
                    )}
                  </>
                )}
    </div>
  );
}
