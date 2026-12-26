import type { Bookmark } from '../types/bookmark';

export function dedupeTagsCaseInsensitive(tags: string[], max = 12): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= max) break;
  }
  return result;
}

export function markBookmarksRead(
  bookmarks: Bookmark[],
  ids: string[],
  read: boolean,
  updatedAt: string
): Bookmark[] {
  const selected = new Set(ids);
  return bookmarks.map((bookmark) =>
    selected.has(bookmark.id) ? { ...bookmark, isRead: read, updatedAt } : bookmark
  );
}

export function addTagToBookmarks(
  bookmarks: Bookmark[],
  ids: string[],
  rawTag: string,
  updatedAt: string
): Bookmark[] {
  const tag = rawTag.trim();
  if (!tag) return bookmarks;
  const selected = new Set(ids);
  return bookmarks.map((bookmark) => {
    if (!selected.has(bookmark.id)) return bookmark;
    const exists = bookmark.tags.some((current) => current.toLowerCase() === tag.toLowerCase());
    return exists ? bookmark : { ...bookmark, tags: [...bookmark.tags, tag].slice(0, 12), updatedAt };
  });
}

export function deleteBookmarksByIds(bookmarks: Bookmark[], ids: string[]): Bookmark[] {
  const selected = new Set(ids);
  return bookmarks.filter((bookmark) => !selected.has(bookmark.id));
}

export function renameBookmarkTag(
  bookmarks: Bookmark[],
  oldName: string,
  newName: string,
  updatedAt: string
): Bookmark[] {
  const oldLower = oldName.toLowerCase();
  return bookmarks.map((bookmark) => {
    if (!bookmark.tags.some((tag) => tag.toLowerCase() === oldLower)) return bookmark;
    const tags = bookmark.tags.map((tag) => (tag.toLowerCase() === oldLower ? newName : tag));
    return { ...bookmark, tags: dedupeTagsCaseInsensitive(tags, 12), updatedAt };
  });
}

export function removeBookmarkTag(
  bookmarks: Bookmark[],
  tagName: string,
  updatedAt: string
): Bookmark[] {
  const lower = tagName.toLowerCase();
  return bookmarks.map((bookmark) => {
    if (!bookmark.tags.some((tag) => tag.toLowerCase() === lower)) return bookmark;
    return {
      ...bookmark,
      tags: bookmark.tags.filter((tag) => tag.toLowerCase() !== lower),
      updatedAt,
    };
  });
}

export function mergeBookmarkTags(
  bookmarks: Bookmark[],
  sourceTag: string,
  targetTag: string,
  updatedAt: string
): { bookmarks: Bookmark[]; affected: number } {
  const sourceLower = sourceTag.toLowerCase();
  let affected = 0;
  const next = bookmarks.map((bookmark) => {
    if (!bookmark.tags.some((tag) => tag.toLowerCase() === sourceLower)) return bookmark;
    affected += 1;
    const tags = bookmark.tags.map((tag) => (tag.toLowerCase() === sourceLower ? targetTag : tag));
    return { ...bookmark, tags: dedupeTagsCaseInsensitive(tags, 12), updatedAt };
  });
  return { bookmarks: next, affected };
}

export function toggleBookmarkFavorite(
  bookmarks: Bookmark[],
  id: string,
  updatedAt: string
): Bookmark[] {
  return bookmarks.map((bookmark) =>
    bookmark.id === id
      ? { ...bookmark, isFavorite: !bookmark.isFavorite, updatedAt }
      : bookmark
  );
}

export function toggleBookmarkRead(
  bookmarks: Bookmark[],
  id: string,
  updatedAt: string
): Bookmark[] {
  return bookmarks.map((bookmark) =>
    bookmark.id === id ? { ...bookmark, isRead: !bookmark.isRead, updatedAt } : bookmark
  );
}

export function markBookmarkViewed(
  bookmarks: Bookmark[],
  id: string,
  viewedAt: string
): Bookmark[] {
  return bookmarks.map((bookmark) =>
    bookmark.id === id ? { ...bookmark, lastViewedAt: viewedAt } : bookmark
  );
}

export function updateBookmarkHighlights(
  bookmarks: Bookmark[],
  id: string,
  highlights: Bookmark['highlights'],
  updatedAt: string
): Bookmark[] {
  return bookmarks.map((bookmark) =>
    bookmark.id === id ? { ...bookmark, highlights, updatedAt } : bookmark
  );
}
