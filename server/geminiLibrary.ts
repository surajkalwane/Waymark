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

