import type { ClipboardEvent } from 'react';
import { Loader2 } from 'lucide-react';

interface BatchLinkCapturePanelProps {
  batchText: string;
  onBatchTextChange: (value: string) => void;
  onPaste: (event: ClipboardEvent<HTMLTextAreaElement>) => void;
  isProcessing: boolean;
  isDisabled: boolean;
  disabledReason?: string;
  batchProgress?: { current: number; total: number; currentDomain: string } | null;
  isBatchProcessing: boolean;
  newUrlCount: number;
  alreadySavedCount: number;
  invalidCount: number;
}

export function BatchLinkCapturePanel({
  batchText,
  onBatchTextChange,
  onPaste,
  isProcessing,
  isDisabled,
  disabledReason,
  batchProgress,
  isBatchProcessing,
  newUrlCount,
  alreadySavedCount,
  invalidCount,
}: BatchLinkCapturePanelProps) {
  return (
    <div className="space-y-2.5">
      <textarea
        id="batch-url-input"
        rows={3}
        disabled={isProcessing}
        value={batchText}
        onPaste={onPaste}
        onChange={(e) => onBatchTextChange(e.target.value)}
        placeholder={'Paste multiple links (one per line, comma-separated, or copied from notes)...\nhttps://example.com/first\nhttps://example.com/second'}
        className="w-full rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-[#F7F8FA] dark:bg-[#0B0D11] px-3.5 py-2.5 text-sm text-[#11141A] dark:text-[#F2F4F8] placeholder:text-[#6B7585] dark:placeholder:text-[#656F80] focus:border-[#2553D6] dark:focus:border-[#4F7DF3] resize-y disabled:opacity-60"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
          {batchProgress
            ? `Saving ${batchProgress.current} of ${batchProgress.total} (${batchProgress.currentDomain})...`
            : batchText.trim()
            ? `${newUrlCount} ready to save${alreadySavedCount > 0 ? ` · ${alreadySavedCount} already saved` : ''}${invalidCount > 0 ? ` · ${invalidCount} invalid skipped` : ''}`
            : 'Up to 20 URLs per batch. Tracking parameters and duplicates are removed automatically.'}
        </p>
        <button
          type="submit"
          disabled={isDisabled}
          title={disabledReason}
          className="btn-press inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] disabled:bg-[#E5E8EE] disabled:text-[#6B7585] dark:disabled:bg-[#1E2330] dark:disabled:text-[#768092] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          {isBatchProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Saving batch
            </>
          ) : newUrlCount > 0 ? (
            `Save ${newUrlCount} ${newUrlCount === 1 ? 'Link' : 'Links'}`
          ) : (
            'Save Links'
          )}
        </button>
      </div>
    </div>
  );
}
