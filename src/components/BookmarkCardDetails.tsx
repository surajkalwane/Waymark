import { CheckCheck, Globe, Loader2 } from 'lucide-react';
import type { Bookmark } from '../types/bookmark';
import { BookmarkCardActionMenu } from './BookmarkCardActionMenu';
import { CONTENT_TYPE_LABELS } from '../types/bookmark';

interface BookmarkCardDetailsProps {
  bookmark: Bookmark;
  savedLabel: string;
  faviconFailed: boolean;
  onFaviconError: () => void;
  summaryText: string | null | undefined;
  needsAiWarning: boolean | string;
  highlightCount: number;
  isBrokenLink: boolean;
  matchReasons?: string[];
  safeHref: string;
  isReanalyzing: boolean;
  onOpenReader?: (bookmark: Bookmark) => void;
  onEdit: (bookmark: Bookmark) => void;
  onTagClick: (tag: string) => void;
  onToggleRead: (id: string) => void;
  onOpenExternal: (bookmark: Bookmark) => void;
  onReanalyze: (bookmark: Bookmark) => void;
  onCopyUrl: (url: string) => void;
  onDelete: (bookmark: Bookmark) => void;
}

export function BookmarkCardDetails({
  bookmark,
  savedLabel,
  faviconFailed,
  onFaviconError,
  summaryText,
  needsAiWarning,
  highlightCount,
  isBrokenLink,
  matchReasons,
  safeHref,
  isReanalyzing,
  onOpenReader,
  onEdit,
  onTagClick,
  onToggleRead,
  onOpenExternal,
  onReanalyze,
  onCopyUrl,
  onDelete,
}: BookmarkCardDetailsProps) {
  return (

      <div className="flex flex-col flex-1 p-4">
        {/* Clean unboxed metadata row */}
        <div className="flex items-center gap-1.5 text-xs text-[#6B7585] dark:text-[#768092] min-w-0">
          {bookmark.favicon && !faviconFailed ? (
            <img
              src={bookmark.favicon}
              alt=""
              referrerPolicy="no-referrer"
              onError={onFaviconError}
              className="w-3.5 h-3.5 rounded-sm shrink-0"
            />
          ) : (
            <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate font-mono">{bookmark.domain}</span>
          <span aria-hidden="true">·</span>
          <span className="whitespace-nowrap">{CONTENT_TYPE_LABELS[bookmark.contentType]}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums whitespace-nowrap">{savedLabel}</span>
        </div>

        {/* Title */}
        <button
          type="button"
          onClick={() => (onOpenReader ? onOpenReader(bookmark) : onEdit(bookmark))}
          className="mt-2 text-left text-[15px] font-semibold leading-snug text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors line-clamp-2"
        >
          {bookmark.title}
        </button>

        {/* Summary */}
        {bookmark.analysisStatus === 'analyzing' ? (
          <div className="mt-2.5 space-y-2" role="status" aria-live="polite">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#84A5FA]">
              <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
              <span>Summarizing &amp; tagging in background...</span>
            </div>
            <div className="h-2.5 w-full rounded shimmer" />
            <div className="h-2.5 w-4/5 rounded shimmer" />
          </div>
        ) : summaryText ? (
          <p className="mt-2 text-[13px] leading-relaxed text-[#525C6B] dark:text-[#9DA5B4] line-clamp-3">
            {summaryText}
          </p>
        ) : (
          <p className="mt-2 text-[13px] leading-relaxed text-[#6B7585] dark:text-[#768092] italic">
            {needsAiWarning
              ? bookmark.analysisWarning || bookmark.extractionMessage || 'No summary generated yet. Open details to add notes or retry analysis.'
              : 'No summary available yet.'}
          </p>
        )}

        {/* Search match explanation */}
        {matchReasons && matchReasons.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-[#E5E8EE] dark:border-white/[0.06] text-xs text-[#2553D6] dark:text-[#84A5FA] leading-relaxed">
            <span className="font-medium">Why it matched:</span> {matchReasons.join(' · ')}
          </div>
        )}

        {/* Topics metadata (clean clickable text links, no pill boxes) */}
        {bookmark.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#6B7585] dark:text-[#828C9E]">
            {bookmark.tags.slice(0, 4).map((tag, idx) => (
              <span key={tag} className="inline-flex items-center gap-2.5">
                {idx > 0 && <span aria-hidden="true" className="opacity-40">/</span>}
                <button
                  type="button"
                  onClick={() => onTagClick(tag)}
                  className="hover:text-[#2553D6] dark:hover:text-[#84A5FA] transition-colors whitespace-nowrap"
                >
                  {tag}
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Card footer actions */}
        <div className="mt-auto pt-4">
          <div className="pt-3.5 flex items-center justify-between gap-2 border-t border-[#E5E8EE] dark:border-white/[0.06]">
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onToggleRead(bookmark.id)}
                aria-label={bookmark.isRead ? `Mark ${bookmark.title} as unread` : `Mark ${bookmark.title} as read`}
                className={`btn-press inline-flex items-center gap-1.5 font-medium whitespace-nowrap ${
                  bookmark.isRead
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-[#525C6B] dark:text-[#9DA5B4] hover:text-[#11141A] dark:hover:text-[#F2F4F8]'
                }`}
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                {bookmark.isRead ? 'Read' : 'Mark read'}
              </button>
              {highlightCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-[#6B7585]/40">·</span>
                  <span className="text-[#6B7585] dark:text-[#768092] tabular-nums">
                    {highlightCount} {highlightCount === 1 ? 'hl' : 'hls'}
                  </span>
                </>
              )}
              {isBrokenLink ? (
                <>
                  <span aria-hidden="true" className="text-[#6B7585]/40">·</span>
                  <span className="font-medium text-rose-600 dark:text-rose-400">
                    Broken{bookmark.linkHealth?.statusCode ? ` (${bookmark.linkHealth.statusCode})` : ''}
                  </span>
                </>
              ) : bookmark.pendingOfflineSync ? (
                <>
                  <span aria-hidden="true" className="text-[#6B7585]/40">·</span>
                  <span className="font-medium text-amber-600 dark:text-amber-400">
                    {bookmark.analysisStatus === 'analyzing' ? 'Syncing...' : 'Queued offline'}
                  </span>
                </>
              ) : (
                bookmark.analysisSource === 'starter' && (
                  <>
                    <span aria-hidden="true" className="text-[#6B7585]/40">·</span>
                    <span className="text-[#6B7585] dark:text-[#768092]">Sample</span>
                  </>
                )
              )}
            </div>

            <div className="flex items-center shrink-0">
              <BookmarkCardActionMenu
                bookmark={bookmark}
                safeHref={safeHref}
                isReanalyzing={isReanalyzing}
                onOpenExternal={onOpenExternal}
                onOpenReader={onOpenReader}
                onEdit={onEdit}
                onReanalyze={onReanalyze}
                onCopyUrl={onCopyUrl}
                onDelete={onDelete}
              />
            </div>
          </div>
        </div>
      </div>
  );
}
