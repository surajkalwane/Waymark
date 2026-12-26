import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { SaveLinkOptions } from '../components/SaveLinkBar';
import type { ToastItem } from '../components/ToastHost';
import type {
  Bookmark,
  UserPreferences,
  WorkspaceUser,
} from '../types/bookmark';
import {
  fetchServerHealth,
  previewLink,
  type PreviewMetadata,
  type ServerHealthResponse,
} from '../utils/api';
import {
  getPendingOfflineSyncBookmarks,
  isNetworkOfflineError,
  shouldRetryOfflineSync,
} from '../utils/offlineSync';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseOfflineBookmarkSyncOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  bookmarksRef: MutableRefObject<Bookmark[]>;
  isOnline: boolean;
  pendingOfflineCount: number;
  preferences: Pick<UserPreferences, 'autoAnalyze' | 'enableSemanticSearch'>;
  serverHealth: ServerHealthResponse | null;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  setServerHealth: Dispatch<SetStateAction<ServerHealthResponse | null>>;
  user: WorkspaceUser | null;
  enrichBookmarkInBackground: (
    bookmarkId: string,
    workspaceId: string,
    meta: PreviewMetadata,
    initialOptions?: SaveLinkOptions
  ) => Promise<void>;
}

export function useOfflineBookmarkSync({
  activeUserIdRef,
  addToast,
  bookmarksRef,
  isOnline,
  pendingOfflineCount,
  preferences,
  serverHealth,
  setBookmarks,
  setServerHealth,
  user,
  enrichBookmarkInBackground,
}: UseOfflineBookmarkSyncOptions) {
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);
  const offlineSyncRunningRef = useRef(false);
  const wasOfflineRef = useRef(!isOnline);

  const syncPendingOfflineBookmarks = useCallback(async () => {
    const workspaceId = activeUserIdRef.current;
    if (!workspaceId || !isOnline || offlineSyncRunningRef.current) return;

    const queue = getPendingOfflineSyncBookmarks(bookmarksRef.current);
    if (queue.length === 0) return;

    offlineSyncRunningRef.current = true;
    setIsSyncingOffline(true);

    let health = serverHealth;
    if (!health) {
      health = await fetchServerHealth().catch(() => null);
      if (health && activeUserIdRef.current === workspaceId) {
        setServerHealth(health);
      }
    }

    let syncedCount = 0;

    try {
      for (const bm of queue) {
        if (!navigator.onLine || activeUserIdRef.current !== workspaceId) break;
        try {
          const previewRes = await previewLink(bm.url);
          if (activeUserIdRef.current !== workspaceId) break;

          const meta = previewRes.metadata;
          const hasExtractableText = Boolean(meta.description || meta.mainText);
          const shouldEnrich =
            Boolean(health?.aiConfigured) &&
            ((preferences.autoAnalyze && hasExtractableText) || preferences.enableSemanticSearch);
          const now = new Date().toISOString();

          const updateBookmarkRecord = (item: Bookmark): Bookmark => {
            if (item.id !== bm.id) return item;
            return {
              ...item,
              url: meta.url || item.url,
              domain: meta.domain || item.domain,
              title: item.manuallyEdited ? item.title : meta.title || item.title,
              description: meta.description || item.description,
              thumbnail: meta.thumbnail || item.thumbnail,
              favicon: meta.favicon || item.favicon,
              author: meta.author || item.author,
              publishedAt: meta.publishedAt || item.publishedAt,
              contentType: item.manuallyEdited
                ? item.contentType
                : meta.detectedTypeHint || item.contentType,
              mainTextExcerpt: meta.mainText
                ? meta.mainText.slice(0, 12000)
                : item.mainTextExcerpt,
              extractionStatus: previewRes.ok ? (previewRes.partial ? 'partial' : 'ok') : 'failed',
              extractionMessage: previewRes.error || previewRes.warning || null,
              analysisSource: hasExtractableText
                ? item.analysisSource
                : item.summary
                ? item.analysisSource
                : 'unavailable',
              analysisStatus: shouldEnrich ? 'analyzing' : 'idle',
              analysisWarning: hasExtractableText
                ? null
                : previewRes.error ||
                  previewRes.warning ||
                  'Webpage content could not be extracted, so no summary was generated.',
              pendingOfflineSync: shouldRetryOfflineSync(previewRes.ok),
              updatedAt: now,
            };
          };

          bookmarksRef.current = bookmarksRef.current.map(updateBookmarkRecord);
          setBookmarks((prev) => prev.map(updateBookmarkRecord));
          if (previewRes.ok) syncedCount += 1;

          if (shouldEnrich) {
            void enrichBookmarkInBackground(bm.id, workspaceId, meta, {
              note: bm.notes,
              tags: bm.tags,
            });
          }
        } catch (err) {
          if (isNetworkOfflineError(err, navigator.onLine)) {
            break;
          }
          const failUpdate = (item: Bookmark): Bookmark =>
            item.id === bm.id
              ? {
                  ...item,
                  pendingOfflineSync: false,
                  extractionStatus: 'failed',
                  extractionMessage:
                    err instanceof Error ? err.message : 'Could not fetch this URL during sync.',
                  updatedAt: new Date().toISOString(),
                }
              : item;
          bookmarksRef.current = bookmarksRef.current.map(failUpdate);
          setBookmarks((prev) => prev.map(failUpdate));
        }
      }
    } finally {
      offlineSyncRunningRef.current = false;
      setIsSyncingOffline(false);
    }

    if (syncedCount > 0 && activeUserIdRef.current === workspaceId) {
      addToast(
        'success',
        `Synced ${syncedCount} offline ${syncedCount === 1 ? 'link' : 'links'}`,
        'Fetched webpage details and refreshed your library.'
      );
    }
  }, [
    activeUserIdRef,
    isOnline,
    serverHealth,
    preferences.autoAnalyze,
    preferences.enableSemanticSearch,
    bookmarksRef,
    setBookmarks,
    setServerHealth,
    enrichBookmarkInBackground,
    addToast,
  ]);

  useEffect(() => {
    if (!user) return;
    if (!isOnline) {
      if (!wasOfflineRef.current) {
        wasOfflineRef.current = true;
        addToast(
          'info',
          'You are offline',
          'Browse, search, and save links locally — queued links will sync when back online.'
        );
      }
      return;
    }

    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      if (pendingOfflineCount === 0) {
        addToast('success', 'Back online', 'Full AI search and webpage capture restored.');
      }
    }

    if (pendingOfflineCount > 0) {
      void syncPendingOfflineBookmarks();
    }
  }, [
    user,
    isOnline,
    pendingOfflineCount,
    syncPendingOfflineBookmarks,
    addToast,
  ]);

  return { isSyncingOffline, syncPendingOfflineBookmarks };
}
