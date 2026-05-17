const API_BASE = import.meta.env.VITE_API_BASE || '';

async function parseResponse(response) {
  const text = await response.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.slice(0, 300) || `Request failed (${response.status})` };
    }
  }

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.code = data.code;
    error.details = data.details;
    error.status = response.status;
    throw error;
  }

  return data;
}

export async function fetchHealth() {
  const response = await fetch(`${API_BASE}/api/health`);
  return parseResponse(response);
}

/** Generate single-repo Markdown documentation from a GitHub URL. */
export async function generateRepoDocs(repoUrl) {
  const response = await fetch(`${API_BASE}/api/docs/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoUrl }),
  });

  return parseResponse(response);
}

/** Ask a question grounded in generated docs + repository files. */
export async function sendChatMessage({ repoUrl, question, repoContext, chatHistory }) {
  const response = await fetch(`${API_BASE}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repoUrl, question, repoContext, chatHistory }),
  });

  return parseResponse(response);
}
