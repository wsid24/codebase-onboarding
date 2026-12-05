// Talks to the Python analyzer service over HTTP.
import { config } from '../config.js';

/** Returns 'ok' if the analyzer answers its health check within 2 seconds, otherwise 'down'. */
export async function getAnalyzerHealth() {
  try {
    const res = await fetch(`${config.analyzerUrl}/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok ? 'ok' : 'down';
  } catch {
    return 'down';
  }
}
