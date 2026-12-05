// Small helpers for numbers, labels and links used across the dashboard.
// (Colours for light and dark mode are in theme.js.)

/** Risk 0..1 as a whole number out of 100. */
export const riskPoints = (score) => Math.round(score * 100);

export const formatNumber = (n) => (n ?? 0).toLocaleString('en-US');

export function fileName(path) {
  return path.split('/').pop();
}

/** Short labels for the map: the file name, plus its folder when two files share a name. */
export function makeLabeler(paths) {
  const counts = {};
  for (const p of paths) counts[fileName(p)] = (counts[fileName(p)] ?? 0) + 1;
  return (path) => (counts[fileName(path)] > 1 ? path.split('/').slice(-2).join('/') : fileName(path));
}

/** Link to a file (and optionally a line range) on GitHub, at the analysed commit. */
export function githubUrl(repo, path, start, end) {
  const base = `${repo.url}/blob/${repo.commit_sha}/${path}`;
  if (!start) return base;
  return end && end !== start ? `${base}#L${start}-L${end}` : `${base}#L${start}`;
}

/** Complexity levels used by the radon tool (A = simple ... F = very complex). */
export const COMPLEXITY_GRADES = [
  { grade: 'A', label: '1-5', max: 5 },
  { grade: 'B', label: '6-10', max: 10 },
  { grade: 'C', label: '11-20', max: 20 },
  { grade: 'D', label: '21-30', max: 30 },
  { grade: 'E', label: '31-40', max: 40 },
  { grade: 'F', label: '41+', max: Infinity },
];

export function formatDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
