import { detectLanguage } from '../utils/language.js';
import { isImportantFile } from '../utils/importantFiles.js';
import { isImportantChunk, scoreChunk } from './chunkImportance.js';

const CODE_TARGET_LINES = 120;
const CODE_MIN_LINES = 80;
const CODE_MAX_LINES = 160;
const CODE_OVERLAP = 15;

const DOC_TARGET_LINES = 50;
const DOC_MIN_LINES = 25;
const DOC_MAX_LINES = 70;
const DOC_OVERLAP = 10;

const MIN_SYMBOL_GAP = 3;

const DOC_EXTENSIONS = new Set(['.md', '.mdx', '.txt', '.rst', '.adoc']);
const CONFIG_EXTENSIONS = new Set([
  '.json',
  '.yaml',
  '.yml',
  '.toml',
  '.ini',
  '.cfg',
  '.env',
  '.properties',
]);

const BOUNDARIES = {
  javascript: [
    /^(export\s+)?(async\s+)?function\s+[\w$]+/,
    /^(export\s+)?class\s+[\w$]+/,
    /^export\s+(const|let|var)\s+[\w$]+\s*=/,
    /^(const|let|var)\s+[\w$]+\s*=\s*(async\s*)?\(/,
    /^[\w$]+\s*:\s*(async\s*)?\([^)]*\)\s*=>/,
    /^export\s+default\s+(async\s+)?function/,
    /^export\s+default\s+class/,
  ],
  typescript: 'javascript',
  python: [
    /^class\s+\w+/,
    /^async\s+def\s+\w+/,
    /^def\s+\w+/,
    /^@\w+/,
  ],
  go: [/^func\s+(\([^)]*\)\s+)?\w+/],
  java: [/^(public|private|protected)?\s*(static\s+)?class\s+\w+/, /^\s*(public|private|protected).*\w+\s*\(/],
  rust: [/^(pub\s+)?fn\s+\w+/, /^(pub\s+)?struct\s+\w+/, /^(pub\s+)?impl\s+/],
  ruby: [/^\s*def\s+/, /^\s*class\s+/],
  php: [/^\s*(public|private|protected)?\s*function\s+/, /^\s*class\s+/],
  shell: [/^\w+\s*\(\)\s*\{/],
};

function resolveBoundaryKey(language, filePath) {
  const lang = (language || '').toLowerCase();
  if (lang.includes('script') || lang.includes('typescript')) return 'javascript';
  if (lang === 'python') return 'python';
  if (lang === 'go') return 'go';
  if (lang === 'java') return 'java';
  if (lang === 'rust') return 'rust';
  if (lang === 'ruby') return 'ruby';
  if (lang === 'php') return 'php';
  if (lang === 'shell') return 'shell';

  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
  if (['.js', '.mjs', '.cjs', '.jsx'].includes(ext)) return 'javascript';
  if (['.ts', '.tsx'].includes(ext)) return 'typescript';
  if (ext === '.py') return 'python';
  if (ext === '.go') return 'go';
  if (ext === '.java') return 'java';
  if (ext === '.rs') return 'rust';
  if (ext === '.rb') return 'ruby';
  if (ext === '.php') return 'php';
  if (ext === '.sh') return 'shell';
  return null;
}

function getBoundaryPatterns(language, filePath) {
  const key = resolveBoundaryKey(language, filePath);
  if (!key) return [];
  const entry = BOUNDARIES[key];
  const resolved = entry === 'javascript' ? BOUNDARIES.javascript : entry;
  return resolved ?? [];
}

function isDocOrConfigFile(filePath) {
  const lower = filePath.toLowerCase();
  const base = lower.split('/').pop() ?? '';
  const ext = base.includes('.') ? base.slice(base.lastIndexOf('.')) : '';

  if (base.startsWith('readme')) return true;
  if (DOC_EXTENSIONS.has(ext)) return true;
  if (CONFIG_EXTENSIONS.has(ext)) return true;
  if (/\/config\//.test(lower) || /\.config\.(js|ts|mjs|cjs)$/.test(lower)) return true;
  if (
    [
      'package.json',
      'dockerfile',
      'docker-compose.yml',
      'docker-compose.yaml',
      'requirements.txt',
      'pyproject.toml',
      'go.mod',
      'cargo.toml',
    ].includes(base)
  ) {
    return true;
  }
  return false;
}

function getChunkConfig(filePath) {
  if (isDocOrConfigFile(filePath)) {
    return {
      target: DOC_TARGET_LINES,
      min: DOC_MIN_LINES,
      max: DOC_MAX_LINES,
      overlap: DOC_OVERLAP,
    };
  }
  return {
    target: CODE_TARGET_LINES,
    min: CODE_MIN_LINES,
    max: CODE_MAX_LINES,
    overlap: CODE_OVERLAP,
  };
}

function extractSymbol(line) {
  const patterns = [
    /^(?:export\s+)?(?:async\s+)?function\s+([\w$]+)/,
    /^(?:export\s+)?class\s+([\w$]+)/,
    /^def\s+([\w$]+)/,
    /^async\s+def\s+([\w$]+)/,
    /^func\s+(?:\([^)]*\)\s+)?([\w$]+)/,
    /^(?:export\s+)?(?:const|let|var)\s+([\w$]+)/,
    /^([\w$]+)\s*:\s*(?:async\s*)?\(/,
  ];

  const trimmed = line.trim();
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }

  if (/^export\s+default/.test(trimmed)) return 'defaultExport';
  if (/^class\s+/.test(trimmed)) return trimmed.split(/\s+/)[1] ?? 'class';
  return null;
}

function findSymbolBoundaries(lines, patterns) {
  if (!patterns.length || lines.length < MIN_SYMBOL_GAP * 2) return [];

  const boundaries = [0];
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (patterns.some((p) => p.test(line))) {
      const last = boundaries[boundaries.length - 1];
      if (i - last >= MIN_SYMBOL_GAP) boundaries.push(i);
    }
  }

  if (boundaries.length <= 1) return [];
  return boundaries;
}

function mergeRanges(boundaries, totalLines, config) {
  const ranges = [];
  for (let i = 0; i < boundaries.length; i += 1) {
    const start = boundaries[i];
    const end = i + 1 < boundaries.length ? boundaries[i + 1] : totalLines;
    ranges.push({ start, end });
  }

  const merged = [];
  let buffer = null;

  for (const range of ranges) {
    const size = range.end - range.start;
    if (!buffer) {
      buffer = { ...range };
      continue;
    }

    if (buffer.end - buffer.start < config.min && buffer.end - buffer.start + size <= config.max) {
      buffer.end = range.end;
    } else {
      merged.push(buffer);
      buffer = { ...range };
    }
  }
  if (buffer) merged.push(buffer);

  return merged;
}

function slidingWindowRanges(lineCount, config) {
  const ranges = [];
  let start = 0;

  while (start < lineCount) {
    const size = Math.min(config.target, lineCount - start);
    const end = start + size;
    ranges.push({ start, end });

    if (end >= lineCount) break;
    start += Math.max(1, config.target - config.overlap);
  }

  return ranges;
}

function splitOversizedRange(range, config) {
  const size = range.end - range.start;
  if (size <= config.max) return [range];

  const subRanges = [];
  let start = range.start;
  while (start < range.end) {
    const end = Math.min(start + config.target, range.end);
    subRanges.push({ start, end });
    if (end >= range.end) break;
    start += Math.max(1, config.target - config.overlap);
  }
  return subRanges;
}

function buildRanges(lines, filePath, language, config) {
  const patterns = getBoundaryPatterns(language, filePath);
  const boundaries = findSymbolBoundaries(lines, patterns);

  let ranges;
  let strategy = 'sliding';

  if (boundaries.length > 1) {
    ranges = mergeRanges(boundaries, lines.length, config);
    strategy = 'symbol';
  } else {
    ranges = slidingWindowRanges(lines.length, config);
  }

  const finalRanges = [];
  for (const range of ranges) {
    if (range.end - range.start > config.max) {
      finalRanges.push(...splitOversizedRange(range, config));
    } else if (range.end - range.start < config.min && lines.length >= config.min) {
      finalRanges.push(range);
    } else {
      finalRanges.push(range);
    }
  }

  return { ranges: finalRanges, strategy };
}

function extractSymbolsFromRange(lines, startIdx) {
  const symbols = new Set();
  const scanLines = lines.slice(0, Math.min(8, lines.length));
  for (const line of scanLines) {
    const sym = extractSymbol(line);
    if (sym) symbols.add(sym);
  }
  return [...symbols];
}

function chunkFile(file, repoName) {
  const content = file.content ?? '';
  if (!content.trim()) return [];

  const lines = content.split(/\r?\n/);
  const language = file.language || detectLanguage(file.path);
  const config = getChunkConfig(file.path);
  const fileImportant = file.isImportant ?? isImportantFile(file.path);

  const { ranges, strategy } = buildRanges(lines, file.path, language, config);
  const chunks = [];

  for (const range of ranges) {
    const slice = lines.slice(range.start, range.end);
    if (!slice.length) continue;

    const startLine = range.start + 1;
    const endLine = range.end;
    const symbols = extractSymbolsFromRange(slice, range.start);
    const text = slice.join('\n');
    const importanceScore = scoreChunk(file.path, symbols, fileImportant);

    const id = `${repoName}::${file.path}::${startLine}-${endLine}`;

    const chunk = {
      id,
      repo: repoName,
      path: file.path,
      language,
      startLine,
      endLine,
      text,
      symbols,
      importanceScore,
      strategy,
    };

    chunk.isImportant = isImportantChunk(chunk);
    chunks.push(chunk);
  }

  return chunks;
}

/**
 * Prepare repository files for RAG indexing.
 * @param {Array<{ path: string, content?: string, language?: string, isImportant?: boolean }>} files
 * @param {{ fullName?: string, name?: string, owner?: string, url?: string }} repoMetadata
 */
export function chunkRepository(files, repoMetadata = {}) {
  const repoName =
    repoMetadata.fullName ||
    (repoMetadata.owner && repoMetadata.name
      ? `${repoMetadata.owner}/${repoMetadata.name}`
      : repoMetadata.name || 'unknown');

  const chunks = [];
  const stats = {
    repo: repoName,
    filesReceived: files?.length ?? 0,
    filesProcessed: 0,
    filesSkipped: 0,
    totalChunks: 0,
    importantChunks: 0,
    languages: {},
    strategies: { symbol: 0, sliding: 0 },
    avgChunkLines: 0,
    lineCounts: [],
  };

  if (!Array.isArray(files)) {
    return { chunks: [], count: 0, stats };
  }

  for (const file of files) {
    if (!file?.path) {
      stats.filesSkipped += 1;
      continue;
    }

    if (!file.content?.trim()) {
      stats.filesSkipped += 1;
      continue;
    }

    const fileChunks = chunkFile(file, repoName);
    stats.filesProcessed += 1;

    for (const chunk of fileChunks) {
      chunks.push(chunk);
      stats.languages[chunk.language] = (stats.languages[chunk.language] || 0) + 1;
      stats.strategies[chunk.strategy] = (stats.strategies[chunk.strategy] || 0) + 1;
      if (chunk.isImportant) stats.importantChunks += 1;
      const lineCount = chunk.endLine - chunk.startLine + 1;
      stats.lineCounts.push(lineCount);
    }
  }

  stats.totalChunks = chunks.length;
  stats.avgChunkLines =
    stats.lineCounts.length > 0
      ? Math.round(stats.lineCounts.reduce((a, b) => a + b, 0) / stats.lineCounts.length)
      : 0;
  delete stats.lineCounts;

  return {
    chunks,
    count: chunks.length,
    stats,
  };
}
