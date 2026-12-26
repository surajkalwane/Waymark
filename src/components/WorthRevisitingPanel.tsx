import { ArrowRight, BookOpen, Check, X } from 'lucide-react';
import type { Bookmark, NavSection } from '../types/bookmark';

export interface ResurfacedPick {
  bookmark: Bookmark;
  reason: string;
}

interface WorthRevisitingPanelProps {
  resurfacedPicks: ResurfacedPick[];
  unreadCount: number;
  onNavigate: (section: NavSection) => void;
  onDismissResurface: (bookmarkId: string) => void;
  onOpenReader: (bookmark: Bookmark) => void;
  onToggleRead: (bookmarkId: string) => void;
}

export function WorthRevisitingPanel({
  resurfacedPicks,
  unreadCount,
  onNavigate,
  onDismissResurface,
  onOpenReader,
  onToggleRead,
}: WorthRevisitingPanelProps) {
  if (resurfacedPicks.length === 0 && unreadCount === 0) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
          Worth revisiting
        </h3>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={() => onNavigate('reading-list')}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline tabular-nums"
          >
            {unreadCount} unread in queue
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {resurfacedPicks.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {resurfacedPicks.map(({ bookmark, reason }) => (
            <div
              key={`resurface-${bookmark.id}`}
              className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-4 flex flex-col justify-between gap-3 hover:border-[#CFD5E0] dark:hover:border-white/[0.16] transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-[11px] font-medium text-[#2553D6] dark:text-[#7398F8]">
                    {reason}
                  </p>
                  <button
                    type="button"
                    onClick={() => onDismissResurface(bookmark.id)}
                    aria-label={`Dismiss ${bookmark.title} suggestion`}
                    title="Dismiss suggestion"
                    className="p-0.5 rounded text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenReader(bookmark)}
                  className="text-left text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors line-clamp-2"
                >
                  {bookmark.title}
                </button>

                <p className="text-xs text-[#6B7585] dark:text-[#768092] truncate">
                  {bookmark.domain}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5E8EE] dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => onOpenReader(bookmark)}
                  className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  Read now
                </button>
                {!bookmark.isRead && (
                  <button
                    type="button"
                    onClick={() => onToggleRead(bookmark.id)}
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
            You have {unreadCount} unread {unreadCount === 1 ? 'link' : 'links'} waiting in your Reading List.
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
  );
}
