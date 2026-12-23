import {
  BookOpen,
  CheckCheck,
  Copy,
  ExternalLink,
  Heart,
  Highlighter,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type BookmarkHighlight,
} from '../types/bookmark';
import { estimateReadingMinutes } from '../utils/libraryInsights';
import { formatRelativeDate, isSafeHttpHref } from '../utils/urlUtils';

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

const HIGHLIGHT_STYLES: Record<NonNullable<BookmarkHighlight['color']>, string> = {
  amber: 'bg-amber-300/40 dark:bg-amber-400/25 text-[#11141A] dark:text-[#F8FAFC] rounded px-0.5',
  blue: 'bg-sky-300/40 dark:bg-sky-400/25 text-[#11141A] dark:text-[#F8FAFC] rounded px-0.5',
  emerald:
    'bg-emerald-300/40 dark:bg-emerald-400/25 text-[#11141A] dark:text-[#F8FAFC] rounded px-0.5',
};

const COLOR_SWATCH: Record<NonNullable<BookmarkHighlight['color']>, string> = {
  amber: 'bg-amber-400',
  blue: 'bg-sky-400',
  emerald: 'bg-emerald-400',
};

function renderParagraphWithHighlights(
  paragraph: string,
  highlights: BookmarkHighlight[]
): ReactNode {
  if (!highlights.length) return paragraph;

  const pLower = paragraph.toLowerCase();
  const ranges: Array<{ start: number; end: number; color: NonNullable<BookmarkHighlight['color']> }> =
    [];

  for (const hl of highlights) {
    const snippet = hl.text.trim();
    if (snippet.length < 4) continue;
    const idx = pLower.indexOf(snippet.toLowerCase());
    if (idx !== -1) {
      ranges.push({
        start: idx,
        end: idx + snippet.length,
        color: hl.color || 'amber',
      });
    }
  }

  if (!ranges.length) return paragraph;

  ranges.sort((a, b) => a.start - b.start);
  const merged: typeof ranges = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (!last || r.start >= last.end) {
      merged.push(r);
    }
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;
  merged.forEach((r, idx) => {
    if (r.start > cursor) {
      nodes.push(paragraph.slice(cursor, r.start));
    }
    nodes.push(
      <mark key={`hl-${idx}-${r.start}`} className={HIGHLIGHT_STYLES[r.color]}>
        {paragraph.slice(r.start, r.end)}
      </mark>
    );
    cursor = r.end;
  });
  if (cursor < paragraph.length) {
    nodes.push(paragraph.slice(cursor));
  }
  return nodes;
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
  const [manualOpen, setManualOpen] = useState(false);
  const [manualQuote, setManualQuote] = useState('');
  const [manualNote, setManualNote] = useState('');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const articleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedSnippet('');
    setManualOpen(false);
    setManualQuote('');
    setManualNote('');
    setEditingNoteId(null);
  }, [bookmark?.id]);

  useEffect(() => {
    if (!bookmark) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookmark, onClose]);

  const paragraphs = useMemo(() => {
    const raw = (bookmark?.mainTextExcerpt || '').trim();
    if (!raw) return [];
    return raw
      .split(/\n+/)
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
  }, [bookmark?.mainTextExcerpt]);

  if (!bookmark) return null;

  const highlights = bookmark.highlights || [];
  const safeHref = isSafeHttpHref(bookmark.url) ? bookmark.url : '#';
  const readMinutes = estimateReadingMinutes(bookmark.mainTextExcerpt || bookmark.summary);

  const captureBrowserSelection = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed) {
      setSelectedSnippet('');
      return;
    }
    const anchor = sel.anchorNode;
    if (!anchor || !articleRef.current?.contains(anchor)) {
      return;
    }
    const text = sel.toString().replace(/\s+/g, ' ').trim();
    if (text.length >= 6 && text.length <= 600) {
      setSelectedSnippet(text);
    }
  };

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

  const removeHighlight = (hlId: string) => {
    onUpdateHighlights(
      bookmark.id,
      highlights.filter((h) => h.id !== hlId)
    );
  };

  const saveHighlightNote = (hlId: string) => {
    onUpdateHighlights(
      bookmark.id,
      highlights.map((h) => (h.id === hlId ? { ...h, note: noteDraft.trim() || undefined } : h))
    );
    setEditingNoteId(null);
    setNoteDraft('');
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
          {/* Article Prose */}
          <div className="px-5 sm:px-10 py-8 border-b lg:border-b-0 lg:border-r border-[#E5E8EE] dark:border-white/[0.08]">
            <article
              ref={articleRef}
              onMouseUp={captureBrowserSelection}
              onKeyUp={captureBrowserSelection}
              className="max-w-[65ch] mx-auto"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                <span className="font-mono">{bookmark.domain}</span>
                <span aria-hidden="true">·</span>
                <span>{CONTENT_TYPE_LABELS[bookmark.contentType]}</span>
                <span aria-hidden="true">·</span>
                <span>{readMinutes} min read</span>
                <span aria-hidden="true">·</span>
                <span>Saved {formatRelativeDate(bookmark.createdAt)}</span>
                {bookmark.author && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>By {bookmark.author}</span>
                  </>
                )}
              </div>

              <h2
                id="reader-drawer-title"
                className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight text-[#11141A] dark:text-[#F2F4F8] leading-tight"
              >
                {bookmark.title}
              </h2>

              {bookmark.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6B7585] dark:text-[#828C9E]">
                  {bookmark.tags.map((tag, idx) => (
                    <span key={tag} className="inline-flex items-center gap-2">
                      {idx > 0 && <span aria-hidden="true">/</span>}
                      <span>{tag}</span>
                    </span>
                  ))}
                </div>
              )}

              {(bookmark.summary || bookmark.description) && (
                <div className="mt-6 rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-[#F7F8FA] dark:bg-[#141821] p-4 space-y-2">
                  <p className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                    Summary
                  </p>
                  <p className="text-sm leading-relaxed text-[#525C6B] dark:text-[#B6C0D0]">
                    {bookmark.summary || bookmark.description}
                  </p>
                </div>
              )}

              <div className="mt-7 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-[#6B7585] dark:text-[#768092]">
                    Select any text below or tap a paragraph action to save a highlight.
                  </p>
                  <button
                    type="button"
                    disabled={isFetchingText}
                    onClick={() => onFetchArticleText(bookmark)}
                    className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline disabled:opacity-50 whitespace-nowrap"
                  >
                    {isFetchingText ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        Refreshing text
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        {paragraphs.length > 0 ? 'Refresh text' : 'Fetch article text'}
                      </>
                    )}
                  </button>
                </div>

                {paragraphs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#CFD5E0] dark:border-white/15 px-5 py-10 text-center space-y-3">
                    <p className="text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">
                      No saved article text yet
                    </p>
                    <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4] max-w-md mx-auto leading-relaxed">
                      Fetch the readable text from this page or add a highlight quote manually from the highlights panel.
                    </p>
                    <button
                      type="button"
                      disabled={isFetchingText}
                      onClick={() => onFetchArticleText(bookmark)}
                      className="btn-press rounded-xl bg-[#2553D6] dark:bg-[#4F7DF3] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                    >
                      {isFetchingText ? 'Fetching...' : 'Fetch article text'}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 text-[15px] sm:text-base leading-[1.75] text-[#1F242D] dark:text-[#E2E7F0]">
                    {paragraphs.map((para, idx) => (
                      <div key={idx} className="group relative pr-8">
                        <p>{renderParagraphWithHighlights(para, highlights)}</p>
                        <button
                          type="button"
                          onClick={() => addHighlight(para)}
                          title="Highlight this paragraph"
                          aria-label={`Highlight paragraph ${idx + 1}`}
                          className="btn-press absolute right-0 top-1 p-1.5 rounded-lg opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#6B7585] hover:text-[#2553D6] dark:hover:text-[#84A5FA] hover:bg-black/5 dark:hover:bg-white/5 transition-opacity"
                        >
                          <Highlighter className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          </div>

          {/* Highlights Panel */}
          <aside className="px-5 py-6 bg-[#F7F8FA]/70 dark:bg-[#0B0D11]/60 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                  Highlights
                </h3>
                <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                  {highlights.length} saved {highlights.length === 1 ? 'passage' : 'passages'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualOpen((o) => !o)}
                className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] px-2.5 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add quote
              </button>
            </div>

            {manualOpen && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!manualQuote.trim()) return;
                  addHighlight(manualQuote, manualNote);
                  setManualQuote('');
                  setManualNote('');
                  setManualOpen(false);
                }}
                className="rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] p-3.5 space-y-2.5"
              >
                <textarea
                  rows={3}
                  value={manualQuote}
                  onChange={(e) => setManualQuote(e.target.value)}
                  placeholder="Paste or type a passage to save..."
                  aria-label="Highlight quote text"
                  className="w-full rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-2 text-xs text-[#11141A] dark:text-[#F2F4F8] resize-none"
                />
                <input
                  type="text"
                  value={manualNote}
                  onChange={(e) => setManualNote(e.target.value)}
                  placeholder="Optional takeaway note..."
                  aria-label="Highlight note"
                  className="w-full rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3 py-1.5 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {(['amber', 'blue', 'emerald'] as const).map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setActiveColor(color)}
                        aria-label={`Color ${color}`}
                        aria-pressed={activeColor === color}
                        className={`w-4 h-4 rounded-full ${COLOR_SWATCH[color]} ${
                          activeColor === color ? 'ring-2 ring-offset-1 ring-[#2553D6]' : 'opacity-65'
                        }`}
                      />
                    ))}
                  </div>
                  <button
                    type="submit"
                    disabled={manualQuote.trim().length < 4}
                    className="btn-press rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                  >
                    Save
                  </button>
                </div>
              </form>
            )}

            {highlights.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CFD5E0] dark:border-white/15 px-4 py-8 text-center">
                <Highlighter className="w-5 h-5 mx-auto text-[#6B7585] dark:text-[#768092] mb-2" aria-hidden="true" />
                <p className="text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]">
                  No highlights yet
                </p>
                <p className="mt-1 text-xs text-[#6B7585] dark:text-[#768092] leading-relaxed">
                  Select text in the article or click Add quote to collect passages that will also appear in search.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {highlights.map((hl) => (
                  <div
                    key={hl.id}
                    className="rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-3.5 space-y-2"
                  >
                    <p className="text-xs leading-relaxed text-[#11141A] dark:text-[#F2F4F8]">
                      <span className={HIGHLIGHT_STYLES[hl.color || 'amber']}>“{hl.text}”</span>
                    </p>

                    {editingNoteId === hl.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          saveHighlightNote(hl.id);
                        }}
                        className="flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Add note..."
                          className="flex-1 min-w-0 rounded-lg border border-[#2553D6] px-2 py-1 text-xs bg-[#F7F8FA] dark:bg-[#0B0D11]"
                        />
                        <button
                          type="submit"
                          className="rounded-lg bg-[#2553D6] px-2.5 py-1 text-[11px] font-medium text-white"
                        >
                          Save
                        </button>
                      </form>
                    ) : (
                      hl.note && (
                        <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4] italic">
                          Note: {hl.note}
                        </p>
                      )
                    )}

                    <div className="flex items-center justify-between pt-1 text-[11px] text-[#6B7585] dark:text-[#768092]">
                      <span className="tabular-nums">{formatRelativeDate(hl.createdAt)}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNoteId(hl.id);
                            setNoteDraft(hl.note || '');
                          }}
                          className="hover:text-[#11141A] dark:hover:text-[#F2F4F8] px-1.5 py-0.5 rounded"
                        >
                          {hl.note ? 'Edit note' : 'Add note'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onCopyText(hl.text, 'Highlight copied')}
                          aria-label="Copy highlight"
                          className="p-1 hover:text-[#11141A] dark:hover:text-[#F2F4F8]"
                        >
                          <Copy className="w-3 h-3" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeHighlight(hl.id)}
                          aria-label="Delete highlight"
                          className="p-1 hover:text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
