import { GitMerge } from 'lucide-react';
import type { DuplicateTagCandidate } from '../utils/libraryInsights';

interface DuplicateTagMergerPanelProps {
  duplicateTags: DuplicateTagCandidate[];
  onMergeTag?: (sourceTag: string, targetTag: string) => void;
}

export function DuplicateTagMergerPanel({
  duplicateTags,
  onMergeTag,
}: DuplicateTagMergerPanelProps) {
  return (
    <>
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

    </>
  );
}
