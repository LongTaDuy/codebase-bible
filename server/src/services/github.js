import { parseGitHubRepoUrl } from '../utils/githubUrl.js';
import { detectLanguage } from '../utils/language.js';
import { importanceScore, isImportantFile } from '../utils/importantFiles.js';
import {
  isBinaryPath,
  MAX_CONTENT_FETCH,
  MAX_TEXT_FILE_BYTES,
  MAX_TREE_ENTRIES,
  shouldIgnorePath,
} from '../utils/ignore.js';
import { buildTreeFromPaths, buildTreeText } from '../utils/treeBuilder.js';
import { githubFetch } from './githubApi.js';
import { badRequest } from '../utils/errors.js';

const CONCURRENCY = 8;

export async function fetchRepository(repoUrl) {
  const { owner, repo, fullName, htmlUrl } = parseGitHubRepoUrl(repoUrl);

  const repoResponse = await githubFetch(`/repos/${owner}/${repo}`);
  const repoData = await repoResponse.json();

  const defaultBranch = repoData.default_branch || 'main';
  const branchResponse = await githubFetch(`/repos/${owner}/${repo}/branches/${defaultBranch}`);
  const branchData = await branchResponse.json();
  const treeSha = branchData.commit?.commit?.tree?.sha;

  if (!treeSha) {
    throw badRequest('Could not resolve repository tree for the default branch.', 'TREE_SHA_MISSING');
  }

  const treeResponse = await githubFetch(
    `/repos/${owner}/${repo}/git/trees/${treeSha}?recursive=1`,
  );
  const treeData = await treeResponse.json();

  if (treeData.truncated) {
    console.warn(`[github] Tree truncated for ${fullName} — very large repository`);
  }

  const blobs = (treeData.tree ?? []).filter((entry) => entry.type === 'blob');
  const metrics = {
    totalTreeEntries: blobs.length,
    totalFilesFetched: 0,
    importantFileCount: 0,
    skippedIgnoredDirs: 0,
    skippedBinary: 0,
    skippedTooLarge: 0,
    contentFetched: 0,
    contentSkipped: 0,
    languages: {},
  };

  const candidates = [];

  for (const blob of blobs) {
    if (candidates.length >= MAX_TREE_ENTRIES) break;

    if (shouldIgnorePath(blob.path)) {
      metrics.skippedIgnoredDirs += 1;
      continue;
    }

    const size = blob.size ?? 0;

    if (isBinaryPath(blob.path, size)) {
      metrics.skippedBinary += 1;
      continue;
    }

    if (size > MAX_TEXT_FILE_BYTES) {
      metrics.skippedTooLarge += 1;
      continue;
    }

    const important = isImportantFile(blob.path);
    const language = detectLanguage(blob.path);

    candidates.push({
      path: blob.path,
      sha: blob.sha,
      size,
      language,
      isImportant: important,
      importance: importanceScore(blob.path),
      content: null,
    });

    if (important) metrics.importantFileCount += 1;
    metrics.languages[language] = (metrics.languages[language] || 0) + 1;
  }

  candidates.sort((a, b) => b.importance - a.importance);

  const toFetchContent = candidates.slice(0, MAX_CONTENT_FETCH);
  metrics.contentSkipped = Math.max(0, candidates.length - toFetchContent.length);

  await fetchContentsInBatches(owner, repo, toFetchContent, metrics);

  metrics.totalFilesFetched = candidates.length;

  const files = candidates.map(({ sha, importance, ...rest }) => rest);
  const importantFiles = files.filter((f) => f.isImportant);

  const tree = buildTreeFromPaths(files);
  const treeText = buildTreeText(files);

  return {
    repo: {
      owner,
      name: repo,
      fullName: repoData.full_name || fullName,
      url: repoData.html_url || htmlUrl,
      description: repoData.description ?? '',
      defaultBranch,
      stars: repoData.stargazers_count ?? 0,
      forks: repoData.forks_count ?? 0,
      language: repoData.language ?? null,
      topics: repoData.topics ?? [],
      license: repoData.license?.spdx_id ?? null,
      pushedAt: repoData.pushed_at ?? null,
    },
    tree,
    treeText,
    files,
    importantFiles,
    metrics,
  };
}

async function fetchContentsInBatches(owner, repo, files, metrics) {
  for (let i = 0; i < files.length; i += CONCURRENCY) {
    const batch = files.slice(i, i + CONCURRENCY);
    await Promise.all(
      batch.map(async (file) => {
        try {
          file.content = await fetchFileContent(owner, repo, file.path);
          metrics.contentFetched += 1;
        } catch (err) {
          file.content = null;
          file.contentError = err.message;
          metrics.contentSkipped += 1;
        }
      }),
    );
  }
}

async function fetchFileContent(owner, repo, path) {
  const encodedPath = path.split('/').map(encodeURIComponent).join('/');
  const response = await githubFetch(`/repos/${owner}/${repo}/contents/${encodedPath}`);
  const data = await response.json();

  if (Array.isArray(data)) {
    return null;
  }

  if (data.encoding === 'base64' && data.content) {
    const decoded = Buffer.from(data.content.replace(/\n/g, ''), 'base64').toString('utf8');
    if (decoded.includes('\u0000')) {
      return null;
    }
    return decoded;
  }

  if (data.download_url) {
    const raw = await fetch(data.download_url);
    if (!raw.ok) return null;
    const text = await raw.text();
    if (text.includes('\u0000')) return null;
    return text.slice(0, MAX_TEXT_FILE_BYTES);
  }

  return null;
}
