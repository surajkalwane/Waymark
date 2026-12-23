import { ArrowUpRight, BookMarked, Loader2 } from 'lucide-react';
import type { Bookmark, LibraryAnswerState } from '../types/bookmark';

interface LibraryAnswerCardProps {
  query: string;
  answerState: LibraryAnswerState | null;
  bookmarksById: Map<string, Bookmark>;
  onOpenBookmark: (bookmark: Bookmark) => void;
}

export function LibraryAnswerCard({
  query,
  answerState,
  bookmarksById,
  onOpenBookmark,
}: LibraryAnswerCardProps) {
  if (!answerState) return null;

  if (answerState.status === 'loading') {
    return (
      <div
        className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-4 sm:p-5 space-y-2.5"
        role="status"
        aria-live="polite"
      >
        <div className="flex items-center gap-2 text-xs font-medium text-[#2553D6] dark:text-[#84A5FA]">
          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          <span>Synthesizing answer from your saved links...</span>
        </div>
        <div className="h-3 w-full rounded shimmer" />
        <div className="h-3 w-5/6 rounded shimmer" />
      </div>
    );
  }

  if (answerState.status === 'unavailable' || answerState.status === 'error') {
    return null;
  }

  if (answerState.status === 'insufficient') {
    return answerState.answer ? (
      <div className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-[#F1F3F7]/70 dark:bg-[#171B24]/70 px-4 py-3 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
        {answerState.answer}
      </div>
    ) : null;
  }

  const citedBookmarks = answerState.citedIds
    .map((id) => bookmarksById.get(id))
    .filter((b): b is Bookmark => Boolean(b));

  return (
    <section
      aria-label="Answer from your library"
      className="card-arrive rounded-2xl border border-[#2553D6]/25 dark:border-[#4F7DF3]/30 bg-white dark:bg-[#12151C] p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-[#2553D6] dark:text-[#84A5FA]">
        <BookMarked className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Answer from your saved links</span>
      </div>

      <p className="text-sm leading-relaxed text-[#11141A] dark:text-[#F2F4F8]">
        {answerState.answer}
      </p>

      {citedBookmarks.length > 0 && (
        <div className="pt-2.5 border-t border-[#E5E8EE] dark:border-white/[0.06] flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[#6B7585] dark:text-[#768092]">Sources for “{query.slice(0, 48)}”:</span>
          {citedBookmarks.map((bm, idx) => (
            <button
              key={bm.id}
              type="button"
              onClick={() => onOpenBookmark(bm)}
              className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#171B24] px-2.5 py-1 font-medium text-[#11141A] dark:text-[#F2F4F8] hover:border-[#2553D6] dark:hover:border-[#4F7DF3] transition-colors max-w-[260px]"
            >
              <span className="font-mono tabular-nums text-[#2553D6] dark:text-[#84A5FA]">
                [{idx + 1}]
              </span>
              <span className="truncate">{bm.title}</span>
              <ArrowUpRight className="w-3 h-3 shrink-0 text-[#6B7585]" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
