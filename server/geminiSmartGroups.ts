import { getClient, TEXT_MODEL } from './geminiClient';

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
