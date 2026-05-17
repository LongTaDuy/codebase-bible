const IMPORT_PATTERNS = [
  /import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g,
  /require\s*\(\s*['"]([^'"]+)['"]\s*\)/g,
  /from\s+['"]([^'"]+)['"]/g,
];

const SYMBOL_PATTERNS = [
  /export\s+(?:default\s+)?(?:async\s+)?function\s+(\w+)/g,
  /export\s+(?:default\s+)?class\s+(\w+)/g,
  /export\s+(?:const|let|var)\s+(\w+)/g,
  /export\s+default\s+(\w+)/g,
  /function\s+(\w+)\s*\(/g,
  /class\s+(\w+)/g,
];

export function extractImports(content) {
  const imports = new Set();
  const text = String(content ?? '');
  for (const pattern of IMPORT_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      if (match[1] && !match[1].startsWith('.')) {
        imports.add(match[1].split('/')[0]);
      } else if (match[1]) {
        imports.add(match[1]);
      }
    }
  }
  return [...imports].slice(0, 12);
}

export function extractLocalImports(content) {
  const local = new Set();
  const text = String(content ?? '');
  for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
    local.add(match[1]);
  }
  for (const match of text.matchAll(/require\s*\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    local.add(match[1]);
  }
  return [...local].slice(0, 8);
}

export function extractSymbols(content) {
  const symbols = new Set();
  const text = String(content ?? '');
  for (const pattern of SYMBOL_PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      if (match[1] && match[1] !== 'default') symbols.add(match[1]);
    }
  }
  return [...symbols].slice(0, 10);
}

export function excerptLines(content, maxChars = 220) {
  const line = String(content ?? '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 6)
    .join(' ');
  return line.slice(0, maxChars);
}

export function parsePackageJson(content) {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

export function inferTechStack(orderedFiles, repo) {
  const langs = [...new Set(orderedFiles.map((f) => f.language).filter((l) => l && l !== 'Unknown'))];
  const pkgFile = orderedFiles.find((f) => /package\.json$/i.test(f.path));
  const pkg = pkgFile?.content ? parsePackageJson(pkgFile.content) : null;
  const deps = pkg
    ? { ...pkg.dependencies, ...pkg.devDependencies }
    : {};
  const depNames = Object.keys(deps).slice(0, 15);
  const scripts = pkg?.scripts ? Object.entries(pkg.scripts).slice(0, 6) : [];

  return { langs, depNames, scripts, pkg };
}

export function findEntryFiles(orderedFiles) {
  return orderedFiles.filter((f) => {
    const base = f.path.split('/').pop() ?? '';
    return /^(index|main|app)\.(js|ts|tsx|jsx|py|go|rs)$/i.test(base) || f.path === 'README.md';
  });
}

export function findRouteFiles(orderedFiles) {
  return orderedFiles.filter((f) => /routes?|api|controller|handler/i.test(f.path));
}

export function findTestFiles(orderedFiles) {
  return orderedFiles.filter((f) => /test|spec|__tests__/i.test(f.path));
}
