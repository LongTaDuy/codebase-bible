const EXTENSION_MAP = {
  '.js': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.jsx': 'JavaScript',
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.py': 'Python',
  '.rb': 'Ruby',
  '.go': 'Go',
  '.rs': 'Rust',
  '.java': 'Java',
  '.kt': 'Kotlin',
  '.swift': 'Swift',
  '.php': 'PHP',
  '.cs': 'C#',
  '.cpp': 'C++',
  '.cc': 'C++',
  '.c': 'C',
  '.h': 'C',
  '.hpp': 'C++',
  '.sql': 'SQL',
  '.sh': 'Shell',
  '.bash': 'Shell',
  '.zsh': 'Shell',
  '.ps1': 'PowerShell',
  '.yaml': 'YAML',
  '.yml': 'YAML',
  '.json': 'JSON',
  '.xml': 'XML',
  '.html': 'HTML',
  '.htm': 'HTML',
  '.css': 'CSS',
  '.scss': 'SCSS',
  '.sass': 'Sass',
  '.less': 'Less',
  '.md': 'Markdown',
  '.mdx': 'MDX',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.dart': 'Dart',
  '.lua': 'Lua',
  '.r': 'R',
  '.scala': 'Scala',
  '.ex': 'Elixir',
  '.exs': 'Elixir',
  '.erl': 'Erlang',
  '.hs': 'Haskell',
  '.toml': 'TOML',
  '.ini': 'INI',
  '.cfg': 'Config',
  '.env': 'Env',
  '.dockerfile': 'Dockerfile',
};

const FILENAME_MAP = {
  dockerfile: 'Dockerfile',
  makefile: 'Makefile',
  gemfile: 'Ruby',
  rakefile: 'Ruby',
  'cmakelists.txt': 'CMake',
  'go.mod': 'Go',
  'cargo.toml': 'Rust',
  'package.json': 'JSON',
  'requirements.txt': 'Text',
  'pyproject.toml': 'TOML',
};

export function detectLanguage(filePath) {
  const base = filePath.split('/').pop()?.toLowerCase() ?? '';
  if (FILENAME_MAP[base]) return FILENAME_MAP[base];

  const dot = base.lastIndexOf('.');
  const ext = dot >= 0 ? base.slice(dot) : '';
  if (EXTENSION_MAP[ext]) return EXTENSION_MAP[ext];

  if (base.startsWith('readme')) return 'Markdown';
  return 'Unknown';
}
