// Small helpers for colours, labels and links used across the dashboard.

// Risk colour scale: one hue (red), light = low risk, dark = high risk.
// One hue that only changes lightness stays readable for colour-blind viewers
// (unlike a green-to-red scale). Text colour is chosen for contrast on each step.
export const RISK_STEPS = [
  { min: 0, max: 20, fill: '#ffe3e3', text: '#191919' },
  { min: 20, max: 40, fill: '#ffa8a8', text: '#191919' },
  { min: 40, max: 60, fill: '#ff6b6b', text: '#191919' },
  { min: 60, max: 80, fill: '#e03131', text: '#ffffff' },
  { min: 80, max: 100, fill: '#a61e1e', text: '#ffffff' },
];

/** Colour step for a risk score between 0 and 1. */
export function riskStep(score) {
  const points = score * 100;
  return RISK_STEPS.find((s) => points < s.max) ?? RISK_STEPS[RISK_STEPS.length - 1];
}

// Highlight colours when a file is selected (categorical slots 1 and 2).
export const USES_COLOR = '#257de0'; // files the selected file imports
export const USED_BY_COLOR = '#f47230'; // files that import the selected file
export const CHART_COLOR = '#257de0'; // single-series charts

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
