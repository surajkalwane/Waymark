import { useEffect, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type {
  Bookmark,
  SearchHistoryItem,
  SmartTopicGroup,
  UserPreferences,
  WorkspaceUser,
} from '../types/bookmark';
import { fetchServerHealth, type ServerHealthResponse } from '../utils/api';
import {
  saveBookmarks,
  savePreferences,
  saveSearchHistory,
  saveSmartGroups,
} from '../utils/storage';

interface UseWorkspacePersistenceOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  bookmarks: Bookmark[];
  bookmarksRef: MutableRefObject<Bookmark[]>;
  isOnline: boolean;
  preferences: UserPreferences;
  searchHistory: SearchHistoryItem[];
  setServerHealth: Dispatch<SetStateAction<ServerHealthResponse | null>>;
  smartGroups: SmartTopicGroup[];
  user: WorkspaceUser | null;
}

export function useWorkspacePersistence({
  activeUserIdRef,
  bookmarks,
  bookmarksRef,
  isOnline,
  preferences,
  searchHistory,
  setServerHealth,
  smartGroups,
  user,
}: UseWorkspacePersistenceOptions) {
  useEffect(() => {
    activeUserIdRef.current = user?.id ?? null;
  }, [user?.id]);

  useEffect(() => {
    bookmarksRef.current = bookmarks;
  }, [bookmarks]);

  // Hydrate health status initially and when reconnecting.
  useEffect(() => {
    if (!isOnline) return;
    fetchServerHealth()
      .then((health) => setServerHealth(health))
      .catch(() => setServerHealth(null));
  }, [isOnline]);

  // Sync the root dark class with the saved theme preference.
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  // Persist the active workspace's data whenever it changes.
  useEffect(() => {
    if (!user) return;
    saveBookmarks(user.id, bookmarks);
  }, [user, bookmarks]);

  useEffect(() => {
    if (!user) return;
    savePreferences(user.id, preferences);
  }, [user, preferences]);

  useEffect(() => {
    if (!user) return;
    saveSearchHistory(user.id, searchHistory);
  }, [user, searchHistory]);

  useEffect(() => {
    if (!user) return;
    saveSmartGroups(user.id, smartGroups);
  }, [user, smartGroups]);
}
