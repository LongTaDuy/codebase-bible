import { config } from '../config/index.js';
import { buildChatSystemPrompt, buildFollowUpUserPrompt } from './prompts.js';
import { buildRepoDocsSystemPrompt } from '../docs/repoDocsPrompts.js';

const PROVIDER_ID = 'ibm';

export function resolveIbmBobChatUrl(apiUrl) {
  const base = String(apiUrl ?? '').trim().replace(/\/$/, '');
  if (!base) throw new Error('IBM_BOB_API_URL is not configured.');
  if (/\/chat\/completions$/i.test(base)) return base;
  if (/\/v1$/i.test(base)) return `${base}/chat/completions`;
  return `${base}/v1/chat/completions`;
}

async function chatCompletion(messages, { model, temperature = 0.3, maxTokens = 4096 } = {}) {
  const { apiUrl, apiKey, model: defaultModel } = config.ibmBob;

  if (!apiKey) {
    throw new Error('IBM_BOB_API_KEY is not configured.');
  }

  const url = resolveIbmBobChatUrl(apiUrl);
  const resolvedModel = model || defaultModel || 'ibm-bob';

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
      'X-IBM-Bob-Client': 'repo-bible-hackathon',
    },
    body: JSON.stringify({
      model: resolvedModel,
      messages,
      temperature,
      max_tokens: maxTokens,
    }),
  });

  const body = await response.json().catch(() => ({}));

  if (!response.ok) {
    const detail = body?.error?.message || body?.message || response.statusText;
    throw new Error(`IBM Bob API error (${response.status}): ${detail}`);
  }

  const choice = body.choices?.[0];
  return {
    content: choice?.message?.content?.trim() ?? '',
    model: body.model || resolvedModel,
    usage: body.usage ?? null,
  };
}

export const ibmBobProvider = {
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
