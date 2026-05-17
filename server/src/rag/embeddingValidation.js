import { EMBEDDING_DIMENSIONS } from './embeddings.js';
import { badRequest } from '../utils/errors.js';

/**
 * Filter chunks with empty text and validate embedding vectors before Chroma upsert.
 */
export function prepareChunksAndEmbeddings(chunks, embeddings) {
  const pairs = [];

  for (let i = 0; i < chunks.length; i += 1) {
    const chunk = chunks[i];
    const text = String(chunk?.text ?? '').trim();
    if (!text) continue;

    const vector = embeddings[i];
    if (!Array.isArray(vector) || vector.length === 0) {
      throw badRequest(`Missing embedding for chunk ${chunk?.id ?? i}.`, 'INVALID_EMBEDDING');
    }

    pairs.push({
      chunk: { ...chunk, text },
      embedding: vector,
    });
  }

  if (pairs.length === 0) {
    return { chunks: [], embeddings: [], dimensions: EMBEDDING_DIMENSIONS };
  }

  const dimensions = pairs[0].embedding.length;
  const valid = pairs.filter((p) => {
    if (p.embedding.length !== dimensions) return false;
    return p.embedding.every((v) => typeof v === 'number' && Number.isFinite(v));
  });

  if (valid.length !== pairs.length) {
    throw badRequest(
      `Embeddings must be finite number arrays of dimension ${dimensions}.`,
      'INVALID_EMBEDDING',
    );
  }

  return {
    chunks: valid.map((p) => p.chunk),
    embeddings: valid.map((p) => p.embedding),
    dimensions,
  };
}
