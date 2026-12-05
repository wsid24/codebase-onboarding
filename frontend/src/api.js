// All calls from the website to the Node.js backend live here.
// In development, Vite forwards /api/... to the backend on port 4000.

export class ApiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function request(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw new ApiError('BACKEND_DOWN', 'The main server is not reachable. Start everything with "npm run dev".');
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    // No JSON error body on a 5xx means the dev proxy could not reach the backend.
    if (!body && res.status >= 500) {
      throw new ApiError('BACKEND_DOWN', 'The main server is not reachable. Start everything with "npm run dev".');
    }
    throw new ApiError(body?.error?.code ?? `HTTP_${res.status}`, body?.error?.message ?? `Request failed (HTTP ${res.status}).`);
  }
  return body;
}

/** Returns { backend: 'ok'|'down', analyzer: 'ok'|'down'|'unknown' }. */
export async function getHealth() {
  try {
    return await request('/api/health');
  } catch {
    return { backend: 'down', analyzer: 'unknown' };
  }
}

/** Starts an analysis; returns { job_id }. */
export function startAnalysis(repoUrl, excludeTests) {
  return request('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ repo_url: repoUrl, exclude_tests: excludeTests }),
  });
}

/** The job's state: VALIDATING, CLONING, ANALYSING, READY or ERROR. */
export const getJob = (jobId) => request(`/api/jobs/${encodeURIComponent(jobId)}`);

/** Saved analyses, newest first. */
export const listAnalyses = () => request('/api/analyses');

/** One full saved analysis. */
export const getAnalysis = (id) => request(`/api/analyses/${encodeURIComponent(id)}`);
