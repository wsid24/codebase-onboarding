import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { analysisId, createResultCache } from '../src/jobs/resultCache.js';

async function tempCache() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cache-test-'));
  return { dir, cache: createResultCache(path.join(dir, 'cache')) };
}

function sample(id, createdAt, excludeTests = false) {
  return {
    id,
    repo: { owner: 'acme', name: 'demo' },
    created_at: createdAt,
    options: { exclude_tests: excludeTests },
    ingestion: { by_language: { python: 2, javascript: 0 } },
    stats: { files_analysed: 2, functions: 7 },
    files: [],
  };
}

test('analysis ids combine owner, repo and the short commit id', () => {
  assert.equal(analysisId({ owner: 'psf', repo: 'requests', commitSha: '0123456789abcdef' }), 'psf__requests__0123456');
  assert.equal(analysisId({ owner: 'psf', repo: 'requests', commitSha: '0123456789abcdef', excludeTests: true }), 'psf__requests__0123456__no-tests');
});

test('saves, loads and lists analyses (newest first)', async () => {
  const { dir, cache } = await tempCache();
  try {
    assert.deepEqual(await cache.list(), []); // the folder does not exist yet
    await cache.save(sample('acme__demo__1111111', '2026-12-01T10:00:00.000Z'));
    await cache.save(sample('acme__demo__2222222', '2026-12-05T10:00:00.000Z'));

    assert.equal((await cache.load('acme__demo__1111111')).id, 'acme__demo__1111111');
    assert.equal(await cache.has('acme__demo__2222222'), true);
    assert.equal(await cache.load('acme__demo__9999999'), null);

    const list = await cache.list();
    assert.deepEqual(list.map((s) => s.id), ['acme__demo__2222222', 'acme__demo__1111111']);
    assert.deepEqual(list[0], {
      id: 'acme__demo__2222222',
      repo: { owner: 'acme', name: 'demo' },
      created_at: '2026-12-05T10:00:00.000Z',
      exclude_tests: false,
      files_analysed: 2,
      functions: 7,
      by_language: { python: 2, javascript: 0 },
    });
    assert.equal((await cache.findLatest('ACME', 'Demo', false)).id, 'acme__demo__2222222');
    assert.equal(await cache.findLatest('acme', 'demo', true), null);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('ids that could point outside the cache folder are refused', async () => {
  const { dir, cache } = await tempCache();
  try {
    assert.equal(await cache.load('../../etc/passwd'), null);
    assert.equal(await cache.load('..\\secrets'), null);
    assert.equal(await cache.has('a/b'), false);
    await assert.rejects(cache.save(sample('../escape', '2026-12-05')), /Unsafe analysis id/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
