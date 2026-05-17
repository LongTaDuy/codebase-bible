import { createHash } from 'node:crypto';

/**
 * Local deterministic embedding provider for offline hackathon demos.
 *
 * LIMITATIONS (documented for judges):
 * - Not semantically equivalent to OpenAI/Cohere/Voyage embeddings.
 * - Uses feature hashing over tokens; similar code may rank poorly vs. true vectors.
 * - Replace by implementing the same `embedTexts` interface with a remote model later.
 */
export const EMBEDDING_PROVIDER = 'local-hash';
export const EMBEDDING_DIMENSIONS = 384;

const TOKEN_PATTERN = /[a-zA-Z0-9_$.]+/g;

function normalizeText(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text) {
  const matches = text.match(TOKEN_PATTERN);
  return matches?.length ? matches : [text.slice(0, 64) || 'empty'];
}

function addToken(vec, token, weight, dimensions) {
  const digest = createHash('sha256').update(token).digest();
  for (let i = 0; i < 8; i += 1) {
    const idx = digest.readUInt32BE(i % 20) % dimensions;
    const sign = digest[24 + (i % 8)] & 1 ? -1 : 1;
    vec[idx] += sign * weight;
  }
}

function l2Normalize(vec) {
  let sum = 0;
  for (const v of vec) sum += v * v;
  const norm = Math.sqrt(sum) || 1;
  return vec.map((v) => v / norm);
}

/**
 * Deterministic hash embedding for a single string.
 * @param {string} text
 * @param {number} [dimensions]
 * @returns {number[]}
 */
export function embedText(text, dimensions = EMBEDDING_DIMENSIONS) {
  return embedTexts([text], dimensions)[0];
}

/**
 * Batch embed texts (replaceable interface for future providers).
 * @param {string[]} texts
 * @param {number} [dimensions]
 * @returns {number[][]}
 */
export function embedTexts(texts, dimensions = EMBEDDING_DIMENSIONS) {
  return texts.map((raw) => {
    const normalized = normalizeText(raw);
    const vec = new Float64Array(dimensions);
    const tokens = tokenize(normalized);

    for (const token of tokens) {
      addToken(vec, token, 1, dimensions);
    }
    for (let i = 0; i < tokens.length - 1; i += 1) {
      addToken(vec, `${tokens[i]}_${tokens[i + 1]}`, 0.5, dimensions);
    }

    addToken(vec, `len:${Math.min(normalized.length, 5000)}`, 0.25, dimensions);

    return l2Normalize(Array.from(vec));
  });
}

export function getEmbeddingInfo() {
  return {
    provider: EMBEDDING_PROVIDER,
    dimensions: EMBEDDING_DIMENSIONS,
    deterministic: true,
    offline: true,
    limitations:
      'Local hash embeddings are for demo/offline use only. Swap embedTexts() for production semantic search.',
  };
}
