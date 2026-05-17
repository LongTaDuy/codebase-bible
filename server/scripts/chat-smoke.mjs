/**
 * Smoke test for POST /api/chat (docs + importantFiles context, no manual index).
 * Run: npm run test:chat --workspace=server
 */
import { answerRepositoryChat } from '../src/services/chatService.js';

const sampleRepo = {
  owner: 'demo',
  name: 'chat-smoke',
  fullName: 'demo/chat-smoke',
  url: 'https://github.com/demo/chat-smoke',
  description: 'Sample app with Express API routes and React client',
  language: 'JavaScript',
};

const importantFiles = [
  {
    path: 'README.md',
    language: 'Markdown',
    isImportant: true,
    content:
      '# Chat Smoke\n\nStart with README.md, then src/routes/index.js and client/src/App.jsx.\n\n## Setup\n\nnpm install && npm run dev',
  },
  {
    path: 'src/routes/index.js',
    language: 'JavaScript',
    isImportant: true,
    content:
      "import { Router } from 'express';\nimport { healthRouter } from './health.js';\nexport const apiRouter = Router();\napiRouter.use('/health', healthRouter);\n",
  },
  {
    path: 'client/src/App.jsx',
    language: 'JavaScript',
    isImportant: true,
    content:
      "import { useEffect } from 'react';\nexport default function App() {\n  useEffect(() => {\n    fetch('/api/health').then((r) => r.json());\n  }, []);\n  return <main>App</main>;\n}\n",
  },
];

const docsMarkdown = `# demo/chat-smoke Documentation

## Overview
Express API with React client for health checks and onboarding.

## Tech Stack
JavaScript, Express, React.

## File Guide
### \`README.md\`
Setup and reading order.
### \`src/routes/index.js\`
API router mounts /health.
### \`client/src/App.jsx\`
React shell fetches /api/health.
`;

const result = await answerRepositoryChat({
  repoUrl: sampleRepo.url,
  question: 'Where should I start reading?',
  repoContext: {
    repo: sampleRepo,
    treeText: 'chat-smoke/\n├── README.md\n├── src/routes/index.js\n└── client/src/App.jsx',
    docsMarkdown,
    importantFiles,
  },
  chatHistory: [],
});

console.log('Provider:', result.provider, 'model:', result.model ?? 'n/a');
console.log('Citations:', result.citations.length);
console.log('Preview:\n', result.answer.slice(0, 600));

if (!result.answer?.trim()) {
  console.error('FAIL: empty answer');
  process.exit(1);
}

if (result.citations.length === 0) {
  console.error('FAIL: expected citations from important files');
  process.exit(1);
}

if (!/readme/i.test(result.answer)) {
  console.error('FAIL: answer should reference README from context');
  process.exit(1);
}

console.log('PASS: chat smoke (context-grounded, no index required)');
