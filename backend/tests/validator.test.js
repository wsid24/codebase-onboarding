import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseGitHubUrl, fetchRepoInfo } from '../src/ingestion/validator.js';

const expected = { owner: 'psf', repo: 'requests', url: 'https://github.com/psf/requests' };

test('accepts common forms of a GitHub link', () => {
  const inputs = [
    'https://github.com/psf/requests',
    'http://github.com/psf/requests',
    'github.com/psf/requests',
    'https://www.github.com/psf/requests',
    'https://github.com/psf/requests.git',
    'https://github.com/psf/requests/',
    '  https://github.com/psf/requests  ',
    'https://github.com/psf/requests/tree/main/src',
    'https://github.com/psf/requests/blob/main/README.md',
    'https://github.com/psf/requests?tab=readme',
  ];
  for (const input of inputs) assert.deepEqual(parseGitHubUrl(input), expected, input);
});

test('rejects links that are not GitHub repositories', () => {
  const inputs = ['', '   ', 'hello world', 'https://gitlab.com/psf/requests', 'https://github.com/psf',
    'https://github.com/', 'https://github.com/-bad/repo', 'https://github.com/psf/..', 'https://github.com/psf/re%20quests'];
  for (const input of inputs) {
    assert.throws(() => parseGitHubUrl(input), { code: 'INVALID_URL' }, input);
  }
});

// A tiny fake of the GitHub API, so these tests don't need the internet.
function fakeFetch(status, body = {}) {
  return async () => ({ status, ok: status >= 200 && status < 300, json: async () => body });
}

const publicRepo = {
  owner: { login: 'psf' }, name: 'requests', html_url: 'https://github.com/psf/requests',
  default_branch: 'main', description: 'HTTP library', stargazers_count: 100, size: 10_000, private: false,
};

test('fetchRepoInfo returns details for a public repository', async () => {
  const info = await fetchRepoInfo('psf', 'requests', { fetchImpl: fakeFetch(200, publicRepo) });
  assert.equal(info.defaultBranch, 'main');
  assert.equal(info.stars, 100);
  assert.equal(info.checkedVia, 'github-api');
});

test('fetchRepoInfo rejects missing, private and too-large repositories', async () => {
  await assert.rejects(fetchRepoInfo('a', 'b', { fetchImpl: fakeFetch(404) }), { code: 'REPO_NOT_FOUND_OR_PRIVATE' });
  await assert.rejects(fetchRepoInfo('a', 'b', { fetchImpl: fakeFetch(200, { ...publicRepo, private: true }) }), {
    code: 'REPO_NOT_FOUND_OR_PRIVATE',
  });
  await assert.rejects(fetchRepoInfo('a', 'b', { fetchImpl: fakeFetch(200, { ...publicRepo, size: 900 * 1024 }) }), {
    code: 'REPO_TOO_LARGE',
  });
});

test('fetchRepoInfo returns null when rate-limited or offline (so we fall back to git)', async () => {
  assert.equal(await fetchRepoInfo('a', 'b', { fetchImpl: fakeFetch(403) }), null);
  assert.equal(await fetchRepoInfo('a', 'b', { fetchImpl: async () => { throw new Error('offline'); } }), null);
});
