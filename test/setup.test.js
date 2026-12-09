// Installed copy (install-windows.bat / install.sh): no ADMIN_LOGIN in .env,
// the owner creates the account in the browser on first run.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let base;
let server;

before(async () => {
  for (const k of ['ADMIN_LOGIN', 'ADMIN_PASSWORD', 'API_KEY', 'KIE_API_KEY', 'BRIOI_API_KEY']) delete process.env[k];
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: 'http://127.0.0.1:9',
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-setup-')),
    PORT: '0',
    HOST: '127.0.0.1',
    POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server?.close());

async function call(method, url, body, cookie) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json().catch(() => null), cookie: res.headers.get('set-cookie')?.split(';')[0] };
}

test('health check names the app', async () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.deepEqual((await call('GET', '/api/health')).data, { app: 'videotool', version: pkg.version });
});

test('first run: create the owner account, then setup is closed', async () => {
  assert.equal((await call('GET', '/api/config')).data.needsSetup, true);

  const weak = await call('POST', '/api/setup', { login: 'owner@test.uz', password: '123' });
  assert.equal(weak.status, 400);
  assert.equal(weak.data.error, 'WEAK_PASSWORD');

  const ok = await call('POST', '/api/setup', { login: 'Owner@Test.uz', password: 'secret1' });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.isAdmin, true);
  assert.ok(ok.cookie, 'signed in right away');
  const me = await call('GET', '/api/me', null, ok.cookie);
  assert.equal(me.status, 200);

  const cfg = await call('GET', '/api/config');
  assert.equal(cfg.data.needsSetup, undefined);
  assert.equal(cfg.data.apiConfigured, false);

  const again = await call('POST', '/api/setup', { login: 'intruder@test.uz', password: 'secret2' });
  assert.equal(again.status, 409);
  assert.equal(again.data.error, 'ALREADY_SET_UP');

  const login = await call('POST', '/api/auth/login', { login: 'owner@test.uz', password: 'secret1' });
  assert.equal(login.status, 200);
  assert.equal(login.data.user.isAdmin, true);
});
