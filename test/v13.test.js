// 1.3: the whole archive, covers, database copies, the same model at another service, compression.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import zlib from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { createMock, MOCK_KEY, PNG_BYTES } from './mock888.js';
import { createBrioiMock, MOCK_BRIOI_KEY } from './mockBrioi.js';

const mock = createMock();
const bm = createBrioiMock();
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-v13-'));
let base, server, db, backup, channels, pricing, uid;

before(async () => {
  const p1 = await mock.listen();
  const p2 = await bm.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true', API_BASE: `http://127.0.0.1:${p1}`, API_KEY: MOCK_KEY,
    BRIOI_API_KEY: MOCK_BRIOI_KEY, BRIOI_API_BASE: `http://127.0.0.1:${p2}`,
    DATA_DIR: dataDir, PORT: '0', HOST: '127.0.0.1', ADMIN_LOGIN: 'me@example.com', ADMIN_PASSWORD: 'mypassword',
    CNY_UZS_RATE: '1700', CBU_URL: 'http://127.0.0.1:9', RATE_SOURCE: 'manual', POLL_INTERVAL_MS: '3600000', LOW_DISK_GB: '0',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  backup = await import('../src/backup.js');
  channels = await import('../src/channels.js');
  pricing = await import('../src/pricing.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
  uid = db.prepare('SELECT id FROM users').get().id;
});
after(async () => { server?.close(); await mock.close(); await bm.close(); });

let cookie = '';
async function call(method, url, body, headers = {}) {
  const raw = Buffer.isBuffer(body);
  const res = await fetch(base + url, {
    method, headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), Cookie: cookie, ...headers },
    body: raw ? body : body && JSON.stringify(body),
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const buf = Buffer.from(await res.arrayBuffer());
  let data = buf;
  try { data = JSON.parse(buf); } catch { /* bytes */ }
  return { status: res.status, data, headers: res.headers };
}
let n = 0;
function addJob(over = {}) {
  const row = {
    id: `job-${String(++n).padStart(4, '0')}`, user_id: uid, model: 'm', prompt: 'p', params: '{}', status: 'completed', cost_uzs: 0, cost_cny: 0,
    rate: 1700, provider: '888', created_at: 1000 + Math.floor(n / 10), updated_at: 1000, ...over,
  };
  const cols = Object.keys(row);
  db.prepare(`INSERT INTO jobs(${cols.join(',')}) VALUES(${cols.map(() => '?')})`).run(...Object.values(row));
  return row.id;
}

test('the archive shows every video once, even those made in the same second', async () => {
  const old = addJob({ status: 'queued', prompt: 'САМАРКАНД ночью' });
  for (let i = 0; i < 134; i++) addJob({ status: i % 5 ? 'completed' : 'failed' });
  const seen = [];
  let cursor = '';
  do {
    const { data } = await call('GET', `/api/jobs?limit=24${cursor && `&cursor=${cursor}`}`);
    if (!cursor) assert.deepEqual(data.counts, { all: 135, done: 107, active: 1, failed: 27 });
    else assert.equal(data.counts, undefined);
    seen.push(...data.jobs.map((j) => j.id));
    cursor = data.nextCursor;
  } while (cursor);
  assert.equal(seen.length, 135);
  assert.equal(new Set(seen).size, 135);

  let r = (await call('GET', `/api/jobs?q=${encodeURIComponent('самарканд')}`)).data;
  assert.deepEqual(r.jobs.map((j) => j.id), [old]);
  assert.equal(r.counts.all, 1);
  r = (await call('GET', `/api/jobs?q=${encodeURIComponent("%' OR 1=1")}`)).data;
  assert.equal(r.jobs.length, 0);
  r = (await call('GET', '/api/jobs?filter=failed&limit=100')).data;
  assert.equal(r.jobs.length, 27);
  // The studio follows an unfinished video however old it is.
  r = (await call('GET', '/api/jobs?limit=60&active=1')).data;
  assert.equal(r.jobs.length, 61);
  assert.equal(r.jobs.at(-1).id, old);
});

test('a cover: only a picture, only for the owner, gone with the video', async () => {
  const id = addJob();
  assert.equal((await call('GET', `/api/jobs/${id}/poster`)).status, 404);
  assert.equal((await call('PUT', `/api/jobs/${id}/poster`, Buffer.from('<svg onload=alert(1)>'))).status, 415);
  assert.equal((await call('PUT', `/api/jobs/${id}/poster`, PNG_BYTES)).status, 200);
  const r = await call('GET', `/api/jobs/${id}/poster`);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.deepEqual(r.data, PNG_BYTES);
  assert.equal((await call('GET', `/api/jobs/${id}`)).data.job.hasPoster, true);
  const mine = cookie;
  cookie = '';
  assert.equal((await call('GET', `/api/jobs/${id}/poster`)).status, 401);
  cookie = mine;
  await call('DELETE', `/api/jobs/${id}`);
  assert.deepEqual(fs.readdirSync(path.join(dataDir, 'posters')), []);
  assert.equal((await call('PUT', `/api/jobs/${addJob({ status: 'queued' })}/poster`, PNG_BYTES)).status, 409);
});

test('database copies: one a day, seven kept, whole; the download is for admins', async () => {
  assert.equal(backup.listBackups().length, 1, 'made at start');
  for (let d = 1; d <= 9; d++) { backup.backupTick(`2020-01-0${d}`); backup.backupTick(`2020-01-0${d}`); }
  const list = backup.listBackups();
  assert.equal(list.length, 7);
  assert.equal(list.at(-1).day, '2020-01-04');
  const r = await call('GET', '/api/admin/backup');
  assert.match(r.headers.get('content-disposition'), /artstudio-\d{4}-\d\d-\d\d\.db/);
  const file = path.join(dataDir, 'check.db');
  fs.writeFileSync(file, r.data);
  const copy = new DatabaseSync(file);
  assert.equal(copy.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  assert.equal(copy.prepare('SELECT COUNT(*) AS c FROM jobs').get().c, db.prepare('SELECT COUNT(*) AS c FROM jobs').get().c);
  copy.close();
  await new Promise((f) => setTimeout(f, 50));
  assert.ok(!fs.readdirSync(path.join(dataDir, 'backups')).some((f) => /export|part/.test(f)), 'nothing left behind');
  assert.equal((await call('GET', '/api/admin/storage')).data.backups.length, 7);
  const mine = cookie;
  cookie = '';
  assert.equal((await call('GET', '/api/admin/backup')).status, 401);
  assert.equal((await call('GET', '/api/config')).data.storage, undefined);
  cookie = mine;
});

test('a copy that fails is reported and older ones stay', async () => {
  const dir = path.join(dataDir, 'backups');
  fs.renameSync(dir, `${dir}-x`);
  fs.writeFileSync(dir, 'not a folder');
  backup.backupTick('2030-01-01');
  assert.ok((await call('GET', '/api/config')).data.storage.backupError);
  fs.rmSync(dir);
  fs.renameSync(`${dir}-x`, dir);
  backup.backupTick('2030-01-01');
  assert.equal((await call('GET', '/api/config')).data.storage, undefined);
  assert.equal(backup.listBackups()[0].day, '2030-01-01');
});

test('the same model at different services', () => {
  const k = (provider, id, name = id) => channels.crossKey({ provider, id, name });
  assert.equal(k('888', 'seedance2.5-720p-mix'), k('brioi', 'brioi/seedance-2-5', 'Seedance 2.5'));
  assert.notEqual(k('brioi', 'a', 'Seedance 2.5 Flash'), k('brioi', 'a', 'Seedance 2.5'));
  assert.notEqual(k('brioi', 'a', 'Wan 3.0 Prime'), k('brioi', 'a', 'Wan 3.0'));
  assert.notEqual(k('brioi', 'a', 'MiniMax H3 Max'), k('brioi', 'a', 'MiniMax H3'));
  assert.equal(k('888', 'minimax-h3'), k('brioi', 'a', 'MiniMax H3'));
  assert.equal(k('kie', 'kling-4.5-preview', 'Kling 4.5 Preview'), k('brioi', 'a', 'Kling 4.5 Preview'));
  assert.equal(k('888', 'something-new'), null);
});

test('a failed video can be made at another service, for the price shown', async () => {
  const src = pricing.videoModels().find((m) => m.provider === '888' && m.id === 'seedance2.5-720p-mix');
  const params = { seconds: 5, ratio: '16:9', resolution: '720P', images: [], videos: [], audios: [] };
  const failed = (over = {}) => addJob({ model: src.id, prompt: 'Samarkand', status: 'failed', error: 'no available channel', params: JSON.stringify(params), ...over });
  const alts = async (id) => (await call('GET', `/api/jobs/${id}/alternatives`)).data.alternatives;
  const id = failed();
  const [a] = await alts(id);
  assert.equal(a.provider, 'brioi');
  assert.equal(a.model, 'brioi/seedance-2-5');
  assert.ok(a.priceUzs > 0);

  assert.deepEqual(await alts(failed({ error: '内容审核 moderation' })), [], 'not a way around moderation');
  assert.equal((await alts(failed({ error: 'token quota is not enough' }))).length, 1, 'no money here is not a reason to stop');
  assert.deepEqual(await alts(failed({ status: 'review' })), [], 'may still be made: no second payment');
  assert.deepEqual(await alts(failed({ params: JSON.stringify({ ...params, images: ['https://x.uz/a.png'] }) })), [], 'its file is not kept here');

  const url = `/api/jobs/${id}/alternative`;
  let r = await call('POST', url, { model: a.model, priceUzs: a.priceUzs - 1 });
  assert.equal(r.data.error, 'PRICE_CHANGED');
  r = await call('POST', url, { model: a.model });
  assert.equal(r.data.error, 'PRICE_CHANGED');
  r = await call('POST', url, { model: 'brioi/kling-4.0-flash', priceUzs: 1e9 });
  assert.equal(r.data.error, 'NO_ALTERNATIVE');
  const both = await Promise.all([1, 2].map(() => call('POST', url, { model: a.model, priceUzs: a.priceUzs })));
  assert.deepEqual(both.map((x) => x.status).sort(), [200, 409], 'a double click pays once');
  const { job } = both.find((x) => x.status === 200).data;
  assert.equal(job.provider, 'brioi');
  assert.equal(job.costUzs, a.priceUzs);
  assert.equal(job.params.resolution, '720P');
});

test('library files go along to the other service', async () => {
  const up = (await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png' })).data;
  const params = { seconds: 5, ratio: '16:9', resolution: '720P', images: ['https://old.example/a.png'], videos: [], audios: [], refs: { images: [up.ref] } };
  const id = addJob({ model: 'seedance2.5-720p-mix', prompt: 'x @image1', status: 'failed', error: 'timeout', params: JSON.stringify(params) });
  const [a] = (await call('GET', `/api/jobs/${id}/alternatives`)).data.alternatives;
  const r = await call('POST', `/api/jobs/${id}/alternative`, { model: a.model, priceUzs: a.priceUzs });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.job.params.refs.images, [up.ref]);
  assert.notEqual(r.data.job.params.images[0], 'https://old.example/a.png');
});

test('answers and the interface are compressed', async () => {
  const get = (url, headers) => new Promise((resolve, reject) => {
    http.get(base + url, { headers: { Cookie: cookie, ...headers } }, (res) => {
      const c = [];
      res.on('data', (d) => c.push(d)).on('end', () => resolve({ status: res.statusCode, h: res.headers, body: Buffer.concat(c) }));
    }).on('error', reject);
  });
  const src = fs.readFileSync(new URL('../public/app.js', import.meta.url));
  let r = await get('/app.js', { 'accept-encoding': 'gzip, deflate, br' });
  assert.equal(r.h['content-encoding'], 'br');
  assert.match(r.h['content-type'], /javascript/);
  assert.deepEqual(zlib.brotliDecompressSync(r.body), src);
  assert.ok(r.body.length < src.length / 3);
  assert.equal((await get('/app.js', { 'accept-encoding': 'br', 'if-none-match': r.h.etag })).status, 304);
  r = await get('/app.js', { 'accept-encoding': 'br;q=0, gzip' });
  assert.deepEqual(zlib.gunzipSync(r.body), src);
  assert.deepEqual((await get('/app.js', {})).body, src);
  assert.match((await get('/', { 'accept-encoding': 'br' })).h['content-type'], /html/);
  assert.equal((await get('/specRules.js', { 'accept-encoding': 'br' })).h['content-encoding'], 'br');
  r = await get('/api/models', { 'accept-encoding': 'gzip' });
  assert.equal(r.h['content-encoding'], 'gzip');
  assert.ok(JSON.parse(zlib.gunzipSync(r.body)).models.length);
});
