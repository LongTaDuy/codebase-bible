import { config } from '../config/index.js';
import { demoProvider } from './demoProvider.js';
import { ibmBobProvider } from './ibmBobProvider.js';
import { openAIProvider } from './openAIProvider.js';

export const PROVIDER_IDS = {
  IBM: 'ibm',
  OPENAI: 'openai',
  DEMO: 'demo',
};

const PROVIDER_LABELS = {
  ibm: 'IBM Bob',
  openai: 'OpenAI',
  demo: 'Demo mode',
};

export function normalizeRequestedProvider(raw) {
  const value = String(raw ?? 'demo').toLowerCase().trim();
  if (value === 'ibm' || value === 'ibm-bob' || value === 'bob') return PROVIDER_IDS.IBM;
  if (value === 'openai') return PROVIDER_IDS.OPENAI;
  return PROVIDER_IDS.DEMO;
}

export function getCredentialStatus() {
  const ibmUrl = Boolean(config.ibmBob.apiUrl?.trim());
  const ibmKey = Boolean(config.ibmBob.apiKey?.trim());
  const openaiKey = Boolean(config.openai.apiKey?.trim());

  return {
    ibm: {
      configured: ibmUrl && ibmKey,
      hasUrl: ibmUrl,
      hasKey: ibmKey,
      model: config.ibmBob.model || null,
    },
    openai: {
      configured: openaiKey,
      hasKey: openaiKey,
      model: config.openai.model || 'gpt-4o-mini',
    },
  };
}

export function resolveProviderStatus() {
  const requested = normalizeRequestedProvider(config.llmProvider);
  const credentials = getCredentialStatus();
  let active = PROVIDER_IDS.DEMO;
  let fallbackReason = null;
  let model = null;

  if (requested === PROVIDER_IDS.IBM && credentials.ibm.configured) {
    active = PROVIDER_IDS.IBM;
    model = credentials.ibm.model || 'ibm-bob';
  } else if (requested === PROVIDER_IDS.OPENAI && credentials.openai.configured) {
    active = PROVIDER_IDS.OPENAI;
    model = credentials.openai.model;
  } else if (requested === PROVIDER_IDS.IBM) {
    fallbackReason = 'IBM Bob selected but IBM_BOB_API_URL or IBM_BOB_API_KEY is missing.';
  } else if (requested === PROVIDER_IDS.OPENAI) {
    fallbackReason = 'OpenAI selected but OPENAI_API_KEY is missing.';
  } else if (requested !== PROVIDER_IDS.DEMO) {
    fallbackReason = `Unknown LLM_PROVIDER "${config.llmProvider}" — using demo mode.`;
  }

  if (active === PROVIDER_IDS.DEMO && requested !== PROVIDER_IDS.DEMO && !fallbackReason) {
    fallbackReason = 'Credentials unavailable — using demo mode.';
  }

  return {
    requested,
    active,
    label: PROVIDER_LABELS[active] ?? 'Demo mode',
    demoMode: active === PROVIDER_IDS.DEMO,
    model: active === PROVIDER_IDS.DEMO ? null : model,
    fallbackReason,
    credentials,
  };
}

function getProviderImpl(activeId) {
  switch (activeId) {
    case PROVIDER_IDS.IBM:
      return ibmBobProvider;
    case PROVIDER_IDS.OPENAI:
      return openAIProvider;
    default:
      return demoProvider;
  }
}

export function logProviderStatus(status = resolveProviderStatus()) {
  const cred = status.credentials;
  console.log(
    `[llm] requested=${status.requested} active=${status.active} demoMode=${status.demoMode} model=${status.model ?? 'n/a'}`,
  );
  console.log(
    `[llm] credentials ibm(url=${cred.ibm.hasUrl} key=${cred.ibm.hasKey}) openai(key=${cred.openai.hasKey})`,
  );
  if (status.fallbackReason) {
    console.log(`[llm] fallback: ${status.fallbackReason}`);
  }
}

function logInvocation(status, action) {
  console.log(
    `[llm] ${action} provider=${status.active} demoMode=${status.demoMode} model=${status.model ?? 'n/a'}`,
  );
}

export async function answerFollowUp(params) {
  const status = resolveProviderStatus();
  logInvocation(status, 'answerFollowUp');

  const provider = getProviderImpl(status.active);

  try {
    const result = await provider.answerFollowUp(params);
    return { ...result, requestedProvider: status.requested, activeProvider: status.active };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[llm] answerFollowUp failed (${status.active}): ${message}`);

    return demoProvider.answerFollowUp({
      ...params,
      _fallbackReason: `${status.active} error: ${message}`,
    });
  }
}

export function getLlmStatus() {
  return resolveProviderStatus();
}

export async function generateRepoDocs(params) {
  const status = resolveProviderStatus();
  logInvocation(status, 'generateRepoDocs');

  const provider = getProviderImpl(status.active);

  try {
    const result = await provider.generateRepoDocs(params);
    return { ...result, requestedProvider: status.requested, activeProvider: status.active };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[llm] generateRepoDocs failed (${status.active}): ${message}`);

    return demoProvider.generateRepoDocs({
      ...params,
      _fallbackReason: `${status.active} error: ${message}`,
    });
  }
}
