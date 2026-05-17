import { config } from '../config/index.js';
import { buildChatSystemPrompt, buildFollowUpUserPrompt } from './prompts.js';
import { buildRepoDocsSystemPrompt } from '../docs/repoDocsPrompts.js';

const PROVIDER_ID = 'openai';
const API_URL = 'https://api.openai.com/v1/chat/completions';

async function chatCompletion(messages, { model, temperature = 0.3, maxTokens = 4096 } = {}) {
  const apiKey = config.openai.apiKey;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured.');
  }

  const response = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || config.openai.model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = body?.error?.message || response.statusText;
    throw new Error(`OpenAI API error (${response.status}): ${detail}`);
  }

  const choice = body.choices?.[0];
  return {
    content: choice?.message?.content?.trim() ?? '',
    model: body.model || model,
    usage: body.usage ?? null,
  };
}

export const openAIProvider = {
  id: PROVIDER_ID,

  async answerFollowUp(params) {
    const { chatHistory = [] } = params;
    const messages = [
      { role: 'system', content: buildChatSystemPrompt() },
      ...chatHistory
        .filter((m) => m?.role && m?.content)
        .slice(-4)
        .map((m) => ({ role: m.role, content: m.content })),
      { role: 'user', content: buildFollowUpUserPrompt(params) },
    ];

    const result = await chatCompletion(messages, { maxTokens: 2048 });

    return {
      content: result.content,
      provider: PROVIDER_ID,
      model: result.model,
      demoMode: false,
      usage: result.usage,
    };
  },

  async generateRepoDocs(params) {
    const messages = [
      { role: 'system', content: params.systemPrompt || buildRepoDocsSystemPrompt() },
      { role: 'user', content: params.userPrompt },
    ];

    const result = await chatCompletion(messages, { maxTokens: 8192, temperature: 0.25 });

    return {
      content: result.content,
      provider: PROVIDER_ID,
      model: result.model,
      demoMode: false,
      usage: result.usage,
    };
  },
};
