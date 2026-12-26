import {
  Check,
  CheckCheck,
  Globe,
  Heart,
  Loader2,
} from 'lucide-react';
import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
} from '../types/bookmark';
import { BookmarkCardActionMenu } from './BookmarkCardActionMenu';
import { BookmarkCardThumbnail } from './BookmarkCardThumbnail';

interface BookmarkCardListItemProps {
  bookmark: Bookmark;
  isSelected: boolean;
  isJustSaved: boolean;
  savedLabel: string;
  TypeIcon: typeof Globe;
  faviconFailed: boolean;
  summaryText?: string | null;
  matchReasons?: string[];
  isReanalyzing: boolean;
  safeHref: string;
  heartPulseKey: number;
  onToggleSelect: (id: string) => void;
  onToggleRead: (id: string) => void;
  onEdit: (bookmark: Bookmark) => void;
  onOpenReader?: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
  onReanalyze: (bookmark: Bookmark) => void;
  onOpenExternal: (bookmark: Bookmark) => void;
  onCopyUrl: (url: string) => void;
  onFavorite: () => void;
  onFaviconError: () => void;
}

export function BookmarkCardListItem({
  bookmark,
  isSelected,
  isJustSaved,
  savedLabel,
  TypeIcon,
  faviconFailed,
  summaryText,
  matchReasons,
  isReanalyzing,
  safeHref,
  heartPulseKey,
  onToggleSelect,
  onToggleRead,
  onEdit,
  onOpenReader,
  onDelete,
  onReanalyze,
  onOpenExternal,
  onCopyUrl,
  onFavorite,
  onFaviconError,
}: BookmarkCardListItemProps) {
  const highlightCount = bookmark.highlights?.length || 0;
  const isBrokenLink = bookmark.linkHealth?.status === 'broken';

  return (
      <article
    className={`card-arrive group relative flex flex-col sm:flex-row sm:items-center gap-3.5 rounded-xl border px-4 py-3.5 transition-colors bg-white dark:bg-[#12151C] ${
      isSelected
        ? 'border-[#2553D6] dark:border-[#4F7DF3] ring-1 ring-[#2553D6]/30 dark:ring-[#4F7DF3]/35 bg-[#2553D6]/[0.03] dark:bg-[#4F7DF3]/[0.06]'
        : 'border-[#E5E8EE] dark:border-white/[0.08] hover:border-[#CFD5E0] dark:hover:border-white/[0.16]'
    } ${isJustSaved ? 'card-just-saved' : ''}`}
      >
    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
      <button
        type="button"
        onClick={() => onToggleSelect(bookmark.id)}
        aria-label={isSelected ? `Deselect ${bookmark.title}` : `Select ${bookmark.title}`}
        aria-pressed={isSelected}
        className={`btn-press mt-0.5 sm:mt-0 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
          isSelected
            ? 'bg-[#2553D6] dark:bg-[#4F7DF3] border-[#2553D6] dark:border-[#4F7DF3] text-white'
            : 'border-[#CFD5E0] dark:border-white/20 hover:border-[#2553D6] dark:hover:border-[#4F7DF3] text-transparent'
        }`}
      >
        <Check className="w-3.5 h-3.5" aria-hidden="true" />
      </button>

      <div className="w-16 h-11 rounded-lg overflow-hidden shrink-0 border border-[#E5E8EE] dark:border-white/[0.08] hidden sm:block">
        <BookmarkCardThumbnail
          bookmark={bookmark}
          fallbackIcon={TypeIcon}
          imageClassName="w-full h-full object-cover"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 text-xs text-[#6B7585] dark:text-[#768092] flex-wrap">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            {bookmark.favicon && !faviconFailed ? (
              <img
                src={bookmark.favicon}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => onFaviconError()}
                className="w-3.5 h-3.5 rounded-sm shrink-0"
              />
            ) : (
              <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span className="truncate font-mono">{bookmark.domain}</span>
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <TypeIcon className="w-3 h-3" aria-hidden="true" />
            {CONTENT_TYPE_LABELS[bookmark.contentType]}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums whitespace-nowrap">{savedLabel}</span>
          {bookmark.analysisSource === 'starter' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">Sample</span>
            </>
          )}
          {!bookmark.isRead && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#2553D6] dark:text-[#7398F8] whitespace-nowrap">
                Unread
              </span>
            </>
          )}
          {highlightCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap tabular-nums">
                {highlightCount} {highlightCount === 1 ? 'highlight' : 'highlights'}
              </span>
            </>
          )}
          {isBrokenLink && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-rose-600 dark:text-rose-400 whitespace-nowrap">
                Broken link{bookmark.linkHealth?.statusCode ? ` (${bookmark.linkHealth.statusCode})` : ''}
              </span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => (onOpenReader ? onOpenReader(bookmark) : onEdit(bookmark))}
          className="mt-1 text-left text-[15px] font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors truncate block max-w-full"
        >
          {bookmark.title}
        </button>

        {bookmark.analysisStatus === 'analyzing' ? (
          <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[#2553D6] dark:text-[#84A5FA]">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            Generating summary and tags in background...
          </p>
        ) : (
          summaryText && (
            <p className="mt-0.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] line-clamp-1">
              {summaryText}
            </p>
          )
        )}

        {matchReasons && matchReasons.length > 0 && (
          <p className="mt-1 text-xs text-[#2553D6] dark:text-[#84A5FA]">
            Matched: {matchReasons.join(' · ')}
          </p>
        )}
      </div>
    </div>

    <div className="flex items-center gap-1 self-end sm:self-center shrink-0">
      <button
        type="button"
        onClick={onFavorite}
        aria-label={bookmark.isFavorite ? `Remove ${bookmark.title} from favorites` : `Add ${bookmark.title} to favorites`}
        aria-pressed={bookmark.isFavorite}
        className={`btn-press p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 ${
          bookmark.isFavorite
            ? 'text-rose-500'
            : 'text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8]'
        }`}
      >
        <Heart
          key={heartPulseKey}
          className={`w-4 h-4 ${bookmark.isFavorite ? 'fill-current heart-fill-anim' : ''}`}
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        onClick={() => onToggleRead(bookmark.id)}
        aria-label={bookmark.isRead ? `Mark ${bookmark.title} as unread` : `Mark ${bookmark.title} as read`}
        title={bookmark.isRead ? 'Mark as unread' : 'Mark as read'}
        className={`btn-press p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 ${
          bookmark.isRead
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8]'
        }`}
      >
        <CheckCheck className="w-4 h-4" aria-hidden="true" />
      </button>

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
      </article>
  );
}
