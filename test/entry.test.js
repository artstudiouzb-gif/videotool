// Hostinger starts the app through a wrapper that require()s src/main.js.
// A top-level await anywhere in the startup graph makes that fail (site shows 503).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const main = fileURLToPath(new URL('../src/main.js', import.meta.url));

test('src/main.js starts when loaded with require() (managed hosts)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'vt-entry-'));
  const child = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', '-e', `require(${JSON.stringify(main)})`], {
    cwd: dir,
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DATA_DIR: dir, API_KEY: '', API_BASE: 'http://127.0.0.1:9',
      PERSONAL_MODE: 'true', ADMIN_LOGIN: 'a@b.uz', ADMIN_PASSWORD: 'admin12345', RATE_SOURCE: 'manual', OPEN_BROWSER: 'false' },
  });
  let out = '';
  child.stdout.on('data', (b) => { out += b; });
  child.stderr.on('data', (b) => { out += b; });
  try {
    const ok = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(false), 15000);
      const check = () => { if (/listening on/.test(out)) { clearTimeout(timer); resolve(true); } };
      child.stdout.on('data', check);
      child.on('exit', () => { clearTimeout(timer); resolve(/listening on/.test(out)); });
    });
    assert.ok(ok, `server did not start:\n${out}`);
    assert.doesNotMatch(out, /ERR_REQUIRE_ASYNC_MODULE/);
  } finally {
    // Windows keeps the folder busy until the program is really gone.
    if (child.exitCode === null && child.signalCode === null) {
      const gone = new Promise((resolve) => { child.once('exit', resolve); });
      child.kill();
      await gone;
    }
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
