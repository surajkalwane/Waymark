import type {
  Bookmark,
  ContentTypeCategory,
  ImageLinkExtractionResult,
  SmartTopicGroup,
  SynthesisBrief,
} from '../types/bookmark';

export interface ServerHealthResponse {
  ok: boolean;
  aiConfigured: boolean;
  textModel: string;
  embeddingModel: string;
}

export interface PreviewMetadata {
  url: string;
  domain: string;
  title: string;
  description: string;
  thumbnail: string | null;
  favicon: string | null;
  siteName: string | null;
  author: string | null;
  publishedAt: string | null;
  mainText: string;
  wordCount: number;
  detectedTypeHint: ContentTypeCategory;
}

export interface PreviewResponse {
  ok: boolean;
  partial: boolean;
  warning?: string | null;
  error?: string;
  metadata: PreviewMetadata;
}

export interface AnalyzeResponse {
  status: 'ok' | 'insufficient_content' | 'unavailable' | 'error';
  summary: string | null;
  topics: string[];
  contentType: ContentTypeCategory;
  keyTakeaways: string[];
  suggestedSearchPhrases: string[];
  reason?: string;
}

export interface EmbedResponse {
  status: 'ok' | 'unavailable' | 'error';
  embedding: number[] | null;
  reason?: string;
}

export interface ServerSearchIntent {
  semanticQuery: string;
  keywords: string[];
  topics: string[];
  contentTypes: ContentTypeCategory[];
  domains: string[];
  readStatus: 'all' | 'read' | 'unread';
  favoritesOnly: boolean;
  dateAfter: string | null;
  dateBefore: string | null;
  dateLabel: string | null;
  usedAi: boolean;
  embedding: number[] | null;
}

export async function fetchServerHealth(): Promise<ServerHealthResponse> {
  const res = await fetch('/api/health');
  if (!res.ok) throw new Error('Could not reach Waymark server.');
  return (await res.json()) as ServerHealthResponse;
}

export async function previewLink(url: string): Promise<PreviewResponse> {
  const res = await fetch('/api/links/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  });
  const data = (await res.json().catch(() => null)) as (PreviewResponse & { error?: string }) | null;
  if (!res.ok) {
    throw new Error(data?.error || 'Could not validate or fetch that URL.');
  }
  if (!data) {
    throw new Error('Unexpected response from link preview server.');
  }
  return data;
}

export async function analyzeLinkContent(metadata: PreviewMetadata): Promise<AnalyzeResponse> {
  const res = await fetch('/api/links/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: metadata.url,
      domain: metadata.domain,
      title: metadata.title,
      description: metadata.description,
      mainText: metadata.mainText,
      detectedTypeHint: metadata.detectedTypeHint,
    }),
  });
  if (!res.ok) {
    return {
      status: 'error',
      summary: null,
      topics: [],
      contentType: metadata.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: 'The analysis server returned an unexpected error.',
    };
  }
  return (await res.json()) as AnalyzeResponse;
}

export async function embedBookmarkText(text: string): Promise<EmbedResponse> {
  try {
    const res = await fetch('/api/links/embed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (!res.ok) return { status: 'error', embedding: null, reason: 'Embedding route failed.' };
    return (await res.json()) as EmbedResponse;
  } catch {
    return { status: 'error', embedding: null, reason: 'Network error during embedding.' };
  }
}

export async function understandNaturalSearch(
  query: string,
  availableTopics: string[]
): Promise<{ ok: boolean; intent: ServerSearchIntent | null }> {
  try {
    const res = await fetch('/api/search/understand', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        availableTopics,
        currentDateIso: new Date().toISOString().slice(0, 10),
      }),
    });
    if (!res.ok) return { ok: false, intent: null };
    return (await res.json()) as { ok: boolean; intent: ServerSearchIntent | null };
  } catch {
    return { ok: false, intent: null };
  }
}

export interface LibraryAnswerApiResponse {
  status: 'ok' | 'unavailable' | 'insufficient' | 'error';
  answer: string | null;
  citedIds: string[];
  reason?: string;
}

export async function fetchLibraryAnswer(
  query: string,
  bookmarks: Bookmark[]
): Promise<LibraryAnswerApiResponse> {
  try {
    const res = await fetch('/api/search/answer', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query,
        sources: bookmarks.slice(0, 8).map((b) => ({
          id: b.id,
          title: b.title,
          domain: b.domain,
          contentType: b.contentType,
          summary: b.summary || b.description || '',
          tags: b.tags,
          notes: b.notes || '',
          savedDate: b.createdAt.slice(0, 10),
          isRead: b.isRead,
          isFavorite: b.isFavorite,
        })),
      }),
    });
    if (!res.ok) {
      return {
        status: 'error',
        answer: null,
        citedIds: [],
        reason: 'Could not reach the answer service.',
      };
    }
    return (await res.json()) as LibraryAnswerApiResponse;
  } catch {
    return {
      status: 'error',
      answer: null,
      citedIds: [],
      reason: 'Network error while generating an answer.',
    };
  }
}

export interface SmartClusterApiResponse {
  status: 'ok' | 'unavailable' | 'insufficient' | 'error';
  groups: SmartTopicGroup[];
  reason?: string;
}

export async function clusterLibraryTopics(
  bookmarks: Bookmark[]
): Promise<SmartClusterApiResponse> {
  try {
    const res = await fetch('/api/topics/cluster', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        bookmarks: bookmarks.slice(0, 80).map((b) => ({
          id: b.id,
          title: b.title,
          domain: b.domain,
          tags: b.tags,
          contentType: b.contentType,
          summary: (b.summary || b.description || '').slice(0, 220),
        })),
      }),
    });
    if (!res.ok) {
      return {
        status: 'error',
        groups: [],
        reason: 'The grouping service returned an unexpected error.',
      };
    }
    return (await res.json()) as SmartClusterApiResponse;
  } catch {
    return {
      status: 'error',
      groups: [],
      reason: 'Network error while generating smart groups.',
    };
  }
}

export interface LinkHealthApiResponse {
  status: 'ok' | 'broken' | 'blocked';
  statusCode?: number;
  finalUrl?: string;
  message: string;
}

export async function checkLinkHealth(url: string): Promise<LinkHealthApiResponse> {
  try {
    const res = await fetch('/api/links/check-health', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });
    const data = (await res.json().catch(() => null)) as
      | (LinkHealthApiResponse & { error?: string })
      | null;
    if (!res.ok) {
      return {
        status: 'broken',
        message: data?.message || data?.error || 'Could not verify this URL.',
      };
    }
    return (
      data || {
        status: 'broken',
        message: 'Unexpected response while checking link health.',
      }
    );
  } catch {
    return {
      status: 'broken',
      message: 'Network error while checking link health.',
    };
  }
}

export interface SynthesizeBriefApiResponse {
  status: 'ok' | 'unavailable' | 'insufficient' | 'error';
  brief: SynthesisBrief | null;
  reason?: string;
}

export async function synthesizeComparisonBrief(
  bookmarks: Bookmark[],
  focusPrompt?: string
): Promise<SynthesizeBriefApiResponse> {
  try {
    const res = await fetch('/api/links/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        focusPrompt: focusPrompt || '',
        bookmarks: bookmarks.slice(0, 12).map((b) => ({
          id: b.id,
          title: b.title,
          domain: b.domain,
          contentType: b.contentType,
          tags: b.tags,
          summary: (b.summary || b.description || '').slice(0, 800),
          keyTakeaways: b.keyTakeaways,
          notes: b.notes || '',
          highlights: (b.highlights || []).map((h) => h.text),
        })),
      }),
    });
    if (!res.ok) {
      return {
        status: 'error',
        brief: null,
        reason: 'The synthesis server returned an unexpected error.',
      };
    }
    return (await res.json()) as SynthesizeBriefApiResponse;
  } catch {
    return {
      status: 'error',
      brief: null,
      reason: 'Network error while generating comparison brief.',
    };
  }
}

export async function extractLinksFromImage(payload: {
  mimeType: string;
  base64Data: string;
  fileName?: string;
}): Promise<ImageLinkExtractionResult> {
  try {
    const res = await fetch('/api/links/extract-from-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as
      | (ImageLinkExtractionResult & { error?: string })
      | null;
    if (!res.ok) {
      return {
        status: 'error',
        detectedContext: '',
        links: [],
        reason: data?.reason || data?.error || 'Could not scan this image right now.',
      };
    }
    return (
      data || {
        status: 'error',
        detectedContext: '',
        links: [],
        reason: 'Unexpected response from image scanner.',
      }
    );
  } catch {
    return {
      status: 'error',
      detectedContext: '',
      links: [],
      reason: 'Network error while scanning the image.',
    };
  }
}
