import { ArrowRight, Layers, Loader2, RefreshCw, Sparkles } from 'lucide-react';
import type { Bookmark, SmartTopicGroup } from '../types/bookmark';

interface SmartTopicGroupsPanelProps {
  smartGroups: SmartTopicGroup[];
  isClustering: boolean;
  clusterError: string | null;
  aiConfigured: boolean;
  canCluster: boolean;
  clusterDisabledReason?: string;
  bookmarksById: Map<string, Bookmark>;
  onClearSmartGroups: () => void;
  onGenerateSmartGroups: () => void;
  onSelectSmartGroup: (group: SmartTopicGroup) => void;
  onSynthesizeGroup?: (group: SmartTopicGroup) => void;
}

export function SmartTopicGroupsPanel({
  smartGroups,
  isClustering,
  clusterError,
  aiConfigured,
  canCluster,
  clusterDisabledReason,
  bookmarksById,
  onClearSmartGroups,
  onGenerateSmartGroups,
  onSelectSmartGroup,
  onSynthesizeGroup,
}: SmartTopicGroupsPanelProps) {
  return (
    {/* AI Smart Topic Groups */}
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Smart groups
          </h2>
          <p className="mt-1 text-sm text-[#525C6B] dark:text-[#9DA5B4]">
            Automatically cluster your library into higher-level themes across tags and content types.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {smartGroups.length > 0 && (
            <button
              type="button"
              onClick={onClearSmartGroups}
              className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 px-3 py-2 text-xs font-medium text-[#525C6B] dark:text-[#9DA5B4] hover:bg-black/5 dark:hover:bg-white/5 whitespace-nowrap"
            >
              Clear groups
            </button>
          )}
          <button
            type="button"
            onClick={onGenerateSmartGroups}
            disabled={!canCluster}
            title={clusterDisabledReason}
            className="btn-press inline-flex items-center gap-1.5 rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] px-3.5 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-[#EEF1F6] dark:hover:bg-[#1E2330] disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {isClustering ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Grouping
              </>
            ) : (
              <>
                {smartGroups.length > 0 ? (
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {smartGroups.length > 0 ? 'Refresh groups' : 'Generate smart groups'}
              </>
            )}
          </button>
        </div>
      </div>

      {clusterError && (
        <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
          {clusterError}
        </p>
      )}

      {smartGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CFD5E0] dark:border-white/15 bg-white dark:bg-[#12151C] px-6 py-10 text-center">
          <Layers className="w-6 h-6 mx-auto text-[#6B7585] dark:text-[#768092] mb-2.5" aria-hidden="true" />
          <p className="text-sm font-medium text-[#11141A] dark:text-[#F2F4F8]">
            No smart groups generated yet
          </p>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] max-w-md mx-auto">
            Use Generate smart groups to discover natural themes across your saved bookmarks without creating folders.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {smartGroups.map((group) => {
            const liveBookmarks = group.bookmarkIds
              .map((id) => bookmarksById.get(id))
              .filter((b): b is Bookmark => Boolean(b));
            return (
              <div
                key={group.id}
                className="flex flex-col text-left rounded-2xl border border-[#2553D6]/20 dark:border-[#4F7DF3]/25 bg-white dark:bg-[#12151C] p-5 hover:border-[#2553D6]/50 dark:hover:border-[#4F7DF3]/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => onSelectSmartGroup(group)}
                    className="text-left text-base font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors"
                  >
                    {group.name}
                  </button>
                  <span className="text-xs font-mono tabular-nums text-[#6B7585] dark:text-[#768092] shrink-0">
                    {liveBookmarks.length}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4] leading-relaxed line-clamp-2">
                  {group.description}
                </p>
                {liveBookmarks.length > 0 && (
                  <ul className="mt-3 space-y-1 w-full text-xs text-[#6B7585] dark:text-[#768092]">
                    {liveBookmarks.slice(0, 2).map((bm) => (
                      <li key={bm.id} className="truncate">
                        {bm.title}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectSmartGroup(group)}
                    className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                  >
                    View group
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {onSynthesizeGroup && liveBookmarks.length >= 2 && (
                    <button
                      type="button"
                      onClick={() => onSynthesizeGroup(group)}
                      disabled={!aiConfigured}
                      title={
                        aiConfigured
                          ? 'Generate a comparison brief across links in this group'
                          : 'Requires server AI configuration'
                      }
                      className="btn-press inline-flex items-center gap-1 rounded-lg border border-[#E5E8EE] dark:border-white/10 px-2.5 py-1 text-[11px] font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3 text-[#2553D6] dark:text-[#7398F8]" aria-hidden="true" />
                      Brief
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
