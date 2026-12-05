// Saves finished analyses as JSON files (backend/cache/<id>.json).
// A saved analysis loads instantly, and the demo still works without internet.
import fs from 'node:fs/promises';
import path from 'node:path';
import { config } from '../config.js';

// Ids only contain these characters, so an id can never point outside the cache folder.
const SAFE_ID = /^[A-Za-z0-9._-]+$/;

/** The id of one analysis: owner__repo__<first 7 characters of the commit>[__no-tests]. */
export function analysisId({ owner, repo, commitSha, excludeTests }) {
  return `${owner}__${repo}__${commitSha.slice(0, 7)}${excludeTests ? '__no-tests' : ''}`;
}

/** The short version of a saved analysis, shown in the "recent analyses" list. */
function summarise(result) {
  return {
    id: result.id,
    repo: result.repo,
    created_at: result.created_at,
    exclude_tests: result.options?.exclude_tests ?? false,
    files_analysed: result.stats?.files_analysed ?? 0,
    functions: result.stats?.functions ?? 0,
    by_language: result.ingestion?.by_language ?? {},
  };
}

export function createResultCache(dir) {
  function fileFor(id) {
    return typeof id === 'string' && SAFE_ID.test(id) ? path.join(dir, `${id}.json`) : null;
  }

  return {
    async save(result) {
      const file = fileFor(result.id);
      if (!file) throw new Error(`Unsafe analysis id: ${result.id}`);
      await fs.mkdir(dir, { recursive: true });
      // Write to a temporary file first, so a crash never leaves a half-written result.
      const temp = `${file}.${process.pid}.tmp`;
      await fs.writeFile(temp, JSON.stringify(result));
      await fs.rename(temp, file);
    },

    /** The full saved analysis, or null if there is none with this id. */
    async load(id) {
      const file = fileFor(id);
      if (!file) return null;
      try {
        return JSON.parse(await fs.readFile(file, 'utf8'));
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },

    async has(id) {
      const file = fileFor(id);
      if (!file) return false;
      return fs.access(file).then(() => true, () => false);
    },

    /** Short summaries of all saved analyses, newest first. */
    async list() {
      let names;
      try {
        names = await fs.readdir(dir);
      } catch (err) {
        if (err.code === 'ENOENT') return [];
        throw err;
      }
      const summaries = [];
      for (const name of names.filter((n) => n.endsWith('.json'))) {
        try {
          summaries.push(summarise(JSON.parse(await fs.readFile(path.join(dir, name), 'utf8'))));
        } catch {
          // Ignore files that are not valid analyses.
        }
      }
      return summaries.sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    },

    /** The newest saved analysis of a repository (used when GitHub cannot be reached). */
    async findLatest(owner, repo, excludeTests) {
      const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
      return (await this.list()).find(
        (s) => same(s.repo?.owner, owner) && same(s.repo?.name, repo) && s.exclude_tests === Boolean(excludeTests),
      ) ?? null;
    },
  };
}

export const resultCache = createResultCache(config.cacheDir);
