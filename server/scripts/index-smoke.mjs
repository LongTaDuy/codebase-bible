/**
 * Index + retrieve smoke test (requires ChromaDB on CHROMA_URL).
 * Run: npm run test:index --workspace=server
 */
import '../src/config/env.js';
import { checkChromaHealth, CHROMA_DOCKER_HINT } from '../src/rag/chroma.js';
import { getIndexStatus, indexRepository } from '../src/rag/indexer.js';
import { retrieveChunks } from '../src/rag/retriever.js';

const sample = {
  repo: { fullName: 'demo/index-smoke', url: 'https://github.com/demo/index-smoke' },
  files: [
    {
      path: 'README.md',
      language: 'Markdown',
      content: '# Index Smoke\n\nDemo repository for Chroma indexing.',
    },
    {
      path: 'src/index.js',
      language: 'JavaScript',
      content: 'export function main() {\n  console.log("hello");\n}\n',
    },
    {
      path: 'src/routes/api.js',
      language: 'JavaScript',
      content: 'export const apiRouter = () => "routes";\n',
    },
  ],
};

console.log('Index smoke test');
console.log('----------------');

try {
  await checkChromaHealth();
  console.log('ChromaDB: OK');
} catch (err) {
  console.error('SKIP/FAIL: ChromaDB not available.');
  console.error(err.message);
  console.error(`\nStart Chroma:\n  ${CHROMA_DOCKER_HINT}`);
  process.exit(1);
}

const indexResult = await indexRepository(sample);
console.log('Index:', indexResult.chunkCount, 'chunks →', indexResult.collectionName);

if (!indexResult.indexed || indexResult.chunkCount < 1) {
  console.error('FAIL: indexing did not store chunks');
  process.exit(1);
}

const status = await getIndexStatus(indexResult.repoId);
if (!status.indexed) {
  console.error('FAIL: status reports not indexed');
  process.exit(1);
}
console.log('Status: indexed,', status.chunkCount, 'chunks');

const retrieval = await retrieveChunks({
  repoId: indexResult.repoId,
  query: 'Where is the main entry point?',
  topK: 3,
});

console.log('Retrieve:', retrieval.citations.length, 'citations');
retrieval.citations.forEach((c) => {
  console.log(' ', c.label, c.path, 'score', c.score);
});

if (!retrieval.citations.length) {
  console.error('FAIL: no citations from retrieval');
  process.exit(1);
}

// Re-index same repo
const reindex = await indexRepository(sample);
if (!reindex.indexed) {
  console.error('FAIL: re-index failed');
  process.exit(1);
}
console.log('Re-index OK:', reindex.chunkCount, 'chunks');

console.log('PASS: index smoke test');
process.exit(0);
