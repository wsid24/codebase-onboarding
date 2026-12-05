// The risk score (report Eq. 5.2), recomputed in the browser so the weight sliders work instantly.
// This mirrors analyzer/app/graph/risk.py, which stays the reference implementation:
//
//   risk(f) = w1·C'(f) + w2·I'(f) + w3·O'(f) + w4·B'(f)
//
// C = complexity, I = fan-in, O = fan-out, B = betweenness. A prime (') means min-max scaling
// to 0..1 across the repository. The weights are non-negative and scaled to add up to 1.

export const METRICS = ['complexity', 'fan_in', 'fan_out', 'betweenness'];
export const DEFAULT_WEIGHTS = { complexity: 0.25, fan_in: 0.25, fan_out: 0.25, betweenness: 0.25 };
export const COMPLEXITY_FIELD = { max: 'complexity_max', sum: 'complexity_sum' };

const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;

/** Scales values to 0..1. If all values are equal they carry no information, so all become 0. */
export function minMax(values) {
  if (values.length === 0) return [];
  const low = Math.min(...values);
  const high = Math.max(...values);
  if (high === low) return values.map(() => 0);
  return values.map((v) => (v - low) / (high - low));
}

/** Negative weights become 0; the rest are scaled to add up to 1. All zero -> default weights. */
export function normalizeWeights(weights) {
  const clean = Object.fromEntries(METRICS.map((m) => [m, Math.max(0, Number(weights?.[m]) || 0)]));
  const total = METRICS.reduce((sum, m) => sum + clean[m], 0);
  if (total === 0) return { ...DEFAULT_WEIGHTS };
  return Object.fromEntries(METRICS.map((m) => [m, round(clean[m] / total, 6)]));
}

/**
 * Scores every file. Returns a Map: path -> { normalized, risk_score, risk_rank }.
 * Each file needs: path, complexity_max, complexity_sum, fan_in, fan_out, betweenness.
 */
export function scoreFiles(files, weights, complexityMode = 'max') {
  const w = normalizeWeights(weights);
  const field = COMPLEXITY_FIELD[complexityMode] ?? COMPLEXITY_FIELD.max;
  const raw = {
    complexity: files.map((f) => f[field]),
    fan_in: files.map((f) => f.fan_in),
    fan_out: files.map((f) => f.fan_out),
    betweenness: files.map((f) => f.betweenness),
  };
  const normalized = Object.fromEntries(METRICS.map((m) => [m, minMax(raw[m])]));

  const rows = files.map((file, i) => ({
    path: file.path,
    normalized: Object.fromEntries(METRICS.map((m) => [m, round(normalized[m][i], 4)])),
    risk_score: round(METRICS.reduce((sum, m) => sum + w[m] * normalized[m][i], 0), 4),
  }));

  // Highest score first; ties are broken by path, exactly like the Python version.
  rows.sort((a, b) => b.risk_score - a.risk_score || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  rows.forEach((row, i) => {
    row.risk_rank = i + 1;
  });
  return new Map(rows.map((row) => [row.path, row]));
}
