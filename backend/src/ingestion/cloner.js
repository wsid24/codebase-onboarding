// Step 2 of ingestion: download the repository into an isolated temporary folder
// and delete it afterwards (report FR2.1, FR2.4, risk R6).
// We only ever READ the downloaded files. Nothing from the repository is executed.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { config } from '../config.js';
import { AppError } from '../errors.js';

const execFileAsync = promisify(execFile);

const TEMP_PREFIX = 'cbx_';

// Never let git stop and ask for a username/password (that is what a private repo would cause).
const GIT_ENV = {
  ...process.env,
  GIT_TERMINAL_PROMPT: '0',
  GCM_INTERACTIVE: 'never',
  GIT_LFS_SKIP_SMUDGE: '1', // don't download large LFS files
};
const NO_CREDENTIALS = ['-c', 'credential.helper='];

/** Converts git's error output into a message a person understands. */
function gitError(err) {
  const stderr = String(err.stderr || '');
  if (/not found|authentication failed|could not read username|terminal prompts disabled/i.test(stderr)) {
    return new AppError('REPO_NOT_FOUND_OR_PRIVATE', 'This repository was not found, or it is private. Only public repositories are supported.');
  }
  if (/could not resolve host|unable to access|failed to connect|timed out/i.test(stderr)) {
    return new AppError('NETWORK_ERROR', 'Could not reach GitHub. Please check the internet connection.');
  }
  return new AppError('CLONE_FAILED', 'Downloading the repository failed. Please try again.');
}

/**
 * Returns the id (SHA) of the latest commit, without downloading the repository.
 * Used to check whether we already have a saved analysis of exactly this version.
 */
export async function getRemoteHead(url) {
  try {
    const { stdout } = await execFileAsync('git', [...NO_CREDENTIALS, 'ls-remote', '--exit-code', url, 'HEAD'], {
      env: GIT_ENV,
      timeout: 20_000,
    });
    return stdout.trim().split(/\s+/)[0];
  } catch (err) {
    if (err.killed) throw new AppError('NETWORK_ERROR', 'GitHub did not answer in time. Please check the internet connection.');
    throw gitError(err);
  }
}

/** Checks that a public repository exists, using git itself (fallback when the GitHub API is rate-limited). */
export async function isReachableWithGit(url) {
  await getRemoteHead(url);
  return true;
}

/**
 * Shallow-clones the repository (latest version only) into a new temporary folder.
 * Returns { dir, commitSha }. The caller must call removeDir(dir) when finished.
 */
export async function cloneRepo(url) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), TEMP_PREFIX));
  const timeoutS = config.limits.cloneTimeoutS;
  try {
    await execFileAsync(
      'git',
      [
        ...NO_CREDENTIALS,
        'clone',
        '--depth', '1', // only the latest commit, not the whole history
        '--single-branch',
        '--no-tags',
        '--config', 'core.symlinks=false', // symbolic links become plain text files (safety)
        url,
        dir,
      ],
      { env: GIT_ENV, timeout: timeoutS * 1000, maxBuffer: 10 * 1024 * 1024 },
    );
    const { stdout } = await execFileAsync('git', ['rev-parse', 'HEAD'], { cwd: dir, env: GIT_ENV });
    return { dir, commitSha: stdout.trim() };
  } catch (err) {
    await removeDir(dir);
    if (err.killed) {
      throw new AppError('CLONE_TIMEOUT', `Downloading took longer than ${timeoutS} seconds. The repository may be too large.`);
    }
    throw gitError(err);
  }
}

/** Deletes a temporary folder. Refuses to delete anything that is not one of our own temp folders. */
export async function removeDir(dir) {
  const resolved = path.resolve(dir);
  const isOurs = path.dirname(resolved) === path.resolve(os.tmpdir()) && path.basename(resolved).startsWith(TEMP_PREFIX);
  if (!isOurs) throw new Error(`Refusing to delete a folder that is not a temporary clone: ${resolved}`);
  await fs.rm(resolved, { recursive: true, force: true, maxRetries: 3 });
}
