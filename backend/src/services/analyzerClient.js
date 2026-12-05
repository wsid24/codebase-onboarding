// Talks to the Python analyzer service over HTTP.
import { config } from '../config.js';
import { AppError } from '../errors.js';

/** Returns 'ok' if the analyzer answers its health check within 2 seconds, otherwise 'down'. */
export async function getAnalyzerHealth() {
  try {
    const res = await fetch(`${config.analyzerUrl}/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok ? 'ok' : 'down';
  } catch {
    return 'down';
  }
}

/**
 * Asks the Python analyzer to analyse a downloaded repository.
 * `files` is the list chosen by the file filter: [{ path, language, isTest }].
 * Returns the analyzer's JSON: { files, edges, cycles, external_deps, skipped_files, risk_config, stats }.
 */
export async function requestAnalysis({ repoPath, files, options = {} }) {
  const body = {
    repo_path: repoPath,
    files: files.map(({ path, language, isTest }) => ({ path, language, isTest: Boolean(isTest) })),
    options,
  };

  let res;
  try {
    res = await fetch(`${config.analyzerUrl}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(config.analyzerTimeoutS * 1000),
    });
  } catch (err) {
    if (err.name === 'TimeoutError') {
      throw new AppError('ANALYSIS_FAILED', `The analysis took longer than ${config.analyzerTimeoutS} seconds.`);
    }
    throw new AppError('ANALYZER_UNAVAILABLE', 'The analysis service (Python) is not running. Start everything with "npm run dev".');
  }

  if (!res.ok) {
    console.error(`Analyzer error ${res.status}:`, await res.text().catch(() => ''));
    throw new AppError('ANALYSIS_FAILED', `The analysis service reported an error (HTTP ${res.status}).`);
  }
  return res.json();
}
