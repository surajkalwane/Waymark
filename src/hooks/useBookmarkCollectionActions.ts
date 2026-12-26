import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { Bookmark } from '../types/bookmark';
import type { ToastItem } from '../components/ToastHost';
import {
  addTagToBookmarks,
  deleteBookmarksByIds,
  markBookmarksRead,
  mergeBookmarkTags,
  removeBookmarkTag,
  renameBookmarkTag,
} from '../utils/bookmarkMutations';

export interface ConfirmationState {
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => void;
}

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseBookmarkCollectionActionsOptions {
  bookmarksRef: MutableRefObject<Bookmark[]>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  selectedIds: string[];
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  bulkTagInput: string;
  setBulkTagInput: Dispatch<SetStateAction<string>>;
  filterTopic: string;
  setFilterTopic: Dispatch<SetStateAction<string>>;
  setConfirmState: Dispatch<SetStateAction<ConfirmationState | null>>;
  addToast: AddToast;
}

export function useBookmarkCollectionActions({
  bookmarksRef,
  setBookmarks,
  selectedIds,
  setSelectedIds,
  bulkTagInput,
  setBulkTagInput,
  filterTopic,
  setFilterTopic,
  setConfirmState,
  addToast,
}: UseBookmarkCollectionActionsOptions) {
  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, [setSelectedIds]);

  const bulkMarkRead = useCallback((read: boolean) => {
    const next = markBookmarksRead(
      bookmarksRef.current,
      selectedIds,
      read,
      new Date().toISOString()
    );
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Marked ${selectedIds.length} as ${read ? 'read' : 'unread'}`);
    setSelectedIds([]);
  }, [bookmarksRef, selectedIds, setBookmarks, addToast, setSelectedIds]);

  const bulkAddTag = useCallback(() => {
    const tag = bulkTagInput.trim();
    if (!tag) return;
    const next = addTagToBookmarks(
      bookmarksRef.current,
      selectedIds,
      tag,
      new Date().toISOString()
    );
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Added “${tag}” to ${selectedIds.length} bookmarks`);
    setBulkTagInput('');
    setSelectedIds([]);
  }, [
    bookmarksRef,
    selectedIds,
    bulkTagInput,
    setBookmarks,
    addToast,
    setBulkTagInput,
    setSelectedIds,
  ]);

  const requestBulkDelete = useCallback(() => {
    const count = selectedIds.length;
    setConfirmState({
      title: `Delete ${count} selected ${count === 1 ? 'bookmark' : 'bookmarks'}?`,
      description: 'These links and their notes will be permanently removed from this workspace.',
      confirmLabel: `Delete ${count}`,
      onConfirm: () => {
        const next = deleteBookmarksByIds(bookmarksRef.current, selectedIds);
        bookmarksRef.current = next;
        setBookmarks(next);
        setSelectedIds([]);
        setConfirmState(null);
        addToast('success', `Deleted ${count} ${count === 1 ? 'bookmark' : 'bookmarks'}`);
      },
    });
  }, [selectedIds, setConfirmState, bookmarksRef, setBookmarks, setSelectedIds, addToast]);

  const handleRenameTag = useCallback((oldName: string, newName: string) => {
    const oldLower = oldName.toLowerCase();
    const next = renameBookmarkTag(
      bookmarksRef.current,
      oldName,
      newName,
      new Date().toISOString()
    );
    bookmarksRef.current = next;
    setBookmarks(next);
    if (filterTopic.toLowerCase() === oldLower) setFilterTopic(newName);
    addToast('success', 'Topic renamed', `“${oldName}” is now “${newName}”.`);
  }, [bookmarksRef, setBookmarks, filterTopic, setFilterTopic, addToast]);

  const handleDeleteTag = useCallback((tagName: string) => {
    const lower = tagName.toLowerCase();
    const next = removeBookmarkTag(
      bookmarksRef.current,
      tagName,
      new Date().toISOString()
    );
    bookmarksRef.current = next;
    setBookmarks(next);
    if (filterTopic.toLowerCase() === lower) setFilterTopic('all');
    addToast('success', `Removed topic “${tagName}”`);
  }, [bookmarksRef, setBookmarks, filterTopic, setFilterTopic, addToast]);

  const handleMergeTag = useCallback((sourceTag: string, targetTag: string) => {
    const srcLower = sourceTag.toLowerCase();
    const { bookmarks: next, affected } = mergeBookmarkTags(
      bookmarksRef.current,
      sourceTag,
      targetTag,
      new Date().toISOString()
    );
    bookmarksRef.current = next;
    setBookmarks(next);
    if (filterTopic.toLowerCase() === srcLower) setFilterTopic(targetTag);
    addToast(
      'success',
      'Tags merged',
      `Merged “${sourceTag}” into “${targetTag}” across ${affected} ${affected === 1 ? 'link' : 'links'}.`
    );
  }, [bookmarksRef, setBookmarks, filterTopic, setFilterTopic, addToast]);

  return {
    toggleSelect,
    bulkMarkRead,
    bulkAddTag,
    requestBulkDelete,
    handleRenameTag,
    handleDeleteTag,
    handleMergeTag,
  };
}
