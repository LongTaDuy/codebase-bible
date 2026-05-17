/**
 * Smoke test for semantic retrieval (requires indexed demo repo in Chroma).
 * Run: npm run test:retrieve --workspace=server
 */
import { checkChromaHealth, CHROMA_DOCKER_HINT } from '../src/rag/chroma.js';
import { indexRepository } from '../src/rag/indexer.js';
import { formatContextForPrompt, retrieveChunks } from '../src/rag/retriever.js';

const REPO_ID = 'demo-retrieve-smoke';
const sample = {
  repo: { fullName: 'demo/retrieve-smoke', url: 'https://github.com/demo/retrieve-smoke' },
  files: [
    {
      path: 'README.md',
      language: 'Markdown',
      isImportant: true,
      content: '# Retrieve Smoke\n\nHow to run the API server and authenticate users.',
    },
    {
      path: 'src/routes/auth.js',
      language: 'JavaScript',
      isImportant: true,
      content:
        'export function login(req, res) {\n  res.json({ token: "demo" });\n}\n\nexport function logout(req, res) {\n  res.status(204).end();\n}\n',
    },
    {
      path: 'src/index.js',
      language: 'JavaScript',
      content: 'import express from "express";\nexport function createApp() {\n  return express();\n}\n',
    },
  ],
};

console.log('Retrieve smoke test');
console.log('-------------------');

try {
  await checkChromaHealth();
} catch (err) {
  console.error('FAIL: ChromaDB not available.');
  console.error(err.message);
  console.error(`\n${CHROMA_DOCKER_HINT}`);
  process.exit(1);
}

await indexRepository({ ...sample, repoUrl: sample.repo.url });

const result = await retrieveChunks({
  repoId: REPO_ID,
  query: 'How does user authentication and login work?',
  topK: 4,
});

console.log('Diagnostics:', JSON.stringify(result.diagnostics, null, 2));
console.log('\nContext preview:\n', result.context.slice(0, 500));

if (!result.citations?.length) {
  console.error('FAIL: no citations returned');
  process.exit(1);
}

const required = ['id', 'label', 'path', 'startLine', 'endLine', 'language', 'score', 'symbols'];
const missing = result.citations.flatMap((c, i) =>
  required.filter((k) => c[k] === undefined).map((k) => `citations[${i}].${k}`),
);
if (missing.length) {
  console.error('FAIL: missing citation fields', missing);
  process.exit(1);
}

const paths = new Set(result.citations.map((c) => c.path));
if (paths.size < 2 && result.citations.length >= 2) {
  console.warn('WARN: low path diversity in top results');
}

const formatted = formatContextForPrompt(result.chunks);
if (!formatted.includes('```')) {
  console.error('FAIL: formatContextForPrompt missing code fences');
  process.exit(1);
}

console.log('PASS: retrieve smoke test');
process.exit(0);
