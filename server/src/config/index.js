import './env.js';

const llmProvider = (process.env.LLM_PROVIDER || 'demo').toLowerCase();

function envOrDefault(key, fallback) {
  const value = process.env[key];
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }
  return String(value).trim();
}

export const config = {
  port: Number(envOrDefault('PORT', '4177')) || 4177,
  nodeEnv: envOrDefault('NODE_ENV', 'development'),
  clientOrigin: envOrDefault('CLIENT_ORIGIN', 'http://localhost:5173'),

  chromaUrl: envOrDefault('CHROMA_URL', 'http://localhost:8000'),

  llmProvider,
  ibmBob: {
    apiUrl: envOrDefault('IBM_BOB_API_URL', ''),
    apiKey: envOrDefault('IBM_BOB_API_KEY', ''),
    model: envOrDefault('IBM_BOB_MODEL', ''),
  },
  openai: {
    apiKey: envOrDefault('OPENAI_API_KEY', ''),
    model: envOrDefault('OPENAI_MODEL', 'gpt-4o-mini'),
  },

  githubToken: envOrDefault('GITHUB_TOKEN', ''),
};

export function isProduction() {
  return config.nodeEnv === 'production';
}
