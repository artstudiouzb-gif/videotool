// 云绘API as the fourth provider (personal mode): its live catalog read from descriptions,
// prices, R2 uploads, videos, the download link, the usage-log ledger and «Расходы».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, PNG_BYTES } from './mock888.js';
import { createYunhuiMock, MOCK_YUNHUI_KEY } from './mockYunhui.js';
import { parseModel } from '../src/yunhuiCatalog.js';

const mock = createMock();
const ym = createYunhuiMock();
let base;
let server;
let db;
let jobs;

before(async () => {
  const mockPort = await mock.listen();
  const yPort = await ym.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    YUNHUI_API_KEY: MOCK_YUNHUI_KEY,
    YUNHUI_API_BASE: `http://127.0.0.1:${yPort}`,
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-yunhui-')),
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com',
    ADMIN_PASSWORD: 'mypassword',
    CNY_UZS_RATE: '1700',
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
  await ym.close();
});

let cookie = '';
async function call(method, url, body, headers = {}, redirect = 'follow') {
  const isRaw = Buffer.isBuffer(body);
  const res = await fetch(base + url, {
    method,
    headers: { ...(body && !isRaw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: isRaw ? body : body ? JSON.stringify(body) : undefined,
    redirect,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const type = res.headers.get('content-type') || '';
  return { status: res.status, headers: res.headers, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
}

async function finish(jobId) {
  for (let i = 0; i < 5; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(jobId);
    await jobs.pollTick();
    const row = db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId);
    if (['completed', 'failed'].includes(row.status)) break;
  }
  for (let i = 0; i < 40; i++) {
    const r = db.prepare('SELECT local_file, status FROM jobs WHERE id = ?').get(jobId);
    if (r.status !== 'completed' || r.local_file) break;
    await new Promise((r2) => setTimeout(r2, 25));
  }
  return db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId).status;
}

const creates = () => ym.calls.filter((c) => c.method === 'POST' && c.path === '/v1/videos');
const lastCreate = () => JSON.parse(creates().at(-1).body.toString());

test('descriptions read into limits: lengths, resolutions, references, per-resolution prices', () => {
  const pricing = JSON.parse(fs.readFileSync(new URL('./fixtures/yunhui-pricing.json', import.meta.url)));
  const by = (n) => parseModel(pricing.data.find((r) => r.model_name === n));
  const pix = by('pw-pixverse-v7');
  assert.deepEqual(pix.resolutions, ['480P', '720P', '1080P']);
  assert.deepEqual(pix.cnyByRes, { '480P': 0.14, '720P': 0.18, '1080P': 0.29 });
  assert.equal(pix.perSecond, true);
  assert.equal(pix.durations[0], 4);
  assert.equal(pix.durations.at(-1), 60);
  assert.equal(pix.promptMax, 10000, '提示词1–10000字符');
  // Per video, 720p only here at most 20 s (480p 2–40, 720p 2–20).
  const hw = by('X特价-happywan');
  assert.equal(hw.perSecond, false);
  assert.equal(hw.durations.at(-1), 20);
  assert.deepEqual([hw.maxImages, hw.maxVideos, hw.maxAudios, hw.refRules.maxItems], [50, 0, 0, 60]);
  // Dearer with a reference video: u("has_video") > 0 ? 1.4 : 0.7 per second.
  const mi = by('mi-seedance2.5-1080p');
  assert.equal(mi.priceCny, 0.7);
  assert.deepEqual(mi.cnyWithVideo, { '1080P': 1.4 });
  // "不支持视频参考带真人脸" is about faces, the model still takes 10 videos.
  assert.equal(by('cc-seedance-2.5-720').maxVideos, 10);
  assert.ok(by('cc-seedance-2.5-720').hints.some((h) => /технические/.test(h)));
  assert.equal(by('KP-kling-4.5').maxAudios, 0, '不支持视频或音频参考');
  assert.deepEqual(by('nd-seedance-2.0 720p').durations, [15], '固定15秒');
  // Priced by model_ratio (model_price 0): the per-second price comes from the expression.
  const l = by('L特价-seedance-2.5-720');
  assert.equal(l.priceCny, 0.29);
  assert.equal(l.perSecond, true);
  // Nothing readable: left out instead of guessed.
  assert.equal(parseModel({ model_name: 'x', description: '视频', tags: '视频', model_price: 2 }), null);
  assert.equal(parseModel({ model_name: 'y', description: '视频 720p 支持4–15秒 维护中', tags: '视频', model_price: 2 }), null);
});

test('云绘API has its own balance and joins the catalog with its yuan prices', async () => {
  assert.equal((await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' })).status, 200);
  const cfg = (await call('GET', '/api/config')).data;
  assert.equal(cfg.providers.yunhui, true);
  assert.equal(cfg.wallets.yunhui.cny, 50);
  assert.equal(cfg.wallets.yunhui.uzs, 85000, 'no top-ups yet: the 888API yuan rate');
  assert.equal(cfg.yunhuiRate.source, 'yuan');

  const models = (await call('GET', '/api/models')).data.models;
  const mine = models.filter((m) => m.provider === 'yunhui');
  assert.equal(mine.length, 30);
  const pix = mine.find((m) => m.id === 'yunhui/pw-pixverse-v7');
  assert.equal(pix.costsByRes['720P'][10], 1.8, '¥0.18 × 10 s');
  assert.equal(pix.pricesByRes['720P'][10], 3060, '1.8 × 1700');
  const flat = mine.find((m) => m.id === 'yunhui/you-seedance-2.5-720');
  assert.equal(flat.costs[5], 6);
  assert.equal(flat.costs[30], 6, 'per video, not per second');
  assert.ok(models.some((m) => m.provider === '888'), '888API models are still there');
});

test('a 云绘API video: R2 upload without the key, the request body, polling, the file, the charge', async () => {
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png', 'X-File-Name': 'girl.png' });
  assert.equal(up.status, 200);
  const r = await call('POST', '/api/jobs', {
    model: 'yunhui/cc-seedance-2.5-720', prompt: '@image1 walks through the bazaar', seconds: 5, ratio: '9:16', resolution: '720P', refs: { images: [up.data.ref] },
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const job = r.data.job;
  assert.equal(job.provider, 'yunhui');
  assert.equal(Math.round(db.prepare('SELECT cost_cny FROM jobs WHERE id = ?').get(job.id).cost_cny * 100) / 100, 1.15, '¥0.23 × 5 s');
  const sent = lastCreate();
  assert.equal(sent.model, 'cc-seedance-2.5-720');
  assert.equal(sent.seconds, 5);
  assert.equal(sent.resolution, '720p');
  assert.equal(sent.aspect_ratio, '9:16');
  assert.equal(sent.images.length, 1);
  assert.match(sent.images[0], /^https:\/\/r2\.yunhui\.example\/uploads\/\d+\.png\?sig=abc$/);
  const form = ym.calls.find((c) => c.path === '/v1/storage/reference-upload');
  assert.ok(form && !form.headers.authorization, 'the file goes to storage without the key');

  // 99% is still in progress; the file is read only once completed, through the content link.
  ym.behaviour.notReady = 1;
  assert.equal(await finish(job.id), 'completed');
  const row = db.prepare('SELECT remote_url FROM jobs WHERE id = ?').get(job.id);
  assert.match(row.remote_url, /^\/v1\/videos\/yv\d+\/content$/);
  // The first download met "artifact_not_ready": the poller tries the download again, never a new task.
  for (let i = 0; i < 40 && !db.prepare('SELECT local_file FROM jobs WHERE id = ?').get(job.id).local_file; i++) {
    await jobs.storeVideo(job.id).catch(() => {});
    await new Promise((r2) => setTimeout(r2, 10));
  }
  assert.equal(creates().length, 1, 'no second task');
  assert.ok(db.prepare('SELECT local_file FROM jobs WHERE id = ?').get(job.id).local_file, 'stored after "artifact_not_ready"');
  // «Скачать» hands out the signed storage link.
  const dl = await call('GET', `/api/jobs/${job.id}/video?download=1`, null, {}, 'manual');
  assert.equal(dl.status, 302);
  assert.match(dl.headers.get('location'), /\/r2\/videos\/yv\d+\.mp4\?sig=x$/);

  await jobs.syncMoney({ force: true });
  const money = db.prepare('SELECT money_charged FROM jobs WHERE id = ?').get(job.id);
  assert.equal(Math.round(money.money_charged * 100) / 100, 1.15, 'the real charge from the 云绘API usage log');
});

test('a refusal costs nothing; «Расходы» has a 云绘API section with its own top-ups', async () => {
  ym.behaviour.createStatus = 403;
  const r = await call('POST', '/api/jobs', { model: 'yunhui/you-seedance-2.5-720', prompt: 'a cat', seconds: 5, ratio: '16:9', resolution: '720P' });
  ym.behaviour.createStatus = 200;
  assert.equal(r.status, 200);
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /云绘API: не хватает денег/);

  const f = await call('POST', '/api/admin/yunhui-funding', { cny: 100, uzs: 180000 });
  assert.equal(f.status, 200);
  assert.equal(f.data.yunhuiRate.rate, 1800);
  const e = (await call('GET', '/api/admin/expenses?period=month')).data;
  assert.ok(e.yunhui);
  assert.equal(e.yunhui.funding.totalCny, 100);
  assert.equal(e.yunhui.wallet.cny, 50);
  assert.ok(e.yunhui.ledger.entries.some((x) => x.provider === 'yunhui'));
  assert.equal(e.totals.month.by.yunhui.count, 1, 'the refused one is not counted');

  // A key with a working balance is accepted in Settings.
  const k = await call('POST', '/api/admin/keys/yunhui/check', { key: MOCK_YUNHUI_KEY });
  assert.equal(k.status, 200);
  assert.equal(k.data.status.ok, true);
  assert.equal(k.data.status.balance.cny, 50);
});
