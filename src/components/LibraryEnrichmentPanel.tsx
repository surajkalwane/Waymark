import { Sparkles, Square } from 'lucide-react';
import type { BackfillProgressState } from './TopicsView';

interface LibraryEnrichmentPanelProps {
  unenrichedCount: number;
  aiConfigured: boolean;
  backfillState: BackfillProgressState | null;
  onStartBackfill: () => void;
  onStopBackfill: () => void;
}

export function LibraryEnrichmentPanel({
  unenrichedCount,
  aiConfigured,
  backfillState,
  onStartBackfill,
  onStopBackfill,
}: LibraryEnrichmentPanelProps) {
  const progressPercent =
    backfillState && backfillState.total > 0
      ? Math.round((backfillState.current / backfillState.total) * 100)
      : 0;

  return (
    <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Library enrichment
          </h2>
          <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4] max-w-2xl">
            {backfillState?.running
              ? `Enriching ${backfillState.current} of ${backfillState.total}: ${backfillState.currentTitle}`
              : unenrichedCount > 0
              ? `${unenrichedCount} saved ${unenrichedCount === 1 ? 'link is' : 'links are'} missing an AI summary, tags, or semantic embedding.`
              : 'All saved links already have summaries, tags, and search embeddings.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {backfillState?.running ? (
            <button
              type="button"
              onClick={onStopBackfill}
              className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/[0.08] px-3.5 py-2 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/15 whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" aria-hidden="true" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onStartBackfill}
              disabled={!aiConfigured || unenrichedCount === 0}
              title={
                !aiConfigured
                  ? 'AI enrichment is unavailable on this server.'
                  : unenrichedCount === 0
                  ? 'Every saved link is already enriched.'
                  : undefined
              }
              className="btn-press inline-flex items-center gap-1.5 rounded-xl bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4] px-4 py-2 text-xs font-medium text-white disabled:bg-[#E5E8EE] disabled:text-[#6B7585] dark:disabled:bg-[#1E2330] dark:disabled:text-[#768092] disabled:cursor-not-allowed whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              {unenrichedCount > 0 ? `Enrich ${unenrichedCount} links` : 'Up to date'}
            </button>
          )}
        </div>
      </div>

      {backfillState?.running && (
        <div className="mt-4 space-y-1.5" role="status" aria-live="polite">
          <div className="h-1.5 w-full rounded-full bg-[#EEF1F6] dark:bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-[#2553D6] dark:bg-[#4F7DF3] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[11px] font-mono tabular-nums text-[#6B7585] dark:text-[#768092]">
            {backfillState.current} / {backfillState.total} processed ({progressPercent}%)
          </p>
        </div>
      )}
    </section>
  );
}
