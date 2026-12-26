import { Brain, CheckCircle2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Bookmark } from '../types/bookmark';
import { computeNextReview, type SpacedRepetitionItem } from '../utils/spacedRepetition';

interface ReviewFlashcardsModalProps {
  open: boolean;
  dueBookmarks: Bookmark[];
  reviews: Record<string, SpacedRepetitionItem>;
  onClose: () => void;
  onUpdateReview: (bookmarkId: string, item: SpacedRepetitionItem) => void;
  onOpenReader: (bookmark: Bookmark) => void;
}

export function ReviewFlashcardsModal({
  open,
  dueBookmarks,
  reviews,
  onClose,
  onUpdateReview,
  onOpenReader,
}: ReviewFlashcardsModalProps) {
  const [sessionBookmarks, setSessionBookmarks] = useState<Bookmark[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    if (open) {
      setSessionBookmarks(dueBookmarks);
      setCurrentIndex(0);
      setShowAnswer(false);
    }
    // Snapshot queue only when modal opens so rating an item doesn't shift indices mid-session
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const currentBm = sessionBookmarks[currentIndex];
  const finished = !currentBm;

  const handleRating = (rating: 'again' | 'good' | 'easy') => {
    if (!currentBm) return;
    const existing = reviews[currentBm.id];
    const updated = computeNextReview(existing, rating);
    updated.bookmarkId = currentBm.id;
    onUpdateReview(currentBm.id, updated);
    setShowAnswer(false);
    setCurrentIndex((prev) => prev + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#12151C] p-6 shadow-2xl space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 text-[#2553D6] dark:text-[#84A5FA]">
              <Brain className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 id="review-modal-title" className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                Knowledge Flashcards & Review
              </h3>
              <p className="text-xs text-[#6B7585] dark:text-[#768092]">
                {!finished
                  ? `Card ${currentIndex + 1} of ${sessionBookmarks.length} due for review`
                  : 'All review cards completed for today!'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close review modal"
            className="p-1.5 rounded-lg text-[#6B7585] hover:bg-black/5 dark:hover:bg-white/5"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {finished ? (
          <div className="py-12 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 mx-auto text-emerald-500" aria-hidden="true" />
            <h4 className="text-lg font-semibold text-[#11141A] dark:text-[#F2F4F8]">
              Great job maintaining your memory queue!
            </h4>
            <p className="text-sm text-[#525C6B] dark:text-[#9DA5B4] max-w-sm mx-auto">
              You have successfully reviewed all due links. Check back tomorrow for your next spaced repetition session.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="btn-press rounded-xl px-5 py-2.5 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3]"
            >
              Back to library
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#171B24] p-5 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#6B7585] dark:text-[#768092]">
                <span className="font-mono uppercase tracking-wider">{currentBm.domain}</span>
                <span className="capitalize">{currentBm.contentType}</span>
              </div>
              <h4 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8] leading-snug">
                {currentBm.title}
              </h4>
              <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4] line-clamp-2">
                {currentBm.summary || currentBm.description || 'No summary available yet.'}
              </p>

              {showAnswer && (
                <div className="pt-3 border-t border-[#E5E8EE] dark:border-white/10 space-y-2">
                  {currentBm.keyTakeaways && currentBm.keyTakeaways.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[#11141A] dark:text-[#F2F4F8] uppercase tracking-wider mb-1">
                        Key Takeaways:
                      </p>
                      <ul className="list-disc list-inside text-xs text-[#525C6B] dark:text-[#9DA5B4] space-y-1">
                        {currentBm.keyTakeaways.map((t, idx) => (
                          <li key={idx}>{t}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {currentBm.notes && (
                    <p className="text-xs text-[#2553D6] dark:text-[#84A5FA] bg-[#2553D6]/10 dark:bg-[#4F7DF3]/15 rounded-lg p-2.5">
                      <strong>Your note:</strong> {currentBm.notes}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenReader(currentBm)}
                    className="text-xs font-medium text-[#2553D6] dark:text-[#84A5FA] hover:underline pt-1 inline-block"
                  >
                    Open full reader view &rarr;
                  </button>
                </div>
              )}
            </div>

            {!showAnswer ? (
              <button
                type="button"
                onClick={() => setShowAnswer(true)}
                className="btn-press w-full rounded-xl py-3 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3]"
              >
                Show Answer & Takeaways
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleRating('again')}
                  className="btn-press rounded-xl border border-rose-500/30 bg-rose-500/[0.08] py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/[0.15]"
                >
                  Again (1d)
                </button>
                <button
                  type="button"
                  onClick={() => handleRating('good')}
                  className="btn-press rounded-xl border border-[#2553D6]/30 bg-[#2553D6]/[0.08] py-2.5 text-xs font-medium text-[#2553D6] dark:text-[#84A5FA] hover:bg-[#2553D6]/[0.15]"
                >
                  Good
                </button>
                <button
                  type="button"
                  onClick={() => handleRating('easy')}
                  className="btn-press rounded-xl border border-emerald-500/30 bg-emerald-500/[0.08] py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/[0.15]"
                >
                  Easy
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
