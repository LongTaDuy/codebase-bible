import { sortChildren } from './treeOrder.js';

export const COLLAPSE_DIR_NAMES = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  'coverage',
  '__pycache__',
  '.next',
  'vendor',
  '.cache',
  '.turbo',
  '.venv',
  'venv',
]);

const DEFAULT_OPTS = {
  maxDepth: 4,
  maxChildrenPerDir: 10,
  maxLines: 48,
  collapseDirNames: null,
};

/**
 * Readable ASCII tree for documentation (compact, not a full file dump).
 */
export function buildCompactAsciiTree(treeRoot, repoLabel = 'repo', userOpts = {}) {
  const opts = { ...DEFAULT_OPTS, ...userOpts };
  const collapseNames = opts.collapseDirNames ?? COLLAPSE_DIR_NAMES;
  const lines = [`${repoLabel}/`];
  let truncated = false;

  function walk(node, prefix, depth) {
    if (lines.length >= opts.maxLines) {
      truncated = true;
      return;
    }

    const children = sortChildren(node.children);
    if (!children.length) return;

    const dirs = children.filter((c) => c.type === 'directory');
    const files = children.filter((c) => c.type === 'file');

    const ordered = [...dirs, ...files];
    const visible = ordered.slice(0, opts.maxChildrenPerDir);
    const hidden = ordered.length - visible.length;

    visible.forEach((child, index) => {
      if (lines.length >= opts.maxLines) {
        truncated = true;
        return;
      }

      const isLast = index === visible.length - 1 && hidden === 0;
      const branch = isLast ? '└── ' : '├── ';
      const isDir = child.type === 'directory';
      const shouldCollapse =
        isDir &&
        (collapseNames.has(child.name) ||
          depth >= opts.maxDepth ||
          countDescendants(child) > 40);

      if (shouldCollapse && isDir) {
        const count = countDescendants(child);
        lines.push(`${prefix}${branch}${child.name}/ … (${count} items)`);
        return;
      }

      lines.push(`${prefix}${branch}${isDir ? `${child.name}/` : child.name}`);

      if (isDir && depth < opts.maxDepth) {
        const extension = isLast ? '    ' : '│   ';
        walk(child, prefix + extension, depth + 1);
      } else if (isDir) {
        const extension = isLast ? '    ' : '│   ';
        summarizeDirectory(child, prefix + extension, isLast);
      }
    });

    if (hidden > 0 && lines.length < opts.maxLines) {
      lines.push(`${prefix}└── … (+${hidden} more)`);
    }
  }

  function summarizeDirectory(dirNode, prefix, parentIsLast) {
    const subdirs = sortChildren(dirNode.children).filter((c) => c.type === 'directory');
    const subfiles = sortChildren(dirNode.children).filter((c) => c.type === 'file');
    const show = [...subdirs.slice(0, 3), ...subfiles.slice(0, 2)];

    show.forEach((child, index) => {
      if (lines.length >= opts.maxLines) return;
      const isLast = index === show.length - 1;
      const branch = isLast ? '└── ' : '├── ';
      if (child.type === 'directory') {
        lines.push(`${prefix}${branch}${child.name}/`);
      } else {
        lines.push(`${prefix}${branch}${child.name}`);
      }
    });

    const remaining = dirNode.children?.length - show.length;
    if (remaining > 0 && lines.length < opts.maxLines) {
      lines.push(`${prefix}└── … (+${remaining} more in ${dirNode.name}/)`);
    }
  }

  walk({ children: treeRoot?.children ?? [] }, '', 0);

  if (truncated) {
    lines.push('… (tree truncated for readability)');
  }

  return lines.join('\n');
}

function countDescendants(node) {
  let n = 0;
  for (const child of node.children ?? []) {
    n += 1;
    if (child.type === 'directory') n += countDescendants(child);
  }
  return n;
}
