import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import type { Bookmark, SaveProgressStage } from '../types/bookmark';

interface SaveLinkStatusProps {
  isProcessing: boolean;
  activeStepIndex: number;
  stage: SaveProgressStage;
  stageMessage: string;
  duplicateMatch: Bookmark | null;
  onViewDuplicate: (bookmark: Bookmark) => void;
  onDismissDuplicate: () => void;
}

const PROGRESS_STEPS: Array<{ id: SaveProgressStage; label: string }> = [
  { id: 'fetching', label: 'Fetching metadata' },
  { id: 'saving', label: 'Saving bookmark' },
];

export function SaveLinkStatus({
  isProcessing,
  activeStepIndex,
  stage,
  stageMessage,
  duplicateMatch,
  onViewDuplicate,
  onDismissDuplicate,
}: SaveLinkStatusProps) {
  return (
    <>
      {/* Instant save progress tracker */}
      {isProcessing && (
        <div
          className="mt-3 pt-3 border-t border-[#E5E8EE] dark:border-white/[0.06]"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
            {PROGRESS_STEPS.map((step, idx) => {
              const isDone = idx < activeStepIndex;
              const isCurrent = idx === activeStepIndex;
              return (
                <div
                  key={step.id}
                  className={`inline-flex items-center gap-1.5 ${
                    isDone
                      ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                      : isCurrent
                      ? 'text-[#2553D6] dark:text-[#7398F8] font-medium'
                      : 'text-[#6B7585] dark:text-[#768092]'
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : isCurrent ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-current opacity-40" aria-hidden="true" />
                  )}
                  <span>{step.label}</span>
                </div>
              );
            })}
          </div>
          {stageMessage && (
            <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">{stageMessage}</p>
          )}
        </div>
      )}

      {/* Duplicate detection notice */}
      {duplicateMatch && (
        <div
          className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.07] px-3.5 py-2.5 text-xs"
          role="alert"
        >
          <div className="flex items-start gap-2 text-[#11141A] dark:text-[#F2F4F8]">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              This link is already saved as <strong className="font-semibold">{duplicateMatch.title}</strong>.
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onViewDuplicate(duplicateMatch)}
              className="btn-press px-3 py-1.5 rounded-lg font-medium text-amber-800 dark:text-amber-200 bg-amber-500/15 hover:bg-amber-500/25"
            >
              View existing
            </button>
            <button
              type="button"
              onClick={onDismissDuplicate}
              className="btn-press px-2.5 py-1.5 rounded-lg text-[#525C6B] dark:text-[#9DA5B4] hover:bg-black/5 dark:hover:bg-white/5"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Save error banner */}
      {stage === 'error' && stageMessage && (
        <div
          role="alert"
          className="mt-3.5 flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/[0.07] px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{stageMessage}</span>
        </div>
      )}
    </>
  );
}
