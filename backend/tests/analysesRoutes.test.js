import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { createResultCache } from '../src/jobs/resultCache.js';

/** Starts the app on a free port with a temporary cache and a fake job runner. */
async function startApp(t, run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'routes-test-'));
  const cache = createResultCache(dir);
  const server = createApp({ cache, run }).listen(0);
  await once(server, 'listening');
  t.after(async () => {
    server.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const call = async (method, route, body) => {
    const res = await fetch(base + route, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: typeof body === 'string' ? body : body && JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
  return { call, cache };
}

const finishAtOnce = async (job, { store }) => {
  store.update(job.id, { state: 'READY', message: 'Analysis complete', analysis_id: 'acme__demo__1234567' });
};
const neverFinish = async () => {};

test('POST /api/analyze rejects missing or wrong links at once', async (t) => {
  const { call } = await startApp(t, finishAtOnce);
  let res = await call('POST', '/analyze', {});
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'INVALID_URL');

  res = await call('POST', '/analyze', { repo_url: 'https://gitlab.com/a/b' });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'INVALID_URL');

  res = await call('POST', '/analyze', '{not json');
  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, 'BAD_REQUEST');
});

test('POST /api/analyze starts a job that can be followed', async (t) => {
  const { call } = await startApp(t, finishAtOnce);
  const res = await call('POST', '/analyze', { repo_url: 'github.com/acme/demo', exclude_tests: true });
  assert.equal(res.status, 202);

  const job = await call('GET', `/jobs/${res.body.job_id}`);
  assert.equal(job.status, 200);
  assert.equal(job.body.state, 'READY');
  assert.equal(job.body.analysis_id, 'acme__demo__1234567');
  assert.equal(job.body.repo_url, 'https://github.com/acme/demo');
  assert.equal(job.body.exclude_tests, true);
});

test('a second click on the same repository reuses the running job', async (t) => {
  const { call } = await startApp(t, neverFinish);
  const first = await call('POST', '/analyze', { repo_url: 'https://github.com/acme/demo' });
  const second = await call('POST', '/analyze', { repo_url: 'https://github.com/acme/demo/' });
  assert.equal(first.body.job_id, second.body.job_id);
  const other = await call('POST', '/analyze', { repo_url: 'https://github.com/acme/demo', exclude_tests: true });
  assert.notEqual(other.body.job_id, first.body.job_id);
});

test('saved analyses are listed and loaded; unknown ids give 404', async (t) => {
  const { call, cache } = await startApp(t, finishAtOnce);
  await cache.save({ id: 'acme__demo__1234567', repo: { owner: 'acme', name: 'demo' }, created_at: '2026-12-05T10:00:00Z', files: [] });

  const list = await call('GET', '/analyses');
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.map((s) => s.id), ['acme__demo__1234567']);

  const one = await call('GET', '/analyses/acme__demo__1234567');
  assert.equal(one.status, 200);
  assert.equal(one.body.repo.name, 'demo');

  assert.equal((await call('GET', '/analyses/acme__demo__0000000')).body.error.code, 'ANALYSIS_NOT_FOUND');
  assert.equal((await call('GET', '/analyses/..%2F..%2Fpackage')).status, 404);
  assert.equal((await call('GET', '/jobs/does-not-exist')).body.error.code, 'JOB_NOT_FOUND');
  assert.equal((await call('GET', '/nothing-here')).body.error.code, 'NOT_FOUND');
});
