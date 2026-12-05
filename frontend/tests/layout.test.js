// The map's starting view: show everything if it is readable, else zoom in on the hub file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_START_ZOOM, NODE_HEIGHT, NODE_WIDTH, READABLE_ZOOM, startView } from '../src/lib/layout.js';

const canvas = { width: 800, height: 660 };

test('a small map is shown whole, centred, and not blown up', () => {
  const positions = { 'a.py': { x: 0, y: 0 }, 'b.py': { x: 200, y: 0 } };
  const view = startView(positions, [{ source: 'a.py', target: 'b.py' }], canvas);
  assert.equal(view.zoom, MAX_START_ZOOM);
  assert.equal(view.x, (200 + NODE_WIDTH) / 2);
  assert.equal(view.y, NODE_HEIGHT / 2);
});

test('a wide map zooms in on the file with the most links', () => {
  // 20 files in one row, about 2700 units wide: fitting it all would need zoom ~0.26.
  const positions = {};
  for (let i = 0; i < 20; i += 1) positions[`f${i}.py`] = { x: i * 134, y: 100 };
  const edges = [
    { source: 'f3.py', target: 'f7.py' },
    { source: 'f5.py', target: 'f7.py' },
    { source: 'f7.py', target: 'f9.py' },
  ];
  const view = startView(positions, edges, canvas);
  assert.equal(view.zoom, READABLE_ZOOM);
  assert.equal(view.x, 7 * 134 + NODE_WIDTH / 2);
  assert.equal(view.y, 100 + NODE_HEIGHT / 2);
});
