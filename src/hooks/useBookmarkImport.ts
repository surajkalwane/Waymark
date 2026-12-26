import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark } from '../types/bookmark';
import { buildImportedBookmarkRecords } from '../utils/bookmarkImport';
import { parseImportedBookmarks } from '../utils/importExport';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseBookmarkImportOptions {
  addToast: AddToast;
  bookmarksRef: MutableRefObject<Bookmark[]>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
}

export function useBookmarkImport({
  addToast,
  bookmarksRef,
  setBookmarks,
}: UseBookmarkImportOptions) {
  const handleImportFile = useCallback(
    (content: string, fileName: string) => {
      const parsed = parseImportedBookmarks(content);
      if (parsed.error) {
        addToast('error', 'Import failed', parsed.error);
        return;
      }

      const result = buildImportedBookmarkRecords(
        bookmarksRef.current,
        parsed.items,
        new Date().toISOString(),
        () => `imp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      );

      if (result.importedCount > 0) {
        bookmarksRef.current = result.bookmarks;
        setBookmarks(result.bookmarks);
      }

      addToast(
        result.importedCount > 0 ? 'success' : 'info',
        `Imported ${result.importedCount} ${result.importedCount === 1 ? 'link' : 'links'} from ${fileName}`,
        `${result.duplicates} duplicate${result.duplicates === 1 ? '' : 's'} skipped${parsed.skippedInvalid
          ? `, ${parsed.skippedInvalid} invalid skipped`
          : ''
        }.`
      );
    },
    [addToast, bookmarksRef, setBookmarks]
  );

  return { handleImportFile };
}
