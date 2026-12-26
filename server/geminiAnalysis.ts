import type { ContentTypeCategory } from './extractor';
import { EMBEDDING_MODEL, getClient, TEXT_MODEL } from './geminiClient';

export interface WebpageAnalysisResult {
  status: 'ok' | 'insufficient_content' | 'unavailable' | 'error';
  summary: string | null;
  topics: string[];
  contentType: ContentTypeCategory;
  keyTakeaways: string[];
  suggestedSearchPhrases: string[];
  reason?: string;
}

const VALID_CONTENT_TYPES: ContentTypeCategory[] = [
  'article',
  'video',
  'social',
  'documentation',
  'tool',
  'website',
];

function sanitizeTagList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = item.trim().replace(/\s+/g, ' ').slice(0, 36);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 6) break;
  }
  return out;
}

export async function analyzeWebpageContent(input: {
  url: string;
  domain: string;
  title: string;
  description: string;
  mainText: string;
  detectedTypeHint: ContentTypeCategory;
}): Promise<WebpageAnalysisResult> {
  const combinedSource = [input.title, input.description, input.mainText].filter(Boolean).join('\n').trim();
  const meaningfulContentLength = (input.description + ' ' + input.mainText).trim().length;

  if (meaningfulContentLength < 40) {
    return {
      status: 'insufficient_content',
      summary: null,
      topics: [],
      contentType: input.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: 'The webpage did not expose enough readable text to generate a grounded summary.',
    };
  }

  const ai = getClient();
  if (!ai) {
    return {
      status: 'unavailable',
      summary: null,
      topics: [],
      contentType: input.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: 'AI analysis is currently unavailable because GEMINI_API_KEY is not configured on the server.',
    };
  }

  try {
    const prompt = [
      'Analyze the following webpage strictly using only the provided text.',
      'Do not invent facts, features, quotes, or claims that are absent from the source.',
      `URL: ${input.url}`,
      `Domain: ${input.domain}`,
      `Title: ${input.title}`,
      `Meta Description: ${input.description || '(none)'}`,
      `Type Hint: ${input.detectedTypeHint}`,
      'Page Content Excerpt:',
      combinedSource.slice(0, 8500),
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction:
        'You are a careful research librarian indexing a personal bookmark library. Base every word strictly on the supplied webpage content. Write a clear 2 to 4 sentence summary, assign 3 to 6 concise topic tags (title case, e.g. "Web Development", "Python", "Machine Learning", "Design"), classify contentType into exactly one of: article, video, social, documentation, tool, website, list up to 3 concise key takeaways supported directly by the page, and provide 3 natural-language search phrases a reader might later type to rediscover this page.',
      input: prompt,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: {
              type: 'string',
              description: 'Two to four clear sentences summarizing the actual page content.',
            },
            topics: {
              type: 'array',
              items: { type: 'string' },
              description: 'Three to six concise topic tags.',
            },
            contentType: {
              type: 'string',
              enum: VALID_CONTENT_TYPES,
              description: 'Single content classification.',
            },
            keyTakeaways: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to three concise bullet takeaways from the content.',
            },
            suggestedSearchPhrases: {
              type: 'array',
              items: { type: 'string' },
              description: 'Up to four natural-language phrases to rediscover this bookmark.',
            },
          },
          required: ['summary', 'topics', 'contentType', 'keyTakeaways', 'suggestedSearchPhrases'],
        },
      },
    });

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      throw new Error('The AI service returned an empty response.');
    }

    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    const summary = typeof parsed.summary === 'string' && parsed.summary.trim() ? parsed.summary.trim().slice(0, 1200) : null;
    const topics = sanitizeTagList(parsed.topics);
    const contentTypeRaw = typeof parsed.contentType === 'string' ? parsed.contentType.toLowerCase() : '';
    const contentType = VALID_CONTENT_TYPES.includes(contentTypeRaw as ContentTypeCategory)
      ? (contentTypeRaw as ContentTypeCategory)
      : input.detectedTypeHint;
    const keyTakeaways = Array.isArray(parsed.keyTakeaways)
      ? parsed.keyTakeaways
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 240))
          .slice(0, 3)
      : [];
    const suggestedSearchPhrases = Array.isArray(parsed.suggestedSearchPhrases)
      ? parsed.suggestedSearchPhrases
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 100))
          .slice(0, 4)
      : [];

    if (!summary) {
      return {
        status: 'error',
        summary: null,
        topics,
        contentType,
        keyTakeaways,
        suggestedSearchPhrases,
        reason: 'Could not extract a summary from the AI response.',
      };
    }

    return {
      status: 'ok',
      summary,
      topics,
      contentType,
      keyTakeaways,
      suggestedSearchPhrases,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected AI service error.';
    return {
      status: 'error',
      summary: null,
      topics: [],
      contentType: input.detectedTypeHint,
      keyTakeaways: [],
      suggestedSearchPhrases: [],
      reason: `AI analysis could not finish: ${message.slice(0, 220)}`,
    };
  }
}

function compactNormalizeVector(values: number[], targetDims = 256): number[] {
  const sliced = values.slice(0, targetDims);
  let normSq = 0;
  for (const v of sliced) normSq += v * v;
  const norm = Math.sqrt(normSq) || 1;
  return sliced.map((v) => Math.round((v / norm) * 10000) / 10000);
}

export async function generateTextEmbedding(text: string): Promise<{
  status: 'ok' | 'unavailable' | 'error';
  embedding: number[] | null;
  reason?: string;
}> {
  const cleaned = text.trim().slice(0, 6000);
  if (!cleaned) {
    return { status: 'error', embedding: null, reason: 'No text provided for embedding.' };
  }

  const ai = getClient();
  if (!ai) {
    return {
      status: 'unavailable',
      embedding: null,
      reason: 'Semantic embeddings are unavailable because GEMINI_API_KEY is not configured.',
    };
  }

  try {
    const result = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: [cleaned],
    });
    const values = result.embeddings?.[0]?.values;
    if (!values || !values.length) {
      return { status: 'error', embedding: null, reason: 'Embedding response was empty.' };
    }
    return {
      status: 'ok',
      embedding: compactNormalizeVector(values, 256),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Embedding request failed.';
    return {
      status: 'error',
      embedding: null,
      reason: message.slice(0, 200),
    };
  }
}

export interface ParsedSearchIntentServer {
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

export async function understandSearchQuery(input: {
  query: string;
  availableTopics: string[];
  currentDateIso: string;
}): Promise<ParsedSearchIntentServer | null> {
  const ai = getClient();
  if (!ai) return null;

  const [intentRes, embedRes] = await Promise.allSettled([
    ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction: `You parse natural-language bookmark library queries into structured filters. Today's ISO date is ${input.currentDateIso}. Available library topics: ${input.availableTopics.slice(0, 40).join(', ') || '(none)'}. Return clean filters strictly derived from the user query. Leave arrays empty and nullable fields null when not mentioned. For readStatus, use "unread" when user says unread / haven't read / to read, "read" when user says already read / finished, otherwise "all".`,
      input: input.query.trim().slice(0, 400),
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            semanticQuery: {
              type: 'string',
              description: 'Core topic/concept phrase for semantic matching, stripped of meta-commands like "show me links I saved".',
            },
            keywords: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific keywords or technologies mentioned.',
            },
            topics: {
              type: 'array',
              items: { type: 'string' },
              description: 'Matching topic tags from the library or inferred topic names.',
            },
            contentTypes: {
              type: 'array',
              items: { type: 'string', enum: VALID_CONTENT_TYPES },
              description: 'Content types requested (article, video, social, documentation, tool, website).',
            },
            domains: {
              type: 'array',
              items: { type: 'string' },
              description: 'Specific domains or site names mentioned (e.g. github.com, youtube.com).',
            },
            readStatus: {
              type: 'string',
              enum: ['all', 'read', 'unread'],
            },
            favoritesOnly: { type: 'boolean' },
            dateAfter: { type: ['string', 'null'], description: 'ISO date YYYY-MM-DD lower bound or null.' },
            dateBefore: { type: ['string', 'null'], description: 'ISO date YYYY-MM-DD upper bound or null.' },
            dateLabel: { type: ['string', 'null'], description: 'Human label like "Last month" or "This week" or null.' },
          },
          required: [
            'semanticQuery',
            'keywords',
            'topics',
            'contentTypes',
            'domains',
            'readStatus',
            'favoritesOnly',
            'dateAfter',
            'dateBefore',
            'dateLabel',
          ],
        },
      },
    }),
    generateTextEmbedding(input.query),
  ]);

  const embedding =
    embedRes.status === 'fulfilled' && embedRes.value.status === 'ok'
      ? embedRes.value.embedding
      : null;

  if (intentRes.status !== 'fulfilled') {
    return embedding
      ? {
          semanticQuery: input.query.trim(),
          keywords: [],
          topics: [],
          contentTypes: [],
          domains: [],
          readStatus: 'all',
          favoritesOnly: false,
          dateAfter: null,
          dateBefore: null,
          dateLabel: null,
          usedAi: false,
          embedding,
        }
      : null;
  }

  try {
    const raw = intentRes.value.output_text?.trim();
    if (!raw) return null;
    const p = JSON.parse(raw) as Record<string, unknown>;
    const contentTypes = Array.isArray(p.contentTypes)
      ? p.contentTypes.filter((x): x is ContentTypeCategory =>
          typeof x === 'string' && VALID_CONTENT_TYPES.includes(x as ContentTypeCategory)
        )
      : [];
    const readStatus =
      p.readStatus === 'read' || p.readStatus === 'unread' ? p.readStatus : 'all';
    const isIsoDate = (v: unknown): v is string =>
      typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);

    return {
      semanticQuery: typeof p.semanticQuery === 'string' && p.semanticQuery.trim() ? p.semanticQuery.trim() : input.query.trim(),
      keywords: Array.isArray(p.keywords)
        ? p.keywords.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 8)
        : [],
      topics: Array.isArray(p.topics)
        ? p.topics.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 6)
        : [],
      contentTypes,
      domains: Array.isArray(p.domains)
        ? p.domains.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 5)
        : [],
      readStatus,
      favoritesOnly: Boolean(p.favoritesOnly),
      dateAfter: isIsoDate(p.dateAfter) ? p.dateAfter.slice(0, 10) : null,
      dateBefore: isIsoDate(p.dateBefore) ? p.dateBefore.slice(0, 10) : null,
      dateLabel: typeof p.dateLabel === 'string' && p.dateLabel.trim() ? p.dateLabel.trim().slice(0, 40) : null,
      usedAi: true,
      embedding,
    };
  } catch {
    return embedding
      ? {
          semanticQuery: input.query.trim(),
          keywords: [],
          topics: [],
          contentTypes: [],
          domains: [],
          readStatus: 'all',
          favoritesOnly: false,
          dateAfter: null,
          dateBefore: null,
          dateLabel: null,
          usedAi: false,
          embedding,
        }
      : null;
  }
}

