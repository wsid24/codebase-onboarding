import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cloneRepo, removeDir } from '../src/ingestion/cloner.js';

test('removeDir refuses to delete folders that are not our temp clones', async () => {
  await assert.rejects(removeDir(os.homedir()));
  await assert.rejects(removeDir(path.join(os.tmpdir(), 'something_else')));
});

test('removeDir deletes our own temp folder', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cbx_'));
  await fs.writeFile(path.join(dir, 'a.txt'), 'x');
  await removeDir(dir);
  assert.equal(existsSync(dir), false);
});

// Needs the internet, so it only runs when asked: RUN_NETWORK_TESTS=1 npm test
test('cloneRepo downloads a small public repository', { skip: !process.env.RUN_NETWORK_TESTS }, async () => {
  const { dir, commitSha } = await cloneRepo('https://github.com/octocat/Hello-World');
  try {
    assert.match(commitSha, /^[0-9a-f]{40}$/);
    assert.ok(existsSync(path.join(dir, 'README')));
  } finally {
    await removeDir(dir);
  }
});
