import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';

test('GET /api/health reports the backend as ok', async () => {
  const server = createApp().listen(0);
  await once(server, 'listening');
  const { port } = server.address();
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.backend, 'ok');
    assert.ok(['ok', 'down'].includes(body.analyzer));
  } finally {
    server.close();
  }
});
