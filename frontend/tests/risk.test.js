// Same cases as analyzer/tests/test_metrics_and_risk.py, so the browser and Python agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minMax, normalizeWeights, scoreFiles } from '../src/lib/risk.js';

const rows = () => [
  { path: 'a.py', complexity_max: 10, complexity_sum: 10, fan_in: 5, fan_out: 2, betweenness: 0.5 },
  { path: 'b.py', complexity_max: 2, complexity_sum: 40, fan_in: 0, fan_out: 0, betweenness: 0.0 },
  { path: 'c.py', complexity_max: 6, complexity_sum: 12, fan_in: 1, fan_out: 4, betweenness: 0.1 },
];

test('min-max scaling', () => {
  assert.deepEqual(minMax([2, 4, 6]), [0, 0.5, 1]);
  assert.deepEqual(minMax([5, 5, 5]), [0, 0, 0]);
  assert.deepEqual(minMax([]), []);
});

test('weights are cleaned and scaled', () => {
  assert.deepEqual(normalizeWeights({ complexity: 2, fan_in: 1, fan_out: 1, betweenness: 0 }), {
    complexity: 0.5, fan_in: 0.25, fan_out: 0.25, betweenness: 0,
  });
  assert.deepEqual(normalizeWeights({ complexity: -3, fan_in: 1 }), { complexity: 0, fan_in: 1, fan_out: 0, betweenness: 0 });
  assert.deepEqual(normalizeWeights({}), { complexity: 0.25, fan_in: 0.25, fan_out: 0.25, betweenness: 0.25 });
});

test('risk score follows Eq. 5.2 (same numbers as the Python test)', () => {
  const scores = scoreFiles(rows(), { complexity: 1, fan_in: 1, fan_out: 1, betweenness: 1 }, 'max');
  assert.equal(scores.get('a.py').risk_score, 0.875);
  assert.equal(scores.get('b.py').risk_score, 0);
  assert.equal(scores.get('c.py').risk_score, 0.475);
  assert.deepEqual(['a.py', 'b.py', 'c.py'].map((p) => scores.get(p).risk_rank), [1, 3, 2]);
  assert.deepEqual(scores.get('c.py').normalized, { complexity: 0.5, fan_in: 0.2, fan_out: 1, betweenness: 0.2 });
});

test('complexity mode and weights change the ranking', () => {
  const scores = scoreFiles(rows(), { complexity: 1, fan_in: 0, fan_out: 0, betweenness: 0 }, 'sum');
  assert.deepEqual([...scores.keys()], ['b.py', 'c.py', 'a.py']);
});
