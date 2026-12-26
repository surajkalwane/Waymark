import { ArrowRight } from 'lucide-react';
import type { ComponentProps } from 'react';
import type { Bookmark, NavSection } from '../types/bookmark';
import { BookmarkCard } from './BookmarkCard';

export interface DashboardTopicSummary {
  name: string;
  count: number;
}

type DashboardCardActions = Pick<
  ComponentProps<typeof BookmarkCard>,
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

interface DashboardDiscoverySectionsProps {
  topicSummaries: DashboardTopicSummary[];
  recentlyViewed: Bookmark[];
  selectedIds: string[];
  reanalyzingIds: string[];
  cardActions: DashboardCardActions;
  onNavigate: (section: NavSection) => void;
  onDashboardTagClick: (tag: string) => void;
  onOpenReader: (bookmark: Bookmark) => void;
}

export function DashboardDiscoverySections({
  topicSummaries,
  recentlyViewed,
  selectedIds,
  reanalyzingIds,
  cardActions,
  onNavigate,
  onDashboardTagClick,
  onOpenReader,
}: DashboardDiscoverySectionsProps) {
  return (
    <>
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
            {topicSummaries.slice(0, 8).map((topic) => (
              <button
                key={topic.name}
                type="button"
                onClick={() => onDashboardTagClick(topic.name)}
                className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-4 py-3 text-left hover:border-[#CFD5E0] dark:hover:border-white/[0.18] transition-colors"
              >
                <span className="block text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                  {topic.name}
                </span>
                <span className="block mt-0.5 text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                  {topic.count} {topic.count === 1 ? 'link' : 'links'}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {recentlyViewed.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Recently opened
          </h3>
          <div className="space-y-2">
            {recentlyViewed.map((bookmark) => (
              <BookmarkCard
                key={`viewed-${bookmark.id}`}
                bookmark={bookmark}
                viewMode="list"
                isSelected={selectedIds.includes(bookmark.id)}
                isReanalyzing={reanalyzingIds.includes(bookmark.id)}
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
  );
}
