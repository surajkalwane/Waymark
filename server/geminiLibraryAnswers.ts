import { getClient, TEXT_MODEL } from './geminiClient';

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
