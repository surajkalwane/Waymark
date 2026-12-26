import type { ContentTypeCategory } from './extractor';
import { getClient, TEXT_MODEL } from './geminiClient';
import { VALID_CONTENT_TYPES } from './geminiTypes';

export interface WebpageAnalysisResult {
  status: 'ok' | 'insufficient_content' | 'unavailable' | 'error';
  summary: string | null;
  topics: string[];
  contentType: ContentTypeCategory;
  keyTakeaways: string[];
  suggestedSearchPhrases: string[];
  reason?: string;
}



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
