// All calls from the website to the Node.js backend live here.

/** Returns { backend: 'ok'|'down', analyzer: 'ok'|'down'|'unknown' }. */
export async function getHealth() {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch {
    // If the backend itself is unreachable we cannot know the analyzer's state.
    return { backend: 'down', analyzer: 'unknown' };
  }
}
