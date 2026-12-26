import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, WorkspaceUser } from '../types/bookmark';
import type { ConfirmationState } from './useBookmarkCollectionActions';
import {
  loadKnownWorkspaces,
  saveActiveUser,
} from '../utils/storage';
import { clearWorkspaceData } from '../utils/storage';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseSettingsActionsOptions {
  user: WorkspaceUser | null;
  activeWorkspaceId: string;
  bookmarks: Bookmark[];
  bookmarksRef: MutableRefObject<Bookmark[]>;
  addToast: AddToast;
  setUser: Dispatch<SetStateAction<WorkspaceUser | null>>;
  setKnownWorkspaces: Dispatch<SetStateAction<WorkspaceUser[]>>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  setConfirmState: Dispatch<SetStateAction<ConfirmationState | null>>;
  resetMaintenanceState: (clearReanalyzing?: boolean) => void;
  cancelSearch: () => void;
  clearWorkspaceData: (workspaceId: string) => void;
  setSearchHistory: Dispatch<SetStateAction<import('../types/bookmark').SearchHistoryItem[]>>;
  setSmartGroups: Dispatch<SetStateAction<import('../types/bookmark').SmartTopicGroup[]>>;
  setActiveSmartGroupId: Dispatch<SetStateAction<string | null>>;
  setDismissedResurfaceIds: Dispatch<SetStateAction<string[]>>;
  resetCaptureState: () => void;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
}

export function useSettingsActions({
  user,
  activeWorkspaceId,
  bookmarks,
  bookmarksRef,
  addToast,
  setUser,
  setKnownWorkspaces,
  setBookmarks,
  setConfirmState,
  resetMaintenanceState,
  cancelSearch,
  clearWorkspaceData: clearWorkspaceStorage,
  setSearchHistory,
  setSmartGroups,
  setActiveSmartGroupId,
  setDismissedResurfaceIds,
  resetCaptureState,
  setSelectedIds,
}: UseSettingsActionsOptions) {
  const handleUpdateUserName = useCallback((newName: string) => {
    if (!user) return;
    const updated = { ...user, name: newName };
    saveActiveUser(updated);
    setUser(updated);
    setKnownWorkspaces(loadKnownWorkspaces());
    addToast('success', 'Workspace name updated');
  }, [user, setUser, setKnownWorkspaces, addToast]);

  const handleClearSampleBookmarks = useCallback(() => {
    const removed = bookmarksRef.current.filter((bookmark) => bookmark.analysisSource === 'starter').length;
    const next = bookmarksRef.current.filter((bookmark) => bookmark.analysisSource !== 'starter');
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Removed ${removed} sample ${removed === 1 ? 'link' : 'links'}`);
  }, [bookmarksRef, setBookmarks, addToast]);

  const handleRequestDeleteAll = useCallback(() => {
    if (!user) return;
    setConfirmState({
      title: 'Permanently delete all saved data?',
      description: `This removes all ${bookmarks.length} bookmarks and search history stored in “${user.name}”. Export a JSON backup first if you want a copy.`,
      confirmLabel: 'Delete everything',
      onConfirm: () => {
        resetMaintenanceState();
        cancelSearch();
        clearWorkspaceStorage(activeWorkspaceId);
        bookmarksRef.current = [];
        setBookmarks([]);
        setSearchHistory([]);
        setSmartGroups([]);
        setActiveSmartGroupId(null);
        setDismissedResurfaceIds([]);
        resetCaptureState();
        setSelectedIds([]);
        setConfirmState(null);
        addToast('success', 'All saved bookmarks were deleted');
      },
    });
  }, [
    user,
    bookmarks.length,
    setConfirmState,
    resetMaintenanceState,
    cancelSearch,
    clearWorkspaceStorage,
    activeWorkspaceId,
    bookmarksRef,
    setBookmarks,
    setSearchHistory,
    setSmartGroups,
    setActiveSmartGroupId,
    setDismissedResurfaceIds,
    resetCaptureState,
    setSelectedIds,
    addToast,
  ]);

  return {
    handleUpdateUserName,
    handleClearSampleBookmarks,
    handleRequestDeleteAll,
  };
}
