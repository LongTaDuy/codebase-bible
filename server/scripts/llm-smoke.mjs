/**
 * Smoke test for LLM provider resolution (no live API required).
 * Run: npm run test:llm --workspace=server
 */
import { generateRepoDocs, getLlmStatus, resolveProviderStatus } from '../src/llm/provider.js';

console.log('LLM provider smoke test');

const status = resolveProviderStatus();
console.log('Status:', JSON.stringify(status, null, 2));

const demoResult = await generateRepoDocs({
  repo: { owner: 'demo', name: 'llm-smoke', fullName: 'demo/llm-smoke' },
  treeText: 'llm-smoke/\n└── README.md',
  orderedFiles: [
    {
      path: 'README.md',
      language: 'Markdown',
      content: '# llm-smoke\n\nDemo package for provider test.',
    },
  ],
  citations: [{ id: '1', label: '[1] README.md:1-5', path: 'README.md', startLine: 1, endLine: 5 }],
  tree: { children: [{ name: 'README.md', path: 'README.md', type: 'file' }] },
  systemPrompt: 'test',
  userPrompt: 'test',
});

if (!demoResult?.content || !demoResult.demoMode) {
  console.error('FAIL: demo generateRepoDocs should return demoMode content');
  process.exit(1);
}

if (!/##\s*1\.\s*Overview/i.test(demoResult.content)) {
  console.error('FAIL: expected structured docs from demo provider');
  process.exit(1);
}

console.log('PASS: llm provider smoke test');
