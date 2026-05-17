/**
 * ChromaDB connection + CRUD smoke test.
 * Run: npm run test:chroma --workspace=server
 */
import '../src/config/env.js';
import { config } from '../src/config/index.js';
import {
  checkChromaHealth,
  createCollection,
  deleteCollection,
  getCollectionByName,
  queryCollection,
  addChunksToCollection,
  CHROMA_DOCKER_HINT,
} from '../src/rag/chroma.js';
import { embedTexts } from '../src/rag/embeddings.js';

const TEST_COLLECTION = 'repo_bible_chroma_smoke_test';

const chunks = [
  {
    id: 'smoke-readme',
    repo: 'chroma/smoke',
    path: 'README.md',
    language: 'Markdown',
    startLine: 1,
    endLine: 3,
    text: '# Chroma smoke\n\nVector store test.',
    symbols: [],
    importanceScore: 10,
    isImportant: true,
  },
  {
    id: 'smoke-index',
    repo: 'chroma/smoke',
    path: 'src/index.js',
    language: 'JavaScript',
    startLine: 1,
    endLine: 2,
    text: 'export function main() { console.log("smoke"); }',
    symbols: ['main'],
    importanceScore: 8,
    isImportant: true,
  },
];

console.log('Chroma smoke test');
console.log('-----------------');
console.log('URL:', config.chromaUrl);

try {
  const health = await checkChromaHealth();
  console.log('✓ heartbeat', health.heartbeat ?? 'ok');
} catch (err) {
  console.error('✗ ChromaDB not reachable:', err.message);
  console.error(CHROMA_DOCKER_HINT);
  process.exit(1);
}

await deleteCollection(TEST_COLLECTION);

const collection = await createCollection(TEST_COLLECTION, { test: true });
console.log('✓ create collection', collection.name, collection.id);

const embeddings = embedTexts(chunks.map((c) => c.text));
const stored = await addChunksToCollection(
  collection,
  chunks,
  embeddings,
  'https://github.com/chroma/smoke',
  'chroma-smoke',
);
console.log('✓ add chunks', stored);

const queryEmb = embedTexts(['vector store test']);
const raw = await queryCollection(collection, [queryEmb[0]], 2);
const docs = raw?.documents?.[0] ?? [];
if (docs.length < 1) {
  console.error('✗ query returned no documents');
  process.exit(1);
}
console.log('✓ query returned', docs.length, 'hits');

await deleteCollection(TEST_COLLECTION);
const gone = await getCollectionByName(TEST_COLLECTION);
if (gone?.id) {
  console.error('✗ collection still exists after delete');
  process.exit(1);
}
console.log('✓ delete collection');

console.log('\nPASS: Chroma smoke test\n');
