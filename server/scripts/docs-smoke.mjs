/**
 * Smoke test for POST /api/docs/generate (GitHub fetch + single markdown doc).
 * Run: npm run test:docs --workspace=server
 *
 * Optional: DOCS_SMOKE_REPO_URL=https://github.com/owner/small-repo
 */
import { generateRepoDocsFromUrl } from '../src/services/generateRepoDocs.js';

const repoUrl =
  process.env.DOCS_SMOKE_REPO_URL?.trim() || 'https://github.com/octocat/Hello-World';

try {
  console.log('[docs-smoke] generating from', repoUrl);
  const result = await generateRepoDocsFromUrl(repoUrl);

  if (!result.docsMarkdown?.includes('#')) {
    console.error('FAIL: docsMarkdown missing heading');
    process.exit(1);
  }

  if (!/##\s*1\.\s*Overview/i.test(result.docsMarkdown)) {
    console.error('FAIL: missing ## 1. Overview section');
    process.exit(1);
  }

  if (!/##\s*4\.\s*File-by-File Walkthrough/i.test(result.docsMarkdown)) {
    console.error('FAIL: missing ## 4. File-by-File Walkthrough section');
    process.exit(1);
  }

  if (!/##\s*9\.\s*Sources/i.test(result.docsMarkdown)) {
    console.error('FAIL: missing ## 9. Sources section');
    process.exit(1);
  }

  if (!result.downloadFilename?.endsWith('-repo-docs.md')) {
    console.error('FAIL: unexpected downloadFilename', result.downloadFilename);
    process.exit(1);
  }

  console.log('PASS: repo docs generated');
  console.log('  provider:', result.provider);
  console.log('  download:', result.downloadFilename);
  console.log('  chars:', result.docsMarkdown.length);
  console.log('  citations:', result.citations?.length ?? 0);
} catch (err) {
  console.error('FAIL:', err.message);
  if (err.code === 'GITHUB_RATE_LIMIT' || /rate limit/i.test(err.message)) {
    console.error('Set GITHUB_TOKEN in .env and retry.');
  }
  process.exit(1);
}
