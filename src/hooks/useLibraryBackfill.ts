import { useCallback, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { BackfillProgressState } from '../components/TopicsView';
import type { Bookmark, UserPreferences } from '../types/bookmark';
import {
  analyzeLinkContent,
  embedBookmarkText,
  previewLink,
  type PreviewMetadata,
} from '../utils/api';
import { dedupeTagsCaseInsensitive } from '../utils/bookmarkMutations';
import { buildEmbeddingDocumentText } from '../utils/urlUtils';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseLibraryBackfillOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  isOnline: boolean;
  preferences: Pick<UserPreferences, 'enableSemanticSearch'>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  unenrichedBookmarks: Bookmark[];
}

export function useLibraryBackfill({
  activeUserIdRef,
  addToast,
  isOnline,
  preferences,
  setBookmarks,
  unenrichedBookmarks,
}: UseLibraryBackfillOptions) {
  const [backfillState, setBackfillState] = useState<BackfillProgressState | null>(null);
  const backfillCancelRef = useRef(false);

  const handleStartBackfill = useCallback(async () => {
    if (!isOnline) {
      addToast('info', 'Offline mode', 'Backfilling AI summaries requires an internet connection.');
      return;
    }
    const queue = [...unenrichedBookmarks];
    const workspaceId = activeUserIdRef.current;
    if (queue.length === 0 || !workspaceId) return;
    backfillCancelRef.current = false;
    setBackfillState({
      running: true,
      current: 0,
      total: queue.length,
      currentTitle: queue[0].title,
    });

    let enrichedCount = 0;

    for (let i = 0; i < queue.length; i += 1) {
      if (backfillCancelRef.current || activeUserIdRef.current !== workspaceId) break;
      const bm = queue[i];
      setBackfillState({
        running: true,
        current: i,
        total: queue.length,
        currentTitle: bm.title,
      });

      setBookmarks((prev) =>
        prev.map((item) =>
          item.id === bm.id ? { ...item, analysisStatus: 'analyzing' } : item
        )
      );

      try {
        let meta: PreviewMetadata = {
          url: bm.url,
          domain: bm.domain,
          title: bm.title,
          description: bm.description,
          thumbnail: bm.thumbnail,
          favicon: bm.favicon,
          siteName: bm.domain,
          author: null,
          publishedAt: null,
          mainText: bm.mainTextExcerpt || '',
          wordCount: (bm.mainTextExcerpt || '').split(/\s+/).filter(Boolean).length,
          detectedTypeHint: bm.contentType,
        };

        let extractionStatus: Bookmark['extractionStatus'] = bm.extractionStatus;
        let extractionMessage: string | null = bm.extractionMessage || null;

        if (!meta.mainText && !meta.description) {
          const previewRes = await previewLink(bm.url);
          if (backfillCancelRef.current || activeUserIdRef.current !== workspaceId) break;
          if (previewRes.ok) {
            meta = previewRes.metadata;
            extractionStatus = previewRes.partial ? 'partial' : 'ok';
            extractionMessage = previewRes.warning || null;
          } else {
            extractionStatus = 'failed';
            extractionMessage = previewRes.error || 'Could not extract webpage text.';
          }
        }

        let summary = bm.summary;
        let tags = bm.tags;
        let contentType = bm.contentType;
        let keyTakeaways = bm.keyTakeaways;
        let suggestedSearchPhrases = bm.suggestedSearchPhrases;
        let analysisSource = bm.analysisSource;
        let analysisStatus: Bookmark['analysisStatus'] =
          analysisSource === 'ai' || analysisSource === 'starter' ? 'done' : 'idle';
        let analysisWarning = bm.analysisWarning || null;

        if (extractionStatus === 'failed' && !summary && !meta.mainText && !meta.description) {
          analysisSource = 'unavailable';
          analysisStatus = 'failed';
          analysisWarning = extractionMessage || 'Could not read this webpage automatically.';
        } else if (!summary || (bm.analysisSource !== 'ai' && bm.analysisSource !== 'starter')) {
          const analysis = await analyzeLinkContent(meta);
          if (backfillCancelRef.current || activeUserIdRef.current !== workspaceId) break;
          if (analysis.status === 'ok') {
            summary = analysis.summary;
            tags = dedupeTagsCaseInsensitive([...bm.tags, ...analysis.topics], 12);
            contentType = bm.manuallyEdited ? bm.contentType : analysis.contentType;
            keyTakeaways = analysis.keyTakeaways;
            suggestedSearchPhrases = analysis.suggestedSearchPhrases;
            analysisSource = 'ai';
            analysisStatus = 'done';
            analysisWarning = null;
          } else {
            analysisSource = 'unavailable';
            analysisStatus = analysis.status === 'error' ? 'failed' : 'idle';
            analysisWarning = analysis.reason || 'Could not generate AI summary.';
          }
        }

        let embedding = bm.embedding || null;
        if (preferences.enableSemanticSearch && !embedding && extractionStatus !== 'failed') {
          const embedText = buildEmbeddingDocumentText({
            title: bm.title,
            domain: bm.domain,
            summary,
            description: meta.description || bm.description,
            tags,
            contentType,
            keyTakeaways,
            suggestedSearchPhrases,
            notes: bm.notes,
          });
          const embRes = await embedBookmarkText(embedText);
          if (embRes.status === 'ok') embedding = embRes.embedding;
        }

        if (activeUserIdRef.current !== workspaceId) break;

        setBookmarks((prev) =>
          prev.map((item) =>
            item.id === bm.id
              ? {
                  ...item,
                  description: item.description || meta.description,
                  thumbnail: item.thumbnail || meta.thumbnail,
                  favicon: item.favicon || meta.favicon,
                  summary: item.manuallyEdited && item.summary ? item.summary : summary,
                  tags: dedupeTagsCaseInsensitive([...item.tags, ...tags], 12),
                  contentType: item.manuallyEdited ? item.contentType : contentType,
                  keyTakeaways,
                  suggestedSearchPhrases,
                  extractionStatus,
                  extractionMessage,
                  analysisSource,
                  analysisStatus,
                  analysisWarning,
                  embedding,
                  mainTextExcerpt: item.mainTextExcerpt || meta.mainText.slice(0, 12000),
                  updatedAt: new Date().toISOString(),
                }
              : item
          )
        );
        enrichedCount += 1;
      } catch {
        if (activeUserIdRef.current !== workspaceId) break;
        setBookmarks((prev) =>
          prev.map((item) =>
            item.id === bm.id
              ? { ...item, analysisStatus: 'failed' }
              : item
          )
        );
      }
    }

    if (activeUserIdRef.current !== workspaceId) return;
    const cancelled = backfillCancelRef.current;
    setBackfillState(null);
    addToast(
      cancelled ? 'info' : 'success',
      cancelled ? 'Enrichment paused' : 'Library enrichment complete',
      `Processed ${enrichedCount} ${enrichedCount === 1 ? 'link' : 'links'}.`
    );
  }, [
    activeUserIdRef,
    isOnline,
    unenrichedBookmarks,
    preferences.enableSemanticSearch,
    setBookmarks,
    addToast,
  ]);

  const handleStopBackfill = useCallback(() => {
    backfillCancelRef.current = true;
  }, []);

  const resetLibraryBackfill = useCallback(() => {
    backfillCancelRef.current = true;
    setBackfillState(null);
  }, []);

  return {
    backfillState,
    handleStartBackfill,
    handleStopBackfill,
    resetLibraryBackfill,
  };
}
