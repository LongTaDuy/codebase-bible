import { getIndexStatus } from '../rag/indexer.js';
import { retrieveChunks, buildCitationsFromChunks } from '../rag/retriever.js';
import { toRepoId } from '../rag/repoId.js';
import { parseGitHubRepoUrl } from '../utils/githubUrl.js';

const MAX_DOCS_CHARS = 14_000;
const MAX_FILE_EXCERPT = 2_400;
const MAX_IMPORTANT_FILES = 14;

function truncate(text, max) {
  const value = String(text ?? '').trim();
  if (value.length <= max) return value;
  return `${value.slice(0, max)}\n… (truncated)`;
}

function buildRetrievalQuery(question, chatHistory, repo) {
  const recent = (chatHistory ?? [])
    .slice(-2)
    .map((m) => m.content)
    .join(' ');
  const name = repo?.fullName || `${repo?.owner}/${repo?.name}` || '';
  const desc = repo?.description || '';
  return [question, recent, name, desc].filter(Boolean).join(' ').slice(0, 2000);
}

function rankImportantFiles(files, question) {
  const q = String(question ?? '').toLowerCase();

  return [...(files ?? [])]
    .map((file) => {
      let score = file.importance ?? file.importanceScore ?? 0;
      const path = String(file.path ?? '').toLowerCase();
      const base = path.split('/').pop() ?? '';

      if (/readme/i.test(path)) score += 50;
      if (/package\.json$/i.test(path)) score += 40;
      if (/start|read|onboard|first/.test(q)) {
        if (/readme/i.test(path)) score += 30;
        if (/^(index|main|app)\./i.test(base)) score += 20;
      }
      if (/rout|api|endpoint/.test(q) && /route|api|controller|handler/i.test(path)) score += 35;
      if (/test/.test(q) && /test|spec/i.test(path)) score += 35;
      if (/app\.jsx|app\.tsx|component/.test(q) && /app\.(jsx|tsx)|components?/i.test(path)) score += 30;
      if (/database|db|config/.test(q) && /db|database|config|\.env/i.test(path)) score += 25;
      if (/run|setup|install|local/.test(q) && /readme|package\.json/i.test(path)) score += 25;
      if (file.content) score += 10;

      return { file, score };
    })
    .sort((a, b) => b.score - a.score);
}

export function chunksFromImportantFiles(files, question) {
  const ranked = rankImportantFiles(files, question).slice(0, MAX_IMPORTANT_FILES);

  const chunks = ranked.map(({ file }) => {
    const text = file.content ? truncate(file.content, MAX_FILE_EXCERPT) : '';
    const lineCount = text ? text.split('\n').length : 1;
    return {
      id: `file:${file.path}`,
      path: file.path,
      startLine: 1,
      endLine: lineCount,
      language: file.language ?? 'text',
      text,
      adjustedScore: 1,
      symbols: file.symbols ?? [],
    };
  });

  return {
    chunks,
    citations: buildCitationsFromChunks(chunks),
  };
}

/**
 * Build grounding for chat: optional Chroma retrieval + docs + important files.
 */
export async function buildChatGrounding({
  repoUrl,
  repo,
  question,
  chatHistory,
  repoContext = {},
}) {
  const { treeText, docsMarkdown, importantFiles } = repoContext;

  let resolvedRepo = repo ?? repoContext.repo ?? {};
  if (repoUrl) {
    const parsed = parseGitHubRepoUrl(repoUrl);
    resolvedRepo = {
      owner: resolvedRepo.owner ?? parsed.owner,
      name: resolvedRepo.name ?? parsed.repo,
      fullName: resolvedRepo.fullName ?? parsed.fullName,
      url: resolvedRepo.url ?? parsed.htmlUrl,
      ...resolvedRepo,
    };
  }

  const normalizedRepoId = toRepoId(
    resolvedRepo.fullName || `${resolvedRepo.owner}/${resolvedRepo.name}`,
  );

  const retrievalQuery = buildRetrievalQuery(question, chatHistory, resolvedRepo);
  let retrievedChunks = [];
  let citations = [];
  let contextSources = [];

  try {
    const indexStatus = await getIndexStatus(normalizedRepoId);
    if (indexStatus.indexed) {
      const retrieval = await retrieveChunks({
        repoId: normalizedRepoId,
        query: retrievalQuery,
        topK: 10,
      });
      retrievedChunks = retrieval.chunks;
      citations = retrieval.citations;
      contextSources.push('chroma');
    }
  } catch (err) {
    console.warn('[chat] retrieval skipped:', err.message);
  }

  if (!retrievedChunks.length && importantFiles?.length) {
    const fromFiles = chunksFromImportantFiles(importantFiles, question);
    retrievedChunks = fromFiles.chunks;
    citations = fromFiles.citations;
    contextSources.push('importantFiles');
  }

  const docsExcerpt = docsMarkdown ? truncate(docsMarkdown, MAX_DOCS_CHARS) : '';

  if (docsExcerpt) {
    contextSources.push('docsMarkdown');
  }

  const hasEvidence =
    retrievedChunks.some((c) => c.text?.trim()) || Boolean(docsExcerpt);

  return {
    repo: resolvedRepo,
    repoId: normalizedRepoId,
    retrievalQuery,
    retrievedChunks,
    citations,
    treeText: treeText ?? '',
    docsMarkdown: docsExcerpt,
    contextSources,
    hasEvidence,
  };
}
