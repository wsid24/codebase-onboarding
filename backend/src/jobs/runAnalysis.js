// Runs one analysis from start to finish and updates the job's state at every step:
//   VALIDATING  check the link, ask GitHub about the repository and its latest commit
//   CLONING     download it into a temporary folder and choose the code files
//   ANALYSING   send the file list to the Python analyzer
//   READY       the result is saved in backend/cache/<id>.json
// If this exact version was analysed before, the saved result is reused (no download).
// The temporary folder is always deleted at the end (report FR2.4).
import { AppError } from '../errors.js';
import { parseGitHubUrl, checkRepository } from '../ingestion/validator.js';
import { cloneRepo, getRemoteHead, removeDir } from '../ingestion/cloner.js';
import { scanRepository } from '../ingestion/fileFilter.js';
import { requestAnalysis } from '../services/analyzerClient.js';
import { analysisId } from './resultCache.js';

// The real implementations of each step. Tests replace them with fakes.
export const defaultSteps = { checkRepository, getRemoteHead, cloneRepo, scanRepository, removeDir, requestAnalysis };

export async function runAnalysis(job, { store, cache, steps = defaultSteps }) {
  const setState = (state, message) => store.update(job.id, { state, message });
  const excludeTests = job.exclude_tests;
  const startedAt = Date.now();
  let dir = null;

  try {
    // 1. VALIDATING
    setState('VALIDATING', 'Checking the repository link');
    const parsed = parseGitHubUrl(job.repo_url);
    let info;
    let headSha;
    try {
      info = await steps.checkRepository(parsed);
      headSha = await steps.getRemoteHead(info.url);
    } catch (err) {
      // No internet: show the last saved analysis of this repository, if we have one.
      const saved = err.code === 'NETWORK_ERROR' ? await cache.findLatest(parsed.owner, parsed.repo, excludeTests) : null;
      if (!saved) throw err;
      store.update(job.id, {
        state: 'READY',
        message: 'Loaded a saved analysis',
        analysis_id: saved.id,
        from_cache: true,
        notice: `GitHub could not be reached, so the saved analysis from ${saved.created_at.slice(0, 10)} is shown.`,
      });
      return;
    }

    const savedId = analysisId({ owner: info.owner, repo: info.repo, commitSha: headSha, excludeTests });
    if (await cache.has(savedId)) {
      store.update(job.id, { state: 'READY', message: 'Loaded the saved analysis of this version', analysis_id: savedId, from_cache: true });
      return;
    }

    // 2. CLONING
    setState('CLONING', 'Downloading the repository');
    const cloneStarted = Date.now();
    const clone = await steps.cloneRepo(info.url);
    dir = clone.dir;
    const cloneMs = Date.now() - cloneStarted;

    setState('CLONING', 'Choosing the code files');
    const { files, stats } = await steps.scanRepository(dir, { excludeTests });

    // 3. ANALYSING
    setState('ANALYSING', `Reading ${files.length} code files and building the dependency graph`);
    const analysisStarted = Date.now();
    const analysis = await steps.requestAnalysis({ repoPath: dir, files, options: { complexity_mode: 'max' } });

    // 4. READY
    const result = {
      id: analysisId({ owner: info.owner, repo: info.repo, commitSha: clone.commitSha, excludeTests }),
      repo: {
        owner: info.owner,
        name: info.repo,
        url: info.url,
        commit_sha: clone.commitSha,
        default_branch: info.defaultBranch,
        description: info.description,
        stars: info.stars,
      },
      created_at: new Date().toISOString(),
      options: { exclude_tests: excludeTests },
      timings: { clone_ms: cloneMs, analysis_ms: Date.now() - analysisStarted, total_ms: Date.now() - startedAt },
      ingestion: {
        total_files: stats.totalFiles,
        supported_files: stats.supportedFiles,
        by_language: stats.byLanguage,
        test_files: stats.testFiles,
        skipped: stats.skipped,
        skipped_dirs: stats.skippedDirs,
        other_extensions: stats.otherExtensions,
      },
      ...analysis,
    };
    await cache.save(result);
    store.update(job.id, { state: 'READY', message: 'Analysis complete', analysis_id: result.id });
  } catch (err) {
    const known = err instanceof AppError;
    if (!known) console.error('Unexpected error during analysis:', err);
    const error = known
      ? { code: err.code, message: err.message }
      : { code: 'INTERNAL_ERROR', message: 'Something went wrong on the server. Please try again.' };
    store.update(job.id, { state: 'ERROR', message: error.message, error });
  } finally {
    if (dir) await steps.removeDir(dir).catch((err) => console.error('Could not delete the temporary folder:', err));
  }
}
