import {
  CheckCheck,
  LayoutGrid,
  List,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { ALL_CONTENT_TYPES, CONTENT_TYPE_LABELS } from '../types/bookmark';
import type {
  ContentTypeCategory,
  NavSection,
  ParsedSearchIntent,
  SortOption,
  ViewMode,
} from '../types/bookmark';

interface LibraryToolbarProps {
  activeNav: NavSection;
  allTopics: string[];
  allDomains: string[];
  activeIntent: ParsedSearchIntent | null;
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
  visibleBookmarkIds: string[];
  aiConfigured: boolean;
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
}

export function LibraryToolbar({
  activeNav,
  allTopics,
  allDomains,
  activeIntent,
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
  visibleBookmarkIds,
  aiConfigured,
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
}: LibraryToolbarProps) {
  return (
    <>

                <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-end gap-3">
                    <div>
                      <label htmlFor="flt-topic" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Topic
                      </label>
                      <select
                        id="flt-topic"
                        value={filterTopic}
                        onChange={(e) => onFilterTopicChange(e.target.value)}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="all">All topics</option>
                        {allTopics.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="flt-type" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Type
                      </label>
                      <select
                        id="flt-type"
                        value={filterType}
                        onChange={(e) => onFilterTypeChange(e.target.value as ContentTypeCategory | 'all')}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="all">All types</option>
                        {ALL_CONTENT_TYPES.map((ct) => (
                          <option key={ct} value={ct}>
                            {CONTENT_TYPE_LABELS[ct]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="flt-domain" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Domain
                      </label>
                      <select
                        id="flt-domain"
                        value={filterDomain}
                        onChange={(e) => onFilterDomainChange(e.target.value)}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8] max-w-[160px]"
                      >
                        <option value="all">All sites</option>
                        {allDomains.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="flt-date" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Date saved
                      </label>
                      <select
                        id="flt-date"
                        value={filterDateRange}
                        onChange={(e) => onFilterDateRangeChange(e.target.value as 'all' | '7d' | '30d' | '90d')}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="all">Any time</option>
                        <option value="7d">Past 7 days</option>
                        <option value="30d">Past 30 days</option>
                        <option value="90d">Past 90 days</option>
                      </select>
                    </div>

                    {activeNav === 'all' && (
                      <div>
                        <label htmlFor="flt-status" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                          Status
                        </label>
                        <select
                          id="flt-status"
                          value={filterReadStatus}
                          onChange={(e) => onFilterReadStatusChange(e.target.value as 'all' | 'read' | 'unread')}
                          className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                        >
                          <option value="all">All</option>
                          <option value="unread">Unread</option>
                          <option value="read">Read</option>
                        </select>
                      </div>
                    )}

                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={onResetFilters}
                        className="btn-press pb-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>

                  <div className="flex items-end gap-2.5">
                    <div>
                      <label htmlFor="flt-sort" className="block text-[11px] font-medium text-[#6B7585] dark:text-[#768092] mb-1">
                        Sort by
                      </label>
                      <select
                        id="flt-sort"
                        value={sortBy}
                        onChange={(e) => onSortChange(e.target.value as SortOption)}
                        className="rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                      >
                        <option value="newest">Newest</option>
                        <option value="oldest">Oldest</option>
                        <option value="title">Title A–Z</option>
                        {activeIntent && <option value="relevance">Relevance</option>}
                      </select>
                    </div>

                    <div
                      className="inline-flex p-0.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F1F3F7] dark:bg-[#12151C]"
                      role="group"
                      aria-label="View layout"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onViewModeChange('grid');
                        }}
                        aria-label="Grid view"
                        aria-pressed={viewMode === 'grid'}
                        className={`p-1.5 rounded-md transition-colors ${
                          viewMode === 'grid'
                            ? 'bg-white dark:bg-[#1E2330] text-[#11141A] dark:text-white shadow-sm'
                            : 'text-[#6B7585] dark:text-[#768092]'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onViewModeChange('list');
                        }}
                        aria-label="List view"
                        aria-pressed={viewMode === 'list'}
                        className={`p-1.5 rounded-md transition-colors ${
                          viewMode === 'list'
                            ? 'bg-white dark:bg-[#1E2330] text-[#11141A] dark:text-white shadow-sm'
                            : 'text-[#6B7585] dark:text-[#768092]'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {selectedIds.length > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#2553D6]/35 dark:border-[#4F7DF3]/40 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.1] px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[#11141A] dark:text-[#F2F4F8] tabular-nums">
                        {selectedIds.length} selected
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectVisible(visibleBookmarkIds)}
                        className="text-[#2553D6] dark:text-[#84A5FA] hover:underline"
                      >
                        Select visible ({visibleBookmarkIds.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => onClearSelection()}
                        className="text-[#525C6B] dark:text-[#9DA5B4] hover:underline"
                      >
                        Clear
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {selectedIds.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            onSynthesizeSelected();
                          }}
                          disabled={!aiConfigured}
                          title={
                            aiConfigured
                              ? 'Compare and synthesize selected links into a brief'
                              : 'Requires server AI configuration'
                          }
                          className="btn-press inline-flex items-center gap-1 rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] text-white px-2.5 py-1.5 font-medium disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          Synthesize brief
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onBulkMarkRead(true)}
                        className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2.5 py-1.5 font-medium"
                      >
                        <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        Mark read
                      </button>
                      <button
                        type="button"
                        onClick={() => onBulkMarkRead(false)}
                        className="btn-press rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2.5 py-1.5 font-medium"
                      >
                        Mark unread
                      </button>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          onBulkAddTag();
                        }}
                        className="inline-flex items-center gap-1"
                      >
                        <input
                          type="text"
                          aria-label="Tag to apply to selected bookmarks"
                          value={bulkTagInput}
                          onChange={(e) => onBulkTagInputChange(e.target.value)}
                          placeholder="Add tag..."
                          className="w-28 rounded-lg border border-[#E5E8EE] dark:border-white/15 bg-white dark:bg-[#171B24] px-2 py-1 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={!bulkTagInput.trim()}
                          className="btn-press inline-flex items-center gap-1 rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] text-white px-2.5 py-1.5 font-medium disabled:opacity-50"
                        >
                          <Tag className="w-3 h-3" aria-hidden="true" />
                          Apply
                        </button>
                      </form>

                      <button
                        type="button"
                        onClick={onRequestBulkDelete}
                        className="btn-press inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}

    </>
  );
}
