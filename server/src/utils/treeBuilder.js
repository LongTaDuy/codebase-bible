export function buildTreeFromPaths(fileEntries) {
  const root = { name: '', type: 'directory', path: '', children: [] };

  for (const file of fileEntries) {
    const parts = file.path.split('/');
    let current = root;

    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      const nodePath = parts.slice(0, i + 1).join('/');

      if (!current.children) current.children = [];

      let child = current.children.find((c) => c.name === part);
      if (!child) {
        child = {
          name: part,
          type: isFile ? 'file' : 'directory',
          path: nodePath,
          ...(isFile
            ? {
                size: file.size,
                language: file.language,
                isImportant: file.isImportant,
              }
            : { children: [] }),
        };
        current.children.push(child);
      }

      current = child;
    }
  }

  sortTree(root);
  return root;
}

function sortTree(node) {
  if (!node.children) return;

  node.children.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    if (a.isImportant && !b.isImportant) return -1;
    if (!a.isImportant && b.isImportant) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const child of node.children) {
    sortTree(child);
  }
}

export function buildTreeText(fileEntries, maxLines = 400) {
  const tree = buildTreeFromPaths(fileEntries);
  const lines = [];
  let truncated = false;

  function walk(node, prefix = '') {
    if (lines.length >= maxLines) {
      truncated = true;
      return;
    }

    const children = node.children ?? [];
    children.forEach((child, index) => {
      if (lines.length >= maxLines) {
        truncated = true;
        return;
      }

      const isLast = index === children.length - 1;
      const branch = isLast ? '└── ' : '├── ';
      const marker = child.isImportant ? ' ★' : '';
      lines.push(`${prefix}${branch}${child.name}${marker}`);

      if (child.type === 'directory' && child.children?.length) {
        const extension = isLast ? '    ' : '│   ';
        walk(child, prefix + extension);
      }
    });
  }

  const repoLabel = tree.children?.length ? '' : '';
  if (tree.children?.length) {
    lines.push('.');
    walk(tree, '');
  }

  if (truncated) {
    lines.push(`… (${maxLines} line limit reached)`);
  }

  return lines.join('\n');
}
