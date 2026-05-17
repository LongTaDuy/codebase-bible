/** Offline demo — no GitHub API required for UI showcase. */

export const DEMO_REPO_URL = 'https://github.com/demo/hackathon-showcase';

const DEMO_CITATIONS = [
  { id: 'c1', label: '[1] README.md:1-40', path: 'README.md', startLine: 1, endLine: 40 },
  { id: 'c2', label: '[2] server/src/routes/index.js:1-30', path: 'server/src/routes/index.js', startLine: 1, endLine: 30 },
  { id: 'c3', label: '[3] server/src/index.js:1-25', path: 'server/src/index.js', startLine: 1, endLine: 25 },
  { id: 'c4', label: '[4] client/src/App.jsx:1-40', path: 'client/src/App.jsx', startLine: 1, endLine: 40 },
];

const DEMO_IMPORTANT_FILES = [
  {
    path: 'README.md',
    language: 'Markdown',
    isImportant: true,
    content:
      '# Hackathon Showcase\n\n## Quick start\n\n```bash\nnpm install\nnpm run dev\n```\n\nExpress API + React client for Repo Bible documentation generation.',
  },
  {
    path: 'package.json',
    language: 'JSON',
    isImportant: true,
    content:
      '{"name":"hackathon-showcase","scripts":{"dev":"concurrently npm:dev:*","dev:client":"vite","dev:server":"node --watch server/src/index.js"}}',
  },
  {
    path: 'server/src/index.js',
    language: 'JavaScript',
    isImportant: true,
    content: "import express from 'express';\nimport { apiRouter } from './routes/index.js';\nconst app = express();\napp.use('/api', apiRouter);\n",
  },
  {
    path: 'server/src/routes/index.js',
    language: 'JavaScript',
    isImportant: true,
    content:
      "import { Router } from 'express';\nexport const apiRouter = Router();\napiRouter.use('/docs', docsRouter);\napiRouter.use('/chat', chatRouter);\n",
  },
  {
    path: 'client/src/App.jsx',
    language: 'JavaScript',
    isImportant: true,
    content:
      "export default function App() {\n  return <main className=\"app\"><h1>Repo Bible</h1></main>;\n}\n",
  },
];

export const DEMO_REPO_DOCS = {
  repo: {
    owner: 'demo',
    name: 'hackathon-showcase',
    fullName: 'demo/hackathon-showcase',
    url: DEMO_REPO_URL,
    description: 'Sample monorepo for Repo Bible: docs.md generation and grounded chat.',
    language: 'JavaScript',
  },
  treeText: `hackathon-showcase/
├── client/
│   └── src/
│       ├── App.jsx
│       └── main.jsx
├── server/
│   └── src/
│       ├── index.js
│       └── routes/
│           └── index.js
├── package.json
└── README.md`,
  docsMarkdown: `# demo/hackathon-showcase Documentation

## 1. Overview

Sample monorepo for the Repo Bible hackathon: React client, Express API, and GitHub-backed documentation generation [1].

## 2. Tech Stack

JavaScript, React (Vite), Express. Workspace scripts in \`package.json\` [2].

## 3. Repository Tree

\`\`\`text
hackathon-showcase/
├── README.md
├── package.json
├── client/
│   └── src/
│       ├── App.jsx
│       └── main.jsx
└── server/
    └── src/
        ├── index.js
        └── routes/
            └── index.js
\`\`\`

## 4. File-by-File Walkthrough

### \`client/\`

Contains the Vite React UI (\`App.jsx\`, \`main.jsx\`).

### \`client/src/App.jsx\`

**Purpose:** Root React component for the UI [4].

**Main logic:** Renders the Repo Bible shell [4].

### \`server/src/index.js\`

**Purpose:** Express application entry; mounts \`/api\` routes [3].

### \`server/src/routes/index.js\`

**Purpose:** Registers \`/api/docs\` and \`/api/chat\` routers [2].

## 5. Runtime Flow

- \`server/src/index.js\` [3] starts Express and mounts \`apiRouter\` [2].
- \`client/src/App.jsx\` [4] serves the browser UI.

## 6. Setup Guide

- \`npm install\` then \`npm run dev\` per README [1] and \`package.json\` [2].

## 7. New Developer Reading Order

1. \`README.md\` [1]
2. \`server/src/index.js\` [3]
3. \`server/src/routes/index.js\` [2]
4. \`client/src/App.jsx\` [4]

## 8. Suggested Improvements

- Add route tests for \`server/src/routes/index.js\` [2].

## 9. Sources

- [1] README.md:1-40
- [2] server/src/routes/index.js:1-30
- [3] server/src/index.js:1-25
- [4] client/src/App.jsx:1-40
`,
  citations: DEMO_CITATIONS,
  importantFiles: DEMO_IMPORTANT_FILES,
  provider: 'demo',
  model: null,
  downloadFilename: 'demo-hackathon-showcase-repo-docs.md',
};

/** Offline grounded chat for demo mode (no API). */
export function buildDemoChatAnswer(question) {
  const q = String(question ?? '').toLowerCase();
  const citations = DEMO_CITATIONS;

  let answer;
  if (q.includes('start') || q.includes('read') || q.includes('first')) {
    answer =
      '**Where to start:** Begin with `README.md` [1], then `server/src/index.js` [3] and `server/src/routes/index.js` [2] for the API, then `client/src/App.jsx` [4] for the UI.';
  } else if (q.includes('rout') || q.includes('api')) {
    answer =
      '**Routing:** API routes are registered in `server/src/routes/index.js` [2] and mounted from `server/src/index.js` [3] under `/api`.';
  } else if (q.includes('run') || q.includes('setup') || q.includes('local')) {
    answer = '**Running locally:** Use `npm install` and `npm run dev` as documented in `README.md` [1].';
  } else if (q.includes('app.jsx') || (q.includes('app') && q.includes('.jsx'))) {
    answer =
      '**`client/src/App.jsx`** [4] is the root React component: it renders the Repo Bible UI shell (`<main className="app">`).';
  } else if (q.includes('what') && (q.includes('do') || q.includes('project'))) {
    answer =
      '**What it does:** Repo Bible fetches a GitHub repo and generates file-by-file documentation, with a grounded chat assistant [1][2].';
  } else {
    answer = `From the generated docs for **demo/hackathon-showcase**, see \`README.md\` [1] and \`server/src/routes/index.js\` [2] for “${question}”.`;
  }

  return { answer, citations };
}
