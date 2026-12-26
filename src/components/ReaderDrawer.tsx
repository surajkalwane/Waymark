import {
  BookOpen,
  CheckCheck,
  ExternalLink,
  Heart,
  Highlighter,
  Loader2,
  Pencil,
  RefreshCw,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Bookmark, BookmarkHighlight } from '../types/bookmark';
import { isSafeHttpHref } from '../utils/urlUtils';
import { COLOR_SWATCH, ReaderHighlightsPanel } from './ReaderHighlightsPanel';
import { ReaderArticleContent } from './ReaderArticleContent';

interface ReaderDrawerProps {
  bookmark: Bookmark | null;
  isFetchingText: boolean;
  onClose: () => void;
  onToggleRead: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onEditDetails: (bookmark: Bookmark) => void;
  onFetchArticleText: (bookmark: Bookmark) => void;
  onUpdateHighlights: (id: string, highlights: BookmarkHighlight[]) => void;
  onOpenExternal: (bookmark: Bookmark) => void;
  onCopyText: (text: string, label?: string) => void;
  onNotify?: (tone: 'info' | 'success' | 'error', title: string, description?: string) => void;
}

export function ReaderDrawer({
  bookmark,
  isFetchingText,
  onClose,
  onToggleRead,
  onToggleFavorite,
  onEditDetails,
  onFetchArticleText,
  onUpdateHighlights,
  onOpenExternal,
  onCopyText,
  onNotify,
}: ReaderDrawerProps) {
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [activeColor, setActiveColor] = useState<NonNullable<BookmarkHighlight['color']>>('amber');

  useEffect(() => {
    setSelectedSnippet('');
  }, [bookmark?.id]);

  useEffect(() => {
    if (!bookmark) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookmark, onClose]);

  }, [bookmark?.mainTextExcerpt]);

  if (!bookmark) return null;

  const highlights = bookmark.highlights || [];
  const safeHref = isSafeHttpHref(bookmark.url) ? bookmark.url : '#';
  const readMinutes = estimateReadingMinutes(bookmark.mainTextExcerpt || bookmark.summary);

  const addHighlight = (text: string, note?: string) => {
    const cleaned = text.replace(/\s+/g, ' ').trim().slice(0, 600);
    if (cleaned.length < 4) return;
    const duplicate = highlights.some((h) => h.text.toLowerCase() === cleaned.toLowerCase());
    if (duplicate) {
      onNotify?.('info', 'Already highlighted', 'That passage is already saved in your highlights.');
      setSelectedSnippet('');
      return;
    }
    const next: BookmarkHighlight[] = [
      {
        id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: cleaned,
        note: note?.trim() || undefined,
        createdAt: new Date().toISOString(),
        color: activeColor,
      },
      ...highlights,
    ];
    onUpdateHighlights(bookmark.id, next);
    setSelectedSnippet('');
    window.getSelection()?.removeAllRanges();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reader-drawer-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-full flex flex-col bg-white dark:bg-[#0F1218] border-l border-[#E5E8EE] dark:border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Reader Toolbar */}
        <header className="h-14 shrink-0 px-4 sm:px-6 flex items-center justify-between gap-3 border-b border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C]">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookOpen className="w-4 h-4 text-[#2553D6] dark:text-[#7398F8] shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium text-[#525C6B] dark:text-[#9DA5B4] truncate">
              Reader view · {bookmark.domain}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleRead(bookmark.id)}
              className={`btn-press inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                bookmark.isRead
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'border-[#E5E8EE] dark:border-white/10 text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
              {bookmark.isRead ? 'Read' : 'Mark read'}
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(bookmark.id)}
              aria-label={bookmark.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`btn-press p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 ${
                bookmark.isFavorite ? 'text-rose-500' : 'text-[#6B7585] dark:text-[#768092]'
              }`}
            >
              <Heart className={`w-4 h-4 ${bookmark.isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onEditDetails(bookmark)}
              aria-label="Edit bookmark details"
              title="Edit details & tags"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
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
              aria-label="Open original webpage in new tab"
              title="Open original link"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close reader view"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Selection Action Bar (appears when user selects text in reader) */}
        {selectedSnippet && (
          <div className="shrink-0 px-4 sm:px-6 py-2.5 border-b border-[#2553D6]/25 dark:border-[#4F7DF3]/30 bg-[#2553D6]/[0.06] dark:bg-[#4F7DF3]/[0.12] flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Highlighter className="w-4 h-4 text-[#2553D6] dark:text-[#84A5FA] shrink-0" aria-hidden="true" />
              <span className="truncate text-[#11141A] dark:text-[#F2F4F8]">
                Selected: “{selectedSnippet}”
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(['amber', 'blue', 'emerald'] as const).map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setActiveColor(color)}
                  aria-label={`Highlight color ${color}`}
                  aria-pressed={activeColor === color}
                  className={`w-4 h-4 rounded-full ${COLOR_SWATCH[color]} ${
                    activeColor === color ? 'ring-2 ring-offset-2 ring-[#2553D6] dark:ring-[#4F7DF3]' : 'opacity-70'
                  }`}
                />
              ))}
              <button
                type="button"
                onClick={() => addHighlight(selectedSnippet)}
                className="btn-press rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] px-3 py-1.5 font-medium text-white"
              >
                Save highlight
              </button>
              <button
                type="button"
                onClick={() => setSelectedSnippet('')}
                className="px-2 py-1.5 text-[#525C6B] dark:text-[#9DA5B4]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Reader Body + Highlights Panel */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-[1fr_320px]">
          <ReaderArticleContent
            bookmark={bookmark}
            isFetchingText={isFetchingText}
            highlights={highlights}
            onFetchArticleText={onFetchArticleText}
            onAddHighlight={addHighlight}
            onSelectionChange={setSelectedSnippet}
          />

          <ReaderHighlightsPanel
            key={bookmark.id}
            highlights={highlights}
            activeColor={activeColor}
            onActiveColorChange={setActiveColor}
            onAddHighlight={addHighlight}
            onRemoveHighlight={(hlId) =>
              onUpdateHighlights(bookmark.id, highlights.filter((highlight) => highlight.id !== hlId))
            }
            onUpdateHighlightNote={(hlId, note) =>
              onUpdateHighlights(
                bookmark.id,
                highlights.map((highlight) =>
                  highlight.id === hlId ? { ...highlight, note: note.trim() || undefined } : highlight
                )
              )
            }
            onCopyText={onCopyText}
          />
        </div>
      </div>
    </div>
  );
}
