import type { ContentTypeCategory } from './extractor';
import { getClient, TEXT_MODEL } from './geminiClient';
import { generateTextEmbedding } from './geminiEmbeddings';
import { VALID_CONTENT_TYPES } from './geminiTypes';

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
