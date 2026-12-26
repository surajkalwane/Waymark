import { useCallback, useState } from 'react';
import type { ContentTypeCategory, SortOption, ViewMode } from '../types/bookmark';

interface UseLibraryFilterStateOptions {
  defaultViewMode: ViewMode;
  defaultSort: SortOption;
  pageSize: number;
}

export function useLibraryFilterState({
  defaultViewMode,
  defaultSort,
  pageSize,
}: UseLibraryFilterStateOptions) {
  const [viewMode, setViewMode] = useState<ViewMode>(defaultViewMode);
  const [sortBy, setSortBy] = useState<SortOption>(defaultSort);
  const [filterTopic, setFilterTopic] = useState('all');
  const [filterType, setFilterType] = useState<ContentTypeCategory | 'all'>('all');
  const [filterDomain, setFilterDomain] = useState('all');
  const [filterReadStatus, setFilterReadStatus] = useState<'all' | 'read' | 'unread'>('all');
  const [filterDateRange, setFilterDateRange] = useState<'all' | '7d' | '30d' | '90d'>('all');
  const [activeSmartGroupId, setActiveSmartGroupId] = useState<string | null>(null);
  const [visibleLimit, setVisibleLimit] = useState(pageSize);

  const hasActiveFilters =
    activeSmartGroupId !== null ||
    filterTopic !== 'all' ||
    filterType !== 'all' ||
    filterDomain !== 'all' ||
    filterReadStatus !== 'all' ||
    filterDateRange !== 'all';

  const resetFilters = useCallback(() => {
    setActiveSmartGroupId(null);
    setFilterTopic('all');
    setFilterType('all');
    setFilterDomain('all');
    setFilterReadStatus('all');
    setFilterDateRange('all');
  }, []);

  return {
    viewMode,
    setViewMode,
    sortBy,
    setSortBy,
    filterTopic,
    setFilterTopic,
    filterType,
    setFilterType,
    filterDomain,
    setFilterDomain,
    filterReadStatus,
    setFilterReadStatus,
    filterDateRange,
    setFilterDateRange,
    activeSmartGroupId,
    setActiveSmartGroupId,
    visibleLimit,
    setVisibleLimit,
    hasActiveFilters,
    resetFilters,
  };
}
