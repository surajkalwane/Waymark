import {
  BookOpen,
  Check,
  CheckCheck,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  Loader2,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Trash2,
  Video,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type ContentTypeCategory,
  type ViewMode,
} from '../types/bookmark';
import { formatRelativeDate, isSafeHttpHref } from '../utils/urlUtils';

interface BookmarkCardProps {
  bookmark: Bookmark;
  viewMode: ViewMode;
  isSelected: boolean;
  isJustSaved?: boolean;
  matchReasons?: string[];
  onToggleSelect: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onToggleRead: (id: string) => void;
  onEdit: (bookmark: Bookmark) => void;
  onOpenReader?: (bookmark: Bookmark) => void;
  onDelete: (bookmark: Bookmark) => void;
  onReanalyze: (bookmark: Bookmark) => void;
  onTagClick: (tag: string) => void;
  onOpenExternal: (bookmark: Bookmark) => void;
  onCopyUrl: (url: string) => void;
  isReanalyzing?: boolean;
}

const TYPE_ICONS: Record<ContentTypeCategory, typeof Globe> = {
  article: FileText,
  video: Video,
  documentation: BookOpen,
  tool: Wrench,
  social: MessageSquare,
  website: Globe,
};

function ThumbnailFallback({ bookmark }: { bookmark: Bookmark }) {
  const Icon = TYPE_ICONS[bookmark.contentType] || Globe;
  return (
    <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-[#EEF1F6] dark:bg-[#171B24] text-[#6B7585] dark:text-[#768092] px-4 text-center">
      <Icon className="w-5 h-5 opacity-70" aria-hidden="true" />
      <span className="text-xs font-mono truncate max-w-full">{bookmark.domain}</span>
    </div>
  );
}

export function BookmarkCard({
  bookmark,
  viewMode,
  isSelected,
  isJustSaved = false,
  matchReasons,
  onToggleSelect,
  onToggleFavorite,
  onToggleRead,
  onEdit,
  onOpenReader,
  onDelete,
  onReanalyze,
  onTagClick,
  onOpenExternal,
  onCopyUrl,
  isReanalyzing = false,
}: BookmarkCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [faviconFailed, setFaviconFailed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [heartPulseKey, setHeartPulseKey] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [bookmark.thumbnail]);

  useEffect(() => {
    setFaviconFailed(false);
  }, [bookmark.favicon]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const safeHref = isSafeHttpHref(bookmark.url) ? bookmark.url : '#';
  const TypeIcon = TYPE_ICONS[bookmark.contentType] || Globe;
  const savedLabel = formatRelativeDate(bookmark.createdAt);

  const handleFavorite = () => {
    if (!bookmark.isFavorite) {
      setHeartPulseKey((k) => k + 1);
    }
    onToggleFavorite(bookmark.id);
  };

  const summaryText = bookmark.summary || bookmark.description;
  const needsAiWarning = !bookmark.summary && (bookmark.analysisWarning || bookmark.extractionStatus !== 'ok');
  const highlightCount = bookmark.highlights?.length || 0;
  const isBrokenLink = bookmark.linkHealth?.status === 'broken';

  if (viewMode === 'list') {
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
            {bookmark.thumbnail && !imgFailed ? (
              <img
                src={bookmark.thumbnail}
                alt={bookmark.title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <ThumbnailFallback bookmark={bookmark} />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-[#6B7585] dark:text-[#768092] flex-wrap">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                {bookmark.favicon && !faviconFailed ? (
                  <img
                    src={bookmark.favicon}
                    alt=""
                    referrerPolicy="no-referrer"
                    onError={() => setFaviconFailed(true)}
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
            onClick={handleFavorite}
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

          {onOpenReader && (
            <button
              type="button"
              onClick={() => onOpenReader(bookmark)}
              aria-label={`Read ${bookmark.title} in reader view`}
              title="Open reader view"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#2553D6] dark:hover:text-[#84A5FA] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <a
            href={safeHref}
            target={safeHref === '#' ? undefined : '_blank'}
            rel={safeHref === '#' ? undefined : 'noopener noreferrer'}
            onClick={(e) => {
              if (safeHref === '#') {
                e.preventDefault();
                return;
              }
              onOpenExternal(bookmark);
            }}
            aria-label={`Open ${bookmark.title} in new tab`}
            title="Open original link"
            className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>

          <ActionMenu
            menuRef={menuRef}
            open={menuOpen}
            onToggle={() => setMenuOpen((o) => !o)}
            bookmark={bookmark}
            isReanalyzing={isReanalyzing}
            onOpenReader={
              onOpenReader
                ? () => {
                    setMenuOpen(false);
                    onOpenReader(bookmark);
                  }
                : undefined
            }
            onEdit={() => {
              setMenuOpen(false);
              onEdit(bookmark);
            }}
            onReanalyze={() => {
              setMenuOpen(false);
              onReanalyze(bookmark);
            }}
            onCopyUrl={() => {
              setMenuOpen(false);
              onCopyUrl(bookmark.url);
            }}
            onDelete={() => {
              setMenuOpen(false);
              onDelete(bookmark);
            }}
          />
        </div>
      </article>
    );
  }

  return (
    <article
      className={`card-arrive group flex flex-col rounded-2xl border overflow-hidden transition-colors bg-white dark:bg-[#12151C] ${
        isSelected
          ? 'border-[#2553D6] dark:border-[#4F7DF3] ring-1 ring-[#2553D6]/30 dark:ring-[#4F7DF3]/35'
          : 'border-[#E5E8EE] dark:border-white/[0.08] hover:border-[#CFD5E0] dark:hover:border-white/[0.16]'
      } ${isJustSaved ? 'card-just-saved' : ''}`}
    >
      {/* Preview image */}
      <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[#E5E8EE] dark:border-white/[0.06] bg-[#EEF1F6] dark:bg-[#171B24]">
        {bookmark.thumbnail && !imgFailed ? (
          <img
            src={bookmark.thumbnail}
            alt={bookmark.title}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <ThumbnailFallback bookmark={bookmark} />
        )}

        {/* Selection checkbox overlay */}
        <button
          type="button"
          onClick={() => onToggleSelect(bookmark.id)}
          aria-label={isSelected ? `Deselect ${bookmark.title}` : `Select ${bookmark.title}`}
          aria-pressed={isSelected}
          className={`btn-press absolute top-3 left-3 w-6 h-6 rounded-md border flex items-center justify-center transition-opacity ${
            isSelected
              ? 'opacity-100 bg-[#2553D6] dark:bg-[#4F7DF3] border-[#2553D6] dark:border-[#4F7DF3] text-white shadow-sm'
              : 'opacity-0 group-hover:opacity-100 focus:opacity-100 bg-black/55 border-white/40 text-transparent hover:border-white'
          }`}
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {/* Favorite quick button */}
        <button
          type="button"
          onClick={handleFavorite}
          aria-label={bookmark.isFavorite ? `Remove ${bookmark.title} from favorites` : `Add ${bookmark.title} to favorites`}
          aria-pressed={bookmark.isFavorite}
          className={`btn-press absolute top-3 right-3 p-1.5 rounded-lg backdrop-blur-sm transition-colors ${
            bookmark.isFavorite
              ? 'bg-black/65 text-rose-400'
              : 'bg-black/45 text-white/85 hover:bg-black/65 hover:text-white'
          }`}
        >
          <Heart
            key={heartPulseKey}
            className={`w-4 h-4 ${bookmark.isFavorite ? 'fill-current heart-fill-anim' : ''}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Card body */}
      <div className="flex flex-col flex-1 p-4">
        {/* Clean unboxed metadata row */}
        <div className="flex items-center gap-1.5 text-xs text-[#6B7585] dark:text-[#768092] min-w-0">
          {bookmark.favicon && !faviconFailed ? (
            <img
              src={bookmark.favicon}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setFaviconFailed(true)}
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

            <div className="flex items-center gap-0.5 shrink-0">
              {onOpenReader && (
                <button
                  type="button"
                  onClick={() => onOpenReader(bookmark)}
                  aria-label={`Read ${bookmark.title} in reader view`}
                  title="Reader view & highlights"
                  className="btn-press p-1.5 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#2553D6] dark:hover:text-[#84A5FA] hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => onEdit(bookmark)}
                aria-label={`Edit ${bookmark.title}`}
                title="Edit details & notes"
                className="btn-press p-1.5 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <a
                href={safeHref}
                target={safeHref === '#' ? undefined : '_blank'}
                rel={safeHref === '#' ? undefined : 'noopener noreferrer'}
                onClick={(e) => {
                  if (safeHref === '#') {
                    e.preventDefault();
                    return;
                  }
                  onOpenExternal(bookmark);
                }}
                aria-label={`Open ${bookmark.title} in new tab`}
                title="Open original link"
                className="btn-press p-1.5 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            <ActionMenu
              menuRef={menuRef}
              open={menuOpen}
              onToggle={() => setMenuOpen((o) => !o)}
              bookmark={bookmark}
              isReanalyzing={isReanalyzing}
              onOpenReader={
                onOpenReader
                  ? () => {
                      setMenuOpen(false);
                      onOpenReader(bookmark);
                    }
                  : undefined
              }
              onEdit={() => {
                setMenuOpen(false);
                onEdit(bookmark);
              }}
              onReanalyze={() => {
                setMenuOpen(false);
                onReanalyze(bookmark);
              }}
              onCopyUrl={() => {
                setMenuOpen(false);
                onCopyUrl(bookmark.url);
              }}
              onDelete={() => {
                setMenuOpen(false);
                onDelete(bookmark);
              }}
            />
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function ActionMenu({
  menuRef,
  open,
  onToggle,
  bookmark,
  isReanalyzing,
  onOpenReader,
  onEdit,
  onReanalyze,
  onCopyUrl,
  onDelete,
}: {
  menuRef: React.RefObject<HTMLDivElement | null>;
  open: boolean;
  onToggle: () => void;
  bookmark: Bookmark;
  isReanalyzing: boolean;
  onOpenReader?: () => void;
  onEdit: () => void;
  onReanalyze: () => void;
  onCopyUrl: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={onToggle}
        aria-label={`More actions for ${bookmark.title}`}
        aria-expanded={open}
        aria-haspopup="menu"
        className="btn-press p-1.5 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 bottom-full mb-1.5 z-30 w-48 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] p-1.5 shadow-xl"
        >
          {onOpenReader && (
            <button
              type="button"
              role="menuitem"
              onClick={onOpenReader}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
              Reader view &amp; highlights
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={onEdit}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Pencil className="w-3.5 h-3.5 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
            Edit details &amp; notes
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onReanalyze}
            disabled={isReanalyzing}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#6B7585] dark:text-[#768092] ${isReanalyzing ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            {isReanalyzing ? 'Analyzing...' : 'Re-analyze with AI'}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onCopyUrl}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <Copy className="w-3.5 h-3.5 text-[#6B7585] dark:text-[#768092]" aria-hidden="true" />
            Copy URL
          </button>
          <div className="my-1 border-t border-[#E5E8EE] dark:border-white/[0.08]" />
          <button
            type="button"
            role="menuitem"
            onClick={onDelete}
            className="w-full flex items-center gap-2.5 px-2.5 py-2 text-xs font-medium rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete bookmark
          </button>
        </div>
      )}
    </div>
  );
}

export function BookmarkCardSkeleton({ viewMode }: { viewMode: ViewMode }) {
  if (viewMode === 'list') {
    return (
      <div className="flex items-center gap-3.5 rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] px-4 py-3.5">
        <div className="w-5 h-5 rounded-md shimmer shrink-0" />
        <div className="w-16 h-11 rounded-lg shimmer shrink-0 hidden sm:block" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-40 rounded shimmer" />
          <div className="h-4 w-2/3 rounded shimmer" />
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] overflow-hidden">
      <div className="aspect-[16/9] w-full shimmer" />
      <div className="p-4 space-y-3">
        <div className="h-3 w-36 rounded shimmer" />
        <div className="h-4 w-4/5 rounded shimmer" />
        <div className="space-y-1.5">
          <div className="h-3 w-full rounded shimmer" />
          <div className="h-3 w-5/6 rounded shimmer" />
        </div>
      </div>
    </div>
  );
}
