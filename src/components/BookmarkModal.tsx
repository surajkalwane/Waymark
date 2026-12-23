import {
  AlertCircle,
  BookOpen,
  ExternalLink,
  Heart,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ALL_CONTENT_TYPES,
  CONTENT_TYPE_LABELS,
  type Bookmark,
  type ContentTypeCategory,
} from '../types/bookmark';
import { formatRelativeDate, isSafeHttpHref } from '../utils/urlUtils';

interface BookmarkModalProps {
  bookmark: Bookmark | null;
  isReanalyzing: boolean;
  onClose: () => void;
  onSave: (id: string, updates: Partial<Bookmark>) => void;
  onRequestDelete: (bookmark: Bookmark) => void;
  onReanalyze: (bookmark: Bookmark) => void;
  onToggleFavorite: (id: string) => void;
  onOpenExternal?: (bookmark: Bookmark) => void;
  onOpenReader?: (bookmark: Bookmark) => void;
}

export function BookmarkModal({
  bookmark,
  isReanalyzing,
  onClose,
  onSave,
  onRequestDelete,
  onReanalyze,
  onToggleFavorite,
  onOpenExternal,
  onOpenReader,
}: BookmarkModalProps) {
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [contentType, setContentType] = useState<ContentTypeCategory>('website');
  const [tags, setTags] = useState<string[]>([]);
  const [newTag, setNewTag] = useState('');
  const [notes, setNotes] = useState('');
  const [isRead, setIsRead] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadedBookmarkIdRef = useRef<string | null>(null);
  const prevReanalyzingRef = useRef(false);

  useEffect(() => {
    if (!bookmark) {
      loadedBookmarkIdRef.current = null;
      prevReanalyzingRef.current = false;
      return;
    }

    const isNewSelection = loadedBookmarkIdRef.current !== bookmark.id;
    const justFinishedReanalyzing = prevReanalyzingRef.current && !isReanalyzing;
    prevReanalyzingRef.current = isReanalyzing;

    if (isNewSelection) {
      loadedBookmarkIdRef.current = bookmark.id;
      setTitle(bookmark.title);
      setSummary(bookmark.summary || bookmark.description || '');
      setContentType(bookmark.contentType);
      setTags(bookmark.tags);
      setNewTag('');
      setNotes(bookmark.notes || '');
      setIsRead(bookmark.isRead);
      setError(null);
      return;
    }

    if (
      justFinishedReanalyzing &&
      (bookmark.analysisStatus === 'done' || bookmark.analysisSource === 'ai')
    ) {
      if (!bookmark.manuallyEdited) {
        setTitle(bookmark.title);
      }
      setSummary(bookmark.summary || bookmark.description || '');
      setContentType(bookmark.contentType);
      setTags(bookmark.tags);
    }
  }, [bookmark, isReanalyzing]);

  useEffect(() => {
    if (!bookmark) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bookmark, onClose]);

  if (!bookmark) return null;

  const safeHref = isSafeHttpHref(bookmark.url) ? bookmark.url : '#';

  const handleAddTag = () => {
    const cleaned = newTag.trim().replace(/\s+/g, ' ').slice(0, 36);
    if (!cleaned) return;
    if (tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setNewTag('');
      return;
    }
    setTags((prev) => [...prev, cleaned].slice(0, 12));
    setNewTag('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Title cannot be empty. Enter a short descriptive title for this link.');
      return;
    }
    setError(null);
    onSave(bookmark.id, {
      title: title.trim(),
      summary: summary.trim() || null,
      contentType,
      tags,
      notes: notes.trim(),
      isRead,
      manuallyEdited: true,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-bookmark-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[#E5E8EE] dark:border-white/[0.08]">
          <div className="min-w-0">
            <h2
              id="edit-bookmark-title"
              className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]"
            >
              Bookmark details
            </h2>
            <div className="mt-1 flex items-center gap-2 text-xs text-[#6B7585] dark:text-[#768092] flex-wrap">
              <span className="font-mono truncate max-w-[260px]">{bookmark.domain}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Saved {formatRelativeDate(bookmark.createdAt)}</span>
              {bookmark.analysisSource === 'starter' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Sample bookmark</span>
                </>
              )}
              {bookmark.analysisSource === 'ai' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>AI summarized</span>
                </>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {onOpenReader && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReader(bookmark);
                }}
                aria-label="Open reader view"
                title="Open reader view & highlights"
                className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#2553D6] dark:hover:text-[#84A5FA] hover:bg-black/5 dark:hover:bg-white/5"
              >
                <BookOpen className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleFavorite(bookmark.id)}
              aria-label={bookmark.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`btn-press p-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 ${
                bookmark.isFavorite ? 'text-rose-500' : 'text-[#6B7585] dark:text-[#768092]'
              }`}
            >
              <Heart className={`w-4 h-4 ${bookmark.isFavorite ? 'fill-current heart-fill-anim' : ''}`} aria-hidden="true" />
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
                onOpenExternal?.(bookmark);
              }}
              aria-label="Open original URL in new tab"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close bookmark details"
              className="btn-press p-2 rounded-lg text-[#6B7585] dark:text-[#768092] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {(bookmark.extractionStatus !== 'ok' || bookmark.analysisWarning) && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                {bookmark.extractionMessage && <p>{bookmark.extractionMessage}</p>}
                {bookmark.analysisWarning && <p>{bookmark.analysisWarning}</p>}
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.07] px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label htmlFor="bm-title" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Title
            </label>
            <input
              id="bm-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bm-type" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
                Content type
              </label>
              <select
                id="bm-type"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as ContentTypeCategory)}
                className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
              >
                {ALL_CONTENT_TYPES.map((ct) => (
                  <option key={ct} value={ct}>
                    {CONTENT_TYPE_LABELS[ct]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bm-status" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
                Reading status
              </label>
              <select
                id="bm-status"
                value={isRead ? 'read' : 'unread'}
                onChange={(e) => setIsRead(e.target.value === 'read')}
                className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
              >
                <option value="unread">Unread (Reading List)</option>
                <option value="read">Read</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="bm-summary" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8]">
                Summary
              </label>
              <button
                type="button"
                onClick={() => onReanalyze(bookmark)}
                disabled={isReanalyzing}
                className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${isReanalyzing ? 'animate-spin' : ''}`} aria-hidden="true" />
                {isReanalyzing ? 'Analyzing webpage...' : 'Re-analyze with AI'}
              </button>
            </div>
            <textarea
              id="bm-summary"
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Write or refine a short summary of what this link covers..."
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] leading-relaxed focus:border-[#2553D6] dark:focus:border-[#4F7DF3] resize-y"
            />
          </div>

          {/* Tags editor */}
          <div>
            <label htmlFor="bm-new-tag" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Topic tags
            </label>
            <div className="flex gap-2">
              <input
                id="bm-new-tag"
                type="text"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="Add a tag (e.g. Python, Design)"
                className="flex-1 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2 text-sm text-[#11141A] dark:text-[#F2F4F8] focus:border-[#2553D6] dark:focus:border-[#4F7DF3]"
              />
              <button
                type="button"
                onClick={handleAddTag}
                disabled={!newTag.trim()}
                title={!newTag.trim() ? 'Type a tag name before clicking Add.' : undefined}
                className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3.5 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Add tag
              </button>
            </div>
            {tags.length > 0 ? (
              <div className="mt-2.5 flex flex-wrap gap-2">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#171B24] px-2.5 py-1 text-xs text-[#11141A] dark:text-[#F2F4F8]"
                  >
                    <span>{tag}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Remove tag ${tag}`}
                      className="text-[#6B7585] hover:text-rose-500 transition-colors"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs text-[#6B7585] dark:text-[#768092]">
                No tags assigned yet. Add a few keywords to improve discovery.
              </p>
            )}
          </div>

          {/* Personal notes */}
          <div>
            <label htmlFor="bm-notes" className="block text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
              Personal notes
            </label>
            <textarea
              id="bm-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Why did you save this? Add thoughts or context for future searches..."
              className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] leading-relaxed focus:border-[#2553D6] dark:focus:border-[#4F7DF3] resize-y"
            />
          </div>

          {/* Key takeaways & search hints */}
          {(bookmark.keyTakeaways.length > 0 || bookmark.suggestedSearchPhrases.length > 0) && (
            <div className="pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08] space-y-4">
              {bookmark.keyTakeaways.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8] mb-2">
                    Key takeaways
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] list-disc pl-4 leading-relaxed">
                    {bookmark.keyTakeaways.map((point, idx) => (
                      <li key={idx}>{point}</li>
                    ))}
                  </ul>
                </div>
              )}
              {bookmark.suggestedSearchPhrases.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold text-[#11141A] dark:text-[#F2F4F8] mb-1.5">
                    Ways to rediscover this link
                  </h3>
                  <p className="text-xs text-[#6B7585] dark:text-[#768092] leading-relaxed">
                    {bookmark.suggestedSearchPhrases.map((p) => `“${p}”`).join(' · ')}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Footer: Destructive action separated from Save */}
          <div className="pt-4 border-t border-[#E5E8EE] dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => onRequestDelete(bookmark)}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              Delete bookmark
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-sm font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-press rounded-xl px-4 py-2 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4]"
              >
                Save changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
