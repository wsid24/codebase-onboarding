// Step 1 of ingestion: check the GitHub link (report FR1.1, FR1.2).
import { config } from '../config.js';
import { AppError } from '../errors.js';
import { isReachableWithGit } from './cloner.js';

// GitHub usernames: letters, digits and single hyphens, max 39 characters.
const OWNER_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REPO_RE = /^[A-Za-z0-9._-]{1,100}$/;

const EXAMPLE = 'https://github.com/owner/repository';

/**
 * Turns whatever the user pasted into { owner, repo, url }.
 * Accepts links with or without https://, www., .git, a trailing slash,
 * or extra parts like /tree/main/src. Throws AppError('INVALID_URL') otherwise.
 */
export function parseGitHubUrl(input) {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new AppError('INVALID_URL', `Please enter a GitHub repository link, like ${EXAMPLE}.`);
  }

  let text = input.trim();
  if (!/^https?:\/\//i.test(text)) text = `https://${text}`;

  let url;
  try {
    url = new URL(text);
  } catch {
    throw new AppError('INVALID_URL', `That doesn't look like a valid link. Use the form ${EXAMPLE}.`);
  }

  const host = url.hostname.toLowerCase();
  if (host !== 'github.com' && host !== 'www.github.com') {
    throw new AppError('INVALID_URL', 'Only github.com repositories are supported.');
  }

  const [owner, rawRepo] = url.pathname.split('/').filter(Boolean);
  if (!owner || !rawRepo) {
    throw new AppError('INVALID_URL', `The link must point to a repository, like ${EXAMPLE}.`);
  }

  const repo = rawRepo.replace(/\.git$/i, '');
  if (!OWNER_RE.test(owner) || !REPO_RE.test(repo) || repo === '.' || repo === '..') {
    throw new AppError('INVALID_URL', 'The owner or repository name in this link contains invalid characters.');
  }

  return { owner, repo, url: `https://github.com/${owner}/${repo}` };
}

/**
 * Asks the GitHub API about the repository.
 * Returns repository details, or null if the API could not be used (rate limit, network),
 * in which case the caller falls back to a plain git check.
 * Throws for repositories that are missing, private or too large.
 */
export async function fetchRepoInfo(owner, repo, { fetchImpl = fetch, token = config.githubToken } = {}) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'codebase-onboarding' };
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetchImpl(`https://api.github.com/repos/${owner}/${repo}`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return null;
  }

  if (res.status === 404) {
    throw new AppError('REPO_NOT_FOUND_OR_PRIVATE', 'This repository was not found, or it is private. Only public repositories are supported.');
  }
  if (!res.ok) return null; // 403/429 = rate limited, 5xx = GitHub problem: fall back to git

  const data = await res.json();
  if (data.private) {
    throw new AppError('REPO_NOT_FOUND_OR_PRIVATE', 'This repository is private. Only public repositories are supported.');
  }

  const sizeMb = data.size / 1024; // the API reports size in KB
  const limitMb = config.limits.maxRepoSizeMb;
  if (sizeMb > limitMb) {
    throw new AppError('REPO_TOO_LARGE', `This repository is about ${Math.round(sizeMb)} MB. The limit is ${limitMb} MB.`);
  }

  return {
    owner: data.owner.login,
    repo: data.name,
    url: data.html_url,
    defaultBranch: data.default_branch,
    description: data.description ?? '',
    stars: data.stargazers_count,
    sizeKb: data.size,
    checkedVia: 'github-api',
  };
}

/** Full check: GitHub API first, plain `git ls-remote` if the API is unavailable. */
export async function checkRepository({ owner, repo, url }) {
  const info = await fetchRepoInfo(owner, repo);
  if (info) return info;

  await isReachableWithGit(url); // throws a clear AppError if not reachable
  return { owner, repo, url, defaultBranch: null, description: '', stars: null, sizeKb: null, checkedVia: 'git' };
}
