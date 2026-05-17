/**
 * Smoke test for code-aware chunking.
 * Run: npm run test:chunk --workspace=server
 */
import { chunkRepository } from '../src/rag/chunker.js';

const sampleFiles = [
  {
    path: 'README.md',
    language: 'Markdown',
    isImportant: true,
    content: `# Demo Repo\n\n${Array.from({ length: 40 }, (_, i) => `- Feature ${i + 1}`).join('\n')}`,
  },
  {
    path: 'src/utils/math.js',
    language: 'JavaScript',
    content: `${Array.from({ length: 5 }, (_, i) => `export function fn${i}(x) {\n  return x + ${i};\n}\n`).join('\n')}`,
  },
  {
    path: 'src/routes/api.js',
    language: 'JavaScript',
    isImportant: true,
    content: `export function getUsers(req, res) {\n  res.json([]);\n}\n\nexport function createUser(req, res) {\n  res.status(201).json(req.body);\n}\n`,
  },
  {
    path: 'package.json',
    language: 'JSON',
    isImportant: true,
    content: JSON.stringify({ name: 'demo', version: '1.0.0' }, null, 2),
  },
];

const repo = { fullName: 'demo/chunk-smoke', url: 'https://github.com/demo/chunk-smoke' };
const { chunks, count, stats } = chunkRepository(sampleFiles, repo);

console.log('Chunk smoke test');
console.log('----------------');
console.log(`Chunks: ${count}`);
console.log(`Stats:`, JSON.stringify(stats, null, 2));

const required = ['id', 'repo', 'path', 'language', 'startLine', 'endLine', 'text', 'symbols', 'importanceScore'];
const missing = chunks.flatMap((c, i) =>
  required.filter((key) => c[key] === undefined).map((key) => `chunk[${i}].${key}`),
);

if (count < 3) {
  console.error('FAIL: expected at least 3 chunks');
  process.exit(1);
}

if (missing.length) {
  console.error('FAIL: missing fields:', missing);
  process.exit(1);
}

const hasSymbolChunk = chunks.some((c) => c.symbols.length > 0);
if (!hasSymbolChunk) {
  console.error('FAIL: expected at least one chunk with symbols');
  process.exit(1);
}

console.log('PASS: chunker smoke test');
process.exit(0);
