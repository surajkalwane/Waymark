import { LayoutGrid, List } from 'lucide-react';
import { ALL_CONTENT_TYPES, CONTENT_TYPE_LABELS } from '../types/bookmark';
import type {
  ContentTypeCategory,
  NavSection,
  ParsedSearchIntent,
  SortOption,
  ViewMode,
} from '../types/bookmark';

export interface LibraryFilterControlsProps {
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
  onFilterTopicChange: (value: string) => void;
  onFilterTypeChange: (value: ContentTypeCategory | 'all') => void;
  onFilterDomainChange: (value: string) => void;
  onFilterDateRangeChange: (value: 'all' | '7d' | '30d' | '90d') => void;
  onFilterReadStatusChange: (value: 'all' | 'read' | 'unread') => void;
  onResetFilters: () => void;
  onSortChange: (value: SortOption) => void;
  onViewModeChange: (value: ViewMode) => void;
}

export function LibraryFilterControls({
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
  onFilterTopicChange,
  onFilterTypeChange,
  onFilterDomainChange,
  onFilterDateRangeChange,
  onFilterReadStatusChange,
  onResetFilters,
  onSortChange,
  onViewModeChange,
}: LibraryFilterControlsProps) {
  return (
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
  );
}
