import type { Bookmark, ContentTypeCategory } from '../types/bookmark';
import { extractDomain, normalizeUrlForDedup, validateAndPrepareUrl } from './urlUtils';

const VALID_TYPES = new Set<ContentTypeCategory>([
  'article',
  'video',
  'social',
  'documentation',
  'tool',
  'website',
]);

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

export interface ImportedBookmarkDraft {
  url: string;
  normalizedUrl: string;
  domain: string;
  title: string;
  description: string;
  summary: string | null;
  tags: string[];
  contentType: ContentTypeCategory;
  keyTakeaways: string[];
  suggestedSearchPhrases: string[];
  notes: string;
  isRead: boolean;
  isFavorite: boolean;
  createdAt: string;
}

export interface ImportParseResult {
  items: ImportedBookmarkDraft[];
  skippedInvalid: number;
  format: 'json' | 'html' | 'unknown';
  error?: string;
}

function decodeHtml(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&apos;/gi, "'");
}

export function parseImportedBookmarks(content: string): ImportParseResult {
  const trimmed = content.trim();
  if (!trimmed) {
    return {
      items: [],
      skippedInvalid: 0,
      format: 'unknown',
      error: 'The selected file is empty. Choose a valid JSON or Netscape HTML bookmark export.',
    };
  }

  // JSON format
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as unknown;
      const rawList = Array.isArray(parsed)
        ? parsed
        : parsed && typeof parsed === 'object' && Array.isArray((parsed as { bookmarks?: unknown[] }).bookmarks)
        ? (parsed as { bookmarks: unknown[] }).bookmarks
        : null;

      if (!rawList) {
        return {
          items: [],
          skippedInvalid: 0,
          format: 'json',
          error: 'JSON file must contain an array of bookmarks or a { "bookmarks": [...] } object.',
        };
      }

      const items: ImportedBookmarkDraft[] = [];
      let skippedInvalid = 0;

      for (const entry of rawList) {
        if (!entry || typeof entry !== 'object') {
          skippedInvalid += 1;
          continue;
        }
        const obj = entry as Record<string, unknown>;
        const rawUrl = typeof obj.url === 'string' ? obj.url : typeof obj.href === 'string' ? obj.href : '';
        const checked = validateAndPrepareUrl(rawUrl);
        if (!checked.valid) {
          skippedInvalid += 1;
          continue;
        }
        const ct = typeof obj.contentType === 'string' ? obj.contentType.toLowerCase() : 'website';
        const tags = Array.isArray(obj.tags)
          ? obj.tags
              .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 36))
              .slice(0, 8)
          : [];
        const createdAtRaw = typeof obj.createdAt === 'string' ? obj.createdAt : '';
        const parsedMs = Date.parse(createdAtRaw);
        let createdAt = new Date().toISOString();
        if (Number.isFinite(parsedMs)) {
          try {
            createdAt = new Date(parsedMs).toISOString();
          } catch {
            createdAt = new Date().toISOString();
          }
        }

        items.push({
          url: checked.url,
          normalizedUrl: checked.normalizedUrl,
          domain: checked.domain || extractDomain(checked.url),
          title:
            typeof obj.title === 'string' && obj.title.trim()
              ? obj.title.trim().slice(0, 220)
              : checked.domain,
          description: typeof obj.description === 'string' ? obj.description.trim().slice(0, 600) : '',
          summary: typeof obj.summary === 'string' && obj.summary.trim() ? obj.summary.trim().slice(0, 1200) : null,
          tags,
          contentType: VALID_TYPES.has(ct as ContentTypeCategory) ? (ct as ContentTypeCategory) : 'website',
          keyTakeaways: Array.isArray(obj.keyTakeaways)
            ? obj.keyTakeaways.filter((k): k is string => typeof k === 'string' && k.trim().length > 0).slice(0, 3)
            : [],
          suggestedSearchPhrases: Array.isArray(obj.suggestedSearchPhrases)
            ? obj.suggestedSearchPhrases.filter((p): p is string => typeof p === 'string' && p.trim().length > 0).slice(0, 4)
            : [],
          notes: typeof obj.notes === 'string' ? obj.notes.slice(0, 3000) : '',
          isRead: Boolean(obj.isRead),
          isFavorite: Boolean(obj.isFavorite),
          createdAt,
        });
      }

      return { items, skippedInvalid, format: 'json' };
    } catch {
      return {
        items: [],
        skippedInvalid: 0,
        format: 'json',
        error: 'Could not parse JSON file. Verify that the file contains valid JSON syntax.',
      };
    }
  }

  // Netscape HTML bookmark format (exported by Chrome, Firefox, Safari, Arc, Raindrop, etc.)
  if (/<a\b[^>]*href=/i.test(trimmed)) {
    const anchorRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
    const items: ImportedBookmarkDraft[] = [];
    let skippedInvalid = 0;
    let match: RegExpExecArray | null;

    while ((match = anchorRegex.exec(trimmed)) !== null) {
      const attrs = match[1];
      const rawTitle = decodeHtml(match[2].replace(/<[^>]+>/g, '').trim());
      const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const rawHref = decodeHtml(hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3] || '');
      const checked = validateAndPrepareUrl(rawHref);
      if (!checked.valid) {
        skippedInvalid += 1;
        continue;
      }

      const addDateMatch = attrs.match(/\badd_date\s*=\s*["']?(\d+)["']?/i);
      let createdAt = new Date().toISOString();
      if (addDateMatch) {
        const rawDigits = addDateMatch[1];
        const ms = Number(rawDigits) * (rawDigits.length <= 10 ? 1000 : 1);
        if (Number.isFinite(ms)) {
          try {
            createdAt = new Date(ms).toISOString();
          } catch {
            createdAt = new Date().toISOString();
          }
        }
      }

      const tagsMatch = attrs.match(/\btags\s*=\s*"([^"]*)"/i);
      const tags = tagsMatch
        ? tagsMatch[1]
            .split(',')
            .map((t) => decodeHtml(t.trim()))
            .filter(Boolean)
            .slice(0, 8)
        : [];

      items.push({
        url: checked.url,
        normalizedUrl: normalizeUrlForDedup(checked.url),
        domain: checked.domain,
        title: rawTitle.slice(0, 220) || checked.domain,
        description: '',
        summary: null,
        tags,
        contentType: 'website',
        keyTakeaways: [],
        suggestedSearchPhrases: [],
        notes: '',
        isRead: false,
        isFavorite: false,
        createdAt,
      });
    }

    return { items, skippedInvalid, format: 'html' };
  }

  return {
    items: [],
    skippedInvalid: 0,
    format: 'unknown',
    error: 'Unrecognized file format. Export your bookmarks as a Waymark JSON file or browser HTML bookmarks file.',
  };
}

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
