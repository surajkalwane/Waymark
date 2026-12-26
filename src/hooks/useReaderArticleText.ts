import {
  useCallback,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark } from '../types/bookmark';
import { previewLink } from '../utils/api';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseReaderArticleTextOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  isOnline: boolean;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
}

export function useReaderArticleText({
  activeUserIdRef,
  addToast,
  isOnline,
  setBookmarks,
}: UseReaderArticleTextOptions) {
  const [fetchingReaderTextId, setFetchingReaderTextId] = useState<string | null>(null);

  const handleFetchArticleText = useCallback(
    async (bookmark: Bookmark) => {
      if (!isOnline) {
        addToast('info', 'Offline mode', 'Fetching article text requires an internet connection.');
        return;
      }
      const workspaceId = activeUserIdRef.current;
      setFetchingReaderTextId(bookmark.id);
      try {
        const previewRes = await previewLink(bookmark.url);
        if (activeUserIdRef.current !== workspaceId) return;
        const meta = previewRes.metadata;
        setBookmarks((prev) =>
          prev.map((b) =>
            b.id === bookmark.id
              ? {
                  ...b,
                  description: meta.description || b.description,
                  thumbnail: meta.thumbnail || b.thumbnail,
                  favicon: meta.favicon || b.favicon,
                  author: meta.author || b.author,
                  publishedAt: meta.publishedAt || b.publishedAt,
                  mainTextExcerpt: meta.mainText
                    ? meta.mainText.slice(0, 12000)
                    : b.mainTextExcerpt,
                  extractionStatus: previewRes.ok
                    ? previewRes.partial
                      ? 'partial'
                      : 'ok'
                    : 'failed',
                  extractionMessage: previewRes.error || previewRes.warning || null,
                  updatedAt: new Date().toISOString(),
                }
              : b
          )
        );
        if (meta.mainText) {
          addToast('success', 'Article text updated', `Fetched readable excerpt for "${bookmark.title}".`);
        } else {
          addToast(
            'info',
            'Limited readable text',
            previewRes.error || previewRes.warning || 'This webpage does not expose readable article text.'
          );
        }
      } catch (err) {
        addToast('error', 'Could not fetch text', err instanceof Error ? err.message : 'Network error.');
      } finally {
        setFetchingReaderTextId((current) => (current === bookmark.id ? null : current));
      }
    },
    [isOnline, addToast]
  );

  return { fetchingReaderTextId, handleFetchArticleText };
}
