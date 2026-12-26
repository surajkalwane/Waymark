import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ConfirmationState } from './useBookmarkCollectionActions';
import type {
  Bookmark,
  NavSection,
  SortOption,
  SearchHistoryItem,
  SmartTopicGroup,
  UserPreferences,
  ViewMode,
  WorkspaceUser,
} from '../types/bookmark';
import type { ToastItem } from '../components/ToastHost';
import {
  loadBookmarks,
  loadKnownWorkspaces,
  loadPreferences,
  loadSearchHistory,
  loadSmartGroups,
  saveActiveUser,
} from '../utils/storage';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseWorkspaceSessionOptions {
  bookmarksRef: MutableRefObject<Bookmark[]>;
  addToast: AddToast;
  clearSearch: () => void;
  resetIntelligence: () => void;
  resetMaintenanceState: (clearReanalyzing?: boolean) => void;
  resetCaptureState: () => void;
  setKnownWorkspaces: Dispatch<SetStateAction<WorkspaceUser[]>>;
  setUser: Dispatch<SetStateAction<WorkspaceUser | null>>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  setPreferences: Dispatch<SetStateAction<UserPreferences>>;
  setViewMode: Dispatch<SetStateAction<ViewMode>>;
  setSortBy: Dispatch<SetStateAction<SortOption>>;
  setSearchHistory: Dispatch<SetStateAction<SearchHistoryItem[]>>;
  setSmartGroups: Dispatch<SetStateAction<SmartTopicGroup[]>>;
  setActiveSmartGroupId: Dispatch<SetStateAction<string | null>>;
  setActiveNav: Dispatch<SetStateAction<NavSection>>;
  setSelectedIds: Dispatch<SetStateAction<string[]>>;
  setSearchInput: Dispatch<SetStateAction<string>>;
  setReaderBookmarkId: Dispatch<SetStateAction<string | null>>;
  setEditingBookmarkId: Dispatch<SetStateAction<string | null>>;
  setCommandPaletteOpen: Dispatch<SetStateAction<boolean>>;
  setConfirmState: Dispatch<SetStateAction<ConfirmationState | null>>;
  setMobileMenuOpen: Dispatch<SetStateAction<boolean>>;
  setDismissedResurfaceIds: Dispatch<SetStateAction<string[]>>;
}

export function useWorkspaceSession({
  bookmarksRef,
  addToast,
  clearSearch,
  resetIntelligence,
  resetMaintenanceState,
  resetCaptureState,
  setKnownWorkspaces,
  setUser,
  setBookmarks,
  setPreferences,
  setViewMode,
  setSortBy,
  setSearchHistory,
  setSmartGroups,
  setActiveSmartGroupId,
  setActiveNav,
  setSelectedIds,
  setSearchInput,
  setReaderBookmarkId,
  setEditingBookmarkId,
  setCommandPaletteOpen,
  setConfirmState,
  setMobileMenuOpen,
  setDismissedResurfaceIds,
}: UseWorkspaceSessionOptions) {
  const handleSignIn = useCallback((nextUser: WorkspaceUser) => {
    resetMaintenanceState(true);
    clearSearch();
    resetIntelligence();
    saveActiveUser(nextUser);
    const nextPrefs = loadPreferences(nextUser.id);
    const nextBookmarks = loadBookmarks(nextUser.id);
    bookmarksRef.current = nextBookmarks;
    setKnownWorkspaces(loadKnownWorkspaces());
    setUser(nextUser);
    setBookmarks(nextBookmarks);
    setPreferences(nextPrefs);
    setViewMode(nextPrefs.defaultViewMode);
    setSortBy(nextPrefs.defaultSort);
    setSearchHistory(loadSearchHistory(nextUser.id));
    setSmartGroups(loadSmartGroups(nextUser.id));
    setActiveSmartGroupId(null);
    setActiveNav('dashboard');
    setSelectedIds([]);
    setSearchInput('');
    setReaderBookmarkId(null);
    setEditingBookmarkId(null);
    resetCaptureState();
    setCommandPaletteOpen(false);
    setConfirmState(null);
    setMobileMenuOpen(false);
    setDismissedResurfaceIds([]);
    addToast('success', `Signed in to ${nextUser.name}`);
  }, [
    resetMaintenanceState,
    clearSearch,
    resetIntelligence,
    bookmarksRef,
    setKnownWorkspaces,
    setUser,
    setBookmarks,
    setPreferences,
    setViewMode,
    setSortBy,
    setSearchHistory,
    setSmartGroups,
    setActiveSmartGroupId,
    setActiveNav,
    setSelectedIds,
    setSearchInput,
    setReaderBookmarkId,
    setEditingBookmarkId,
    resetCaptureState,
    setCommandPaletteOpen,
    setConfirmState,
    setMobileMenuOpen,
    setDismissedResurfaceIds,
    addToast,
  ]);

  const handleSignOut = useCallback(() => {
    resetMaintenanceState(true);
    clearSearch();
    resetIntelligence();
    saveActiveUser(null);
    bookmarksRef.current = [];
    setUser(null);
    setBookmarks([]);
    setSelectedIds([]);
    setActiveSmartGroupId(null);
    setSearchInput('');
    setReaderBookmarkId(null);
    setEditingBookmarkId(null);
    resetCaptureState();
    setCommandPaletteOpen(false);
    setConfirmState(null);
    setMobileMenuOpen(false);
  }, [
    resetMaintenanceState,
    clearSearch,
    resetIntelligence,
    bookmarksRef,
    setUser,
    setBookmarks,
    setSelectedIds,
    setActiveSmartGroupId,
    setSearchInput,
    setReaderBookmarkId,
    setEditingBookmarkId,
    resetCaptureState,
    setCommandPaletteOpen,
    setConfirmState,
    setMobileMenuOpen,
  ]);

  return { handleSignIn, handleSignOut };
}
