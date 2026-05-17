export function toRepoId(fullName) {
  return String(fullName)
    .trim()
    .toLowerCase()
    .replace(/[/\\]/g, '-')
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

const COLLECTION_PREFIX = 'repo_bible_';
const MAX_COLLECTION_NAME_LEN = 63;

function slugifyForCollection(input) {
  return String(input)
    .trim()
    .toLowerCase()
    .replace(/[/\\]+/g, '_')
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '');
}

/**
 * Chroma-safe collection name: lowercase, [a-z0-9_-], max 63 chars total.
 */
export function toCollectionName(fullName) {
  const slug = slugifyForCollection(fullName) || 'unknown';
  const maxSlug = MAX_COLLECTION_NAME_LEN - COLLECTION_PREFIX.length;
  return `${COLLECTION_PREFIX}${slug.slice(0, maxSlug)}`;
}

export function collectionNameFromRepoId(repoId) {
  const slug = slugifyForCollection(
    String(repoId).replace(/^repo_bible_/, '').replace(/-/g, '_'),
  );
  const maxSlug = MAX_COLLECTION_NAME_LEN - COLLECTION_PREFIX.length;
  return `${COLLECTION_PREFIX}${slug.slice(0, maxSlug)}`;
}