// A browser test run checks only its own copy of the site. It starts its own server and never reuses one already
// listening, which could be serving another copy of the project. Each copy gets its own steady port, so two copies
// can run their checks at the same time, and neither touches `npm run serve` on 4173.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import config from '../playwright.config.ts';
import { testPort } from './support/test-port.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const SERVE_PORT = 4173;

test('browser tests start their own server and never reuse one', () => {
  const server = config.webServer;
  assert.ok(server && !Array.isArray(server), 'one site server');
  assert.strictEqual(server.reuseExistingServer, false, 'never reuses a running server');

  const port = testPort(ROOT);
  assert.strictEqual(server.env?.PORT, String(port), 'the server listens on this copy\'s port');
  assert.strictEqual(new URL(server.url!).port, String(port), 'the health check asks that port');
  assert.strictEqual(new URL(config.use!.baseURL!).port, String(port), 'the pages come from that port');
});

test('each checkout gets its own steady test port, never the serve port', () => {
  const copies = ['/home/a/gc-maze', '/home/a/gc-maze/.claude/worktrees/7-seed', '/work/other/gc-maze'];
  for (const copy of copies) {
    const port = testPort(copy);
    assert.strictEqual(testPort(copy), port, `${copy}: same port every run`);
    assert.strictEqual(testPort(copy + '/'), port, `${copy}: a trailing slash names the same copy`);
    assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535, `${copy}: ${port} is a usable port`);
    assert.notStrictEqual(port, SERVE_PORT, `${copy}: not the npm run serve port`);
  }
  assert.strictEqual(new Set(copies.map(testPort)).size, copies.length, 'different copies, different ports');
});
