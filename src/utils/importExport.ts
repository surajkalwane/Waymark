import type { Bookmark } from '../types/bookmark';



function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportBookmarksToJson(bookmarks: Bookmark[]): string {
  const payload = {
    application: 'Waymark',
    exportedAt: new Date().toISOString(),
    count: bookmarks.length,
    bookmarks: bookmarks.map((b) => ({
      id: b.id,
      url: b.url,
      domain: b.domain,
      title: b.title,
      description: b.description,
      summary: b.summary,
      tags: b.tags,
      contentType: b.contentType,
      keyTakeaways: b.keyTakeaways,
      suggestedSearchPhrases: b.suggestedSearchPhrases,
      notes: b.notes,
      isRead: b.isRead,
      isFavorite: b.isFavorite,
      createdAt: b.createdAt,
      updatedAt: b.updatedAt,
      analysisSource: b.analysisSource,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

export function exportBookmarksToCsv(bookmarks: Bookmark[]): string {
  const headers = [
    'Title',
    'URL',
    'Domain',
    'Content Type',
    'Tags',
    'Summary',
    'Notes',
    'Favorite',
    'Read',
    'Saved Date',
  ];
  const rows = bookmarks.map((b) =>
    [
      b.title,
      b.url,
      b.domain,
      b.contentType,
      b.tags.join('; '),
      b.summary || b.description || '',
      b.notes || '',
      b.isFavorite ? 'Yes' : 'No',
      b.isRead ? 'Yes' : 'No',
      b.createdAt.slice(0, 10),
    ]
      .map((cell) => escapeCsvCell(String(cell)))
      .join(',')
  );
  return [headers.join(','), ...rows].join('\n');
}

export * from './bookmarkImportParser';

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
