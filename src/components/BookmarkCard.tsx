import {
  BookOpen,
  Check,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Heart,
  MessageSquare,
  Video,
  Wrench,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  type Bookmark,
  type ContentTypeCategory,
  type ViewMode,
} from '../types/bookmark';
import { BookmarkCardDetails } from './BookmarkCardDetails';
import { BookmarkCardThumbnail } from './BookmarkCardThumbnail';
import { BookmarkCardListItem } from './BookmarkCardListItem';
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
  const [faviconFailed, setFaviconFailed] = useState(false);
  const [heartPulseKey, setHeartPulseKey] = useState(0);

  useEffect(() => {
    setFaviconFailed(false);
  }, [bookmark.favicon]);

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
      <BookmarkCardListItem
        bookmark={bookmark}
        isSelected={isSelected}
        isJustSaved={isJustSaved}
        savedLabel={savedLabel}
        TypeIcon={TypeIcon}
        faviconFailed={faviconFailed}
        summaryText={summaryText}
        matchReasons={matchReasons}
        isReanalyzing={isReanalyzing}
        safeHref={safeHref}
        heartPulseKey={heartPulseKey}
        onToggleSelect={onToggleSelect}
        onToggleRead={onToggleRead}
        onEdit={onEdit}
        onOpenReader={onOpenReader}
        onDelete={onDelete}
        onReanalyze={onReanalyze}
        onOpenExternal={onOpenExternal}
        onCopyUrl={onCopyUrl}
        onFavorite={handleFavorite}
        onFaviconError={() => setFaviconFailed(true)}
      />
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
        <BookmarkCardThumbnail
          bookmark={bookmark}
          fallbackIcon={TypeIcon}
          imageClassName="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />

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

      <BookmarkCardDetails
        bookmark={bookmark}
        savedLabel={savedLabel}
        faviconFailed={faviconFailed}
        onFaviconError={() => setFaviconFailed(true)}
        summaryText={summaryText}
        needsAiWarning={needsAiWarning}
        highlightCount={highlightCount}
        isBrokenLink={isBrokenLink}
        matchReasons={matchReasons}
        safeHref={safeHref}
        isReanalyzing={isReanalyzing}
        onOpenReader={onOpenReader}
        onEdit={onEdit}
        onTagClick={onTagClick}
        onToggleRead={onToggleRead}
        onOpenExternal={onOpenExternal}
        onReanalyze={onReanalyze}
        onCopyUrl={onCopyUrl}
        onDelete={onDelete}
      />
    </article>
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
