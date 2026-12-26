import {
  useCallback,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { LinkHealthProgressState } from '../components/TopicsView';
import type { Bookmark } from '../types/bookmark';
import { checkLinkHealth } from '../utils/api';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseLinkHealthCheckOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  bookmarksRef: MutableRefObject<Bookmark[]>;
  isOnline: boolean;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
}

export function useLinkHealthCheck({
  activeUserIdRef,
  addToast,
  bookmarksRef,
  isOnline,
  setBookmarks,
}: UseLinkHealthCheckOptions) {
  const [linkHealthProgress, setLinkHealthProgress] = useState<LinkHealthProgressState | null>(null);
  const healthCancelRef = useRef(false);

  const handleStartHealthCheck = useCallback(async () => {
    if (!isOnline) {
      addToast('info', 'Offline mode', 'Checking link availability requires an internet connection.');
      return;
    }
    const queue = [...bookmarksRef.current];
    const workspaceId = activeUserIdRef.current;
    if (queue.length === 0 || !workspaceId) return;

    healthCancelRef.current = false;
    setLinkHealthProgress({
      running: true,
      current: 0,
      total: queue.length,
      currentTitle: queue[0].title,
    });

    let brokenCount = 0;
    let checkedCount = 0;

    for (let i = 0; i < queue.length; i += 1) {
      if (healthCancelRef.current || activeUserIdRef.current !== workspaceId) break;
      const bookmark = queue[i];
      setLinkHealthProgress({
        running: true,
        current: i + 1,
        total: queue.length,
        currentTitle: bookmark.title,
      });

      const result = await checkLinkHealth(bookmark.url);
      if (healthCancelRef.current || activeUserIdRef.current !== workspaceId) break;

      if (result.status === 'broken') brokenCount += 1;
      checkedCount += 1;

      setBookmarks((prev) =>
        prev.map((item) =>
          item.id === bookmark.id
            ? {
                ...item,
                linkHealth: {
                  status: result.status,
                  statusCode: result.statusCode,
                  checkedAt: new Date().toISOString(),
                  message: result.message,
                },
              }
            : item
        )
      );
    }

    if (activeUserIdRef.current !== workspaceId) return;
    const cancelled = healthCancelRef.current;
    setLinkHealthProgress(null);
    addToast(
      cancelled ? 'info' : brokenCount > 0 ? 'info' : 'success',
      cancelled ? 'Health check stopped' : 'Link health check complete',
      `Checked ${checkedCount} links${brokenCount > 0 ? ` — ${brokenCount} broken detected` : ' — no broken links found'}.`
    );
  }, [isOnline, addToast, activeUserIdRef, bookmarksRef, setBookmarks]);

  const handleStopHealthCheck = useCallback(() => {
    healthCancelRef.current = true;
  }, []);

  const resetLinkHealthCheck = useCallback(() => {
    healthCancelRef.current = true;
    setLinkHealthProgress(null);
  }, []);

  return {
    handleStartHealthCheck,
    handleStopHealthCheck,
    linkHealthProgress,
    resetLinkHealthCheck,
  };
}
