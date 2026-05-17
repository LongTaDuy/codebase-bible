import { embedText } from './embeddings.js';
import {
  checkChromaHealth,
  getCollectionByName,
  getCollectionCount,
  queryCollection,
} from './chroma.js';
import { collectionNameFromRepoId } from './repoId.js';
import { isImportantFile } from '../utils/importantFiles.js';
import { badRequest, notFound } from '../utils/errors.js';

const DEFAULT_TOP_K = 8;
const MAX_TOP_K = 25;
const MAX_PER_FILE = 2;
const CANDIDATE_MULTIPLIER = 4;

function distanceToScore(distance) {
  if (distance == null || Number.isNaN(distance)) return 0;
  return 1 / (1 + Math.max(0, distance));
}

function parseSymbols(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function buildCandidate(id, document, metadata, distance) {
  const path = metadata?.path ?? 'unknown';
  const importanceScore = Number(metadata?.importanceScore) || 0;
  const isImportant =
    metadata?.isImportant === true ||
    metadata?.isImportant === 'true' ||
    isImportantFile(path);

  const baseScore = distanceToScore(distance);
  const importanceBoost =
    (Math.min(importanceScore, 200) / 200) * 0.12 + (isImportant ? 0.08 : 0);
  const adjustedScore = baseScore + importanceBoost;

  return {
    id,
    path,
    language: metadata?.language ?? 'Unknown',
    startLine: Number(metadata?.startLine) || 1,
    endLine: Number(metadata?.endLine) || 1,
    text: document ?? '',
    symbols: parseSymbols(metadata?.symbols),
    importanceScore,
    isImportant,
    distance,
    baseScore,
    adjustedScore,
  };
}

/**
 * Select diverse top-K chunks — limit per-file overlap, prefer higher adjusted scores.
 */
export function diversifyChunks(candidates, topK, maxPerFile = MAX_PER_FILE) {
  const sorted = [...candidates].sort((a, b) => b.adjustedScore - a.adjustedScore);
  const selected = [];
  const perFile = new Map();

  for (const candidate of sorted) {
    if (selected.length >= topK) break;

    const count = perFile.get(candidate.path) ?? 0;
    if (count >= maxPerFile) continue;

    selected.push(candidate);
    perFile.set(candidate.path, count + 1);
  }

  // Backfill if strict per-file cap left slots empty
  if (selected.length < topK) {
    const selectedIds = new Set(selected.map((c) => c.id));
    for (const candidate of sorted) {
      if (selected.length >= topK) break;
      if (selectedIds.has(candidate.id)) continue;
      selected.push(candidate);
      selectedIds.add(candidate.id);
    }
  }

  return selected;
}

/**
 * Format retrieved chunks for LLM prompts with numbered citations.
 * @param {Array<{ path: string, startLine: number, endLine: number, language?: string, text: string }>} items
 */
export function formatContextForPrompt(items) {
  return items
    .map((item, index) => {
      const lang = (item.language ?? 'text').toLowerCase().replace(/[^a-z0-9+#.-]/gi, '') || 'text';
      const header = `[${index + 1}] ${item.path}:${item.startLine}-${item.endLine}`;
      return `${header}\n\`\`\`${lang}\n${item.text}\n\`\`\``;
    })
    .join('\n\n');
}

export function buildCitationsFromChunks(items) {
  return items.map((item, index) => {
    const num = index + 1;
    return {
      id: item.id,
      label: `[${num}] ${item.path}:${item.startLine}-${item.endLine}`,
      path: item.path,
      startLine: item.startLine,
      endLine: item.endLine,
      language: item.language,
      score: Number(item.adjustedScore.toFixed(4)),
      symbols: item.symbols,
    };
  });
}

/**
 * Retrieve relevant chunks for a query from an indexed repository.
 */
export async function retrieveChunks({ repoId, query, topK = DEFAULT_TOP_K }) {
  const trimmedQuery = String(query ?? '').trim();
  if (!trimmedQuery) {
    throw badRequest('query is required.', 'MISSING_QUERY');
  }

  const normalizedRepoId = String(repoId ?? '').trim();
  if (!normalizedRepoId) {
    throw badRequest('repoId is required.', 'MISSING_REPO_ID');
  }

  const k = Math.min(Math.max(Number(topK) || DEFAULT_TOP_K, 1), MAX_TOP_K);

  await checkChromaHealth();

  const collectionName = collectionNameFromRepoId(normalizedRepoId);
  const collection = await getCollectionByName(collectionName);

  if (!collection?.id) {
    throw notFound(
      `No indexed collection for repo "${normalizedRepoId}". Index the repository first.`,
      'INDEX_NOT_FOUND',
      { repoId: normalizedRepoId, collectionName },
    );
  }

  const totalIndexed = await getCollectionCount(collection);
  if (totalIndexed === 0) {
    throw notFound(
      `Collection "${collectionName}" is empty. Re-index the repository.`,
      'INDEX_EMPTY',
      { repoId: normalizedRepoId, collectionName },
    );
  }

  const queryEmbedding = embedText(trimmedQuery);
  const candidateCount = Math.min(
    Math.max(k * CANDIDATE_MULTIPLIER, k + 5),
    totalIndexed,
    50,
  );

  const raw = await queryCollection(collection, [queryEmbedding], candidateCount);

  const ids = raw?.ids?.[0] ?? [];
  const documents = raw?.documents?.[0] ?? [];
  const metadatas = raw?.metadatas?.[0] ?? [];
  const distances = raw?.distances?.[0] ?? [];

  const candidates = ids.map((id, i) =>
    buildCandidate(id, documents[i], metadatas[i], distances[i]),
  );

  const selected = diversifyChunks(candidates, k);
  const citations = buildCitationsFromChunks(selected);

  const diagnostics = {
    query: trimmedQuery,
    topK: k,
    repoId: normalizedRepoId,
    collectionName,
    collectionId: collection.id,
    candidateCount: candidates.length,
    retrievedCount: selected.length,
    retrievedPaths: [...new Set(selected.map((c) => c.path))],
    scores: selected.map((c) => ({
      id: c.id,
      path: c.path,
      baseScore: Number(c.baseScore.toFixed(4)),
      adjustedScore: Number(c.adjustedScore.toFixed(4)),
      distance: c.distance,
    })),
  };

  return {
    citations,
    chunks: selected.map(({ text, ...meta }) => ({
      ...meta,
      text,
    })),
    context: formatContextForPrompt(selected),
    diagnostics,
  };
}
