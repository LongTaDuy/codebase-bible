import { config } from '../config/index.js';
import { AppError } from '../utils/errors.js';
import { toChromaChunkId } from './chunkIds.js';
import { toChromaMetadata } from './chromaMetadata.js';
import { prepareChunksAndEmbeddings } from './embeddingValidation.js';

export const CHROMA_DOCKER_HINT =
  'docker run --rm -p 8000:8000 -v repo-bible-chroma:/chroma/chroma chromadb/chroma';

const TENANT = 'default_tenant';
const DATABASE = 'default_database';
const BATCH_SIZE = 100;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function baseUrl() {
  return config.chromaUrl.replace(/\/$/, '');
}

function apiBase() {
  return `${baseUrl()}/api/v2/tenants/${TENANT}/databases/${DATABASE}`;
}

/** Chroma v2 add/count/query require collection UUID in the path (not name). */
export function collectionPathKey(collection) {
  if (!collection?.id) return null;
  return collection.id;
}

async function chromaRequest(path, options = {}) {
  const url = path.startsWith('http') ? path : `${baseUrl()}${path}`;
  let response;

  try {
    response = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });
  } catch (err) {
    const cause = err instanceof Error ? err.message : String(err);
    throw chromaUnavailable(
      `Cannot reach ChromaDB at ${config.chromaUrl}. (${cause})`,
    );
  }

  const text = await response.text();
  let body = null;

  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      const num = Number(text);
      body = Number.isNaN(num) ? { raw: text } : num;
    }
  }

  if (!response.ok) {
    const detail = body?.message || body?.error || response.statusText;
    throw new AppError(
      `ChromaDB error (${response.status}): ${detail}`,
      response.status >= 400 && response.status < 500 ? response.status : 502,
      'CHROMA_API_ERROR',
      { path, body, chromaUrl: config.chromaUrl },
    );
  }

  return body;
}

export function chromaUnavailable(message) {
  return new AppError(
    `${message}\n\nStart ChromaDB locally:\n  ${CHROMA_DOCKER_HINT}`,
    503,
    'CHROMA_UNAVAILABLE',
    { chromaUrl: config.chromaUrl, docker: CHROMA_DOCKER_HINT },
  );
}

export async function checkChromaHealth() {
  const heartbeat = await chromaRequest('/api/v2/heartbeat');
  let collectionCount = null;
  try {
    const list = await listCollections();
    collectionCount = list.length;
  } catch {
    collectionCount = null;
  }

  return {
    available: true,
    ok: true,
    chromaUrl: config.chromaUrl,
    apiVersion: 2,
    heartbeat,
    collectionCount,
  };
}

export async function listCollections() {
  const result = await chromaRequest(`${apiBase()}/collections`);
  if (Array.isArray(result)) return result;
  return result?.value ?? [];
}

export async function getCollectionByName(name) {
  const collections = await listCollections();
  return collections.find((c) => c.name === name) ?? null;
}

export async function deleteCollection(name) {
  const collection = await getCollectionByName(name);
  if (!collection?.id) return false;

  try {
    await chromaRequest(`${apiBase()}/collections/${encodeURIComponent(name)}`, {
      method: 'DELETE',
    });
  } catch (err) {
    if (err?.statusCode === 404) {
      return false;
    }
    if (collection.id) {
      try {
        await chromaRequest(`${apiBase()}/collections/${collection.id}`, {
          method: 'DELETE',
        });
      } catch (inner) {
        if (inner?.statusCode !== 404) throw inner;
      }
    } else {
      throw err;
    }
  }
  return true;
}

export async function createCollection(name, metadata = {}) {
  return chromaRequest(`${apiBase()}/collections`, {
    method: 'POST',
    body: JSON.stringify({
      name,
      metadata: {
        source: 'repo-bible',
        ...metadata,
      },
    }),
  });
}

/**
 * Clear collection contents by delete + create, or reuse empty collection.
 */
export async function recreateCollection(name, metadata = {}) {
  console.log(`[chroma] recreateCollection start name=${name} url=${config.chromaUrl}`);

  await deleteCollection(name);

  for (let attempt = 0; attempt < 8; attempt += 1) {
    const stillThere = await getCollectionByName(name);
    if (!stillThere?.id) break;
    await deleteCollection(name);
    await sleep(150);
  }

  let collection = await getCollectionByName(name);

  if (!collection?.id) {
    try {
      collection = await createCollection(name, metadata);
    } catch (err) {
      if (err?.statusCode === 409) {
        console.warn(`[chroma] create 409 for ${name}, deleting and retrying`);
        await deleteCollection(name);
        await sleep(200);
        collection = await createCollection(name, metadata);
      } else {
        throw err;
      }
    }
  } else {
    console.log(`[chroma] reusing existing collection ${name} id=${collection.id}`);
  }

  if (!collection?.id) {
    collection = await getCollectionByName(name);
  }
  if (!collection?.id) {
    throw chromaUnavailable(`Failed to create Chroma collection "${name}".`);
  }

  console.log(`[chroma] recreateCollection done name=${name} id=${collection.id}`);
  return collection;
}

export async function getCollectionCount(collection) {
  const key = collectionPathKey(collection);
  if (!key) return 0;

  try {
    const result = await chromaRequest(`${apiBase()}/collections/${encodeURIComponent(key)}/count`);
    return typeof result === 'number' ? result : result?.count ?? 0;
  } catch (err) {
    if (err?.statusCode === 404) return 0;
    throw err;
  }
}

export async function queryCollection(collection, queryEmbeddings, nResults = 10) {
  const key = collectionPathKey(collection);
  return chromaRequest(`${apiBase()}/collections/${encodeURIComponent(key)}/query`, {
    method: 'POST',
    body: JSON.stringify({
      query_embeddings: queryEmbeddings,
      n_results: nResults,
      include: ['documents', 'metadatas', 'distances'],
    }),
  });
}

export async function addChunksToCollection(collection, chunks, embeddings, repoUrl, repoId) {
  const key = collectionPathKey(collection);
  if (!key) {
    throw chromaUnavailable('No Chroma collection available for upsert.');
  }

  const prepared = prepareChunksAndEmbeddings(chunks, embeddings);
  const { chunks: validChunks, embeddings: validEmbeddings } = prepared;

  if (validChunks.length === 0) {
    console.warn('[chroma] addChunks: no valid chunks after filtering empty text');
    return 0;
  }

  const ids = [];
  const documents = [];
  const metadatas = [];
  const vectors = [];

  for (let i = 0; i < validChunks.length; i += 1) {
    const chunk = validChunks[i];
    ids.push(toChromaChunkId(chunk, repoId));
    documents.push(chunk.text);
    metadatas.push(toChromaMetadata(chunk, repoUrl));
    vectors.push(validEmbeddings[i]);
  }

  console.log(
    `[chroma] addChunks start collection=${key} count=${ids.length} dim=${prepared.dimensions}`,
  );

  for (let offset = 0; offset < ids.length; offset += BATCH_SIZE) {
    const end = Math.min(offset + BATCH_SIZE, ids.length);
    await chromaRequest(`${apiBase()}/collections/${encodeURIComponent(key)}/add`, {
      method: 'POST',
      body: JSON.stringify({
        ids: ids.slice(offset, end),
        documents: documents.slice(offset, end),
        metadatas: metadatas.slice(offset, end),
        embeddings: vectors.slice(offset, end),
      }),
    });
  }

  console.log(`[chroma] addChunks done collection=${key} stored=${ids.length}`);
  return ids.length;
}
