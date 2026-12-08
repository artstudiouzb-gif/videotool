// kie.ai as the second provider, next to 888API (personal mode).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, PNG_BYTES } from './mock888.js';
import { createKieMock, MOCK_KIE_KEY } from './mockKie.js';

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
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-kie-')),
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
const kieCreates = () => kieMock.calls.filter((c) => c.path === '/api/v1/jobs/createTask').length;

test('each provider has its own balance; kie.ai models join the catalog', async () => {
  assert.equal((await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' })).status, 200);
  // Deterministic rate: the CBU dollar rate is not reachable in tests anyway.
  await call('PUT', '/api/admin/settings', { kieRateSource: 'manual' });
  const cfg = (await call('GET', '/api/config')).data;
  assert.equal(cfg.wallets['888'].cny, 123.45);
  assert.equal(cfg.wallets.kie.credits, 500);
  assert.equal(cfg.wallets.kie.usd, 2.5);
  assert.equal(cfg.wallets.kie.uzs, 30000); // 500 × 60
  assert.equal(cfg.wallets.kie.low, false);
  assert.deepEqual(cfg.providers, { '888': true, kie: true });
  assert.equal(cfg.kieRate.rate, 60);

  const models = (await call('GET', '/api/models')).data.models;
  const veo = models.find((m) => m.id === 'veo-3.1-fast');
  assert.equal(veo.provider, 'kie');
  assert.equal(veo.prices[8], 3600, '60 credits at 720p × 60 сум');
  assert.equal(veo.pricesByRes['1080P'][8], 3900);
  assert.equal(veo.costsByRes['4K'][8], 180);
  assert.equal(veo.costUnit, 'credits');
  assert.equal(veo.build, undefined, 'no server internals in the catalog');
  const kling = models.find((m) => m.id === 'kling-4.0');
  assert.equal(kling.pricesByRes['720P'][10], 17100); // 28.5 × 10 × 60
  assert.ok(models.some((m) => m.provider === '888'), '888API models are still there');
});

test('Veo 3.1 from text: task, polling, stored video, real charge', async () => {
  const r = await call('POST', '/api/jobs', { model: 'veo-3.1-fast', prompt: 'Registan at dawn', seconds: 8, ratio: '9:16', resolution: '720P' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const job = r.data.job;
  assert.equal(job.provider, 'kie');
  assert.equal(job.costUzs, 3600);
  assert.equal(job.costCredits, 60);
  const sent = lastCreate();
  assert.equal(sent.model, 'veo-3-1');
  assert.deepEqual(sent.input, { prompt: 'Registan at dawn', model: 'veo3_fast', aspect_ratio: '9:16', duration: 8, resolution: '720p', generation_type: 'TEXT_2_VIDEO' });

  assert.equal(await finish(job.id), 'completed');
  const done = (await call('GET', `/api/jobs/${job.id}`)).data.job;
  assert.equal(done.money.credits, 60, 'creditsConsumed from kie.ai');
  assert.equal(done.hasVideo, true);
  const file = await call('GET', `/api/jobs/${job.id}/video`);
  assert.equal(file.status, 200);
  assert.ok(file.data.length > 0);
  assert.ok(db.prepare('SELECT local_file FROM jobs WHERE id = ?').get(job.id).local_file, 'kept on this server');
  // The CDN link got no key.
  const cdn = kieMock.calls.filter((c) => c.path.startsWith('/cdn/'));
  assert.ok(cdn.length && cdn.every((c) => !c.headers.authorization));
});

test('references are uploaded to kie.ai; Veo frames at 1080p; Kling gets @image_1', async () => {
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png', 'X-File-Name': 'frame.png' });
  assert.equal(up.status, 200);
  const ref = up.data.ref;

  let r = await call('POST', '/api/jobs', { model: 'veo-3.1-fast', prompt: 'The girl turns around', seconds: 8, ratio: '16:9', resolution: '1080P', refs: { images: [ref] } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.costUzs, 3900);
  let sent = lastCreate();
  assert.equal(sent.input.generation_type, 'FIRST_AND_LAST_FRAMES_2_VIDEO');
  assert.equal(sent.input.resolution, '1080p');
  assert.equal(sent.input.prompt, 'The girl turns around', 'Veo text is not tagged');
  assert.match(sent.input.image_urls[0], /^https:\/\/tempfile\.example\//);
  assert.equal(kieMock.uploads.length, 1);
  assert.equal(kieMock.uploads[0].uploadPath, 'videotool');
  assert.equal(await finish(r.data.job.id), 'completed', 'links under data.result_urls are found');
  assert.deepEqual(r.data.job.params.refs, { images: [ref] }, '«Повторить» keeps the library file, not the 24-hour link');

  r = await call('POST', '/api/jobs', { model: 'kling-4.0', prompt: '@image1 dances in the rain', seconds: 5, ratio: '1:1', resolution: '720P', refs: { images: [ref] } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  sent = lastCreate();
  assert.equal(sent.model, 'kling-4.0/reference-to-video');
  assert.equal(sent.input.prompt, '@image_1 dances in the rain');
  assert.equal(sent.input.duration, 5);
  assert.equal(r.data.job.costCredits, 142.5);
  assert.equal(kieMock.uploads.length, 1, 'the kie.ai link is reused (lives 24 h)');

  // A reference-only Veo needs a picture; the duration is fixed at 8 s.
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite-ref', prompt: 'x', seconds: 8, ratio: '16:9', resolution: '720P' });
  assert.equal(r.data.error, 'IMAGE_REQUIRED');
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite-ref', prompt: 'x', seconds: 6, ratio: '16:9', refs: { images: [ref] } });
  assert.equal(r.data.error, 'BAD_DURATION');
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite-ref', prompt: 'Product on a table', seconds: 8, ratio: '16:9', resolution: '720P', refs: { images: [ref] } });
  assert.equal(lastCreate().input.generation_type, 'REFERENCE_2_VIDEO');
  assert.equal(lastCreate().input.model, 'veo3_lite');
});

test('refusals cost nothing; a lost reply goes to review and is found by number', async () => {
  const before = kieCreates();
  kieMock.behaviour.credits = 10;
  await call('GET', '/api/admin/expenses?refresh=1'); // fresh balance
  let r = await call('POST', '/api/jobs', { model: 'veo-3.1-fast', prompt: 'x', seconds: 8, ratio: '16:9', resolution: '720P' });
  assert.equal(r.status, 402);
  assert.equal(r.data.error, 'INSUFFICIENT_KIE');
  assert.equal(kieCreates(), before, 'checked before sending');
  kieMock.behaviour.credits = 5000;
  await call('GET', '/api/admin/expenses?refresh=1'); // fresh balance

  kieMock.behaviour.createCode = 422;
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite', prompt: 'x', seconds: 4, ratio: '16:9', resolution: '720P' });
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /^kie\.ai:/);
  kieMock.behaviour.createCode = 402;
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite', prompt: 'x', seconds: 4, ratio: '16:9', resolution: '720P' });
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /не хватает кредитов/);

  kieMock.behaviour.createCode = 500;
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite', prompt: 'x', seconds: 4, ratio: '16:9', resolution: '720P' });
  assert.equal(r.data.job.status, 'review', 'a 500 leaves the outcome unknown');
  kieMock.behaviour.createCode = 200;

  kieMock.behaviour.createLost = true;
  r = await call('POST', '/api/jobs', { model: 'veo-3.1-lite', prompt: 'Lost reply', seconds: 4, ratio: '16:9', resolution: '720P' });
  const lost = r.data.job;
  assert.equal(lost.status, 'review');
  assert.match(lost.reviewNote, /kie\.ai → Logs/);
  // «Проверить» does not search a log that kie.ai does not have.
  assert.equal((await call('POST', `/api/jobs/${lost.id}/check`)).data.job.status, 'review');
  // A number kie.ai does not know is refused; the real one resumes the video.
  assert.equal((await call('POST', `/api/admin/jobs/${lost.id}/resume`, { taskId: 'task_kie_nope' })).status, 400);
  const taskId = [...kieMock.tasks.keys()].at(-1);
  r = await call('POST', `/api/admin/jobs/${lost.id}/resume`, { taskId });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(await finish(lost.id), 'completed');
  assert.equal(kieCreates(), before + 4, 'nothing was sent twice');
});

test('a failed kie.ai task is not charged', async () => {
  kieMock.behaviour.failNext = true;
  const r = await call('POST', '/api/jobs', { model: 'kling-4.0-flash', prompt: 'Chorsu bazaar', seconds: 5, ratio: '16:9', resolution: '720P' });
  assert.equal(r.data.job.costCredits, 85);
  assert.equal(await finish(r.data.job.id), 'failed');
  const job = (await call('GET', `/api/jobs/${r.data.job.id}`)).data.job;
  assert.match(job.error, /Content flagged/);
  assert.equal(job.money.credits, 0);
});

test('Nano Banana pictures on the canvas are kie.ai tasks saved to the library', async () => {
  const list = (await call('GET', '/api/image-models')).data.models;
  const nb = list.find((m) => m.id === 'nano-banana-pro');
  assert.equal(nb.provider, 'kie');
  assert.equal(nb.pricesByRes['4K'], 1440); // 24 credits × 60
  assert.equal(nb.priceUzs, 1080);

  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png' });
  let r = await call('POST', '/api/images/quote', { model: 'nano-banana-2.1', prompt: 'logo', ratio: '1:1', resolution: '2K' });
  assert.equal(r.data.priceUzs, 360);
  assert.equal(r.data.costCredits, 6);
  r = await call('POST', '/api/images', { model: 'nano-banana-pro', prompt: 'Poster with the text "Navruz"', ratio: '4:5', resolution: '2K', images: [up.data.ref] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.provider, 'kie');
  const sent = lastCreate();
  assert.equal(sent.model, 'nano-banana-pro');
  assert.deepEqual({ ...sent.input, image_input: undefined }, { prompt: 'Poster with the text "Navruz"', aspect_ratio: '4:5', resolution: '2K', output_format: 'png', image_input: undefined });
  assert.equal(sent.input.image_input.length, 1);
  assert.equal(await finish(r.data.job.id), 'completed');
  const row = db.prepare('SELECT asset_id, money_credits FROM jobs WHERE id = ?').get(r.data.job.id);
  assert.ok(row.asset_id, 'picture saved in the media library');
  assert.equal(row.money_credits, 18);
  const file = await call('GET', `/api/assets/${row.asset_id}/file`);
  assert.equal(file.status, 200);
  assert.equal(file.data.subarray(0, 4).toString('hex'), '89504e47');

  // Made and paid, but the file did not download: «Проверить» asks kie.ai again and saves it.
  kieMock.behaviour.cdnDown = 3;
  r = await call('POST', '/api/images', { model: 'nano-banana-2.1', prompt: 'logo', ratio: '1:1', resolution: '1K' });
  await finish(r.data.job.id);
  let job = db.prepare('SELECT status, error FROM jobs WHERE id = ?').get(r.data.job.id);
  assert.equal(job.status, 'review');
  assert.match(job.error, /не сохранилась/);
  r = await call('POST', `/api/jobs/${r.data.job.id}/check`);
  assert.equal(r.data.job.status, 'queued');
  assert.equal(await finish(r.data.job.id), 'completed');
  job = db.prepare('SELECT asset_id, money_credits FROM jobs WHERE id = ?').get(r.data.job.id);
  assert.ok(job.asset_id);
  assert.equal(job.money_credits, 4);
});

test('«Расходы»: kie.ai top-ups set its own rate; spending in credits next to yuan', async () => {
  await call('PUT', '/api/admin/settings', { kieRateSource: 'funding' });
  let r = await call('POST', '/api/admin/kie-funding', { credits: 1000, usd: 5, uzs: 66000, note: 'card' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.kieRate.source, 'funding');
  assert.equal(r.data.kieRate.rate, 66);
  assert.equal((await call('POST', '/api/admin/kie-funding', { credits: 0, uzs: 1 })).status, 400);
  const veo = (await call('GET', '/api/models')).data.models.find((m) => m.id === 'veo-3.1-fast');
  assert.equal(veo.prices[8], 3960, 'prices follow the kie.ai rate');

  // An 888API video next to them.
  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Samarkand', seconds: 10, ratio: '16:9' });
  assert.equal(r.data.job.provider, '888');
  assert.equal(await finish(r.data.job.id), 'completed');

  const e = (await call('GET', '/api/admin/expenses?period=month')).data;
  assert.equal(e.kie.wallet.credits, kieMock.behaviour.credits);
  assert.equal(e.kie.funding.totalCredits, 1000);
  assert.equal(e.kie.funding.list[0].rate, 66);
  assert.ok(e.kie.period.credits > 0);
  assert.equal(e.totals.today.cny, 2.4, 'yuan count 888API only');
  assert.ok(e.totals.today.credits > 0);
  assert.ok(e.ledger.entries.every((x) => x.provider === '888'), 'the 888API money flow keeps to 888API');
  const kieEntry = e.kie.entries.find((x) => x.status === 'completed' && x.kind === 'video');
  assert.equal(kieEntry.currency, 'credits');
  assert.equal(kieEntry.state, 'charged');
  const failedKie = e.kie.entries.find((x) => x.status === 'failed' && x.noCharge);
  assert.ok(failedKie, 'a failed task shows «не списано»');
  assert.ok(e.byModel.some((m) => m.provider === 'kie' && m.credits > 0));
  const d = await call('DELETE', `/api/admin/kie-funding/${e.kie.funding.list[0].id}`);
  assert.equal(d.status, 200);
});
