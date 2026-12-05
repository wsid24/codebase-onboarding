import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { scanRepository, isTestFile } from '../src/ingestion/fileFilter.js';

let root;

async function write(relativePath, content = 'x = 1\n') {
  const full = path.join(root, ...relativePath.split('/'));
  await fs.mkdir(path.dirname(full), { recursive: true });
  await fs.writeFile(full, content);
}

// Build a small fake repository with code, junk and tests.
before(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'filtertest_'));
  await write('app/main.py');
  await write('app/utils.py');
  await write('web/index.js', 'export const a = 1;\n');
  await write('web/Button.jsx', 'export default () => null;\n');
  await write('tests/test_main.py');
  await write('web/index.test.js', 'test("x", () => {});\n');
  await write('README.md', '# readme\n');
  await write('node_modules/lib/index.js', 'module.exports = 1;\n');
  await write('.git/config', '[core]\n');
  await write('dist/bundle.js', 'var a=1;\n');
  await write('myenv/pyvenv.cfg', 'home = /usr/bin\n');
  await write('myenv/lib/site.py');
  await write('pkg.egg-info/PKG-INFO', 'x\n');
  await write('web/jquery.min.js', 'var a=1;\n');
  await write('app/weird.py', Buffer.from([0x78, 0x00, 0x79])); // contains a zero byte → binary
  await write('app/huge.py', 'a = 1\n'.repeat(120_000)); // ~720 KB > 500 KB limit
  try {
    await fs.symlink(path.join(root, 'app/main.py'), path.join(root, 'app/link.py'));
  } catch {
    // Creating symlinks needs extra rights on Windows; the rest of the test still runs.
  }
});

after(async () => {
  await fs.rm(root, { recursive: true, force: true });
});

test('keeps only real Python/JavaScript source files', async () => {
  const { files, stats } = await scanRepository(root);
  const paths = files.map((f) => f.path);
  assert.deepEqual(paths, ['app/main.py', 'app/utils.py', 'tests/test_main.py', 'web/Button.jsx', 'web/index.js', 'web/index.test.js']);
  assert.deepEqual(stats.byLanguage, { python: 3, javascript: 3 });
  assert.equal(stats.testFiles, 2);
  assert.equal(stats.skipped.binary, 1);
  assert.equal(stats.skipped.tooLarge, 1);
  assert.equal(stats.skipped.minified, 1);
  for (const dir of ['node_modules', '.git', 'dist', 'myenv', 'pkg.egg-info']) {
    assert.equal(stats.skippedDirs[dir], 1, `${dir} should be skipped`);
  }
  assert.equal(stats.otherExtensions['.md'], 1);
});

test('excludeTests removes test files', async () => {
  const { files, stats } = await scanRepository(root, { excludeTests: true });
  assert.ok(files.every((f) => !f.isTest));
  assert.equal(files.length, 4);
  assert.equal(stats.skipped.tests, 2);
});

test('throws NO_SUPPORTED_FILES when there is no Python/JavaScript code', async () => {
  const empty = await fs.mkdtemp(path.join(os.tmpdir(), 'filtertest_empty_'));
  await fs.writeFile(path.join(empty, 'README.md'), '# hi\n');
  try {
    await assert.rejects(scanRepository(empty), { code: 'NO_SUPPORTED_FILES' });
  } finally {
    await fs.rm(empty, { recursive: true, force: true });
  }
});

test('recognises test files by folder and file name', () => {
  for (const p of ['tests/a.py', 'src/__tests__/a.js', 'test_a.py', 'pkg/a_test.py', 'conftest.py', 'a.test.js', 'b.spec.jsx']) {
    assert.ok(isTestFile(p), p);
  }
  for (const p of ['app/main.py', 'testing_utils.py', 'src/contest.js', 'latest.py']) {
    assert.ok(!isTestFile(p), p);
  }
});
