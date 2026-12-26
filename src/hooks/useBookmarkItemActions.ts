import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { Bookmark, BookmarkHighlight } from '../types/bookmark';
import type { ToastItem } from '../components/ToastHost';
import type { ConfirmationState } from './useBookmarkCollectionActions';
import {
  markBookmarkViewed,
  toggleBookmarkFavorite,
  toggleBookmarkRead,
  updateBookmarkHighlights,
} from '../utils/bookmarkMutations';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseBookmarkItemActionsOptions {
  bookmarksRef: MutableRefObject<Bookmark[]>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  editingBookmarkId: string | null;
  readerBookmarkId: string | null;
  setEditingBookmarkId: Dispatch<SetStateAction<string | null>>;
  setReaderBookmarkId: Dispatch<SetStateAction<string | null>>;
  setConfirmState: Dispatch<SetStateAction<ConfirmationState | null>>;
  addToast: AddToast;
}

export function useBookmarkItemActions({
  bookmarksRef,
  setBookmarks,
  setSelectedIds,
  editingBookmarkId,
  readerBookmarkId,
  setEditingBookmarkId,
  setReaderBookmarkId,
  setConfirmState,
  addToast,
}: UseBookmarkItemActionsOptions) {
  const toggleFavorite = useCallback((id: string) => {
    setBookmarks((prev) => toggleBookmarkFavorite(prev, id, new Date().toISOString()));
  }, [setBookmarks]);

  const toggleRead = useCallback((id: string) => {
    setBookmarks((prev) => toggleBookmarkRead(prev, id, new Date().toISOString()));
  }, [setBookmarks]);

  const markViewed = useCallback((bookmark: Bookmark) => {
    setBookmarks((prev) => markBookmarkViewed(prev, bookmark.id, new Date().toISOString()));
  }, [setBookmarks]);

  const openReaderForBookmark = useCallback(
    (bookmark: Bookmark) => {
      markViewed(bookmark);
      setReaderBookmarkId(bookmark.id);
    },
    [markViewed, setReaderBookmarkId]
  );

  const handleUpdateHighlights = useCallback(
    (id: string, highlights: BookmarkHighlight[]) => {
      setBookmarks((prev) =>
        updateBookmarkHighlights(prev, id, highlights, new Date().toISOString())
      );
    },
    [setBookmarks]
  );

  const updateBookmark = useCallback(
    (id: string, updates: Partial<Bookmark>) => {
      setBookmarks((prev) => prev.map((bookmark) => (
        bookmark.id === id ? { ...bookmark, ...updates } : bookmark
      )));
      addToast('success', 'Changes saved');
    },
    [setBookmarks, addToast]
  );

  const requestDeleteBookmark = useCallback(
    (bookmark: Bookmark) => {
      setConfirmState({
        title: 'Delete this bookmark?',
        description: `“${bookmark.title}” and its personal notes will be permanently removed from your library.`,
        confirmLabel: 'Delete permanently',
        onConfirm: () => {
          bookmarksRef.current = bookmarksRef.current.filter((item) => item.id !== bookmark.id);
          setBookmarks((prev) => prev.filter((item) => item.id !== bookmark.id));
          setSelectedIds((prev) => prev.filter((id) => id !== bookmark.id));
          if (editingBookmarkId === bookmark.id) setEditingBookmarkId(null);
          if (readerBookmarkId === bookmark.id) setReaderBookmarkId(null);
          setConfirmState(null);
          addToast('success', 'Bookmark deleted');
        },
      });
    },
    [
      bookmarksRef,
      setBookmarks,
      setSelectedIds,
      editingBookmarkId,
      readerBookmarkId,
      setEditingBookmarkId,
      setReaderBookmarkId,
      setConfirmState,
      addToast,
    ]
  );

  const copyText = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      try {
        await navigator.clipboard.writeText(text);
        addToast('success', label);
      } catch {
        addToast('error', 'Could not copy automatically', 'Please select and copy the text manually.');
      }
    },
    [addToast]
  );

  const copyUrl = useCallback(
    async (url: string) => {
      await copyText(url, 'Link copied to clipboard');
    },
    [copyText]
  );

  return {
    toggleFavorite,
    toggleRead,
    markViewed,
    openReaderForBookmark,
    handleUpdateHighlights,
    updateBookmark,
    requestDeleteBookmark,
    copyText,
    copyUrl,
  };
}
