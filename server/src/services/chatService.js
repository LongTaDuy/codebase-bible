import { answerFollowUp } from '../llm/provider.js';
import { getLlmStatus } from '../llm/provider.js';
import { badRequest } from '../utils/errors.js';
import { buildChatGrounding } from './chatContext.js';

export const INSUFFICIENT_EVIDENCE_MESSAGE =
  'I do not have enough evidence from this repository.';

export async function answerRepositoryChat({
  repoUrl,
  question,
  repoContext,
  chatHistory = [],
}) {
  const startedAt = Date.now();
  const trimmedQuestion = String(question ?? '').trim();

  if (!trimmedQuestion) {
    throw badRequest('question is required.', 'MISSING_QUESTION');
  }

  if (!repoContext || typeof repoContext !== 'object') {
    throw badRequest('repoContext is required.', 'MISSING_REPO_CONTEXT');
  }

  const repo = repoContext.repo;
  if (!repo || typeof repo !== 'object') {
    throw badRequest('repoContext.repo is required.', 'MISSING_REPO');
  }

  const hasDocs = Boolean(String(repoContext.docsMarkdown ?? '').trim());
  const hasFiles = Array.isArray(repoContext.importantFiles) && repoContext.importantFiles.length > 0;

  if (!hasDocs && !hasFiles) {
    throw badRequest(
      'repoContext must include docsMarkdown and/or importantFiles from Generate Repo Docs.',
      'MISSING_GROUNDING',
    );
  }

  const grounding = await buildChatGrounding({
    repoUrl,
    repo,
    question: trimmedQuestion,
    chatHistory,
    repoContext,
  });

  if (!grounding.hasEvidence) {
    return {
      answer: INSUFFICIENT_EVIDENCE_MESSAGE,
      citations: [],
      provider: 'none',
      model: null,
    };
  }

  const llmStatus = getLlmStatus();
  const llmStarted = Date.now();

  const llmResult = await answerFollowUp({
    repo: grounding.repo,
    question: trimmedQuestion,
    retrievedChunks: grounding.retrievedChunks,
    citations: grounding.citations,
    chatHistory: chatHistory.slice(-6),
    treeText: grounding.treeText,
    docsMarkdown: grounding.docsMarkdown,
    diagnostics: {
      query: grounding.retrievalQuery,
      contextSources: grounding.contextSources,
    },
  });

  const llmMs = Date.now() - llmStarted;
  const totalMs = Date.now() - startedAt;

  let answer = String(llmResult.content ?? '').trim();
  if (!answer) {
    answer = INSUFFICIENT_EVIDENCE_MESSAGE;
  }

  return {
    answer,
    citations: grounding.citations,
    provider: llmResult.provider ?? llmResult.activeProvider ?? llmStatus.active,
    model: llmResult.model ?? null,
    _meta: {
      demoMode: llmResult.demoMode ?? llmStatus.demoMode,
      contextSources: grounding.contextSources,
      timingMs: { llm: llmMs, total: totalMs },
    },
  };
}
