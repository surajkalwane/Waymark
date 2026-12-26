import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type {
  Bookmark,
  SearchHistoryItem,
  SmartTopicGroup,
  WorkspaceUser,
} from '../types/bookmark';
import type { ConfirmationState } from './useBookmarkCollectionActions';
import { clearWorkspaceData, loadKnownWorkspaces, saveActiveUser } from '../utils/storage';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseWorkspaceSettingsActionsOptions {
  activeWorkspaceId: string;
  addToast: AddToast;
  bookmarks: Bookmark[];
  bookmarksRef: MutableRefObject<Bookmark[]>;
  cancelSearch: () => void;
  resetCaptureState: () => void;
  resetMaintenanceState: () => void;
  setActiveSmartGroupId: Dispatch<SetStateAction<string | null>>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  setConfirmState: Dispatch<SetStateAction<ConfirmationState | null>>;
  setDismissedResurfaceIds: Dispatch<SetStateAction<string[]>>;
  setKnownWorkspaces: Dispatch<SetStateAction<WorkspaceUser[]>>;
  setSearchHistory: Dispatch<SetStateAction<SearchHistoryItem[]>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  setSmartGroups: Dispatch<SetStateAction<SmartTopicGroup[]>>;
  setUser: Dispatch<SetStateAction<WorkspaceUser | null>>;
  user: WorkspaceUser | null;
}

export function useWorkspaceSettingsActions({
  activeWorkspaceId,
  addToast,
  bookmarks,
  bookmarksRef,
  cancelSearch,
  resetCaptureState,
  resetMaintenanceState,
  setActiveSmartGroupId,
  setBookmarks,
  setConfirmState,
  setDismissedResurfaceIds,
  setKnownWorkspaces,
  setSearchHistory,
  setSelectedIds,
  setSmartGroups,
  setUser,
  user,
}: UseWorkspaceSettingsActionsOptions) {
  const handleUpdateUserName = useCallback(
    (newName: string) => {
      if (!user) return;
      const updated = { ...user, name: newName };
      saveActiveUser(updated);
      setUser(updated);
      setKnownWorkspaces(loadKnownWorkspaces());
      addToast('success', 'Workspace name updated');
    },
    [user, setUser, setKnownWorkspaces, addToast]
  );

  const handleClearSampleBookmarks = useCallback(() => {
    const removed = bookmarksRef.current.filter((bookmark) => bookmark.analysisSource === 'starter').length;
    const next = bookmarksRef.current.filter((bookmark) => bookmark.analysisSource !== 'starter');
    bookmarksRef.current = next;
    setBookmarks(next);
    addToast('success', `Removed ${removed} sample ${removed === 1 ? 'link' : 'links'}`);
  }, [bookmarksRef, setBookmarks, addToast]);

  const requestDeleteAll = useCallback(() => {
    if (!user) return;
    setConfirmState({
      title: 'Permanently delete all saved data?',
      description: `This removes all ${bookmarks.length} bookmarks and search history stored in “${user.name}”. Export a JSON backup first if you want a copy.`,
      confirmLabel: 'Delete everything',
      onConfirm: () => {
        resetMaintenanceState();
        cancelSearch();
        clearWorkspaceData(activeWorkspaceId);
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
    activeWorkspaceId,
    resetMaintenanceState,
    cancelSearch,
    bookmarksRef,
    setBookmarks,
    setSearchHistory,
    setSmartGroups,
    setActiveSmartGroupId,
    setDismissedResurfaceIds,
    resetCaptureState,
    setSelectedIds,
    setConfirmState,
    addToast,
  ]);

  return {
    handleUpdateUserName,
    handleClearSampleBookmarks,
    requestDeleteAll,
  };
}
