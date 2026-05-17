import { buildTreeWalkthroughPlan } from '../utils/treeOrder.js';
import { appendSourcesIfMissing, NO_SOURCE_CONTEXT } from './repoDocsPrompts.js';
import { sanitizeMarkdown } from '../utils/sanitizeMarkdown.js';
import {
  excerptLines,
  extractImports,
  extractLocalImports,
  extractSymbols,
  findEntryFiles,
  findRouteFiles,
  findTestFiles,
  inferTechStack,
  parsePackageJson,
} from './repoDocsAnalysis.js';

function cite(num) {
  return num ? `[${num}]` : '';
}

function buildCitationByPath(citations) {
  const map = new Map();
  (citations ?? []).forEach((c, i) => {
    map.set(c.path, i + 1);
  });
  return map;
}

function describeFile(file, num) {
  const content = file?.content?.trim();
  if (!content) {
    return `Not enough source context was available for this file.`;
  }

  const symbols = extractSymbols(content);
  const imports = extractImports(content);
  const localImports = extractLocalImports(content);
  const purpose = excerptLines(content, 280);

  const lines = [
    `**Purpose:** ${purpose} ${cite(num)}`,
    `**Main logic:** ${excerptLines(content.slice(Math.min(200, content.length)), 240) || purpose} ${cite(num)}`,
  ];

  if (symbols.length) {
    lines.push(`**Key symbols:** ${symbols.map((s) => `\`${s}\``).join(', ')} ${cite(num)}`);
  } else {
    lines.push(`**Key symbols:** _No exported symbols detected in excerpt._ ${cite(num)}`);
  }

  if (imports.length || localImports.length) {
    const parts = [];
    if (imports.length) parts.push(`packages: ${imports.map((i) => `\`${i}\``).join(', ')}`);
    if (localImports.length) parts.push(`local: ${localImports.map((i) => `\`${i}\``).join(', ')}`);
    lines.push(`**Imports / dependencies:** ${parts.join('; ')} ${cite(num)}`);
  }

  if (localImports.length) {
    lines.push(
      `**Connections:** Imports from ${localImports.map((i) => `\`${i}\``).join(', ')} — trace these paths in the tree. ${cite(num)}`,
    );
  } else if (/routes?|api/i.test(file.path)) {
    lines.push(`**Connections:** Likely wired from an Express/app entry file that mounts routers. ${cite(num)}`);
  }

  return lines.join('\n\n\n');
}

function describeFolder(folderPath, childFiles, citationByPath) {
  const names = childFiles.map((f) => `\`${f.path.split('/').pop()}\``).slice(0, 8);
  if (!names.length) {
    return `Directory \`${folderPath}/\` groups related project files. ${NO_SOURCE_CONTEXT} for individual children not listed in fetched evidence.`;
  }
  return `Directory \`${folderPath}/\` contains: ${names.join(', ')}. Open these files in the order listed below to understand this part of the codebase.`;
}

/**
 * Grounded single-file repo docs from actual fetched file contents (demo / LLM fallback).
 */
export function buildGroundedDemoRepoDocs({
  repo,
  treeText,
  orderedFiles,
  citations,
  tree,
}) {
  const name = repo?.fullName || `${repo?.owner}/${repo?.name}` || 'Repository';
  const url = repo?.url || '';
  const citationByPath = buildCitationByPath(citations);
  const filesByPath = new Map(orderedFiles.map((f) => [f.path, f]));
  const plan = buildTreeWalkthroughPlan(tree ?? { children: [] }, filesByPath);

  const readme = orderedFiles.find((f) => /readme/i.test(f.path));
  const { langs, depNames, scripts, pkg } = inferTechStack(orderedFiles, repo);
  const entries = findEntryFiles(orderedFiles);
  const routes = findRouteFiles(orderedFiles);
  const tests = findTestFiles(orderedFiles);

  const walkthroughParts = [];

  for (const item of plan) {
    if (item.kind === 'folder') {
      const childFiles = plan
        .filter((p) => p.kind === 'file' && p.path.startsWith(`${item.path}/`))
        .map((p) => p.file ?? filesByPath.get(p.path) ?? { path: p.path });
      walkthroughParts.push(
        `### \`${item.path}/\`\n\n${describeFolder(item.path, childFiles, citationByPath)}\n`,
      );
    } else {
      const file = item.file ?? filesByPath.get(item.path);
      const num = citationByPath.get(item.path);
      walkthroughParts.push(
        `### \`${item.path}\`\n\n${describeFile(file, num)}\n`,
      );
    }
  }

  const overviewParts = [];
  if (readme?.content) {
    overviewParts.push(excerptLines(readme.content, 500));
  } else if (repo?.description) {
    overviewParts.push(repo.description);
  } else {
    overviewParts.push(
      `This repository (${name}) contains ${orderedFiles.length} documented paths with ${orderedFiles.filter((f) => f.content).length} files that included readable source.`,
    );
  }

  const techLines = [];
  if (langs.length) techLines.push(`Languages: ${langs.join(', ')}.`);
  if (depNames.length) techLines.push(`Dependencies (from package.json): ${depNames.join(', ')}.`);
  if (repo?.language) techLines.push(`GitHub reports primary language: ${repo.language}.`);

  const runtimeLines = [];
  for (const entry of entries.slice(0, 4)) {
    const num = citationByPath.get(entry.path);
    runtimeLines.push(
      `- \`${entry.path}\` ${cite(num)} — ${excerptLines(entry.content, 160)}`,
    );
  }
  for (const route of routes.slice(0, 4)) {
    const num = citationByPath.get(route.path);
    runtimeLines.push(
      `- Routing: \`${route.path}\` ${cite(num)} — ${excerptLines(route.content, 140)}`,
    );
  }

  const setupLines = [];
  if (scripts.length) {
    setupLines.push('Scripts from `package.json`:');
    for (const [scriptName, cmd] of scripts) {
      setupLines.push(`- \`npm run ${scriptName}\` → \`${cmd}\``);
    }
  }
  if (readme?.content && /npm install|yarn|pnpm|docker/i.test(readme.content)) {
    setupLines.push(`- See README ${cite(citationByPath.get(readme.path))} for install/run notes.`);
  }
  if (!setupLines.length) {
    setupLines.push(NO_SOURCE_CONTEXT.replace('this file', 'setup steps'));
  }

  const readingOrder = [];
  if (readme) readingOrder.push(`1. \`${readme.path}\` ${cite(citationByPath.get(readme.path))}`);
  for (const entry of entries.slice(0, 3)) {
    if (entry.path === readme?.path) continue;
    readingOrder.push(
      `${readingOrder.length + 1}. \`${entry.path}\` ${cite(citationByPath.get(entry.path))}`,
    );
  }
  for (const route of routes.slice(0, 2)) {
    readingOrder.push(
      `${readingOrder.length + 1}. \`${route.path}\` ${cite(citationByPath.get(route.path))}`,
    );
  }

  const improvements = [];
  if (!tests.length) {
    improvements.push('- Add automated tests — no test/spec files appeared in fetched evidence.');
  }
  if (!pkg) {
    improvements.push('- Add or document `package.json` scripts if this is a Node project.');
  }
  if (routes.length && !tests.some((t) => /route|api/i.test(t.path))) {
    improvements.push(
      `- Add API/route tests for ${routes.map((r) => `\`${r.path}\``).join(', ')}.`,
    );
  }
  if (!improvements.length) {
    improvements.push('- Review large files in the walkthrough for refactoring opportunities.');
  }

  const body = [
    `# ${name} Documentation`,
    '',
    '> Generated in **demo mode** from fetched repository files. Configure IBM Bob or OpenAI for fuller prose.',
    url ? `> Source: ${url}` : '',
    '',
    '## 1. Overview',
    '',
    overviewParts.join('\n\n'),
    '',
    '## 2. Tech Stack',
    '',
    techLines.length ? techLines.join('\n') : NO_SOURCE_CONTEXT,
    '',
    '## 3. Repository Tree',
    '',
    '```text',
    treeText?.trim() || '(tree unavailable)',
    '```',
    '',
    '## 4. File-by-File Walkthrough',
    '',
    walkthroughParts.join('\n') || '_No files in tree._',
    '',
    '## 5. Runtime Flow',
    '',
    runtimeLines.length
      ? runtimeLines.join('\n')
      : 'Not enough source context was available to describe runtime flow.',
    '',
    '## 6. Setup Guide',
    '',
    setupLines.join('\n'),
    '',
    '## 7. New Developer Reading Order',
    '',
    readingOrder.join('\n') || NO_SOURCE_CONTEXT,
    '',
    '## 8. Suggested Improvements',
    '',
    improvements.join('\n'),
    '',
  ]
    .filter(Boolean)
    .join('\n');

  return sanitizeMarkdown(appendSourcesIfMissing(body, citations));
}
