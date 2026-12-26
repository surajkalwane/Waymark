import type { ComponentProps } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Bookmark, NavSection } from '../types/bookmark';
import { BookmarkCard } from './BookmarkCard';
import { EmptyLibraryState } from './EmptyLibraryState';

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

interface RecentlySavedSectionProps {
  bookmarkCount: number;
  recentlySaved: Bookmark[];
  selectedIds: string[];
  justSavedId: string | null;
  reanalyzingIds: string[];
  cardActions: DashboardCardActions;
  onNavigate: (section: NavSection) => void;
  onOpenReader: (bookmark: Bookmark) => void;
  onDashboardTagClick: (tag: string) => void;
}

export function RecentlySavedSection({
  bookmarkCount,
  recentlySaved,
  selectedIds,
  justSavedId,
  reanalyzingIds,
  cardActions,
  onNavigate,
  onOpenReader,
  onDashboardTagClick,
}: RecentlySavedSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
          Recently saved
        </h3>
        {bookmarkCount > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('all')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
          >
            View all {bookmarkCount}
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
          {recentlySaved.map((bookmark) => (
            <BookmarkCard
              key={bookmark.id}
              bookmark={bookmark}
              viewMode="grid"
              isSelected={selectedIds.includes(bookmark.id)}
              isJustSaved={justSavedId === bookmark.id}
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
      )}
    </section>
  );
}
