import { Check, Loader2 } from 'lucide-react';
import type { useImageLinkScanner } from '../hooks/useImageLinkScanner';

type ImageScannerState = ReturnType<typeof useImageLinkScanner>;
type AnnotatedImageLink = ImageScannerState['annotatedImageLinks'][number];

interface BatchProgress {
  current: number;
  total: number;
  currentDomain: string;
}

interface ImageLinkResultsChecklistProps {
  links: AnnotatedImageLink[];
  checkedNormalizedUrls: Set<string>;
  newLinksCount: number;
  selectedCount: number;
  isProcessing: boolean;
  isDisabled: boolean;
  disabledReason?: string;
  batchProgress?: BatchProgress | null;
  onSelectAllNew: () => void;
  onClearSelection: () => void;
  onToggleSelection: (normalizedUrl: string) => void;
}

export function ImageLinkResultsChecklist({
  links,
  checkedNormalizedUrls,
  newLinksCount,
  selectedCount,
  isProcessing,
  isDisabled,
  disabledReason,
  batchProgress,
  onSelectAllNew,
  onClearSelection,
  onToggleSelection,
}: ImageLinkResultsChecklistProps) {
  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-medium text-[#11141A] dark:text-[#F2F4F8] tabular-nums">
          Found {links.length} {links.length === 1 ? 'link' : 'links'}
          {newLinksCount < links.length
            ? ` (${links.length - newLinksCount} already saved)`
            : ''}
        </span>
        {newLinksCount > 1 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onSelectAllNew}
              className="text-[#2553D6] dark:text-[#84A5FA] hover:underline"
            >
              Select all new
            </button>
            <button
              type="button"
              onClick={onClearSelection}
              className="text-[#6B7585] dark:text-[#768092] hover:underline"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="divide-y divide-[#E5E8EE] dark:divide-white/[0.06] rounded-xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] overflow-hidden">
        {links.map((item) => {
          const checked = !item.alreadySaved && checkedNormalizedUrls.has(item.normalizedUrl);
          return (
            <label
              key={item.normalizedUrl}
              className={`flex items-start gap-3 px-3.5 py-2.5 text-xs transition-colors ${
                item.alreadySaved
                  ? 'opacity-65 cursor-default'
                  : 'cursor-pointer hover:bg-[#F7F8FA] dark:hover:bg-white/[0.03]'
              }`}
            >
              <input
                type="checkbox"
                disabled={item.alreadySaved || isProcessing}
                checked={checked}
                onChange={() => onToggleSelection(item.normalizedUrl)}
                className="sr-only"
              />
              <span
                aria-hidden="true"
                className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  item.alreadySaved
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : checked
                    ? 'bg-[#2553D6] dark:bg-[#4F7DF3] border-[#2553D6] dark:border-[#4F7DF3] text-white'
                    : 'border-[#CFD5E0] dark:border-white/20 text-transparent'
                }`}
              >
                <Check className="w-3 h-3" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                    {item.title}
                  </span>
                  <span aria-hidden="true" className="text-[#6B7585]">·</span>
                  <span className="text-[11px] text-[#6B7585] dark:text-[#768092]">
                    {item.alreadySaved
                      ? 'Already saved'
                      : item.confidence === 'exact'
                      ? 'Exact URL'
                      : 'Identified site'}
                  </span>
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#2553D6] dark:text-[#84A5FA] truncate">
                  {item.url}
                </p>
                {item.note && (
                  <p className="mt-0.5 text-[11px] text-[#6B7585] dark:text-[#768092]">
                    {item.note}
                  </p>
                )}
              </div>
            </label>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
          {batchProgress
            ? `Saving ${batchProgress.current} of ${batchProgress.total} (${batchProgress.currentDomain})...`
            : selectedCount > 0
            ? `${selectedCount} selected to save with automatic AI summary & tags.`
            : newLinksCount === 0
            ? 'All detected links are already in your library.'
            : 'Select one or more links above to save.'}
        </p>

        <button
          type="submit"
          disabled={isDisabled}
          title={disabledReason}
          className="btn-press inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2 text-sm font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] disabled:bg-[#E5E8EE] disabled:text-[#6B7585] dark:disabled:bg-[#1E2330] dark:disabled:text-[#768092] disabled:cursor-not-allowed whitespace-nowrap shrink-0"
        >
          {isProcessing ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              Saving
            </>
          ) : selectedCount > 0 ? (
            `Save ${selectedCount} ${selectedCount === 1 ? 'Link' : 'Links'}`
          ) : (
            'Save Links'
          )}
        </button>
      </div>
    </div>
  );
}
