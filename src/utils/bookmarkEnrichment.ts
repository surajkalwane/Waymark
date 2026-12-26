import type { Bookmark } from '../types/bookmark';

/**
 * Returns bookmarks that still need summary or semantic-search enrichment.
 * Failed/in-progress work and unavailable pages with a recorded warning are skipped.
 */
export function getUnenrichedBookmarks(
  bookmarks: Bookmark[],
  semanticSearchEnabled: boolean
): Bookmark[] {
  return bookmarks.filter((bookmark) => {
    if (bookmark.analysisStatus === 'analyzing' || bookmark.analysisStatus === 'failed') return false;
    if (bookmark.extractionStatus === 'failed') return false;

    const alreadyAttemptedUnavailable =
      bookmark.analysisSource === 'unavailable' && Boolean(bookmark.analysisWarning);
    if (alreadyAttemptedUnavailable) return false;

    const needsSummary = bookmark.analysisSource !== 'ai' && bookmark.analysisSource !== 'starter';
    const needsEmbedding = semanticSearchEnabled && !bookmark.embedding;
    return needsSummary || !bookmark.summary || needsEmbedding;
  });
}
