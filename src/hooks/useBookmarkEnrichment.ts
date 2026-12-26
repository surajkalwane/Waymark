import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { SaveLinkOptions } from '../components/SaveLinkBar';
import type { ToastItem } from '../components/ToastHost';
import type { Bookmark, ContentTypeCategory, UserPreferences } from '../types/bookmark';
import {
  analyzeLinkContent,
  embedBookmarkText,
  type PreviewMetadata,
} from '../utils/api';
import { dedupeTagsCaseInsensitive } from '../utils/bookmarkMutations';
import { buildEmbeddingDocumentText } from '../utils/urlUtils';

type AddToast = (tone: ToastItem['tone'], title: string, description?: string) => void;

interface UseBookmarkEnrichmentOptions {
  activeUserIdRef: MutableRefObject<string | null>;
  addToast: AddToast;
  preferences: Pick<UserPreferences, 'autoAnalyze' | 'enableSemanticSearch'>;
  setBookmarks: Dispatch<SetStateAction<Bookmark[]>>;
}

export function useBookmarkEnrichment({
  activeUserIdRef,
  addToast,
  preferences,
  setBookmarks,
}: UseBookmarkEnrichmentOptions) {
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


  return { enrichBookmarkInBackground };
}
