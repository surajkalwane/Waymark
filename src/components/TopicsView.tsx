import {
  ArrowRight,
  Check,
  Hash,
  Layers,
  Loader2,
  Pencil,
  RefreshCw,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Bookmark, SmartTopicGroup } from '../types/bookmark';
import { findDuplicateTagCandidates } from '../utils/libraryInsights';
import { formatRelativeDate } from '../utils/urlUtils';
import { TopicMaintenancePanel } from './TopicMaintenancePanel';

export interface TopicSummary {
  name: string;
  count: number;
  unreadCount: number;
  lastSavedAt: string;
  sampleTitles: string[];
}

export interface BackfillProgressState {
  running: boolean;
  current: number;
  total: number;
  currentTitle: string;
}

export interface LinkHealthProgressState {
  running: boolean;
  current: number;
  total: number;
  currentTitle: string;
}

interface TopicsViewProps {
  bookmarks: Bookmark[];
  smartGroups: SmartTopicGroup[];
  isClustering: boolean;
  clusterError: string | null;
  aiConfigured: boolean;
  unenrichedCount: number;
  backfillState: BackfillProgressState | null;
  linkHealthProgress?: LinkHealthProgressState | null;
  onSelectTopic: (topic: string) => void;
  onRenameTag: (oldName: string, newName: string) => void;
  onDeleteTag: (tagName: string) => void;
  onMergeTag?: (sourceTag: string, targetTag: string) => void;
  onGenerateSmartGroups: () => void;
  onSelectSmartGroup: (group: SmartTopicGroup) => void;
  onSynthesizeGroup?: (group: SmartTopicGroup) => void;
  onClearSmartGroups: () => void;
  onStartBackfill: () => void;
  onStopBackfill: () => void;
  onStartHealthCheck?: () => void;
  onStopHealthCheck?: () => void;
  onOpenReader?: (bookmark: Bookmark) => void;
  onDeleteBookmark?: (bookmark: Bookmark) => void;
}

export function buildTopicSummaries(bookmarks: Bookmark[]): TopicSummary[] {
  const map = new Map<
    string,
    {
      name: string;
      count: number;
      unreadCount: number;
      lastSavedAt: string;
      sampleTitles: string[];
    }
  >();

  for (const bm of bookmarks) {
    for (const rawTag of bm.tags) {
      const key = rawTag.trim().toLowerCase();
      if (!key) continue;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          name: rawTag.trim(),
          count: 1,
          unreadCount: bm.isRead ? 0 : 1,
          lastSavedAt: bm.createdAt,
          sampleTitles: [bm.title],
        });
      } else {
        existing.count += 1;
        if (!bm.isRead) existing.unreadCount += 1;
        if (bm.createdAt > existing.lastSavedAt) {
          existing.lastSavedAt = bm.createdAt;
        }
        if (existing.sampleTitles.length < 2) {
          existing.sampleTitles.push(bm.title);
        }
      }
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return b.lastSavedAt.localeCompare(a.lastSavedAt);
  });
}

export function TopicsView({
  bookmarks,
  smartGroups,
  isClustering,
  clusterError,
  aiConfigured,
  unenrichedCount,
  backfillState,
  linkHealthProgress,
  onSelectTopic,
  onRenameTag,
  onDeleteTag,
  onMergeTag,
  onGenerateSmartGroups,
  onSelectSmartGroup,
  onSynthesizeGroup,
  onClearSmartGroups,
  onStartBackfill,
  onStopBackfill,
  onStartHealthCheck,
  onStopHealthCheck,
  onOpenReader,
  onDeleteBookmark,
}: TopicsViewProps) {
  const topics = useMemo(() => buildTopicSummaries(bookmarks), [bookmarks]);
  const duplicateTags = useMemo(() => findDuplicateTagCandidates(bookmarks), [bookmarks]);
  const [editingTag, setEditingTag] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const bookmarksById = useMemo(
    () => new Map(bookmarks.map((b) => [b.id, b])),
    [bookmarks]
  );
  const healthSummary = useMemo(() => {
    let ok = 0;
    let blocked = 0;
    const broken: Bookmark[] = [];
    for (const bm of bookmarks) {
      if (bm.linkHealth?.status === 'ok') ok += 1;
      else if (bm.linkHealth?.status === 'blocked') blocked += 1;
      else if (bm.linkHealth?.status === 'broken') broken.push(bm);
    }
    return { ok, blocked, broken, checked: ok + blocked + broken.length };
  }, [bookmarks]);

  const canCluster = aiConfigured && bookmarks.length >= 2 && !isClustering;
  const clusterDisabledReason = !aiConfigured
    ? 'AI grouping requires server AI configuration.'
    : bookmarks.length < 2
    ? 'Save at least 2 bookmarks to create smart groups.'
    : undefined;

  const progressPercent =
    backfillState && backfillState.total > 0
      ? Math.round((backfillState.current / backfillState.total) * 100)
      : 0;
  const healthPercent =
    linkHealthProgress && linkHealthProgress.total > 0
      ? Math.round((linkHealthProgress.current / linkHealthProgress.total) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Auto-Backfill / Enrichment Queue Strip */}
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

      <TopicMaintenancePanel
        duplicateTags={duplicateTags}
        bookmarksCount={bookmarks.length}
        linkHealthProgress={linkHealthProgress}
        healthPercent={healthPercent}
        healthSummary={healthSummary}
        onMergeTag={onMergeTag}
        onStartHealthCheck={onStartHealthCheck}
        onStopHealthCheck={onStopHealthCheck}
        onOpenReader={onOpenReader}
        onDeleteBookmark={onDeleteBookmark}
      />

      {/* Auto-organized flat topics */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-semibold text-[#11141A] dark:text-[#F2F4F8]">
              Topic tags
            </h2>
            <p className="mt-1 text-sm text-[#525C6B] dark:text-[#9DA5B4]">
              Click any topic to view its links, or rename tags inline across your library.
            </p>
          </div>
          <p className="text-xs font-mono tabular-nums text-[#6B7585] dark:text-[#768092]">
            {topics.length} {topics.length === 1 ? 'topic' : 'topics'}
          </p>
        </div>

        {topics.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#CFD5E0] dark:border-white/15 bg-white dark:bg-[#12151C] px-6 py-12 text-center">
            <Hash className="w-7 h-7 mx-auto text-[#6B7585] dark:text-[#768092] mb-2.5" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
              No topics discovered yet
            </h3>
            <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4] max-w-md mx-auto">
              Save a few links from the Dashboard and Waymark will automatically group them by topic here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {topics.map((topic) => {
              const isEditing = editingTag === topic.name;
              return (
                <div
                  key={topic.name}
                  className="group flex flex-col rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 hover:border-[#CFD5E0] dark:hover:border-white/[0.16] transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    {isEditing ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const cleaned = renameDraft.trim();
                          if (cleaned && cleaned !== topic.name) {
                            onRenameTag(topic.name, cleaned);
                          }
                          setEditingTag(null);
                        }}
                        className="flex items-center gap-1.5 flex-1 min-w-0"
                      >
                        <input
                          type="text"
                          autoFocus
                          aria-label={`Rename topic ${topic.name}`}
                          value={renameDraft}
                          onChange={(e) => setRenameDraft(e.target.value)}
                          className="min-w-0 flex-1 rounded-lg border border-[#2553D6] dark:border-[#4F7DF3] bg-[#F7F8FA] dark:bg-[#0B0D11] px-2.5 py-1 text-sm text-[#11141A] dark:text-[#F2F4F8]"
                        />
                        <button
                          type="submit"
                          aria-label="Confirm rename"
                          className="btn-press p-1.5 rounded-lg bg-[#2553D6] dark:bg-[#4F7DF3] text-white"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label="Cancel rename"
                          onClick={() => setEditingTag(null)}
                          className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSelectTopic(topic.name)}
                        className="text-left text-base font-semibold text-[#11141A] dark:text-[#F2F4F8] hover:text-[#2553D6] dark:hover:text-[#7398F8] transition-colors truncate"
                      >
                        {topic.name}
                      </button>
                    )}

                    {!isEditing && (
                      <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTag(topic.name);
                            setRenameDraft(topic.name);
                          }}
                          aria-label={`Rename ${topic.name}`}
                          title="Rename topic across library"
                          className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:text-[#11141A] dark:hover:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTag(topic.name)}
                          aria-label={`Remove topic ${topic.name} from all bookmarks`}
                          title="Remove tag from all bookmarks"
                          className="btn-press p-1.5 rounded-lg text-[#6B7585] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center gap-2 text-xs text-[#6B7585] dark:text-[#768092] tabular-nums">
                    <span>
                      {topic.count} {topic.count === 1 ? 'link' : 'links'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{topic.unreadCount} unread</span>
                    <span aria-hidden="true">·</span>
                    <span>Active {formatRelativeDate(topic.lastSavedAt)}</span>
                  </div>

                  <ul className="mt-3.5 space-y-1.5 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
                    {topic.sampleTitles.map((title, idx) => (
                      <li key={`${topic.name}-${idx}-${title}`} className="truncate">
                        {title}
                      </li>
                    ))}
                  </ul>

                  <div className="mt-auto pt-4">
                    <button
                      type="button"
                      onClick={() => onSelectTopic(topic.name)}
                      className="btn-press inline-flex items-center gap-1.5 text-xs font-medium text-[#2553D6] dark:text-[#7398F8] hover:underline"
                    >
                      Browse {topic.name}
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
