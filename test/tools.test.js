// Helpers of kie.ai: background and size of a photo, sound effects, captions from speech.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import zlib from 'node:zlib';
import { createMock, MOCK_KEY } from './mock888.js';
import { createKieMock, MOCK_KIE_KEY } from './mockKie.js';
import { wordsToSrt, timeCaptions } from '../public/reel.js';

const mock = createMock();
const kieMock = createKieMock();
let base;
let server;
let db;
let jobs;

before(async () => {
  const mockPort = await mock.listen();
  const kiePort = await kieMock.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    KIE_API_KEY: MOCK_KIE_KEY,
    KIE_API_BASE: `http://127.0.0.1:${kiePort}`,
    KIE_UPLOAD_BASE: `http://127.0.0.1:${kiePort}`,
    USD_UZS_RATE: '12000', // 1 credit = $0.005 = 60 сум
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-tools-')),
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com',
    ADMIN_PASSWORD: 'mypassword',
    CNY_UZS_RATE: '1700',
    CBU_URL: 'http://127.0.0.1:9',
    RATE_SOURCE: 'manual',
    POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  jobs = await import('../src/jobs.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mock.close();
  await kieMock.close();
});

let cookie = '';
async function call(method, url, body, headers = {}) {
  const isRaw = Buffer.isBuffer(body);
  const res = await fetch(base + url, {
    method,
    headers: { ...(body && !isRaw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: isRaw ? body : body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
}

async function finish(jobId) {
  for (let i = 0; i < 5; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(jobId);
    await jobs.pollTick();
    const row = db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId);
    if (['completed', 'failed'].includes(row.status)) break;
  }
  // Downloads run in the background.
  for (let i = 0; i < 20 && !db.prepare('SELECT local_file, status, kind FROM jobs WHERE id = ?').get(jobId).local_file; i++) {
    const r = db.prepare('SELECT status, kind FROM jobs WHERE id = ?').get(jobId);
    if (r.status !== 'completed' || r.kind !== 'video') break;
    await new Promise((r2) => setTimeout(r2, 25));
  }
  return db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId).status;
}

const lastCreate = () => JSON.parse(kieMock.calls.filter((c) => c.path === '/api/v1/jobs/createTask').at(-1).body.toString());
const upload = async (bytes, type) => (await call('POST', '/api/uploads', bytes, { 'Content-Type': type })).data.ref;
/** A PNG head with any size: only the size is read here. */
const png = (w, h, bytes = 0) => {
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, 'latin1');
    data.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('teXt', Buffer.alloc(bytes)), chunk('IEND', Buffer.alloc(0))]);
};
const jobOf = async (id) => (await call('GET', `/api/jobs?ids=${id}`)).data.jobs[0];

test('photo: what can be done and the price by the size of the result', async () => {
  assert.equal((await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' })).status, 200);
  const o = (await call('GET', `/api/photo-tools?ref=${await upload(png(1024, 1024), 'image/png')}`)).data;
  assert.deepEqual([o.w, o.h, o.bg.credits, o.bg.shrink], [1024, 1024, 1, false]);
  assert.deepEqual(o.upscale.map((x) => [x.factor, x.w, x.credits]), [[2, 2048, 1.5], [4, 4096, 4]]);
  // 2K at 16:9 doubled is a little over kie.ai's 4K step: the page must show the real, higher price.
  const wide = (await call('GET', `/api/photo-tools?ref=${await upload(png(2752, 1536), 'image/png')}`)).data;
  assert.deepEqual(wide.upscale.map((x) => [x.factor, x.credits]), [[2, 12]]);
  assert.equal((await call('GET', `/api/photo-tools?ref=${await upload(png(200, 900), 'image/png')}`)).data.bg, null);
});

test('photo: background removed, enlarged; the result is a picture of the library', async () => {
  const ref = await upload(png(1000, 800), 'image/png');
  const bg = await call('POST', '/api/photo-tools', { ref, tool: 'bg' });
  assert.equal(bg.status, 200, JSON.stringify(bg.data));
  assert.equal(lastCreate().model, 'recraft/remove-background');
  assert.match(lastCreate().input.image, /^https/);
  assert.equal(await finish(bg.data.job.id), 'completed');
  assert.ok((await jobOf(bg.data.job.id)).assetId);
  const up = await call('POST', '/api/photo-tools', { ref, tool: 'upscale', factor: 4 });
  assert.equal(lastCreate().input.upscale_factor, '4');
  assert.equal(up.data.job.costCredits, 4);
  assert.equal(await finish(up.data.job.id), 'completed');
  assert.equal((await call('POST', '/api/photo-tools', { ref, tool: 'upscale', factor: 8 })).data.error, 'BAD_SIZE');
  assert.equal((await call('POST', '/api/photo-tools', { ref, tool: 'toString' })).data.error, 'BAD_TOOL');
});

test('photo: a file too heavy for the service goes as a smaller copy', async () => {
  const ref = await upload(png(3000, 3000, 6 * 1024 ** 2), 'image/png');
  assert.equal((await call('GET', `/api/photo-tools?ref=${ref}`)).data.bg.shrink, true);
  assert.equal((await call('POST', '/api/photo-tools', { ref, tool: 'bg' })).data.error, 'REF_TOO_BIG');
  const r = await call('POST', '/api/photo-tools', { ref, tool: 'bg', image: `data:image/png;base64,${png(2000, 2000).toString('base64')}` });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.match(kieMock.uploads.at(-1).name, /-small\.png$/);
});

test('a sound effect: one file in the library, not taken for speech', async () => {
  const r = await call('POST', '/api/sounds', { prompt: 'Щелчок фотокамеры' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(lastCreate(), { model: 'ai-music-api/sounds', input: { prompt: 'Щелчок фотокамеры', model: 'V6_1' } });
  assert.equal(await finish(r.data.job.id), 'completed');
  const { assetId } = await jobOf(r.data.job.id);
  assert.equal((await call('GET', '/api/assets')).data.assets.find((a) => a.id === assetId).said, undefined);
  assert.equal((await call('POST', '/api/sounds', { prompt: '' })).data.error, 'PROMPT_REQUIRED');
});

const FF = process.env.FFMPEG_PATH || 'ffmpeg';
const opt = { skip: spawnSync(FF, ['-version']).status === 0 ? false : 'no ffmpeg here' };
test('speech of the reel becomes captions with their times', opt, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-speech-'));
  const file = path.join(dir, 'a.wav');
  execFileSync(FF, ['-v', 'error', '-f', 'lavfi', '-i', 'sine=440:d=4', '-y', file]);
  const ref = await upload(fs.readFileSync(file), 'audio/wav');
  fs.rmSync(dir, { recursive: true, force: true });
  const r = await call('POST', '/api/transcripts', { parts: [{ ref, from: 1, to: 3, at: 0 }, { ref, from: 0, to: 4, at: 2 }] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.costCredits, 0.03); // 6 seconds
  assert.equal(lastCreate().input.timestamps, true);
  assert.equal(await finish(r.data.job.id), 'completed');
  const { words } = (await jobOf(r.data.job.id)).params;
  const caps = timeCaptions(wordsToSrt(words), 10);
  assert.deepEqual(caps.map((c) => [c.text, c.from]), [['Привет, друзья.', 0.3], ['Это Самарканд', 2.4]]);
  assert.equal((await call('POST', '/api/transcripts', { parts: [] })).data.error, 'BAD_REEL');
});

test('recognised words: a new caption after a pause, a full stop or a long line', () => {
  const words = Array.from({ length: 14 }, (_, i) => [`словечко${i}`, i * 0.4, i * 0.4 + 0.38]);
  const caps = timeCaptions(wordsToSrt(words), 60);
  assert.ok(caps.length > 2 && caps.every((c) => c.text.length <= 42));
  assert.equal(caps.map((c) => c.text).join(' '), words.map((w) => w[0]).join(' '));
  caps.slice(1).forEach((c, i) => assert.ok(c.from >= caps[i].to - 1e-6));
  assert.equal(wordsToSrt([]), '');
});
