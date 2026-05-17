/**
 * End-to-end smoke: docs generate + chat (MVP flow).
 * Run: npm run test:e2e
 */
const BASE = process.env.API_BASE || 'http://localhost:4177';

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
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}

console.log('[e2e] health');
const health = await api('/api/health');
if (health.status !== 'ok') throw new Error('health failed');

const repoUrl = process.env.E2E_REPO_URL || 'https://github.com/octocat/Hello-World';
console.log('[e2e] generate docs', repoUrl);
const docs = await api('/api/docs/generate', {
  method: 'POST',
  body: JSON.stringify({ repoUrl }),
});

if (!docs.docsMarkdown?.includes('## 1.')) {
  throw new Error('docs missing numbered sections');
}

console.log('[e2e] chat');
const chat = await api('/api/chat', {
  method: 'POST',
  body: JSON.stringify({
    repoUrl,
    question: 'What does this project do?',
    repoContext: {
      repo: { ...docs.repo, fullName: `${docs.repo.owner}/${docs.repo.name}` },
      treeText: docs.treeText,
      docsMarkdown: docs.docsMarkdown,
      importantFiles: docs.importantFiles ?? [],
    },
    chatHistory: [],
  }),
});

if (!chat.answer?.trim()) throw new Error('empty chat answer');

console.log('PASS: e2e MVP flow');
console.log('  provider:', docs.provider);
console.log('  docs chars:', docs.docsMarkdown.length);
console.log('  chat preview:', chat.answer.slice(0, 120));
