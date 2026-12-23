import { GoogleGenAI } from '@google/genai';
import type { ContentTypeCategory } from './extractor';
import { sanitizeExtractedImageLinks, type ExtractedImageLinkItem } from './imageLinks';

const TEXT_MODEL = 'gemini-helium';
const EMBEDDING_MODEL = 'gemini-embedding-2';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = key;
  }
  return cachedClient;
}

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

export interface LibraryAnswerSource {
  id: string;
  title: string;
  domain: string;
  contentType: string;
  summary: string;
  tags: string[];
  notes: string;
  savedDate: string;
  isRead?: boolean;
  isFavorite?: boolean;
}

export interface LibraryAnswerResult {
  status: 'ok' | 'unavailable' | 'insufficient' | 'error';
  answer: string | null;
  citedIds: string[];
  reason?: string;
}

export async function answerLibraryQuestion(input: {
  query: string;
  sources: LibraryAnswerSource[];
}): Promise<LibraryAnswerResult> {
  if (!input.sources.length) {
    return {
      status: 'insufficient',
      answer: null,
      citedIds: [],
      reason: 'No matching saved links were found to answer this question.',
    };
  }

  const ai = getClient();
  if (!ai) {
    return {
      status: 'unavailable',
      answer: null,
      citedIds: [],
      reason: 'AI answers are unavailable because GEMINI_API_KEY is not configured on the server.',
    };
  }

  const contextBlock = input.sources
    .slice(0, 8)
    .map(
      (s, idx) =>
        `[${idx + 1}] ID: ${s.id}\nTitle: ${s.title}\nDomain: ${s.domain} | Type: ${s.contentType} | Saved: ${s.savedDate} | Status: ${s.isRead ? 'Read' : 'Unread'}${s.isFavorite ? ' | Favorite' : ''}\nTags: ${s.tags.join(', ') || 'none'}\nSummary: ${s.summary || '(no summary)'}\nNotes: ${s.notes || '(none)'}`
    )
    .join('\n\n');

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction:
        'You answer questions strictly using the provided saved bookmarks from the user library. Do not invent facts, tools, or links outside the provided list. Write a concise, helpful 2 to 4 sentence answer referencing relevant sources naturally (e.g., by title or domain), and return the exact IDs of the bookmarks you actually relied on in citedIds. If the saved links do not contain enough information to answer, set sufficient to false and state that clearly.',
      input: `Question: ${input.query.trim().slice(0, 400)}\n\nSaved Bookmarks:\n${contextBlock}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sufficient: { type: 'boolean' },
            answer: { type: 'string' },
            citedIds: {
              type: 'array',
              items: { type: 'string' },
              description: 'Exact bookmark IDs used in the answer.',
            },
          },
          required: ['sufficient', 'answer', 'citedIds'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('Empty AI answer response.');
    const parsed = JSON.parse(raw) as {
      sufficient?: boolean;
      answer?: string;
      citedIds?: unknown;
    };

    const validIdSet = new Set(input.sources.map((s) => s.id));
    const citedIds = Array.isArray(parsed.citedIds)
      ? parsed.citedIds.filter((id): id is string => typeof id === 'string' && validIdSet.has(id))
      : [];

    if (!parsed.sufficient || !parsed.answer?.trim()) {
      return {
        status: 'insufficient',
        answer: parsed.answer?.trim() || null,
        citedIds,
        reason: 'Your matching links do not contain enough detail for a direct answer.',
      };
    }

    return {
      status: 'ok',
      answer: parsed.answer.trim().slice(0, 1200),
      citedIds,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected AI error.';
    return {
      status: 'error',
      answer: null,
      citedIds: [],
      reason: `Could not generate an answer: ${message.slice(0, 200)}`,
    };
  }
}

export interface SmartGroupInputBookmark {
  id: string;
  title: string;
  domain: string;
  tags: string[];
  contentType: string;
  summary: string;
}

export interface SmartGroupItem {
  id: string;
  name: string;
  description: string;
  bookmarkIds: string[];
}

export interface SmartGroupsResult {
  status: 'ok' | 'unavailable' | 'insufficient' | 'error';
  groups: SmartGroupItem[];
  reason?: string;
}

export async function generateSmartTopicGroups(
  bookmarks: SmartGroupInputBookmark[]
): Promise<SmartGroupsResult> {
  if (bookmarks.length < 2) {
    return {
      status: 'insufficient',
      groups: [],
      reason: 'Save at least two bookmarks so Waymark can organize them into smart themes.',
    };
  }

  const ai = getClient();
  if (!ai) {
    return {
      status: 'unavailable',
      groups: [],
      reason: 'Smart grouping is unavailable because GEMINI_API_KEY is not configured on the server.',
    };
  }

  const catalog = bookmarks
    .slice(0, 80)
    .map(
      (b) =>
        `ID: ${b.id} | Title: ${b.title} | Domain: ${b.domain} | Type: ${b.contentType} | Tags: ${b.tags.join(', ') || 'none'} | Summary: ${(b.summary || '').slice(0, 180)}`
    )
    .join('\n');

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction:
        'You organize a personal bookmark library into 2 to 6 cohesive, high-level smart groups (themes) strictly based on the provided bookmarks. Give each group a concise human title (2–4 words, title case) and a single-sentence description. Assign each bookmark ID to at least one matching group and never invent IDs.',
      input: `Bookmarks to organize:\n${catalog}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            groups: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  description: { type: 'string' },
                  bookmarkIds: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                },
                required: ['name', 'description', 'bookmarkIds'],
              },
            },
          },
          required: ['groups'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('Empty smart grouping response.');
    const parsed = JSON.parse(raw) as { groups?: unknown };
    const validIds = new Set(bookmarks.map((b) => b.id));

    const groups: SmartGroupItem[] = Array.isArray(parsed.groups)
      ? parsed.groups
          .map((g, idx) => {
            const item = g as Record<string, unknown>;
            const name = typeof item.name === 'string' ? item.name.trim().slice(0, 48) : '';
            const description =
              typeof item.description === 'string' ? item.description.trim().slice(0, 200) : '';
            const bookmarkIds = Array.isArray(item.bookmarkIds)
              ? Array.from(
                  new Set(
                    item.bookmarkIds.filter(
                      (id): id is string => typeof id === 'string' && validIds.has(id)
                    )
                  )
                )
              : [];
            return {
              id: `sg-${idx}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              name,
              description,
              bookmarkIds,
            };
          })
          .filter((g) => g.name && g.bookmarkIds.length > 0)
          .slice(0, 8)
      : [];

    if (!groups.length) {
      return {
        status: 'insufficient',
        groups: [],
        reason: 'Could not derive cohesive groups from your current links.',
      };
    }

    return { status: 'ok', groups };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected AI error.';
    return {
      status: 'error',
      groups: [],
      reason: `Smart grouping failed: ${message.slice(0, 200)}`,
    };
  }
}

export interface SynthesisInputBookmark {
  id: string;
  title: string;
  domain: string;
  contentType: string;
  tags: string[];
  summary: string;
  keyTakeaways: string[];
  notes: string;
  highlights: string[];
}

export interface SynthesisBriefServer {
  title: string;
  overview: string;
  commonThemes: string[];
  keyDifferences: Array<{ label: string; detail: string }>;
  comparisonRows: Array<{
    bookmarkId: string;
    title: string;
    domain: string;
    focus: string;
    bestFor: string;
    tradeOff: string;
  }>;
  nextSteps: string[];
}

export interface SynthesisBriefResult {
  status: 'ok' | 'unavailable' | 'insufficient' | 'error';
  brief: SynthesisBriefServer | null;
  reason?: string;
}

export async function synthesizeComparisonBrief(input: {
  bookmarks: SynthesisInputBookmark[];
  focusPrompt?: string;
}): Promise<SynthesisBriefResult> {
  if (input.bookmarks.length < 2) {
    return {
      status: 'insufficient',
      brief: null,
      reason: 'Select at least 2 bookmarks to synthesize a comparison brief.',
    };
  }

  const ai = getClient();
  if (!ai) {
    return {
      status: 'unavailable',
      brief: null,
      reason: 'Comparison briefs are unavailable because GEMINI_API_KEY is not configured on the server.',
    };
  }

  const sources = input.bookmarks.slice(0, 12);
  const catalog = sources
    .map(
      (b, idx) =>
        `[${idx + 1}] ID: ${b.id}\nTitle: ${b.title}\nDomain: ${b.domain} | Type: ${b.contentType}\nTags: ${b.tags.join(', ') || 'none'}\nSummary: ${b.summary || '(no summary)'}\nKey Takeaways: ${b.keyTakeaways.join(' ; ') || '(none)'}\nHighlights: ${b.highlights.join(' ; ') || '(none)'}\nNotes: ${b.notes || '(none)'}`
    )
    .join('\n\n');

  const focusInstruction = input.focusPrompt?.trim()
    ? `User focus question: "${input.focusPrompt.trim().slice(0, 240)}"`
    : 'Provide a clear side-by-side comparison and practical synthesis across these saved resources.';

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction:
        'You synthesize structured comparison briefs strictly from the provided bookmarks. Do not invent facts, features, or links absent from the sources. Return one comparison row per provided bookmark using its exact ID, title, and domain, highlighting its primary focus, who/what it is best for, and any key limitation or trade-off evident from the source.',
      input: `${focusInstruction}\n\nSaved Bookmarks:\n${catalog}`,
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            overview: { type: 'string' },
            commonThemes: {
              type: 'array',
              items: { type: 'string' },
            },
            keyDifferences: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  detail: { type: 'string' },
                },
                required: ['label', 'detail'],
              },
            },
            comparisonRows: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  bookmarkId: { type: 'string' },
                  focus: { type: 'string' },
                  bestFor: { type: 'string' },
                  tradeOff: { type: 'string' },
                },
                required: ['bookmarkId', 'focus', 'bestFor', 'tradeOff'],
              },
            },
            nextSteps: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: [
            'title',
            'overview',
            'commonThemes',
            'keyDifferences',
            'comparisonRows',
            'nextSteps',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) throw new Error('Empty synthesis response.');
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const byId = new Map(sources.map((s) => [s.id, s]));

    const title =
      typeof parsed.title === 'string' && parsed.title.trim()
        ? parsed.title.trim().slice(0, 120)
        : 'Comparison Brief';
    const overview =
      typeof parsed.overview === 'string' ? parsed.overview.trim().slice(0, 900) : '';
    const commonThemes = Array.isArray(parsed.commonThemes)
      ? parsed.commonThemes
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 200))
          .slice(0, 5)
      : [];
    const keyDifferences = Array.isArray(parsed.keyDifferences)
      ? parsed.keyDifferences
          .map((d) => {
            const obj = d as Record<string, unknown>;
            const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 60) : '';
            const detail = typeof obj.detail === 'string' ? obj.detail.trim().slice(0, 240) : '';
            return label && detail ? { label, detail } : null;
          })
          .filter((x): x is { label: string; detail: string } => Boolean(x))
          .slice(0, 5)
      : [];
    const comparisonRows = Array.isArray(parsed.comparisonRows)
      ? parsed.comparisonRows
          .map((r) => {
            const obj = r as Record<string, unknown>;
            const bookmarkId = typeof obj.bookmarkId === 'string' ? obj.bookmarkId : '';
            const src = byId.get(bookmarkId);
            if (!src) return null;
            return {
              bookmarkId,
              title: src.title,
              domain: src.domain,
              focus: typeof obj.focus === 'string' ? obj.focus.trim().slice(0, 180) : '',
              bestFor: typeof obj.bestFor === 'string' ? obj.bestFor.trim().slice(0, 180) : '',
              tradeOff: typeof obj.tradeOff === 'string' ? obj.tradeOff.trim().slice(0, 180) : '',
            };
          })
          .filter(
            (
              x
            ): x is {
              bookmarkId: string;
              title: string;
              domain: string;
              focus: string;
              bestFor: string;
              tradeOff: string;
            } => Boolean(x && x.focus)
          )
      : [];
    const nextSteps = Array.isArray(parsed.nextSteps)
      ? parsed.nextSteps
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 200))
          .slice(0, 4)
      : [];

    if (!overview) {
      throw new Error('Could not build comparison overview from the AI response.');
    }

    return {
      status: 'ok',
      brief: {
        title,
        overview,
        commonThemes,
        keyDifferences,
        comparisonRows,
        nextSteps,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected AI synthesis error.';
    return {
      status: 'error',
      brief: null,
      reason: `Could not synthesize comparison brief: ${message.slice(0, 200)}`,
    };
  }
}

export interface ImageLinkExtractionServerResult {
  status: 'ok' | 'empty' | 'unavailable' | 'error';
  detectedContext: string;
  links: ExtractedImageLinkItem[];
  reason?: string;
}

export async function extractLinksFromImageWithGemini(input: {
  mimeType: string;
  base64Data: string;
}): Promise<ImageLinkExtractionServerResult> {
  const ai = getClient();
  if (!ai) {
    return {
      status: 'unavailable',
      detectedContext: '',
      links: [],
      reason: 'Image link extraction is unavailable because GEMINI_API_KEY is not configured on the server.',
    };
  }

  try {
    const interaction = await ai.interactions.create({
      model: TEXT_MODEL,
      system_instruction:
        'You inspect photos and screenshots (such as browser windows, address bars, terminal output, slides, documents, notes, posters, social media posts, or mobile screens) and extract real, public web URLs or unambiguously identifiable websites visible in the image. Never invent, guess, or fabricate URLs that are not supported by what is visibly shown. Prefer exact full URLs visible in the image (confidence: "exact"). Only use confidence: "inferred" when a well-known website, documentation portal, or public repository is clearly named or shown on screen without a full scheme/URL so its canonical public homepage or exact repo URL is unmistakable. Return an empty links array if no links or clear web references are visible.',
      input: [
        {
          type: 'image',
          mime_type: input.mimeType,
          data: input.base64Data,
        },
        {
          type: 'text',
          text: 'Inspect this image and extract all visible URLs and clearly shown public web links. Provide a brief 1-sentence description of what the image shows in detectedContext, and list each extracted link with its normalized URL, short readable title, confidence ("exact" if the URL/domain is explicitly visible, "inferred" if identified from a visible site/repo/page header), and a brief note explaining where it appeared in the image.',
        },
      ],
      generation_config: { thinking_level: 'low' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            detectedContext: {
              type: 'string',
              description: 'Short 1-sentence description of what the screenshot or photo shows.',
            },
            links: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  url: {
                    type: 'string',
                    description: 'Full https:// or http:// URL extracted from the image.',
                  },
                  title: {
                    type: 'string',
                    description: 'Short descriptive title for this link based on the image.',
                  },
                  confidence: {
                    type: 'string',
                    enum: ['exact', 'inferred'],
                  },
                  note: {
                    type: 'string',
                    description: 'Short clue on where in the image this link appeared.',
                  },
                },
                required: ['url', 'title', 'confidence', 'note'],
              },
            },
          },
          required: ['detectedContext', 'links'],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      throw new Error('The AI scanner returned an empty response.');
    }

    const parsed = JSON.parse(raw) as {
      detectedContext?: unknown;
      links?: unknown;
    };

    const detectedContext =
      typeof parsed.detectedContext === 'string'
        ? parsed.detectedContext.trim().slice(0, 220)
        : '';
    const links = sanitizeExtractedImageLinks(parsed.links, 15);

    if (links.length === 0) {
      return {
        status: 'empty',
        detectedContext:
          detectedContext || 'No valid web URLs or recognizable websites were detected in this image.',
        links: [],
        reason: 'No public URLs or recognizable web links were found in this image.',
      };
    }

    return {
      status: 'ok',
      detectedContext,
      links,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected image scanning error.';
    return {
      status: 'error',
      detectedContext: '',
      links: [],
      reason: `Could not scan this image: ${message.slice(0, 200)}`,
    };
  }
}

export const AI_MODELS = {
  textModel: TEXT_MODEL,
  embeddingModel: EMBEDDING_MODEL,
};
