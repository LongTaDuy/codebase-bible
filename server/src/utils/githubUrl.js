import { badRequest } from './errors.js';

const GITHUB_HOSTS = new Set(['github.com', 'www.github.com']);

export function parseGitHubRepoUrl(input) {
  const raw = String(input ?? '').trim();
  if (!raw) {
    throw badRequest('Repository URL is required.', 'MISSING_REPO_URL');
  }

  let url;
  try {
    url = new URL(raw.includes('://') ? raw : `https://${raw}`);
  } catch {
    throw badRequest('Invalid repository URL format.', 'INVALID_REPO_URL', { input: raw });
  }

  if (!GITHUB_HOSTS.has(url.hostname.toLowerCase())) {
    throw badRequest('Only github.com repository URLs are supported.', 'UNSUPPORTED_HOST', {
      host: url.hostname,
    });
  }

  const segments = url.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (segments.length < 2) {
    throw badRequest(
      'URL must include owner and repository name (e.g. https://github.com/owner/repo).',
      'INVALID_REPO_PATH',
    );
  }

  const owner = segments[0];
  const repo = segments[1].replace(/\.git$/i, '');

  if (!/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    throw badRequest('Owner or repository name contains invalid characters.', 'INVALID_REPO_NAME');
  }

  return {
    owner,
    repo,
    fullName: `${owner}/${repo}`,
    htmlUrl: `https://github.com/${owner}/${repo}`,
  };
}
