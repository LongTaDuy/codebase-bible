import { buildTreeWalkthroughPlan } from '../utils/treeOrder.js';

const MAX_FILE_EXCERPT = 2800;
const MAX_FILES_IN_PROMPT = 50;

export const NO_SOURCE_CONTEXT =
  'Not enough source context was available for this file.';

function truncate(text, max = MAX_FILE_EXCERPT) {
  const value = String(text ?? '').trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max)}\n… (truncated)`;
}

export function buildCitationsFromFiles(files) {
  return files.map((file, index) => {
    const num = index + 1;
    const lineCount = file.content ? file.content.split('\n').length : 1;
    return {
      id: `file-${num}`,
      label: `[${num}] ${file.path}:1-${lineCount}`,
      path: file.path,
      startLine: 1,
      endLine: lineCount,
      language: file.language,
      score: file.importance ?? 0,
    };
  });
}

function buildCitationIndexMap(citations) {
  const map = new Map();
  (citations ?? []).forEach((c, i) => {
    map.set(c.path, i + 1);
  });
  return map;
}

function formatWalkthroughOutline(plan, citationByPath) {
  return plan
    .map((item) => {
      if (item.kind === 'folder') {
        return `- FOLDER \`${item.path}/\` — write a short paragraph explaining what this folder contains and how it fits the project (only from child files in evidence).`;
      }
      const num = citationByPath.get(item.path);
      const cite = num ? ` [${num}]` : '';
      const hasContent = Boolean(item.file?.content?.trim());
      return `- FILE \`${item.path}\`${cite} — ${
        hasContent
          ? 'explain purpose, main logic, symbols, imports, connections to other files.'
          : `say exactly: "${NO_SOURCE_CONTEXT}"`
      }`;
    })
    .join('\n');
}

export function buildRepoDocsSystemPrompt() {
  return [
    'You are Repo Bible, a staff engineer writing repository documentation that could be committed as docs.md.',
    'Write in plain English for a new developer joining the team.',
    '',
    'Rules:',
    '1. Follow the exact repository tree order in section 4 (folders before files inside them).',
    '2. Use ONLY the provided tree, file contents, and citation index — never invent files, APIs, routes, frameworks, or env vars.',
    '3. For each path, use the exact path in headings: ### `path/to/file` or ### `path/to/folder/`.',
    '4. For each file with source content, cover: purpose, main logic, important functions/classes/components, dependencies/imports, how it connects to other files.',
    '5. Cite evidence inline as [1], [2], etc. matching the citation index.',
    '6. Avoid generic filler ("this file is important", "best practices") unless tied to specific evidence.',
    '7. If a file has no source content in the evidence block, say exactly: "Not enough source context was available for this file."',
    '8. Sections 5–8 must be grounded in the same evidence (runtime flow, setup, reading order, improvements).',
    '9. Output clean Markdown only — no HTML tags, no raw <motion.div> or badge images.',
    '10. Do NOT paste the repository tree inside section 4 paragraphs — section 3 already has the tree in a code block.',
    '11. Use at most 1–2 inline citations [n] per paragraph; full citation list belongs only in section 9.',
    '12. Separate each file subsection with a ### heading and blank lines; use bullet lists for Purpose / Main logic / etc.',
    '13. End with section "## 9. Sources" listing every citation label used.',
  ].join('\n');
}

export function buildRepoDocsUserPrompt({ repo, treeText, orderedFiles, citations, tree }) {
  const repoName = repo?.fullName || `${repo?.owner}/${repo?.name}` || 'repository';
  const filesByPath = new Map(orderedFiles.map((f) => [f.path, f]));
  const citationByPath = buildCitationIndexMap(citations);
  const plan = buildTreeWalkthroughPlan(tree ?? { children: [] }, filesByPath);
  const walkthroughOutline = formatWalkthroughOutline(plan, citationByPath);

  const promptFiles = orderedFiles.slice(0, MAX_FILES_IN_PROMPT);
  const pathToNum = new Map(promptFiles.map((f, i) => [f.path, i + 1]));

  const fileBlocks = promptFiles
    .map((file) => {
      const num = pathToNum.get(file.path);
      const lang = (file.language ?? 'text').toLowerCase().replace(/[^a-z0-9+#.-]/gi, '') || 'text';
      const body = file.content
        ? truncate(file.content)
        : `(no source — respond with: "${NO_SOURCE_CONTEXT}")`;
      return `#### Evidence [${num}] \`${file.path}\`\n\`\`\`${lang}\n${body}\n\`\`\``;
    })
    .join('\n\n');

  const citationList = (citations ?? [])
    .map((c) => `- ${c.label}`)
    .join('\n');

  const sectionTemplate = [
    `# ${repoName} Documentation`,
    '',
    '## 1. Overview',
    '',
    '## 2. Tech Stack',
    '',
    '## 3. Repository Tree',
    '```text',
    treeText?.trim() || '(tree unavailable)',
    '```',
    '',
    '## 4. File-by-File Walkthrough',
    '(Follow this exact order — folder paragraphs first, then each file subsection.)',
    '',
    '## 5. Runtime Flow',
    '',
    '## 6. Setup Guide',
    '',
    '## 7. New Developer Reading Order',
    '',
    '## 8. Suggested Improvements',
    '',
    '## 9. Sources',
  ].join('\n');

  return [
    `Repository: **${repoName}**`,
    repo?.url ? `URL: ${repo.url}` : '',
    repo?.description ? `Description: ${repo.description}` : '',
    repo?.language ? `GitHub primary language: ${repo.language}` : '',
    '',
    'Produce ONE Markdown document using EXACTLY the section headings below (numbered ## 1. through ## 9.).',
    '',
    '```markdown',
    sectionTemplate,
    '```',
    '',
    '### Section 4 walkthrough order (mandatory)',
    walkthroughOutline || '(no tree items)',
    '',
    'For section 4, each entry must be a ### heading:',
    '- Folders: `### `path/to/folder/`` then a short paragraph.',
    '- Files: `### `path/to/file`` then bullets: **Purpose**, **Main logic**, **Key symbols**, **Imports / dependencies**, **Connections**.',
    '',
    'Section 5: Describe startup → request/data flow using only evidenced entry files (e.g. index, app, routes).',
    'Section 6: Only document install/run steps found in README or package.json scripts.',
    'Section 7: Ordered list of real file paths for onboarding.',
    'Section 8: Concrete improvements suggested by gaps in evidence (missing tests, unclear config) — no generic advice.',
    '',
    '---',
    '',
    '## Source evidence (ONLY truth)',
    fileBlocks || '(no files)',
    '',
    '## Citation index',
    citationList || '(none)',
    '',
    promptFiles.length < orderedFiles.length
      ? `Note: ${orderedFiles.length - promptFiles.length} files omitted from evidence due to size limits — do not document omitted paths.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function appendSourcesIfMissing(markdown, citations) {
  const body = String(markdown ?? '').trim();
  if (/^##\s*9\.?\s*Sources/m.test(body) || /^##\s+Sources/m.test(body)) {
    return body;
  }

  const sources = (citations ?? []).map((c) => `- ${c.label}`).join('\n');
  return `${body}\n\n## 9. Sources\n\n${sources || '_No citations._'}\n`;
}
