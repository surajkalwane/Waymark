import type { ComponentProps } from 'react';
import { ArrowRight, BookOpen, Check, X } from 'lucide-react';
import { BookmarkCard } from './BookmarkCard';
import { EmptyLibraryState } from './EmptyLibraryState';
import { LibraryAnswerCard } from './LibraryAnswerCard';
import { SaveLinkBar } from './SaveLinkBar';
import { SearchBar } from './SearchBar';
import type {
  Bookmark,
  LibraryAnswerState,
  NavSection,
  ParsedSearchIntent,
  SmartTopicGroup,
} from '../types/bookmark';

type SaveLinkBarProps = ComponentProps<typeof SaveLinkBar>;
type SearchBarProps = ComponentProps<typeof SearchBar>;
type BookmarkCardProps = ComponentProps<typeof BookmarkCard>;

type DashboardCardActions = Pick<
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
>;

interface DashboardStats {
  total: number;
  unread: number;
  favorites: number;
  topics: number;
}

interface DashboardTopicSummary {
  name: string;
  count: number;
}

interface ResurfacedBookmark {
  bookmark: Bookmark;
  reason: string;
}

interface DashboardViewData {
  stats: DashboardStats;
  activeIntent: ParsedSearchIntent | null;
  searchInput: string;
  libraryAnswer: LibraryAnswerState | null;
  bookmarksById: Map<string, Bookmark>;
  displayedResults: Array<{ bookmark: Bookmark; matchReasons?: string[] }>;
  visibleLimit: number;
  selectedIds: string[];
  justSavedId: string | null;
  reanalyzingIds: string[];
  resurfacedPicks: ResurfacedBookmark[];
  bookmarks: Bookmark[];
  recentlySaved: Bookmark[];
  topicSummaries: DashboardTopicSummary[];
  recentlyViewed: Bookmark[];
}

interface DashboardViewActions {
  onNavigate: (section: NavSection) => void;
  onClearSearch: () => void;
  onShowMore: () => void;
  onDismissResurface: (bookmarkId: string) => void;
  onDashboardTagClick: (tag: string) => void;
  onOpenReader: (bookmark: Bookmark) => void;
  cardActions: DashboardCardActions;
}

interface DashboardViewProps {
  userName: string;
  saveLinkBarProps: SaveLinkBarProps;
  searchBarProps: SearchBarProps;
  data: DashboardViewData;
  actions: DashboardViewActions;
}

export function DashboardView({
  userName,
  saveLinkBarProps,
  searchBarProps,
  data,
  actions,
}: DashboardViewProps) {
  const {
    stats,
    activeIntent,
    searchInput,
    libraryAnswer,
    bookmarksById,
    displayedResults,
    visibleLimit,
    selectedIds,
    justSavedId,
    reanalyzingIds,
    resurfacedPicks,
    bookmarks,
    recentlySaved,
    topicSummaries,
    recentlyViewed,
  } = data;
  const {
    onNavigate,
    onClearSearch,
    onShowMore,
    onDismissResurface,
    onDashboardTagClick,
    onOpenReader,
    cardActions,
  } = actions;

  return (

                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-[#11141A] dark:text-[#F2F4F8]">
                    {userName === 'Personal Library'
                      ? 'Welcome back'
                      : `Welcome back, ${userName}`}
                  </h2>
                  <p className="text-sm text-[#525C6B] dark:text-[#9DA5B4]">
                    Paste a link to summarize and tag it automatically, or describe something you remember to find it instantly.
                  </p>
                </div>

                {/* Primary Save URL + Natural-Language Search */}
                <div className="space-y-4">
                  <SaveLinkBar {...saveLinkBarProps} />

                  <SearchBar {...searchBarProps} />
                </div>

                {/* Quiet Library Summary Row (tabular numerals, single hairline divider) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#E5E8EE] dark:border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => onNavigate('all')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.total}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Total saved</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('reading-list')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.unread}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Unread links</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('favorites')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.favorites}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Favorites</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('topics')}
                    className="text-left group"
                  >
                    <p className="text-2xl font-semibold font-mono tabular-nums text-[#11141A] dark:text-[#F2F4F8] group-hover:text-[#2553D6] dark:group-hover:text-[#84A5FA] transition-colors">
                      {stats.topics}
                    </p>
                    <p className="text-xs text-[#6B7585] dark:text-[#768092] mt-0.5">Topics</p>
                  </button>
                </div>

                {/* Search Results mode on Dashboard */}
                {activeIntent || searchInput.trim() ? (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                        Search results
                      </h3>
                      <button
                        type="button"
                        onClick={onClearSearch}
                        className="text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                      >
                        Back to overview
                      </button>
                    </div>
                    {activeIntent && (
                      <LibraryAnswerCard
                        query={activeIntent.rawQuery}
                        answerState={libraryAnswer}
                        bookmarksById={bookmarksById}
                        onOpenBookmark={onOpenReader}
                      />
                    )}
                    {displayedResults.length === 0 ? (
                      <EmptyLibraryState
                        title="No matching links found"
                        description="Try removing a date or status phrase, searching with broader words, or saving a new link related to this topic."
                        actionLabel="Clear search"
                        onAction={onClearSearch}
                      />
                    ) : (
                      <>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {displayedResults.slice(0, visibleLimit).map((item) => (
                            <BookmarkCard
                              key={item.bookmark.id}
                              bookmark={item.bookmark}
                              viewMode="grid"
                              isSelected={selectedIds.includes(item.bookmark.id)}
                              isJustSaved={justSavedId === item.bookmark.id}
                              matchReasons={item.matchReasons}
                              isReanalyzing={reanalyzingIds.includes(item.bookmark.id)}
                              onToggleSelect={cardActions.onToggleSelect}
                              onToggleFavorite={cardActions.onToggleFavorite}
                              onToggleRead={cardActions.onToggleRead}
                              onEdit={cardActions.onEdit}
                              onOpenReader={onOpenReader}
                              onDelete={cardActions.onDelete}
                              onReanalyze={cardActions.onReanalyze}
                              onOpenExternal={cardActions.onOpenExternal}
                              onCopyUrl={cardActions.onCopyUrl}
                              onTagClick={onDashboardTagClick}
                            />
                          ))}
                        </div>
                        {displayedResults.length > visibleLimit && (
                          <div className="pt-2 text-center">
                            <button
                              type="button"
                              onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                              className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-5 py-2.5 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                            >
                              Show more ({displayedResults.length - visibleLimit} remaining)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </section>
                ) : (
                  <>
                    {/* Worth Revisiting & Unread Queue Nudge */}
                    {(resurfacedPicks.length > 0 || stats.unread > 0) && (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                            Worth revisiting
                          </h3>
                          {stats.unread > 0 && (
                            <button
                              type="button"
                              onClick={() => onNavigate('reading-list')}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline tabular-nums"
                            >
                              {stats.unread} unread in queue
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>

                        {resurfacedPicks.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {resurfacedPicks.map(({ bookmark: bm, reason }) => (
                              <div
                                key={`resurface-${bm.id}`}
                                className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-4 flex flex-col justify-between gap-3 hover:border-[#CFD5E0] dark:hover:border-white/[0.16] transition-colors"
                              >
                                <div className="space-y-1.5">
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="text-[11px] font-medium text-[#2553D6] dark:text-[#7398F8]">
                                      {reason}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => onDismissResurface(bm.id)}
                                      aria-label={`Dismiss ${bm.title} suggestion`}
                                      title="Dismiss suggestion"
                                      className="p-0.5 rounded text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                                    >
                                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => onOpenReader(bm)}
                                    className="text-left text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors line-clamp-2"
                                  >
                                    {bm.title}
                                  </button>

                                  <p className="text-xs text-[#6B7585] dark:text-[#768092] truncate">
                                    {bm.domain}
                                  </p>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E8EE] dark:border-white/[0.06]">
                                  <button
                                    type="button"
                                    onClick={() => onOpenReader(bm)}
                                    className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                                  >
                                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                                    Read now
                                  </button>
                                  {!bm.isRead && (
                                    <button
                                      type="button"
                                      onClick={() => cardActions.onToggleRead(bm.id)}
                                      className="btn-press inline-flex items-center gap-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                                    >
                                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                      Mark read
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-4 py-3 flex items-center justify-between gap-3">
                            <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4]">
                              You have {stats.unread} unread {stats.unread === 1 ? 'link' : 'links'} waiting in your Reading List.
                            </p>
                            <button
                              type="button"
                              onClick={() => onNavigate('reading-list')}
                              className="btn-press shrink-0 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                            >
                              Open Reading List
                            </button>
                          </div>
                        )}
                      </section>
                    )}

                    {/* Recently Saved */}
                    <section className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                          Recently saved
                        </h3>
                        {bookmarks.length > 0 && (
                          <button
                            type="button"
                            onClick={() => onNavigate('all')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                          >
                            View all {bookmarks.length}
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>

                      {recentlySaved.length === 0 ? (
                        <EmptyLibraryState
                          title="Your library is ready"
                          description="Paste any public URL in the box above and Waymark will fetch its title, preview image, summary, and topic tags automatically."
                          actionLabel="Focus URL input"
                          onAction={() => document.getElementById('save-url-input')?.focus()}
                        />
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                          {recentlySaved.map((bm) => (
                            <BookmarkCard
                              key={bm.id}
                              bookmark={bm}
                              viewMode="grid"
                              isSelected={selectedIds.includes(bm.id)}
                              isJustSaved={justSavedId === bm.id}
                              isReanalyzing={reanalyzingIds.includes(bm.id)}
                              onToggleSelect={cardActions.onToggleSelect}
                              onToggleFavorite={cardActions.onToggleFavorite}
                              onToggleRead={cardActions.onToggleRead}
                              onEdit={cardActions.onEdit}
                              onOpenReader={onOpenReader}
                              onDelete={cardActions.onDelete}
                              onReanalyze={cardActions.onReanalyze}
                              onOpenExternal={cardActions.onOpenExternal}
                              onCopyUrl={cardActions.onCopyUrl}
                              onTagClick={onDashboardTagClick}
                            />
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Auto-generated topic collections */}
                    {topicSummaries.length > 0 && (
                      <section className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                            Auto-organized topics
                          </h3>
                          <button
                            type="button"
                            onClick={() => onNavigate('topics')}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                          >
                            Explore all
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                          {topicSummaries.slice(0, 8).map((t) => (
                            <button
                              key={t.name}
                              type="button"
                              onClick={() => {
                                setActiveSmartGroupId(null);
                                setFilterTopic(t.name);
                                onNavigate('all');
                              }}
                              className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-4 py-3 text-left hover:border-[#CFD5E0] dark:hover:border-white/[0.18] transition-colors"
                            >
                              <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                                {t.name}
                              </span>
                              <span className="block mt-0.5 text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                                {t.count} {t.count === 1 ? 'link' : 'links'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </section>
                    )}

                    {/* Recently viewed */}
                    {recentlyViewed.length > 0 && (
                      <section className="space-y-3">
                        <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                          Recently opened
                        </h3>
                        <div className="space-y-2">
                          {recentlyViewed.map((bm) => (
                            <BookmarkCard
                              key={`viewed-${bm.id}`}
                              bookmark={bm}
                              viewMode="list"
                              isSelected={selectedIds.includes(bm.id)}
                              isReanalyzing={reanalyzingIds.includes(bm.id)}
                              onToggleSelect={cardActions.onToggleSelect}
                              onToggleFavorite={cardActions.onToggleFavorite}
                              onToggleRead={cardActions.onToggleRead}
                              onEdit={cardActions.onEdit}
                              onOpenReader={onOpenReader}
                              onDelete={cardActions.onDelete}
                              onReanalyze={cardActions.onReanalyze}
                              onOpenExternal={cardActions.onOpenExternal}
                              onCopyUrl={cardActions.onCopyUrl}
                              onTagClick={onDashboardTagClick}
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </>
                )}
              
  );
}
