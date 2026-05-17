/**
 * Depth-first traversal matching buildTreeFromPaths sort order (dirs first, then name).
 */
export function sortChildren(children) {
  return [...(children ?? [])].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
}

export function collectFilesInTreeOrder(treeRoot) {
  const paths = [];

  function walk(node) {
    for (const child of sortChildren(node.children)) {
      if (child.type === 'file') {
        paths.push(child.path);
      } else {
        walk(child);
      }
    }
  }

  walk(treeRoot ?? { children: [] });
  return paths;
}

/**
 * Depth-first plan: folder entries before files inside each folder.
 * @param {object} treeRoot
 * @param {Map<string, object>} filesByPath
 * @returns {Array<{ kind: 'folder'|'file', path: string, file?: object }>}
 */
export function buildTreeWalkthroughPlan(treeRoot, filesByPath = new Map()) {
  const plan = [];

  function walk(node) {
    for (const child of sortChildren(node.children)) {
      if (child.type === 'directory') {
        plan.push({ kind: 'folder', path: child.path || child.name });
        walk(child);
      } else if (child.type === 'file') {
        plan.push({
          kind: 'file',
          path: child.path,
          file: filesByPath.get(child.path) ?? null,
        });
      }
    }
  }

  walk({ children: treeRoot?.children ?? [] });
  return plan;
}

/**
 * ASCII tree for documentation (no importance markers).
 */
export function buildAsciiTreeText(treeRoot, repoLabel = 'repo', maxLines = 500) {
  const lines = [`${repoLabel}/`];
  let truncated = false;

  function walk(node, prefix) {
    const children = sortChildren(node.children);
    children.forEach((child, index) => {
      if (lines.length >= maxLines) {
        truncated = true;
        return;
      }

      const isLast = index === children.length - 1;
      const branch = isLast ? '└── ' : '├── ';
      lines.push(`${prefix}${branch}${child.name}`);

      if (child.type === 'directory') {
        const extension = isLast ? '    ' : '│   ';
        walk(child, prefix + extension);
      }
    });
  }

  walk({ children: treeRoot?.children ?? [] }, '');

  if (truncated) {
    lines.push('… (tree truncated)');
  }

  return lines.join('\n');
}
