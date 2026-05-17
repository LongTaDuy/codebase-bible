/**
 * ChromaDB metadata must be string | number | boolean only (no null/undefined/objects).
 */
export function sanitizeChromaMetadata(raw) {
  const out = {};
  for (const [key, value] of Object.entries(raw ?? {})) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'boolean' || typeof value === 'number') {
      if (Number.isFinite(value)) out[key] = value;
      continue;
    }
    if (typeof value === 'string') {
      out[key] = value.slice(0, 2000);
      continue;
    }
    if (Array.isArray(value) || typeof value === 'object') {
      try {
        out[key] = JSON.stringify(value).slice(0, 2000);
      } catch {
        out[key] = String(value).slice(0, 2000);
      }
    }
  }
  return out;
}

export function toChromaMetadata(chunk, repoUrl) {
  return sanitizeChromaMetadata({
    repo: String(chunk.repo ?? ''),
    repoUrl: String(repoUrl ?? ''),
    path: String(chunk.path ?? 'unknown'),
    language: String(chunk.language ?? 'Unknown'),
    startLine: Number(chunk.startLine) || 1,
    endLine: Number(chunk.endLine) || 1,
    symbols: JSON.stringify(chunk.symbols ?? []),
    importanceScore: Number(chunk.importanceScore) || 0,
    isImportant: Boolean(chunk.isImportant),
  });
}
