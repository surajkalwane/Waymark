import { useCallback, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ToastItem } from '../components/ToastHost';
import type { BackfillProgressState, LinkHealthProgressState } from '../components/TopicsView';
import type { Bookmark, UserPreferences } from '../types/bookmark';
import {
  analyzeLinkContent,
  checkLinkHealth,
  embedBookmarkText,
  previewLink,
  type PreviewMetadata,
} from '../utils/api';
import { dedupeTagsCaseInsensitive } from '../utils/bookmarkMutations';
import { buildEmbeddingDocumentText } from '../utils/urlUtils';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

export interface UseLibraryMaintenanceOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  bookmarks: Bookmark[];
  bookmarksRef: MutableRefObject<Bookmark[]>;
  isOnline: boolean;
  preferences: Pick<UserPreferences, 'enableSemanticSearch'>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  unenrichedBookmarks: Bookmark[];
}

export function useLibraryMaintenance({
  activeUserIdRef,
  addToast,
  bookmarks,
  bookmarksRef,
  isOnline,
  preferences,
  setBookmarks,
  unenrichedBookmarks,
}: UseLibraryMaintenanceOptions) {
  const [backfillState, setBackfillState] = useState<BackfillProgressState | null>(null);
  const [linkHealthProgress, setLinkHealthProgress] = useState<LinkHealthProgressState | null>(null);
  const [reanalyzingIds, setReanalyzingIds] = useState<string[]>([]);

  const backfillCancelRef = useRef(false);
  const healthCancelRef = useRef(false);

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

  // Sequential Link Health Checker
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
      const bm = queue[i];
      setLinkHealthProgress({
        running: true,
        current: i + 1,
        total: queue.length,
        currentTitle: bm.title,
      });

      const res = await checkLinkHealth(bm.url);
      if (healthCancelRef.current || activeUserIdRef.current !== workspaceId) break;

      if (res.status === 'broken') brokenCount += 1;
      checkedCount += 1;

      setBookmarks((prev) =>
        prev.map((item) =>
          item.id === bm.id
            ? {
                ...item,
                linkHealth: {
                  status: res.status,
                  statusCode: res.statusCode,
                  checkedAt: new Date().toISOString(),
                  message: res.message,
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
  }, [isOnline, addToast]);

  const handleStopHealthCheck = useCallback(() => {
    healthCancelRef.current = true;
  }, []);

  // Throttled sequential Auto-Backfill enrichment queue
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
  }, [isOnline, unenrichedBookmarks, preferences.enableSemanticSearch, addToast]);

  const handleStopBackfill = useCallback(() => {
    backfillCancelRef.current = true;
  }, []);


  const resetMaintenanceState = useCallback((clearReanalyzing = false) => {
    backfillCancelRef.current = true;
    healthCancelRef.current = true;
    setBackfillState(null);
    setLinkHealthProgress(null);
    if (clearReanalyzing) setReanalyzingIds([]);
  }, []);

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
