import { useCallback, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { BatchSaveProgress, SaveLinkOptions } from '../components/SaveLinkBar';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, SaveProgressStage, UserPreferences, WorkspaceUser } from '../types/bookmark';
import { previewLink, type ServerHealthResponse } from '../utils/api';
import { useOfflineBookmarkSync } from './useOfflineBookmarkSync';
import { useBookmarkEnrichment } from './useBookmarkEnrichment';
import { buildOfflineBookmarkDraft, isNetworkOfflineError } from '../utils/offlineSync';
import { normalizeUrlForDedup, validateAndPrepareUrl } from '../utils/urlUtils';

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

  const saveStageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { enrichBookmarkInBackground } = useBookmarkEnrichment({
    activeUserIdRef,
    addToast,
    preferences,
    setBookmarks,
  });

  const { isSyncingOffline, syncPendingOfflineBookmarks } = useOfflineBookmarkSync({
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
  });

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
