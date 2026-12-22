import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { compareVersions } from '../src/version.js';
import { readZip } from '../src/unzip.js';

test('versions compare by number, not as text', () => {
  assert.equal(compareVersions('1.0.10', '1.0.9'), 1);
  assert.equal(compareVersions('1.2.0', '1.10.0'), -1);
  assert.equal(compareVersions('2.0.0', '2.0.0'), 0);
});

test('zip archives are read without unzip: stored, deflated, folders, permissions', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-zip-'));
  fs.mkdirSync(path.join(dir, 'app', 'src'), { recursive: true });
  const big = 'видео '.repeat(5000);
  fs.writeFileSync(path.join(dir, 'app', 'src', 'a.txt'), big);
  fs.writeFileSync(path.join(dir, 'app', 'run.sh'), '#!/bin/sh\n', { mode: 0o755 });
  const windows = process.platform === 'win32';
  // Windows has no zip, but its own tar writes zip archives.
  if (windows) execFileSync(path.join(process.env.SystemRoot, 'System32', 'tar.exe'), ['-a', '-cf', 'out.zip', 'app'], { cwd: dir });
  else execFileSync('zip', ['-qr', 'out.zip', 'app'], { cwd: dir });
  const entries = readZip(path.join(dir, 'out.zip'));
  assert.equal(entries.find((e) => e.name === 'app/src/a.txt').read().toString(), big);
  assert.ok(entries.find((e) => e.name === 'app/src/').dir);
  if (!windows) assert.equal(entries.find((e) => e.name === 'app/run.sh').mode & 0o111, 0o111); // no such permission there
  fs.writeFileSync(path.join(dir, 'bad.zip'), 'not a zip');
  assert.throws(() => readZip(path.join(dir, 'bad.zip')), /не zip/);
  fs.rmSync(dir, { recursive: true, force: true });
});
