import { getClient, TEXT_MODEL } from './geminiClient';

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
