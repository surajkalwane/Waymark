import { getClient, TEXT_MODEL } from './geminiClient';
import { sanitizeExtractedImageLinks, type ExtractedImageLinkItem } from './imageLinks';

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

