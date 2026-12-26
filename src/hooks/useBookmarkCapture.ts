import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { BatchSaveProgress, SaveLinkOptions } from '../components/SaveLinkBar';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, ContentTypeCategory, SaveProgressStage, UserPreferences, WorkspaceUser } from '../types/bookmark';
import {
  analyzeLinkContent,
  embedBookmarkText,
  fetchServerHealth,
  previewLink,
  type PreviewMetadata,
  type ServerHealthResponse,
} from '../utils/api';
import { dedupeTagsCaseInsensitive } from '../utils/bookmarkMutations';
import {
  buildOfflineBookmarkDraft,
  getPendingOfflineSyncBookmarks,
  isNetworkOfflineError,
} from '../utils/offlineSync';
import {
  buildEmbeddingDocumentText,
  normalizeUrlForDedup,
  validateAndPrepareUrl,
} from '../utils/urlUtils';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

export interface UseBookmarkCaptureOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  activeWorkspaceId: string;
  addToast: AddToast;
  bookmarksRef: MutableRefObject<Bookmark[]>;
  isOnline: boolean;
  pendingOfflineCount: number;
  preferences: Pick<UserPreferences, 'autoAnalyze' | 'enableSemanticSearch'>;
  serverHealth: ServerHealthResponse | null;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
  setServerHealth: Dispatch<SetStateAction<ServerHealthResponse | null>>;
  user: WorkspaceUser | null;
}

export function useBookmarkCapture({
  activeUserIdRef,
  activeWorkspaceId,
  addToast,
  bookmarksRef,
  isOnline,
  pendingOfflineCount,
  preferences,
  serverHealth,
  setBookmarks,
  setServerHealth,
  user,
}: UseBookmarkCaptureOptions) {
  const [saveStage, setSaveStage] = useState<SaveProgressStage>('idle');
  const [saveStageMessage, setSaveStageMessage] = useState('');
  const [duplicateMatch, setDuplicateMatch] = useState<Bookmark | null>(null);
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const [batchProgress, setBatchProgress] = useState<BatchSaveProgress | null>(null);
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);

  const saveStageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const offlineSyncRunningRef = useRef(false);
  const wasOfflineRef = useRef(!isOnline);

  // Background AI enrichment for newly saved bookmarks (non-blocking)
  const enrichBookmarkInBackground = useCallback(
    async (
      bookmarkId: string,
      workspaceId: string,
      meta: PreviewMetadata,
      initialOptions?: SaveLinkOptions
    ) => {
      let summary: string | null = null;
      let aiTags: string[] = [];
      let contentType: ContentTypeCategory = meta.detectedTypeHint;
      let keyTakeaways: string[] = [];
      let suggestedSearchPhrases: string[] = [];
      let analysisSource: Bookmark['analysisSource'] = 'manual';
      let analysisStatus: Bookmark['analysisStatus'] = 'idle';
      let analysisWarning: string | null = null;
      let embedding: number[] | null = null;

      try {
        if (preferences.autoAnalyze && (meta.description || meta.mainText)) {
          const analysis = await analyzeLinkContent(meta);
          if (analysis.status === 'ok') {
            summary = analysis.summary;
            aiTags = analysis.topics;
            contentType = analysis.contentType;
            keyTakeaways = analysis.keyTakeaways;
            suggestedSearchPhrases = analysis.suggestedSearchPhrases;
            analysisSource = 'ai';
            analysisStatus = 'done';
          } else {
            analysisSource = 'unavailable';
            analysisStatus = analysis.status === 'error' ? 'failed' : 'idle';
            analysisWarning =
              analysis.reason || 'AI summary could not be generated for this page.';
          }
        } else if (!meta.description && !meta.mainText) {
          analysisSource = 'unavailable';
          analysisStatus = 'idle';
          analysisWarning =
            'Webpage content could not be extracted, so no summary was generated.';
        }

        if (preferences.enableSemanticSearch) {
          const textForEmbed = buildEmbeddingDocumentText({
            title: meta.title,
            domain: meta.domain,
            summary,
            description: meta.description,
            tags: dedupeTagsCaseInsensitive([...(initialOptions?.tags || []), ...aiTags], 12),
            contentType,
            keyTakeaways,
            suggestedSearchPhrases,
            notes: initialOptions?.note || '',
          });
          const embRes = await embedBookmarkText(textForEmbed);
          if (embRes.status === 'ok') {
            embedding = embRes.embedding;
          }
        }

        if (activeUserIdRef.current !== workspaceId) return;

        setBookmarks((prev) =>
          prev.map((b) => {
            if (b.id !== bookmarkId) return b;
            const mergedTags = dedupeTagsCaseInsensitive([...b.tags, ...aiTags], 12);
            return {
              ...b,
              summary: b.manuallyEdited && b.summary ? b.summary : summary ?? b.summary,
              tags: mergedTags,
              contentType: b.manuallyEdited ? b.contentType : contentType,
              keyTakeaways: keyTakeaways.length ? keyTakeaways : b.keyTakeaways,
              suggestedSearchPhrases: suggestedSearchPhrases.length
                ? suggestedSearchPhrases
                : b.suggestedSearchPhrases,
              analysisSource:
                analysisSource === 'ai'
                  ? 'ai'
                  : analysisSource === 'unavailable'
                  ? 'unavailable'
                  : b.analysisSource,
              analysisStatus,
              analysisWarning: analysisSource === 'ai' ? null : analysisWarning,
              embedding: embedding ?? b.embedding,
              updatedAt: new Date().toISOString(),
            };
          })
        );

        if (analysisSource === 'ai') {
          addToast(
            'success',
            'AI summary ready',
            `Added summary and tags for "${meta.title || meta.domain}".`
          );
        }
      } catch {
        if (activeUserIdRef.current !== workspaceId) return;
        setBookmarks((prev) =>
          prev.map((b) =>
            b.id === bookmarkId
              ? {
                  ...b,
                  analysisStatus: 'failed',
                  analysisWarning: 'Background AI enrichment did not complete.',
                }
              : b
          )
        );
      }
    },
    [preferences.autoAnalyze, preferences.enableSemanticSearch, addToast]
  );

  // Smart Save URL pipeline — instant card creation, background AI enrichment
  const handleSaveUrl = useCallback(
    async (rawUrl: string, options?: SaveLinkOptions): Promise<boolean> => {
      const silent = Boolean(options?.silent);
      if (saveStageTimerRef.current) {
        clearTimeout(saveStageTimerRef.current);
        saveStageTimerRef.current = null;
      }

      if (!silent) {
        setDuplicateMatch(null);
      }
      setSaveStage('validating');
      setSaveStageMessage('Checking URL format and duplicates...');

      const checked = validateAndPrepareUrl(rawUrl);
      if (!checked.valid) {
        if (!silent) {
          setSaveStage('error');
          setSaveStageMessage(checked.error || 'Please enter a valid http:// or https:// URL.');
        } else {
          setSaveStage('idle');
          setSaveStageMessage('');
        }
        return false;
      }

      const existing = bookmarksRef.current.find((b) => b.normalizedUrl === checked.normalizedUrl);
      if (existing) {
        if (!silent) {
          setDuplicateMatch(existing);
          addToast('info', 'Duplicate link detected', `"${existing.title}" is already in your library.`);
        }
        setSaveStage('idle');
        setSaveStageMessage('');
        return false;
      }

      const cleanTags = Array.from(
        new Set((options?.tags || []).map((t) => t.trim()).filter(Boolean))
      ).slice(0, 10);

      const saveOfflineDraft = () => {
        const offlineBookmark = buildOfflineBookmarkDraft({
          url: checked.url,
          normalizedUrl: checked.normalizedUrl,
          domain: checked.domain,
          tags: cleanTags,
          note: options?.note,
        });
        bookmarksRef.current = [offlineBookmark, ...bookmarksRef.current];
        setBookmarks((prev) => [offlineBookmark, ...prev]);
        setJustSavedId(offlineBookmark.id);
        setTimeout(() => setJustSavedId((curr) => (curr === offlineBookmark.id ? null : curr)), 1200);
        setSaveStage('done');
        setSaveStageMessage('');

        if (!silent) {
          addToast(
            'info',
            'Saved offline',
            `Added "${offlineBookmark.title}" — details & AI summary will sync when online.`
          );
          saveStageTimerRef.current = setTimeout(() => {
            setSaveStage('idle');
            saveStageTimerRef.current = null;
          }, 300);
        }
      };

      if (!isOnline) {
        saveOfflineDraft();
        return true;
      }

      setSaveStage('fetching');
      setSaveStageMessage(`Fetching webpage metadata from ${checked.domain}...`);

      let previewRes;
      try {
        previewRes = await previewLink(checked.url);
      } catch (err) {
        if (isNetworkOfflineError(err, isOnline)) {
          saveOfflineDraft();
          return true;
        }
        if (!silent) {
          setSaveStage('error');
          setSaveStageMessage(err instanceof Error ? err.message : 'Could not fetch this URL.');
        } else {
          setSaveStage('idle');
          setSaveStageMessage('');
        }
        return false;
      }

      const meta = previewRes.metadata;
      const canonicalNormalized = normalizeUrlForDedup(meta.url);
      const canonicalDup = bookmarksRef.current.find((b) => b.normalizedUrl === canonicalNormalized);
      if (canonicalDup) {
        if (!silent) {
          setDuplicateMatch(canonicalDup);
          addToast(
            'info',
            'Duplicate link detected',
            `This redirects to "${canonicalDup.title}", which is already saved.`
          );
        }
        setSaveStage('idle');
        setSaveStageMessage('');
        return false;
      }

      setSaveStage('saving');
      setSaveStageMessage('Saving to your library...');

      const hasExtractableText = Boolean(meta.description || meta.mainText);
      const shouldEnrich =
        Boolean(serverHealth?.aiConfigured) &&
        ((preferences.autoAnalyze && hasExtractableText) || preferences.enableSemanticSearch);

      const now = new Date().toISOString();
      const newBookmark: Bookmark = {
        id: `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: meta.url,
        normalizedUrl: canonicalNormalized,
        domain: meta.domain,
        title: meta.title || meta.domain,
        description: meta.description,
        summary: null,
        thumbnail: meta.thumbnail,
        favicon: meta.favicon,
        tags: cleanTags,
        contentType: meta.detectedTypeHint,
        keyTakeaways: [],
        suggestedSearchPhrases: [],
        notes: options?.note || '',
        isRead: false,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
        lastViewedAt: null,
        author: meta.author,
        publishedAt: meta.publishedAt,
        highlights: [],
        analysisSource: hasExtractableText ? 'manual' : 'unavailable',
        analysisStatus: shouldEnrich ? 'analyzing' : 'idle',
        analysisWarning: hasExtractableText
          ? null
          : previewRes.error ||
            previewRes.warning ||
            'Webpage content could not be extracted, so no summary was generated.',
        extractionStatus: previewRes.ok ? (previewRes.partial ? 'partial' : 'ok') : 'failed',
        extractionMessage: previewRes.error || previewRes.warning || null,
        mainTextExcerpt: meta.mainText.slice(0, 12000),
        embedding: null,
      };

      bookmarksRef.current = [newBookmark, ...bookmarksRef.current];
      setBookmarks((prev) => [newBookmark, ...prev]);
      setJustSavedId(newBookmark.id);
      setTimeout(() => setJustSavedId((curr) => (curr === newBookmark.id ? null : curr)), 1200);
      setSaveStage('done');
      setSaveStageMessage('');

      if (!silent) {
        if (!previewRes.ok) {
          addToast(
            'info',
            'Saved with limited metadata',
            previewRes.error || 'The site blocked automatic reading, so you can edit details manually.'
          );
        } else if (shouldEnrich) {
          addToast(
            'success',
            'Saved instantly',
            `Added "${newBookmark.title}" — generating summary and tags in the background.`
          );
        } else {
          addToast('success', 'Link saved', `Added "${newBookmark.title}" to your library.`);
        }

        saveStageTimerRef.current = setTimeout(() => {
          setSaveStage('idle');
          saveStageTimerRef.current = null;
        }, 300);
      }

      if (shouldEnrich) {
        void enrichBookmarkInBackground(newBookmark.id, activeWorkspaceId, meta, options);
      }

      return true;
    },
    [
      activeWorkspaceId,
      isOnline,
      preferences.autoAnalyze,
      preferences.enableSemanticSearch,
      serverHealth?.aiConfigured,
      addToast,
      enrichBookmarkInBackground,
    ]
  );

  // Sync queued offline bookmarks automatically when internet connectivity returns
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
              pendingOfflineSync: false,
              updatedAt: now,
            };
          };

          bookmarksRef.current = bookmarksRef.current.map(updateBookmarkRecord);
          setBookmarks((prev) => prev.map(updateBookmarkRecord));
          syncedCount += 1;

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
    isOnline,
    serverHealth,
    preferences.autoAnalyze,
    preferences.enableSemanticSearch,
    enrichBookmarkInBackground,
    addToast,
  ]);

  // Notify when connection transitions and auto-sync queued bookmarks when back online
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

  // Batch save multiple pasted or image-extracted URLs sequentially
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
        const ok = await handleSaveUrl(urls[i], { ...options, silent: true });
        if (ok) savedCount += 1;
      }

      setBatchProgress(null);
      setSaveStage('idle');
      setSaveStageMessage('');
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
    [handleSaveUrl, addToast]
  );


  const dismissDuplicate = useCallback(() => setDuplicateMatch(null), []);

  const resetCaptureState = useCallback(() => {
    setBatchProgress(null);
    setDuplicateMatch(null);
    setSaveStage('idle');
    setSaveStageMessage('');
  }, []);

  return {
    batchProgress,
    dismissDuplicate,
    duplicateMatch,
    handleSaveBatchUrls,
    handleSaveUrl,
    isSyncingOffline,
    justSavedId,
    resetCaptureState,
    saveStage,
    saveStageMessage,
    syncPendingOfflineBookmarks,
  };
}
