import { EMBEDDING_MODEL, getClient } from './geminiClient';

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
