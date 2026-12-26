import { BrokenLinkCheckerPanel, type TopicMaintenanceHealthSummary, type TopicMaintenanceLinkHealthProgress } from './BrokenLinkCheckerPanel';
import { DuplicateTagMergerPanel } from './DuplicateTagMergerPanel';
import type { Bookmark } from '../types/bookmark';
import type { DuplicateTagCandidate } from '../utils/libraryInsights';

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
        <DuplicateTagMergerPanel
          duplicateTags={duplicateTags}
          onMergeTag={onMergeTag}
        />
        <BrokenLinkCheckerPanel
          bookmarksCount={bookmarksCount}
          linkHealthProgress={linkHealthProgress}
          healthPercent={healthPercent}
          healthSummary={healthSummary}
          onStartHealthCheck={onStartHealthCheck}
          onStopHealthCheck={onStopHealthCheck}
          onOpenReader={onOpenReader}
          onDeleteBookmark={onDeleteBookmark}
        />

      </div>
    </section>
  );
}
