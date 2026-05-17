import {
  sanitizeMarkdown,
  sanitizeReadmeContent,
  collapseBlankLines,
} from '../src/utils/sanitizeMarkdown.js';
import { buildCompactAsciiTree } from '../src/utils/compactTree.js';
import { buildTreeFromPaths } from '../src/utils/treeBuilder.js';

const noisyReadme = `
<div align="center">
  <img src="logo.png" />
  ![build](https://img.shields.io/badge/build-passing)
</motion.div>

# My Project

![npm](https://img.shields.io/npm/v/foo)

## Install

\`\`\`bash
npm install
\`\`\`
`;

const cleaned = sanitizeReadmeContent(noisyReadme);
if (cleaned.includes('<div') || cleaned.includes('shields.io')) {
  throw new Error('README still has HTML or badges');
}
if (!cleaned.includes('npm install')) {
  throw new Error('README lost install instructions');
}

const messyMd = `
## 1. Overview
<div align="center">bad</div>
Long paragraph that goes on and on without breaks ${'word '.repeat(40)}.

---
---
---

## 3. Repository Tree
\`\`\`text
repo/
├── a.js
\`\`\`

## 4. File-by-File
├── inline tree in prose
### \`src/App.jsx\`
**Purpose:** test [1][2][3]
`;

const polished = sanitizeMarkdown(messyMd);
if (polished.includes('<motion.div') || polished.includes('<div align')) {
  throw new Error('markdown still has HTML');
}
if ((polished.match(/^---$/gm) || []).length > 2) {
  throw new Error('too many separators');
}

const files = [
  { path: 'README.md' },
  { path: 'package.json' },
  { path: 'src/components/Button.jsx' },
  { path: 'src/pages/Home.jsx' },
  { path: 'src/App.jsx' },
  { path: 'node_modules/foo/index.js' },
];
const tree = buildTreeFromPaths(files);
const treeText = buildCompactAsciiTree(tree, 'repo');
if (!treeText.startsWith('repo/')) throw new Error('tree missing root');
if (treeText.includes('node_modules/foo')) throw new Error('node_modules not collapsed');
if (!treeText.includes('src/')) throw new Error('tree missing src');

console.log('PASS sanitize + compact tree');
console.log(treeText);
