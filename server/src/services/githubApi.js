import { config } from '../config/index.js';
import { AppError, forbidden, notFound, tooManyRequests } from '../utils/errors.js';

const GITHUB_API = 'https://api.github.com';

export async function githubFetch(path, options = {}) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'repo-bible-hackathon',
    ...options.headers,
  };

  if (config.githubToken) {
    headers.Authorization = `Bearer ${config.githubToken}`;
  }

  const response = await fetch(`${GITHUB_API}${path}`, {
    ...options,
    headers,
  });

  if (response.ok) {
    return response;
  }

  const body = await response.json().catch(() => ({}));
  const message = body.message || response.statusText;

  if (response.status === 404) {
    throw notFound(message || 'Repository or resource not found on GitHub.', 'GITHUB_NOT_FOUND');
  }
  if (response.status === 403) {
    const rateLimited = message.toLowerCase().includes('rate limit');
    if (rateLimited) {
      throw tooManyRequests(
        'GitHub API rate limit exceeded. Add GITHUB_TOKEN to your .env for higher limits.',
        'GITHUB_RATE_LIMIT',
        { reset: response.headers.get('x-ratelimit-reset') },
      );
    }
    throw forbidden(
      message || 'Access denied. The repository may be private or your token lacks permission.',
      'GITHUB_FORBIDDEN',
    );
  }
  if (response.status === 401) {
    throw forbidden('GitHub authentication failed. Check your GITHUB_TOKEN.', 'GITHUB_UNAUTHORIZED');
  }

  throw new AppError(message || 'GitHub API request failed.', response.status, 'GITHUB_API_ERROR', body);
}
