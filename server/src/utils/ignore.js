export const IGNORED_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '.next',
  'vendor',
]);

/** Large lockfiles — skipped to avoid blowing context limits. */
const IGNORED_LOCK_FILENAMES = new Set([
  'package-lock.json',
  'npm-shrinkwrap.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'composer.lock',
  'Gemfile.lock',
  'poetry.lock',
]);

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.svg',
  '.pdf', '.zip', '.tar', '.gz', '.bz2', '.7z', '.rar',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.dmg', '.iso',
  '.sqlite', '.db', '.sqlite3',
  '.class', '.jar', '.war',
  '.pyc', '.pyo', '.o', '.a', '.lib',
  '.min.js', '.min.css',
  '.lock', '.map',
]);

export const MAX_TEXT_FILE_BYTES = 512 * 1024;
export const MAX_TREE_ENTRIES = 2500;
export const MAX_CONTENT_FETCH = 200;

export function shouldIgnorePath(filePath) {
  const segments = filePath.split('/');
  if (segments.some((segment) => IGNORED_DIR_NAMES.has(segment))) {
    return true;
  }

  const base = segments[segments.length - 1] ?? '';
  return IGNORED_LOCK_FILENAMES.has(base);
}

export function isBinaryPath(filePath, size = 0) {
  const lower = filePath.toLowerCase();
  const dot = lower.lastIndexOf('.');
  const ext = dot >= 0 ? lower.slice(dot) : '';

  if (BINARY_EXTENSIONS.has(ext)) return true;
  if (lower.endsWith('.min.js') || lower.endsWith('.min.css')) return true;
  if (size > MAX_TEXT_FILE_BYTES) return true;

  return false;
}
