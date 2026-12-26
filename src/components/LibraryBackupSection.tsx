import { useRef, type ChangeEvent } from 'react';
import { Download, Upload } from 'lucide-react';
import type { Bookmark } from '../types/bookmark';
import {
  exportBookmarksToCsv,
  exportBookmarksToJson,
  triggerFileDownload,
} from '../utils/importExport';

const MAX_IMPORT_BYTES = 10 * 1024 * 1024;

interface LibraryBackupSectionProps {
  bookmarks: Bookmark[];
  onImportFileContent: (content: string, fileName: string) => void;
  onImportError?: (message: string) => void;
}

export function LibraryBackupSection({
  bookmarks,
  onImportFileContent,
  onImportError,
}: LibraryBackupSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      if (file.size > MAX_IMPORT_BYTES) {
        onImportError?.('Selected file exceeds the 10 MB import limit.');
        return;
      }
      const content = await file.text();
      onImportFileContent(content, file.name);
    } catch {
      onImportError?.('Could not read the selected file.');
    } finally {
      event.target.value = '';
    }
  };

  return (
    <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">

      <section className="rounded-2xl border border-[#E5E8EE] dark:border-white/[0.08] bg-white dark:bg-[#12151C] p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#11141A] dark:text-[#F2F4F8]">
            Export &amp; import library
          </h3>
          <p className="mt-1 text-xs text-[#525C6B] dark:text-[#9DA5B4]">
            Export all {bookmarks.length} saved bookmarks as JSON or CSV, or import from a Waymark JSON file or standard browser HTML bookmarks export. Duplicates are skipped automatically.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={bookmarks.length === 0}
            title={bookmarks.length === 0 ? 'Save at least one bookmark before exporting.' : undefined}
            onClick={() =>
              triggerFileDownload(
                exportBookmarksToJson(bookmarks),
                `waymark-bookmarks-${new Date().toISOString().slice(0, 10)}.json`,
                'application/json'
              )
            }
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export JSON
          </button>

          <button
            type="button"
            disabled={bookmarks.length === 0}
            title={bookmarks.length === 0 ? 'Save at least one bookmark before exporting.' : undefined}
            onClick={() =>
              triggerFileDownload(
                exportBookmarksToCsv(bookmarks),
                `waymark-bookmarks-${new Date().toISOString().slice(0, 10)}.csv`,
                'text/csv;charset=utf-8'
              )
            }
            className="btn-press inline-flex items-center gap-2 rounded-xl border border-[#E5E8EE] dark:border-white/10 px-4 py-2 text-xs font-medium text-[#11141A] dark:text-[#F2F4F8] hover:bg-black/5 dark:hover:bg-white/5 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export CSV
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.html,.htm,application/json,text/html"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="btn-press inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-medium text-white bg-[#2553D6] hover:bg-[#1D44B8] dark:bg-[#4F7DF3] dark:hover:bg-[#3E6CE4]"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            Import JSON or HTML
          </button>
        </div>
      </section>
    </section>
  );
}
