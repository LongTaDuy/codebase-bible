import { chunkRepository } from './chunker.js';
import { embedTexts, getEmbeddingInfo } from './embeddings.js';
import {
  addChunksToCollection,
  checkChromaHealth,
  getCollectionByName,
  getCollectionCount,
  recreateCollection,
} from './chroma.js';
import { collectionNameFromRepoId, toRepoId } from './repoId.js';
import { isImportantFile } from '../utils/importantFiles.js';
import { config } from '../config/index.js';
import { badRequest, AppError } from '../utils/errors.js';

export async function getIndexStatus(repoId) {
  const chroma = await checkChromaHealth().catch((err) => ({
    available: false,
    ok: false,
    error: err.message,
    code: err.code,
    details: err.details,
  }));

  if (!chroma.available) {
    return {
      indexed: false,
      repoId,
      chromaAvailable: false,
      chromaUrl: chroma.details?.chromaUrl,
      error: chroma.error,
      docker: chroma.details?.docker,
    };
  }

  const collectionName = collectionNameFromRepoId(repoId);
  const collection = await getCollectionByName(collectionName);

  if (!collection?.id) {
    return {
      indexed: false,
      repoId,
      collectionName,
      chromaAvailable: true,
      chunkCount: 0,
    };
  }

  const chunkCount = await getCollectionCount(collection);

  return {
    indexed: chunkCount > 0,
    repoId,
    collectionName: collection.name ?? collectionName,
    collectionId: collection.id,
    chunkCount,
    chromaAvailable: true,
    metadata: collection.metadata ?? {},
  };
}

export async function indexRepository({ repo, files, chunks: inputChunks, repoUrl }) {
  const repoName = repo?.fullName || (repo?.owner && repo?.name ? `${repo.owner}/${repo.name}` : '');
  const repoId = toRepoId(repoName);
  const collectionName = collectionNameFromRepoId(repoId);
  const resolvedRepoUrl = repoUrl || repo?.url || (repoName ? `https://github.com/${repoName}` : '');

  console.log('[index] route called', {
    repoName,
    repoId,
    repoUrl: resolvedRepoUrl,
    collectionName,
    filesReceived: Array.isArray(files) ? files.length : 0,
    chunksReceived: Array.isArray(inputChunks) ? inputChunks.length : 0,
  });

  if (!repo?.fullName && !(repo?.owner && repo?.name)) {
    throw badRequest('repo.fullName (or owner + name) is required.', 'MISSING_REPO');
  }

  if (!Array.isArray(files) && !Array.isArray(inputChunks)) {
    throw badRequest('files array or precomputed chunks required.', 'MISSING_FILES');
  }

  const steps = {
    chunking: false,
    embedding: false,
    storing: false,
  };

  try {
    console.log('[index] checking ChromaDB at', config.chromaUrl);
    await checkChromaHealth();
    console.log('[index] ChromaDB heartbeat OK');

    let chunks = inputChunks;
    let chunkStats = null;

    if (!chunks?.length) {
      if (!Array.isArray(files) || files.length === 0) {
        throw badRequest(
          'No files or chunks to index. Fetch a repository or run Analyze files first.',
          'MISSING_FILES',
        );
      }
      console.log('[index] chunking', files.length, 'files');
      const chunked = chunkRepository(files, repo);
      chunks = chunked.chunks;
      chunkStats = chunked.stats;
    } else {
      console.log('[index] using', chunks.length, 'precomputed chunks from client');
    }
    steps.chunking = true;
    console.log('[index] chunks ready:', chunks.length);

    if (!chunks.length) {
      return {
        indexed: false,
        chunkCount: 0,
        collectionName,
        repoId,
        languageStats: {},
        importantFiles: [],
        steps,
        message: 'No chunkable file content found.',
        embedding: getEmbeddingInfo(),
      };
    }

    console.log('[index] embedding start');
    const embeddings = embedTexts(chunks.map((c) => c.text ?? ''));
    steps.embedding = true;
    console.log('[index] embedding done', embeddings.length, 'vectors dim', embeddings[0]?.length);

    console.log('[index] recreate collection', collectionName);
    const collection = await recreateCollection(collectionName, {
      repo: repoName,
      repoId,
      repoUrl: resolvedRepoUrl,
      embeddingProvider: getEmbeddingInfo().provider,
    });

    console.log('[index] upsert to Chroma collection id=', collection.id);
    const stored = await addChunksToCollection(
      collection,
      chunks,
      embeddings,
      resolvedRepoUrl,
      repoId,
    );
    steps.storing = true;
    console.log('[index] stored', stored, 'chunks');

    const languageStats = {};
    const importantFileSet = new Set();

    for (const chunk of chunks) {
      languageStats[chunk.language] = (languageStats[chunk.language] || 0) + 1;
      if (chunk.isImportant || isImportantFile(chunk.path)) {
        importantFileSet.add(chunk.path);
      }
    }

    return {
      indexed: true,
      chunkCount: stored,
      collectionName,
      collectionId: collection.id,
      repoId,
      repoName,
      languageStats,
      importantFiles: [...importantFileSet].sort(),
      steps,
      chunkStats,
      embedding: getEmbeddingInfo(),
    };
  } catch (err) {
    const step = !steps.chunking ? 'chunking' : !steps.embedding ? 'embedding' : 'storing';
    console.error(`[index] failed at step=${step}`, err?.stack || err);

    if (err instanceof AppError) {
      err.details = {
        ...(err.details ?? {}),
        step,
        repoId,
        collectionName,
        chromaUrl: config.chromaUrl,
      };
      throw err;
    }

    throw new AppError(
      err instanceof Error ? err.message : 'Indexing failed',
      500,
      'INDEX_FAILED',
      {
        step,
        repoId,
        collectionName,
        chromaUrl: config.chromaUrl,
      },
    );
  }
}
