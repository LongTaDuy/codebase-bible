import { buildGroundedChatAnswer } from './groundedDemoChat.js';
import { buildGroundedDemoRepoDocs } from '../docs/groundedDemoRepoDocs.js';

const PROVIDER_ID = 'demo';

export const demoProvider = {
  id: PROVIDER_ID,

  async generateRepoDocs(params) {
    const { repo, orderedFiles, citations, treeText, _fallbackReason } = params;

    let content = buildGroundedDemoRepoDocs({
      repo,
      treeText,
      orderedFiles: orderedFiles ?? [],
      citations,
      tree: params.tree,
    });

    if (_fallbackReason) {
      content = `> Demo fallback: ${_fallbackReason}\n\n${content}`;
    }

    return {
      content,
      provider: PROVIDER_ID,
      model: null,
      demoMode: true,
      usage: null,
      meta: {
        grounded: true,
        fileCount: orderedFiles?.length ?? 0,
      },
    };
  },

  async answerFollowUp(params) {
    const { repo, question, retrievedChunks, citations, docsMarkdown, _fallbackReason } = params;

    let content = buildGroundedChatAnswer({
      repo,
      question,
      retrievedChunks,
      citations,
      docsMarkdown: docsMarkdown ?? '',
    });

    if (_fallbackReason) {
      content = `> Fallback: ${_fallbackReason}\n\n${content}`;
    }

    return {
      content,
      provider: PROVIDER_ID,
      model: null,
      demoMode: true,
      usage: null,
    };
  },
};
