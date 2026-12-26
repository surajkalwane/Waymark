import type { Bookmark } from '../types/bookmark';
import type { ImportedBookmarkDraft } from './importExport';

export interface BookmarkImportResult {
  bookmarks: Bookmark[];
  importedCount: number;
  duplicates: number;
}

export function buildImportedBookmarkRecords(
  existing: Bookmark[],
  drafts: ImportedBookmarkDraft[],
  updatedAt: string,
  createId: () => string
): BookmarkImportResult {
  const existingNormalized = new Set(existing.map((bookmark) => bookmark.normalizedUrl));
  const imported: Bookmark[] = [];
  let duplicates = 0;

  for (const draft of drafts) {
    if (existingNormalized.has(draft.normalizedUrl)) {
      duplicates += 1;
      continue;
    }

    existingNormalized.add(draft.normalizedUrl);
    imported.push({
      id: createId(),
      url: draft.url,
      normalizedUrl: draft.normalizedUrl,
      domain: draft.domain,
      title: draft.title,
      description: draft.description,
      summary: draft.summary,
      thumbnail: null,
      favicon: `https://www.google.com/s2/favicons?domain=${encodeURIComponent(draft.domain)}&sz=64`,
      tags: draft.tags,
      contentType: draft.contentType,
      keyTakeaways: draft.keyTakeaways,
      suggestedSearchPhrases: draft.suggestedSearchPhrases,
      notes: draft.notes,
      isRead: draft.isRead,
      isFavorite: draft.isFavorite,
      createdAt: draft.createdAt,
      updatedAt,
      lastViewedAt: null,
      analysisSource: draft.summary ? 'manual' : 'unavailable',
      extractionStatus: 'ok',
    });
  }

  return {
    bookmarks: imported.length > 0 ? [...imported, ...existing] : existing,
    importedCount: imported.length,
    duplicates,
  };
}
