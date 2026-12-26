import { useCallback, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, UserPreferences } from '../types/bookmark';
import {
  analyzeLinkContent,
  embedBookmarkText,
  previewLink,
} from '../utils/api';
import { dedupeTagsCaseInsensitive } from '../utils/bookmarkMutations';
import { buildEmbeddingDocumentText } from '../utils/urlUtils';
import { useLinkHealthCheck } from './useLinkHealthCheck';
import { useLibraryBackfill } from './useLibraryBackfill';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

export interface UseLibraryMaintenanceOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  bookmarksRef: MutableRefObject<Bookmark[]>;
  isOnline: boolean;
  preferences: Pick<UserPreferences, 'enableSemanticSearch'>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  unenrichedBookmarks: Bookmark[];
}

export function useLibraryMaintenance({
  activeUserIdRef,
  addToast,
  bookmarksRef,
  isOnline,
  preferences,
  setBookmarks,
  unenrichedBookmarks,
}: UseLibraryMaintenanceOptions) {
  const [reanalyzingIds, setReanalyzingIds] = useState<string[]>([]);

  const {
    linkHealthProgress,
    handleStartHealthCheck,
    handleStopHealthCheck,
    resetLinkHealthCheck,
  } = useLinkHealthCheck({
    activeUserIdRef,
    addToast,
    bookmarksRef,
    isOnline,
    setBookmarks,
  });

  const {
    backfillState,
    handleStartBackfill,
    handleStopBackfill,
    resetLibraryBackfill,
  } = useLibraryBackfill({
    activeUserIdRef,
    addToast,
    isOnline,
    preferences,
    setBookmarks,
    unenrichedBookmarks,
  });

  // Re-analyze existing bookmark live
  const handleReanalyzeBookmark = useCallback(
    async (bookmark: Bookmark) => {
      if (!isOnline) {
        addToast('info', 'Offline mode', 'Re-analyzing links requires an internet connection.');
        return;
      }
      const workspaceId = activeUserIdRef.current;
      setReanalyzingIds((prev) => (prev.includes(bookmark.id) ? prev : [...prev, bookmark.id]));
      setBookmarks((prev) =>
        prev.map((b) => (b.id === bookmark.id ? { ...b, analysisStatus: 'analyzing' } : b))
      );
      try {
        const previewRes = await previewLink(bookmark.url);
        const analysis = await analyzeLinkContent(previewRes.metadata);
        if (activeUserIdRef.current !== workspaceId) return;
        if (analysis.status !== 'ok') {
          setBookmarks((prev) =>
            prev.map((b) =>
              b.id === bookmark.id
                ? {
                    ...b,
                    thumbnail: previewRes.metadata.thumbnail || b.thumbnail,
                    favicon: previewRes.metadata.favicon || b.favicon,
                    description: previewRes.metadata.description || b.description,
                    mainTextExcerpt:
                      previewRes.metadata.mainText.slice(0, 12000) || b.mainTextExcerpt,
                    extractionStatus: previewRes.ok
                      ? previewRes.partial
                        ? 'partial'
                        : 'ok'
                      : 'failed',
                    extractionMessage: previewRes.error || previewRes.warning || null,
                    analysisStatus: analysis.status === 'error' ? 'failed' : 'idle',
                    analysisSource:
                      analysis.status === 'insufficient_content' ||
                      analysis.status === 'unavailable'
                        ? 'unavailable'
                        : b.analysisSource,
                    analysisWarning: analysis.reason || 'Could not generate AI summary.',
                  }
                : b
            )
          );
          addToast('info', 'Analysis unavailable', analysis.reason || 'Could not generate a new summary.');
          return;
        }

        const mergedTags = dedupeTagsCaseInsensitive([...analysis.topics, ...bookmark.tags], 12);
        const embedText = buildEmbeddingDocumentText({
          title: bookmark.manuallyEdited ? bookmark.title : previewRes.metadata.title || bookmark.title,
          domain: bookmark.domain,
          summary: analysis.summary,
          description: previewRes.metadata.description || bookmark.description,
          tags: mergedTags,
          contentType: analysis.contentType,
          keyTakeaways: analysis.keyTakeaways,
          suggestedSearchPhrases: analysis.suggestedSearchPhrases,
          notes: bookmark.notes,
        });
        const embRes = preferences.enableSemanticSearch
          ? await embedBookmarkText(embedText)
          : { status: 'unavailable' as const, embedding: null };

        if (activeUserIdRef.current !== workspaceId) return;

        setBookmarks((prev) =>
          prev.map((b) =>
            b.id === bookmark.id
              ? {
                  ...b,
                  title: b.manuallyEdited ? b.title : previewRes.metadata.title || b.title,
                  description: previewRes.metadata.description || b.description,
                  summary: analysis.summary,
                  tags: mergedTags,
                  contentType: analysis.contentType,
                  keyTakeaways: analysis.keyTakeaways,
                  suggestedSearchPhrases: analysis.suggestedSearchPhrases,
                  thumbnail: previewRes.metadata.thumbnail || b.thumbnail,
                  favicon: previewRes.metadata.favicon || b.favicon,
                  mainTextExcerpt:
                    previewRes.metadata.mainText.slice(0, 12000) || b.mainTextExcerpt,
                  analysisSource: 'ai',
                  analysisStatus: 'done',
                  analysisWarning: null,
                  extractionStatus: previewRes.ok ? (previewRes.partial ? 'partial' : 'ok') : 'failed',
                  extractionMessage: previewRes.error || previewRes.warning || null,
                  embedding: embRes.status === 'ok' ? embRes.embedding : b.embedding,
                  updatedAt: new Date().toISOString(),
                }
              : b
          )
        );
        addToast('success', 'Bookmark updated with AI', `Refreshed summary and topics for "${bookmark.title}".`);
      } catch (err) {
        if (activeUserIdRef.current === workspaceId) {
          setBookmarks((prev) =>
            prev.map((b) =>
              b.id === bookmark.id ? { ...b, analysisStatus: 'failed' } : b
            )
          );
          addToast('error', 'Re-analysis failed', err instanceof Error ? err.message : 'Unexpected error.');
        }
      } finally {
        setReanalyzingIds((prev) => prev.filter((id) => id !== bookmark.id));
      }
    },
    [isOnline, preferences.enableSemanticSearch, addToast]
  );

  const resetMaintenanceState = useCallback((clearReanalyzing = false) => {
    resetLibraryBackfill();
    resetLinkHealthCheck();
    if (clearReanalyzing) setReanalyzingIds([]);
  }, [resetLinkHealthCheck, resetLibraryBackfill]);

  return {
    backfillState,
    handleReanalyzeBookmark,
    handleStartBackfill,
    handleStartHealthCheck,
    handleStopBackfill,
    handleStopHealthCheck,
    linkHealthProgress,
    reanalyzingIds,
    resetMaintenanceState,
  };
}
