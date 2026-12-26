import { useCallback, useState, type MutableRefObject } from 'react';
import type { BatchSaveProgress, SaveLinkOptions } from '../components/SaveLinkBar';
import type { ToastItem } from '../components/ToastHost';
import { validateAndPrepareUrl } from '../utils/urlUtils';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseBatchBookmarkCaptureOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  handleSaveUrl: (rawUrl: string, options?: SaveLinkOptions) => Promise<boolean>;
  onBatchFinished: () => void;
}

export function useBatchBookmarkCapture({
  activeUserIdRef,
  addToast,
  handleSaveUrl,
  onBatchFinished,
}: UseBatchBookmarkCaptureOptions) {
  const [batchProgress, setBatchProgress] = useState<BatchSaveProgress | null>(null);

  const handleSaveBatchUrls = useCallback(
    async (urls: string[], options?: SaveLinkOptions): Promise<boolean> => {
      if (urls.length === 0) return false;
      const workspaceId = activeUserIdRef.current;
      let savedCount = 0;

      for (let i = 0; i < urls.length; i += 1) {
        if (activeUserIdRef.current !== workspaceId) break;
        const checked = validateAndPrepareUrl(urls[i]);
        setBatchProgress({
          current: i + 1,
          total: urls.length,
          currentDomain: checked.valid ? checked.domain : urls[i],
        });
        const saved = await handleSaveUrl(urls[i], { ...options, silent: true });
        if (saved) savedCount += 1;
      }

      setBatchProgress(null);
      onBatchFinished();
      if (savedCount > 0) {
        addToast(
          'success',
          `Saved ${savedCount} ${savedCount === 1 ? 'link' : 'links'}`,
          savedCount < urls.length
            ? `${urls.length - savedCount} skipped as duplicates or unreachable.`
            : undefined
        );
      } else {
        addToast('info', 'No new links saved', 'All selected links were already saved or could not be reached.');
      }
      return savedCount > 0;
    },
    [activeUserIdRef, handleSaveUrl, onBatchFinished, addToast]
  );

  const resetBatchProgress = useCallback(() => {
    setBatchProgress(null);
  }, []);

  return { batchProgress, handleSaveBatchUrls, resetBatchProgress };
}
