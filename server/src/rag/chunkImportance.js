import { importanceScore as fileImportanceScore, isImportantFile } from '../utils/importantFiles.js';

const AUTH_PATTERN = /\/(auth|authentication|login|oauth|passport|jwt|session)\//i;
const DB_PATTERN = /\/(db|database|migrations?|schema|prisma|drizzle|models?|entities)\//i;
const ROUTE_PATTERN = /\/(routes?|api|controllers?|handlers?)\//i;
const ENTRY_NAMES = new Set([
  'index.js',
  'index.ts',
  'index.tsx',
  'main.js',
  'main.ts',
  'main.py',
  'app.py',
  'app.js',
  'server.js',
  'server.ts',
]);

export function scoreChunk(filePath, symbols = [], fileIsImportant = false) {
  let score = fileImportanceScore(filePath);

  if (fileIsImportant) score += 25;
  if (AUTH_PATTERN.test(filePath)) score += 45;
  if (DB_PATTERN.test(filePath)) score += 40;
  if (ROUTE_PATTERN.test(filePath)) score += 35;

  const base = filePath.split('/').pop()?.toLowerCase() ?? '';
  if (ENTRY_NAMES.has(base)) score += 50;
  if (base.startsWith('readme')) score += 30;
  if (base === 'package.json') score += 35;

  for (const symbol of symbols) {
    if (/route|handler|controller|middleware|auth|login|migrate|schema/i.test(symbol)) {
      score += 15;
    }
  }

  return Math.round(score);
}

export function isImportantChunk(chunk) {
  return (
    chunk.importanceScore >= 70 ||
    isImportantFile(chunk.path) ||
    AUTH_PATTERN.test(chunk.path) ||
    DB_PATTERN.test(chunk.path)
  );
}
