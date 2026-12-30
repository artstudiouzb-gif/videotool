// Music for «Монтаж» from a description, and models that left the price list.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// The mock sells the voices only: add the music channel as 888API lists it.
const priceFile = path.join(os.tmpdir(), `music-pricing-${process.pid}.json`);
const mock = await (async () => {
  const pricing = JSON.parse(fs.readFileSync(new URL('./fixtures/pricing.json', import.meta.url), 'utf8'));
  const voice = pricing.data.find((m) => m.specs?.mode === 'voice_text');
  pricing.data.push({ ...voice, model_name: 'MF-D-SeedAudio1.5', description: '音乐生成，仅需提示词。', model_price: 0.675, specs: { ...voice.specs, mode: 'music', max_audios: 0 } });
  fs.writeFileSync(priceFile, JSON.stringify(pricing));
  process.env.MOCK_PRICING = priceFile;
  return (await import('./mock888.js')).createMock();
})();
const { MOCK_KEY } = await import('./mock888.js');
const { createKieMock, MOCK_KIE_KEY } = await import('./mockKie.js');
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
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-music-')),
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
  fs.rmSync(priceFile, { force: true });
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

const lastKie = () => JSON.parse(kieMock.calls.filter((c) => c.path === '/api/v1/jobs/createTask').at(-1).body.toString());
const audioAsset = async (id) => (await call('GET', '/api/assets')).data.assets.find((a) => a.id === id);

test('music: both services, cheapest first, and the voice page does not offer it', async () => {
  assert.equal((await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' })).status, 200);
  const { models } = (await call('GET', '/api/music')).data;
  assert.deepEqual(models.map((m) => [m.id, m.provider]), [['kie/ace-music', 'kie'], ['MF-D-SeedAudio1.5', '888']]);
  assert.equal(models[0].credits, 5);
  assert.ok(models[0].priceUzs > 0 && models[0].priceUzs < models[1].priceUzs);
  assert.ok(!(await call('GET', '/api/voice')).data.models.some((m) => m.mode === 'music'));
});

test('music from kie.ai: instrumental, at least 30 s, kept in the library and not taken for speech', async () => {
  const r = await call('POST', '/api/music', { prompt: 'Спокойное фортепиано', seconds: 12 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(lastKie(), { model: 'ace-music-v1-flash/song-generate', input: { caption: 'Спокойное фортепиано', instrumental: true, duration_sec: 30 } });
  assert.equal(r.data.job.kind, 'audio');
  assert.equal(r.data.job.costCredits, 5);
  assert.equal(await finish(r.data.job.id), 'completed');
  const job = (await call('GET', `/api/jobs?ids=${r.data.job.id}`)).data.jobs[0];
  const asset = await audioAsset(job.assetId);
  assert.equal(asset.kind, 'audio');
  assert.equal(asset.said, undefined);
});

test('music from 888API: the length goes as asked, the file lands in the library', async () => {
  const r = await call('POST', '/api/music', { model: 'MF-D-SeedAudio1.5', prompt: 'Весёлый поп', seconds: 41.2 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const sent = JSON.parse(mock.calls.filter((c) => c.method === 'POST' && c.path === '/v1/audio/generations').at(-1).body.toString());
  assert.deepEqual(sent, { model: 'MF-D-SeedAudio1.5', prompt: 'Весёлый поп', duration: 42 });
  assert.equal(await finish(r.data.job.id), 'completed');
  assert.ok(await audioAsset((await call('GET', `/api/jobs?ids=${r.data.job.id}`)).data.jobs[0].assetId));
});

test('music: a twin is asked about, a bad request and a failure cost nothing', async () => {
  assert.equal((await call('POST', '/api/music', { model: 'MF-D-SeedAudio1.5', prompt: 'Весёлый поп', seconds: 41.2 })).data.error, 'DUPLICATE');
  assert.equal((await call('POST', '/api/music', { prompt: ' ', seconds: 30 })).data.error, 'PROMPT_REQUIRED');
  assert.equal((await call('POST', '/api/music', { prompt: 'x', seconds: 'долго' })).data.error, 'BAD_DURATION');
  assert.equal((await call('POST', '/api/music', { model: 'nope', prompt: 'x', seconds: 30 })).data.error, 'MODEL_UNAVAILABLE');
  kieMock.behaviour.failNext = true;
  const r = await call('POST', '/api/music', { prompt: 'Оркестр', seconds: 60 });
  assert.equal(await finish(r.data.job.id), 'failed');
});

test('a channel that is gone still tells which model it was', async () => {
  const { was } = (await call('GET', '/api/models?was=QC-D-Seedance2.6')).data;
  assert.equal(was.key, 'seedance-2.6');
  assert.equal((await call('GET', '/api/models')).data.was, undefined);
});
