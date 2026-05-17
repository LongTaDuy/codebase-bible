/**
 * MVP QA — run with server on :4177 (or API_BASE).
 * npm run test:qa --workspace=server
 */
const BASE = process.env.API_BASE || 'http://localhost:4177';

function assert(cond, msg) {
  if (!cond) throw new Error(`FAIL: ${msg}`);
}

async function api(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { error: text };
  }
  return { ok: res.ok, status: res.status, data };
}

console.log('=== Repo Bible MVP QA ===\n');

// Health + provider
console.log('[1] Health');
const health = await api('/api/health');
assert(health.ok, `health failed: ${health.data.error}`);
console.log('  llm.active:', health.data.llm?.active, 'demoMode:', health.data.llm?.demoMode);

// Demo fixture structure (import client data via inline check - use known paths)
const { DEMO_REPO_DOCS } = await import('../../client/src/data/demoFixture.js');
assert(DEMO_REPO_DOCS.docsMarkdown.includes('## 4. File-by-File Walkthrough'), 'demo missing section 4');
assert(DEMO_REPO_DOCS.docsMarkdown.includes('### `client/src/App.jsx`'), 'demo missing file path');
assert(DEMO_REPO_DOCS.downloadFilename.endsWith('-repo-docs.md'), 'demo bad download name');
const { buildDemoChatAnswer } = await import('../../client/src/data/demoFixture.js');
const demoChat = buildDemoChatAnswer('Which file should I read first?');
const appChat = buildDemoChatAnswer('What does src/App.jsx do?');
assert(appChat.answer.includes('App.jsx'), 'demo chat missing App.jsx answer');
assert(demoChat.answer.includes('README'), 'demo chat not grounded');
console.log('  PASS offline demo fixture\n');

// Docs generate (may use demo fallback if OpenAI quota)
console.log('[2] POST /api/docs/generate');
const repoUrl = process.env.QA_REPO_URL || 'https://github.com/octocat/Hello-World';
const gen = await api('/api/docs/generate', {
  method: 'POST',
  body: JSON.stringify({ repoUrl }),
});
assert(gen.ok, `docs generate: ${gen.data.error} (code=${gen.data.code})`);
const md = gen.data.docsMarkdown || '';
assert(md.length > 200, 'docs too short');
assert(/##\s*1\.\s*Overview/i.test(md), 'missing ## 1. Overview');
assert(/##\s*4\.\s*File-by-File Walkthrough/i.test(md), 'missing section 4');
assert(/##\s*9\.\s*Sources/i.test(md), 'missing sources');
assert(gen.data.downloadFilename, 'missing downloadFilename');
assert(gen.data.treeText?.length > 20, 'treeText missing or too short');
assert(gen.data.repo?.owner && gen.data.repo?.name, 'repo metadata missing');
console.log('  provider:', gen.data.provider);
console.log('  files in importantFiles:', gen.data.importantFiles?.length ?? 0);
console.log('  PASS docs generate\n');

// Chat grounded
console.log('[3] POST /api/chat');
const ctx = {
  repo: { ...gen.data.repo, fullName: `${gen.data.repo.owner}/${gen.data.repo.name}` },
  treeText: gen.data.treeText,
  docsMarkdown: gen.data.docsMarkdown,
  importantFiles: gen.data.importantFiles ?? [],
};
for (const q of [
  'Which file should I read first?',
  'How do I run this project?',
]) {
  const chat = await api('/api/chat', {
    method: 'POST',
    body: JSON.stringify({ repoUrl, question: q, repoContext: ctx, chatHistory: [] }),
  });
  assert(chat.ok, `chat failed for "${q}": ${chat.data.error}`);
  assert(chat.data.answer?.trim(), `empty answer for "${q}"`);
  assert(
    !chat.data.answer.includes('I do not have enough evidence') || q.includes('App.jsx'),
    `unexpected insufficient evidence for "${q}"`,
  );
}
console.log('  PASS chat\n');

// Missing credentials behavior (server must be started with LLM_PROVIDER=demo and no keys)
console.log('[4] Provider status');
assert(['demo', 'openai', 'ibm'].includes(health.data.llm?.active), 'unknown provider');
console.log('  PASS provider detection\n');

console.log('=== ALL QA CHECKS PASSED ===');
