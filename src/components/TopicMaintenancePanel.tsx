import { Activity, AlertTriangle, ExternalLink, GitMerge, Square, Trash2 } from 'lucide-react';
import type { Bookmark } from '../types/bookmark';
import type { DuplicateTagCandidate } from '../utils/libraryInsights';
import { isSafeHttpHref } from '../utils/urlUtils';

interface TopicMaintenanceLinkHealthProgress {
  running: boolean;
  current: number;
  total: number;
  currentTitle: string;
}

interface TopicMaintenanceHealthSummary {
  ok: number;
  blocked: number;
  broken: Bookmark[];
  checked: number;
}

interface TopicMaintenancePanelProps {
  duplicateTags: DuplicateTagCandidate[];
  bookmarksCount: number;
  linkHealthProgress?: TopicMaintenanceLinkHealthProgress | null;
  healthPercent: number;
  healthSummary: TopicMaintenanceHealthSummary;
  onMergeTag?: (sourceTag: string, targetTag: string) => void;
  onStartHealthCheck?: () => void;
  onStopHealthCheck?: () => void;
  onOpenReader?: (bookmark: Bookmark) => void;
  onDeleteBookmark?: (bookmark: Bookmark) => void;
}

export function TopicMaintenancePanel({
  duplicateTags,
  bookmarksCount,
  linkHealthProgress,
  healthPercent,
  healthSummary,
  onMergeTag,
  onStartHealthCheck,
  onStopHealthCheck,
  onOpenReader,
  onDeleteBookmark,
}: TopicMaintenancePanelProps) {
  return (
    {/* Library Maintenance: Duplicate Tag Merger & Broken-Link Checker */}
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">
          Library cleanup
        </h2>
        <p className="mt-1 text-sm text-[#525C6B] dark:text-[#9DA5B4]">
          Merge synonymous or duplicate topic tags and scan saved links for broken URLs.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Duplicate Tag Merger */}
        {onMergeTag && (
          <div className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitMerge className="w-4 h-4 text-[#2553D6] dark:text-[#7398F8]" aria-hidden="true" />
                <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                  Duplicate tag cleanup
                </h3>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#6B7585] dark:text-[#768092]">
                {duplicateTags.length} {duplicateTags.length === 1 ? 'suggestion' : 'suggestions'}
              </span>
            </div>

            {duplicateTags.length === 0 ? (
              <p className="text-xs text-[#6B7585] dark:text-[#768092] leading-relaxed">
                No overlapping or synonymous tags detected right now (such as “AI” vs “Artificial Intelligence” or singular/plural duplicates).
              </p>
            ) : (
              <div className="divide-y divide-[#E5E8EE] dark:divide-white/[0.06]">
                {duplicateTags.slice(0, 8).map((cand) => (
                  <div
                    key={cand.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] truncate">
                        <span className="text-[#525C6B] dark:text-[#9DA5B4]">{cand.sourceTag}</span>
                        <span className="mx-1.5 text-[#6B7585]" aria-hidden="true">→</span>
                        <span>{cand.targetTag}</span>
                      </p>
                      <p className="text-[11px] text-[#6B7585] dark:text-[#768092]">
                        {cand.reason} · {cand.sourceCount + cand.targetCount} tagged links
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMergeTag(cand.sourceTag, cand.targetTag)}
                      className="btn-press shrink-0 rounded-lg border border-[#E5E8EE] dark:border-white/10 px-2.5 py-1 text-xs font-medium text-[#2553D6] dark:text-[#84A5FA] hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      Merge
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Broken-Link Checker */}
        {onStartHealthCheck && (
          <div className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#2553D6] dark:text-[#7398F8]" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
                    Link health check
                  </h3>
                </div>
                <p className="text-xs text-[#525C6B] dark:text-[#9DA5B4]">
                  {linkHealthProgress?.running
                    ? `Checking ${linkHealthProgress.current} of ${linkHealthProgress.total}: ${linkHealthProgress.currentTitle}`
                    : healthSummary.checked > 0
                    ? `${healthSummary.ok} reachable · ${healthSummary.blocked} restricted · ${healthSummary.broken.length} broken`
                    : `Verify whether your ${bookmarks.length} saved URLs still respond cleanly.`}
                </p>
              </div>

              {linkHealthProgress?.running ? (
                <button
                  type="button"
                  onClick={onStopHealthCheck}
                  className="btn-press shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/[0.08] px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/15"
                >
                  <Square className="w-3 h-3" aria-hidden="true" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStartHealthCheck}
                  disabled={bookmarks.length === 0}
                  className="btn-press shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] px-3.5 py-1.5 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-[#EEF1F6] dark:hover:bg-[#1E2330] disabled:opacity-50 whitespace-nowrap"
                >
                  <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                  {healthSummary.checked > 0 ? 'Recheck links' : 'Check link health'}
                </button>
              )}
            </div>

            {linkHealthProgress?.running && (
              <div className="space-y-1.5" role="status" aria-live="polite">
                <div className="h-1.5 w-full rounded-full bg-[#EEF1F6] dark:bg-white/[0.08] overflow-hidden">
                  <div
                    className="h-full bg-[#2553D6] dark:bg-[#4F7DF3] transition-all duration-300"
                    style={{ width: `${healthPercent}%` }}
                  />
                </div>
                <p className="text-[11px] font-mono tabular-nums text-[#6B7585] dark:text-[#768092]">
                  {linkHealthProgress.current} / {linkHealthProgress.total} checked ({healthPercent}%)
                </p>
              </div>
            )}

            {healthSummary.broken.length > 0 && (
              <div className="pt-1 space-y-2">
                <p className="text-xs font-medium text-rose-700 dark:text-rose-400 inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Broken links ({healthSummary.broken.length})
                </p>
                <div className="divide-y divide-[#E5E8EE] dark:divide-white/[0.06]">
                  {healthSummary.broken.slice(0, 6).map((bm) => (
                    <div
                      key={bm.id}
                      className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => onOpenReader?.(bm)}
                          className="text-left text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#84A5FA] truncate block max-w-full"
                        >
                          {bm.title}
                        </button>
                        <p className="text-[11px] text-[#6B7585] dark:text-[#768092] truncate">
                          {bm.domain} · {bm.linkHealth?.message || `HTTP ${bm.linkHealth?.statusCode || 'error'}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {isSafeHttpHref(bm.url) && (
                          <a
                            href={bm.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${bm.title} in browser`}
                            className="p-1.5 rounded-lg text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                          </a>
                        )}
                        {onDeleteBookmark && (
                          <button
                            type="button"
                            onClick={() => onDeleteBookmark(bm)}
                            aria-label={`Delete broken link ${bm.title}`}
                            className="p-1.5 rounded-lg text-[#6B7585] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
