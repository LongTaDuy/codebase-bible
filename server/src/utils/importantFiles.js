const ROOT_IMPORTANT = new Set([
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'yarn.lock',
  'requirements.txt',
  'pyproject.toml',
  'pipfile',
  'gemfile',
  'go.mod',
  'cargo.toml',
  'dockerfile',
  'docker-compose.yml',
  'docker-compose.yaml',
  'makefile',
  'cmakelists.txt',
  '.env.example',
  'tsconfig.json',
  'vite.config.js',
  'vite.config.ts',
  'next.config.js',
  'next.config.mjs',
  'webpack.config.js',
  'tailwind.config.js',
  'tailwind.config.ts',
]);

export function isImportantFile(filePath) {
  const lower = filePath.toLowerCase().replace(/\\/g, '/');
  const base = lower.split('/').pop() ?? '';

  if (base.startsWith('readme')) return true;
  if (ROOT_IMPORTANT.has(base)) return true;

  if (lower.startsWith('src/') || lower.includes('/src/')) return true;

  if (/\/(routes?|api|controllers?|handlers?)\//.test(lower)) return true;
  if (/\/(pages?|app)\//.test(lower) && /\.(jsx?|tsx?|vue|svelte)$/.test(lower)) return true;

  if (/\/config\//.test(lower) || /\.config\.(js|ts|mjs|cjs)$/.test(lower)) return true;
  if (/\/(__tests__|tests?|spec)\//.test(lower)) return true;
  if (/\.(test|spec)\.(js|ts|jsx|tsx|py|go|rb)$/.test(lower)) return true;

  if (base === 'index.js' || base === 'index.ts' || base === 'main.py' || base === 'app.py') {
    return true;
  }

  return false;
}

export function importanceScore(filePath) {
  let score = 0;
  const lower = filePath.toLowerCase();
  const base = lower.split('/').pop() ?? '';

  if (base.startsWith('readme')) score += 100;
  if (ROOT_IMPORTANT.has(base)) score += 90;
  if (lower.startsWith('src/') || lower.includes('/src/')) score += 50;
  if (/\/(routes?|api)\//.test(lower)) score += 60;
  if (/\/(__tests__|tests?|spec)\//.test(lower) || /\.(test|spec)\./.test(lower)) score += 30;
  if (/\/config\//.test(lower) || /\.config\./.test(lower)) score += 40;

  const depth = filePath.split('/').length;
  score -= depth;

  return score;
}
