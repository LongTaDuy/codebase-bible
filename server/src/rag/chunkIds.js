import { createHash } from 'node:crypto';

/**
 * Chroma-safe document id (alphanumeric, underscore, hyphen; no slashes).
 */
export function toChromaChunkId(chunk, repoId) {
  const pathPart = String(chunk.path ?? 'file')
    .replace(/[/\\]+/g, '_')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 120);
  const linePart = `${chunk.startLine ?? 1}-${chunk.endLine ?? 1}`;
  const raw = `${repoId}__${pathPart}__${linePart}`;

  if (raw.length <= 200 && /^[a-zA-Z0-9._-]+$/.test(raw)) {
    return raw;
  }

  const hash = createHash('sha256').update(raw).digest('hex').slice(0, 16);
  return `${repoId}__${pathPart.slice(0, 80)}__${hash}`;
}
