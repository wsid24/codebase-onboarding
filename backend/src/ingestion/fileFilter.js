// Step 3 of ingestion: walk the downloaded folder, skip junk, and list the code files
// we can analyse (report FR2.2, FR2.3).
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';
import { AppError } from '../errors.js';

// Folders that never contain the project's own source code.
const SKIP_DIRS = new Set([
  '.git', 'node_modules', 'bower_components', 'vendor',
  'venv', '.venv', '__pycache__', 'site-packages', '.tox', '.mypy_cache', '.pytest_cache',
  'dist', 'build', 'out', '.next', 'coverage', '.idea', '.vscode',
]);

// File extensions we can analyse, and their language.
const LANGUAGE_BY_EXTENSION = {
  '.py': 'python',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
};

const TEST_DIRS = new Set(['test', 'tests', '__tests__', 'spec', 'specs']);

/** True for test files such as tests/x.py, test_x.py, x_test.py, conftest.py, x.test.js, x.spec.js. */
export function isTestFile(relativePath) {
  const parts = relativePath.split('/');
  const name = parts.at(-1);
  if (parts.slice(0, -1).some((dir) => TEST_DIRS.has(dir.toLowerCase()))) return true;
  return (
    /^test_.*\.py$/.test(name) ||
    /_test\.py$/.test(name) ||
    name === 'conftest.py' ||
    /\.(test|spec)\.(js|jsx|mjs|cjs)$/.test(name)
  );
}

/** A file is treated as binary if its first 8 KB contain a zero byte. */
async function looksBinary(fullPath) {
  const handle = await fs.open(fullPath, 'r');
  try {
    const buffer = Buffer.alloc(8192);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead).includes(0);
  } finally {
    await handle.close();
  }
}

/** A folder containing pyvenv.cfg is a Python virtual environment, whatever its name. */
async function isVirtualEnv(dirPath) {
  try {
    await fs.access(path.join(dirPath, 'pyvenv.cfg'));
    return true;
  } catch {
    return false;
  }
}

function emptyStats() {
  return {
    totalFiles: 0, // every file seen outside skipped folders
    supportedFiles: 0, // files we will analyse
    byLanguage: { python: 0, javascript: 0 },
    testFiles: 0, // test files found (included or excluded)
    skippedDirs: {}, // e.g. { node_modules: 2 }
    skipped: { tooLarge: 0, minified: 0, binary: 0, symlinks: 0, tests: 0 },
    otherExtensions: {}, // e.g. { '.md': 12 }
  };
}

/**
 * Lists the analysable code files in a downloaded repository.
 * Returns { files: [{ path, language, sizeBytes, isTest }], stats }.
 * Paths always use forward slashes (same on Windows and Mac).
 */
export async function scanRepository(rootDir, { excludeTests = false } = {}) {
  const { maxFileKb, maxSupportedFiles } = config.limits;
  const files = [];
  const stats = emptyStats();

  async function walk(dir) {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name)); // same order on every computer

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isSymbolicLink()) {
        stats.skipped.symlinks += 1;
        continue;
      }

      if (entry.isDirectory()) {
        const skip = SKIP_DIRS.has(entry.name) || entry.name.endsWith('.egg-info') || (await isVirtualEnv(fullPath));
        if (skip) {
          stats.skippedDirs[entry.name] = (stats.skippedDirs[entry.name] ?? 0) + 1;
        } else {
          await walk(fullPath);
        }
        continue;
      }

      if (!entry.isFile()) continue;
      stats.totalFiles += 1;

      const relativePath = path.relative(rootDir, fullPath).split(path.sep).join('/');
      const extension = path.extname(entry.name).toLowerCase();
      const language = LANGUAGE_BY_EXTENSION[extension];

      if (!language) {
        const key = extension || '(no extension)';
        stats.otherExtensions[key] = (stats.otherExtensions[key] ?? 0) + 1;
        continue;
      }

      if (/\.min\.(js|mjs|cjs)$/i.test(entry.name)) {
        stats.skipped.minified += 1;
        continue;
      }

      const { size } = await fs.stat(fullPath);
      if (size > maxFileKb * 1024) {
        stats.skipped.tooLarge += 1;
        continue;
      }

      if (await looksBinary(fullPath)) {
        stats.skipped.binary += 1;
        continue;
      }

      const isTest = isTestFile(relativePath);
      if (isTest) stats.testFiles += 1;
      if (isTest && excludeTests) {
        stats.skipped.tests += 1;
        continue;
      }

      files.push({ path: relativePath, language, sizeBytes: size, isTest });
      stats.supportedFiles += 1;
      stats.byLanguage[language] += 1;

      if (files.length > maxSupportedFiles) {
        throw new AppError(
          'TOO_MANY_FILES',
          `This repository has more than ${maxSupportedFiles} Python/JavaScript files. Please try a smaller repository.`,
        );
      }
    }
  }

  await walk(rootDir);

  if (files.length === 0) {
    throw new AppError('NO_SUPPORTED_FILES', 'No Python or JavaScript files were found in this repository.');
  }

  return { files, stats };
}
