import { fetchRepository } from './github.js';
import { parseGitHubRepoUrl } from '../utils/githubUrl.js';
import { collectFilesInTreeOrder } from '../utils/treeOrder.js';
import { buildCompactAsciiTree } from '../utils/compactTree.js';
import { sanitizeMarkdown, sanitizeReadmeContent } from '../utils/sanitizeMarkdown.js';
import { generateRepoDocs as callLlm } from '../llm/provider.js';
import { toRepoId } from '../rag/repoId.js';
import {
  buildCitationsFromFiles,
  buildRepoDocsSystemPrompt,
  buildRepoDocsUserPrompt,
  appendSourcesIfMissing,
} from '../docs/repoDocsPrompts.js';
import { badRequest } from '../utils/errors.js';

function downloadFilename(repo) {
  const slug = toRepoId(repo?.fullName || `${repo?.owner}/${repo?.name}` || 'repository');
  return `${slug}-repo-docs.md`;
}

function sanitizeFilesForPrompt(files) {
  return files.map((file) => {
    if (!file.content || !/readme/i.test(file.path)) return file;
    return { ...file, content: sanitizeReadmeContent(file.content) };
  });
}

function orderFilesByTree(tree, files) {
  const orderedPaths = collectFilesInTreeOrder(tree);
  const byPath = new Map(files.map((f) => [f.path, f]));

  const ordered = [];
  const seen = new Set();

  for (const path of orderedPaths) {
    const file = byPath.get(path);
    if (file) {
      ordered.push(file);
      seen.add(path);
    }
  }

  for (const file of files) {
    if (!seen.has(file.path)) {
      ordered.push(file);
    }
  }

  return ordered;
}

/**
 * Fetch a GitHub repository and generate one Markdown documentation file.
 */
export async function generateRepoDocsFromUrl(repoUrl) {
  const trimmed = String(repoUrl ?? '').trim();
  if (!trimmed) {
    throw badRequest('Request body must include "repoUrl".', 'MISSING_REPO_URL');
  }

  parseGitHubRepoUrl(trimmed);

  const startedAt = Date.now();
  console.log('[repo-docs] fetching', trimmed);

  const fetchResult = await fetchRepository(trimmed);
  const { repo, tree, files } = fetchResult;

  const treeText = buildCompactAsciiTree(tree, repo.name || 'repo');
  const orderedFiles = sanitizeFilesForPrompt(orderFilesByTree(tree, files));
  const citations = buildCitationsFromFiles(orderedFiles);

  const llmParams = {
    repo: {
      owner: repo.owner,
      name: repo.name,
      fullName: repo.fullName,
      url: repo.url,
      description: repo.description,
      language: repo.language,
    },
    tree,
    treeText,
    orderedFiles,
    citations,
    systemPrompt: buildRepoDocsSystemPrompt(),
    userPrompt: buildRepoDocsUserPrompt({
      repo,
      treeText,
      orderedFiles,
      citations,
      tree,
    }),
  };

  console.log(
    `[repo-docs] generating docs files=${orderedFiles.length} withContent=${orderedFiles.filter((f) => f.content).length}`,
  );

  const llmResult = await callLlm(llmParams);
  const rawMarkdown = appendSourcesIfMissing(llmResult.content, citations);
  const docsMarkdown = sanitizeMarkdown(rawMarkdown);

  const elapsed = Date.now() - startedAt;
  console.log(`[repo-docs] done in ${elapsed}ms provider=${llmResult.provider}`);

  const importantFiles = orderedFiles
    .filter((f) => f.content && (f.isImportant || f.importance > 0))
    .slice(0, 40)
    .map(({ path, language, content, isImportant, importance }) => ({
      path,
      language,
      content,
      isImportant,
      importance,
    }));

  const chatImportantFiles =
    importantFiles.length > 0
      ? importantFiles
      : orderedFiles
          .filter((f) => f.content)
          .slice(0, 25)
          .map(({ path, language, content, isImportant, importance }) => ({
            path,
            language,
            content,
            isImportant,
            importance,
          }));

  return {
    repo: {
      owner: repo.owner,
      name: repo.name,
      url: repo.url,
      fullName: repo.fullName,
      description: repo.description,
      language: repo.language,
    },
    repoId: toRepoId(repo.fullName),
    treeText,
    docsMarkdown,
    citations,
    provider: llmResult.provider ?? llmResult.activeProvider ?? 'demo',
    model: llmResult.model ?? null,
    demoMode: llmResult.demoMode ?? false,
    downloadFilename: downloadFilename(repo),
    importantFiles: chatImportantFiles,
    metrics: fetchResult.metrics,
    timingMs: { total: elapsed },
  };
}
