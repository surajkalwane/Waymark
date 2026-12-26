import { useMemo } from 'react';
import type { Bookmark, SmartTopicGroup } from '../types/bookmark';
import { findDuplicateTagCandidates } from '../utils/libraryInsights';
import { TopicMaintenancePanel } from './TopicMaintenancePanel';
import { SmartTopicGroupsPanel } from './SmartTopicGroupsPanel';
import { LibraryEnrichmentPanel } from './LibraryEnrichmentPanel';
import { TopicTagCollection } from './TopicTagCollection';
import { buildTopicSummaries } from '../utils/topicSummaries';
export { buildTopicSummaries } from '../utils/topicSummaries';
export type { TopicSummary } from '../utils/topicSummaries';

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

  const healthPercent =
    linkHealthProgress && linkHealthProgress.total > 0
      ? Math.round((linkHealthProgress.current / linkHealthProgress.total) * 100)
      : 0;

  return (
    <div className="space-y-8">
      <LibraryEnrichmentPanel
        unenrichedCount={unenrichedCount}
        aiConfigured={aiConfigured}
        backfillState={backfillState}
        onStartBackfill={onStartBackfill}
        onStopBackfill={onStopBackfill}
      />

      <SmartTopicGroupsPanel
        smartGroups={smartGroups}
        isClustering={isClustering}
        clusterError={clusterError}
        aiConfigured={aiConfigured}
        canCluster={canCluster}
        clusterDisabledReason={clusterDisabledReason}
        bookmarksById={bookmarksById}
        onClearSmartGroups={onClearSmartGroups}
        onGenerateSmartGroups={onGenerateSmartGroups}
        onSelectSmartGroup={onSelectSmartGroup}
        onSynthesizeGroup={onSynthesizeGroup}
      />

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

      <TopicTagCollection
        topics={topics}
        onSelectTopic={onSelectTopic}
        onRenameTag={onRenameTag}
        onDeleteTag={onDeleteTag}
      />

    </div>
  );
}
