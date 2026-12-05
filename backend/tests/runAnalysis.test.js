import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { AppError } from '../src/errors.js';
import { createJobStore } from '../src/jobs/jobStore.js';
import { createResultCache } from '../src/jobs/resultCache.js';
import { runAnalysis } from '../src/jobs/runAnalysis.js';

const SHA = 'abcdef1234567890abcdef1234567890abcdef12';
const ANALYSIS = {
  files: [{ path: 'a.py', risk_rank: 1 }],
  edges: [],
  cycles: [],
  external_deps: [],
  skipped_files: [],
  risk_config: { weights: { complexity: 0.25, fan_in: 0.25, fan_out: 0.25, betweenness: 0.25 }, complexity_mode: 'max' },
  stats: { files_analysed: 1, functions: 3 },
};

/** Fake versions of every step, so the job can be tested without internet, git or Python. */
function fakeSteps(overrides = {}) {
  const calls = [];
  const steps = {
    checkRepository: async () => {
      calls.push('check');
      return { owner: 'acme', repo: 'demo', url: 'https://github.com/acme/demo', defaultBranch: 'main', description: 'Demo repo', stars: 5 };
    },
    getRemoteHead: async () => (calls.push('head'), SHA),
    cloneRepo: async () => (calls.push('clone'), { dir: '/tmp/cbx_fake', commitSha: SHA }),
    scanRepository: async () => {
      calls.push('scan');
      const stats = {
        totalFiles: 4, supportedFiles: 1, byLanguage: { python: 1, javascript: 0 }, testFiles: 0,
        skipped: { tooLarge: 0, minified: 0, binary: 0, symlinks: 0, tests: 0 }, skippedDirs: {}, otherExtensions: { '.md': 3 },
      };
      return { files: [{ path: 'a.py', language: 'python', isTest: false }], stats };
    },
    requestAnalysis: async () => (calls.push('analyse'), ANALYSIS),
    removeDir: async (dir) => calls.push(`remove ${dir}`),
    ...overrides,
  };
  return { steps, calls };
}

async function setup(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'run-test-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const store = createJobStore();
  const states = [];
  const update = store.update;
  store.update = (id, changes) => {
    if (changes.state && states.at(-1) !== changes.state) states.push(changes.state);
    return update(id, changes);
  };
  const cache = createResultCache(dir);
  const job = store.create({ repoUrl: 'https://github.com/acme/demo', excludeTests: false });
  return { store, cache, job, states };
}

test('a successful run goes through every state, saves the result and deletes the download', async (t) => {
  const { store, cache, job, states } = await setup(t);
  const { steps, calls } = fakeSteps();
  await runAnalysis(job, { store, cache, steps });

  assert.deepEqual(states, ['VALIDATING', 'CLONING', 'ANALYSING', 'READY']);
  assert.equal(job.analysis_id, 'acme__demo__abcdef1');
  assert.equal(job.from_cache, false);
  assert.deepEqual(calls, ['check', 'head', 'clone', 'scan', 'analyse', 'remove /tmp/cbx_fake']);

  const saved = await cache.load('acme__demo__abcdef1');
  assert.equal(saved.repo.commit_sha, SHA);
  assert.equal(saved.repo.description, 'Demo repo');
  assert.equal(saved.ingestion.total_files, 4);
  assert.deepEqual(saved.ingestion.other_extensions, { '.md': 3 });
  assert.deepEqual(saved.stats, ANALYSIS.stats);
  assert.deepEqual(saved.files, ANALYSIS.files);
});

test('the same version is not downloaded twice', async (t) => {
  const { store, cache, job } = await setup(t);
  await runAnalysis(job, { store, cache, steps: fakeSteps().steps });

  const second = store.create({ repoUrl: 'https://github.com/acme/demo', excludeTests: false });
  const { steps, calls } = fakeSteps();
  await runAnalysis(second, { store, cache, steps });
  assert.equal(second.state, 'READY');
  assert.equal(second.from_cache, true);
  assert.deepEqual(calls, ['check', 'head']);
});

test('when the analyzer is down the job fails with a clear code and the download is still deleted', async (t) => {
  const { store, cache, job } = await setup(t);
  const { steps, calls } = fakeSteps({
    requestAnalysis: async () => {
      throw new AppError('ANALYZER_UNAVAILABLE', 'The analysis service (Python) is not running.');
    },
  });
  await runAnalysis(job, { store, cache, steps });

  assert.equal(job.state, 'ERROR');
  assert.deepEqual(job.error, { code: 'ANALYZER_UNAVAILABLE', message: 'The analysis service (Python) is not running.' });
  assert.ok(calls.includes('remove /tmp/cbx_fake'));
});

test('without internet a saved analysis of the repository is shown instead', async (t) => {
  const { store, cache, job } = await setup(t);
  await runAnalysis(job, { store, cache, steps: fakeSteps().steps });

  const offline = fakeSteps({
    checkRepository: async () => {
      throw new AppError('NETWORK_ERROR', 'Could not reach GitHub.');
    },
  });
  const second = store.create({ repoUrl: 'https://github.com/acme/demo', excludeTests: false });
  await runAnalysis(second, { store, cache, steps: offline.steps });
  assert.equal(second.state, 'READY');
  assert.equal(second.analysis_id, 'acme__demo__abcdef1');
  assert.match(second.notice, /GitHub could not be reached/);

  // A repository that was never analysed still fails with the network error.
  const other = store.create({ repoUrl: 'https://github.com/acme/other', excludeTests: false });
  await runAnalysis(other, { store, cache, steps: offline.steps });
  assert.equal(other.state, 'ERROR');
  assert.equal(other.error.code, 'NETWORK_ERROR');
});

test('unexpected errors become a generic message', async (t) => {
  const { store, cache, job } = await setup(t);
  t.mock.method(console, 'error', () => {});
  const { steps, calls } = fakeSteps({
    scanRepository: async () => {
      throw new TypeError('boom');
    },
  });
  await runAnalysis(job, { store, cache, steps });
  assert.equal(job.state, 'ERROR');
  assert.equal(job.error.code, 'INTERNAL_ERROR');
  assert.ok(calls.includes('remove /tmp/cbx_fake'));
});
