import { Trash2 } from 'lucide-react';

interface PrivacyDataManagementSectionProps {
  sampleCount: number;
  bookmarkCount: number;
  onClearSampleBookmarks: () => void;
  onRequestDeleteAll: () => void;
}

export function PrivacyDataManagementSection({
  sampleCount,
  bookmarkCount,
  onClearSampleBookmarks,
  onRequestDeleteAll,
}: PrivacyDataManagementSectionProps) {
  return (
    <section className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.03] p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-rose-700 dark:text-rose-400">
          Privacy &amp; data management
        </h3>
        <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
          Remove the starter sample links or permanently erase every bookmark and search entry stored in this workspace.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {sampleCount > 0 && (
          <button
            type="button"
            onClick={onClearSampleBookmarks}
            className="btn-press rounded-xl border border-[#E5E8EE] dark:border-white/10 bg-white dark:bg-[#171B24] px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5"
          >
            Remove {sampleCount} sample {sampleCount === 1 ? 'link' : 'links'}
          </button>
        )}
        <button
          type="button"
          disabled={bookmarkCount === 0}
          title={bookmarkCount === 0 ? 'There are no saved bookmarks to delete.' : undefined}
          onClick={onRequestDeleteAll}
          className="btn-press inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          Delete all saved data
        </button>
      </div>
    </section>
  );
}
