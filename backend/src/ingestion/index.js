// Ingestion = check the link, download the repository, list the code files.
// This file runs the three steps in order and guarantees the temp folder is cleaned up.
import { parseGitHubUrl, checkRepository } from './validator.js';
import { cloneRepo, removeDir } from './cloner.js';
import { scanRepository } from './fileFilter.js';

/**
 * Runs ingestion and returns { repo, dir, files, stats }.
 * `onProgress(state, message)` reports each step (used for the live progress on the website).
 * The caller owns `dir` and must call removeDir(dir), or use withRepository() instead.
 */
export async function ingestRepository(input, { excludeTests = false, onProgress = () => {} } = {}) {
  onProgress('VALIDATING', 'Checking the repository link');
  const parsed = parseGitHubUrl(input);
  const info = await checkRepository(parsed);

  onProgress('CLONING', 'Downloading the repository');
  const startedAt = Date.now();
  const { dir, commitSha } = await cloneRepo(info.url);
  const cloneMs = Date.now() - startedAt;

  try {
    onProgress('CLONING', 'Removing unnecessary files');
    const { files, stats } = await scanRepository(dir, { excludeTests });
    return { repo: { ...info, commitSha }, dir, files, stats: { ...stats, cloneMs, excludeTests } };
  } catch (err) {
    await removeDir(dir);
    throw err;
  }
}

/**
 * Ingests the repository, runs `work(ingested)`, then always deletes the temp folder,
 * even if something fails (report FR2.4). Pass keep: true to keep the folder (debugging only).
 */
export async function withRepository(input, options, work) {
  const ingested = await ingestRepository(input, options);
  try {
    return await work(ingested);
  } finally {
    if (!options?.keep) await removeDir(ingested.dir);
  }
}

export { removeDir };
