// Personal mode: one owner, spending tracked against the real 888API balance.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, WAV_BYTES } from './mock888.js';

const mock = createMock();
let base;
let server;
let db;
let jobs;

before(async () => {
  const mockPort = await mock.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-personal-')),
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com',
    ADMIN_PASSWORD: 'mypassword',
    CNY_UZS_RATE: '1700',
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
});

let cookie = '';
async function call(method, url, body) {
  const res = await fetch(base + url, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return { status: res.status, data: await res.json().catch(() => null) };
}

async function finish(jobId) {
  for (let i = 0; i < 4; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(jobId);
    await jobs.pollTick();
  }
  return db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId).status;
}

test('sign-up is closed and the catalog is private', async () => {
  assert.equal((await call('POST', '/api/auth/register', { login: 'x@y.uz', password: 'secret1' })).status, 403);
  assert.equal((await call('GET', '/api/models')).status, 401);
  const r = await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
  assert.equal(r.status, 200);
  const cfg = await call('GET', '/api/config');
  assert.equal(cfg.data.personalMode, true);
  assert.equal(cfg.data.wallet.cny, 123.45);
  // Settings → About: version from package.json, contacts from about.json, what's new from the changelog.
  const about = (await call('GET', '/api/about')).data;
  assert.equal(about.version, cfg.data.version);
  assert.equal(about.mode, 'личный');
  assert.ok(about.changes.length > 0);
  assert.equal(typeof about.author, 'string');
});

test('rate comes from Alipay top-ups, prices have no markup', async () => {
  // No top-ups yet: falls back to the manual rate.
  let m = (await call('GET', '/api/models')).data.models.find((x) => x.id === 'seedance2.5-720p-mix');
  assert.equal(m.prices[10], 4080); // 2.4 ¥ × 1700
  assert.equal(m.costs[10], 2.4);

  await call('POST', '/api/admin/funding', { cny: 100, uzs: 175000, note: 'Alipay #1' });
  const r = await call('POST', '/api/admin/funding', { cny: 100, uzs: 185000 });
  assert.equal(r.data.rate.source, 'funding');
  assert.equal(r.data.rate.rate, 1800); // weighted average
  m = (await call('GET', '/api/models')).data.models.find((x) => x.id === 'seedance2.5-720p-mix');
  assert.equal(m.prices[10], 4320);
  assert.equal((await call('POST', '/api/admin/funding', { cny: 0, uzs: 1 })).status, 400);
});

test('generation does not need an internal balance; expenses add up', async () => {
  let r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Samarkand', seconds: 10, ratio: '16:9' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.costUzs, 4320);
  assert.equal(await finish(r.data.job.id), 'completed');

  mock.behaviour.failNext = true;
  r = await call('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'Bukhara', seconds: 5 });
  assert.equal(await finish(r.data.job.id), 'failed');

  const e = (await call('GET', '/api/admin/expenses?period=month')).data;
  assert.equal(e.totals.today.uzs, 4320, 'failed jobs are not counted');
  assert.equal(e.totals.today.cny, 2.4);
  assert.equal(e.totals.month.count, 1);
  assert.equal(e.daily.length, 30);
  assert.equal(e.daily.at(-1).uzs, 4320);
  assert.deepEqual(e.byModel.map((x) => x.model), ['seedance2.5-720p-mix']);
  assert.equal(e.counts.completed, 1);
  assert.equal(e.counts.failed, 1);
  assert.equal(e.avgCompleted.uzs, 4320);
  assert.equal(e.funding.totalCny, 200);
  assert.equal(e.reconcile.tracked, 2.4);
  assert.equal(e.forecast.videosLeft, Math.floor(123.45 / 2.4));
});

test('each video shows what 888API really charged and returned', async () => {
  mock.behaviour.logCharges = true;
  let r = await call('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'Khiva', seconds: 5 });
  const ok = r.data.job.id;
  assert.equal(r.data.job.money, null, 'nothing known yet');
  assert.equal(await finish(ok), 'completed');
  mock.behaviour.failNext = true;
  r = await call('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'Termez', seconds: 5 });
  const bad = r.data.job.id;
  assert.equal(await finish(bad), 'failed');
  mock.behaviour.logCharges = false;

  await jobs.syncMoney({ force: true });
  const { jobs: list } = (await call('GET', `/api/jobs?ids=${ok},${bad}`)).data;
  const money = Object.fromEntries(list.map((j) => [j.id, j.money]));
  assert.equal(money[ok].charged, 1.2);
  assert.equal(money[ok].refunded, 0);
  assert.equal(money[bad].charged, 1.2);
  assert.equal(money[bad].refunded, 1.2, 'the refund is found by task number');

  // The log only keeps recent records: what was seen is kept.
  mock.logs.length = 0;
  await jobs.syncMoney({ force: true, jobId: ok });
  assert.equal((await call('GET', `/api/jobs/${ok}`)).data.job.money.charged, 1.2);
});

test('«Расходы» lists every transaction: charges, refunds, start balance', async () => {
  // A picture, paid by request id, and a charge made on the 888API site.
  mock.behaviour.logCharges = true;
  const r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'Registan', ratio: '1:1' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  for (let i = 0; i < 50 && db.prepare('SELECT status FROM jobs WHERE id = ?').get(r.data.job.id).status !== 'completed'; i++) {
    await new Promise((ok) => setTimeout(ok, 20));
  }
  mock.behaviour.logCharges = false;
  const img = r.data.job.id;
  assert.ok(db.prepare('SELECT request_id FROM jobs WHERE id = ?').get(img).request_id, 'image request id is kept');
  mock.addLog({ type: 2, model_name: 'sora-2', content: 'site', quota: 1000000 });

  const e = (await call('GET', '/api/admin/expenses?period=month&refresh=1')).data;
  const L = e.ledger;
  const by = (p) => L.entries.find((x) => x.prompt === p);
  assert.equal(by('Khiva').state, 'charged');
  assert.equal(by('Khiva').charged, 1.2);
  assert.equal(by('Termez').state, 'refunded', 'the refund is kept although the log was cleared');
  assert.equal(by('Termez').net, 0);
  assert.equal(by('Registan').kind, 'image');
  assert.equal(by('Registan').charged, 0.2);
  assert.equal(by('Samarkand').state, 'norecord');
  const site = L.entries.find((x) => x.state === 'outside');
  assert.equal(site.charged, 2);
  assert.equal(L.counts.outside, 1);
  assert.ok(L.counts.refunded >= 1);

  const f = L.flow;
  assert.equal(f.charged, 4.6);
  assert.equal(f.refunded, 1.2);
  assert.equal(f.spent, 3.4);
  assert.equal(f.now, 123.45);
  assert.equal(f.source, 'snapshot', 'the wallet was read today');
  assert.equal(f.expected, Math.round((f.start + f.topups - f.charged + f.refunded) * 100) / 100);
  assert.equal(f.diff, Math.round((f.now - f.expected) * 100) / 100);

  // Reading the log again does not count records twice.
  await call('GET', '/api/admin/expenses?period=month&refresh=1');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM ledger').get().c, db.prepare('SELECT COUNT(DISTINCT key) AS c FROM ledger').get().c);
  assert.equal((await call('GET', '/api/admin/expenses?period=month')).data.ledger.flow.charged, 4.6);

  // A record whose number repeats an older one (e.g. the log was reset) is still kept.
  mock.addLog({ id: 1, type: 2, model_name: 'sora-2', content: 'site again', quota: 500000 });
  const again = (await call('GET', '/api/admin/expenses?period=month&refresh=1')).data.ledger;
  assert.equal(again.counts.outside, 2);
  assert.equal(again.flow.charged, 5.6);
});

test('start of period balance comes from the nearest wallet reading', async () => {
  const { periodStart } = await import('../src/expenses.js');
  const from = periodStart('week');
  // The wallet showed ¥50 an hour before the period; after that ¥5 was charged and ¥2 returned.
  db.prepare(`INSERT OR REPLACE INTO wallet_snapshots(day, first_at, first_cny, last_at, last_cny) VALUES('2000-01-01', ?, 50, ?, 50)`).run(from - 7200, from - 3600);
  db.prepare(`INSERT INTO ledger(key, at, type, model, quota, cny, seen_at) VALUES('t1', ?, 2, 'm', 0, 5, 0), ('t2', ?, 6, 'm', 0, 2, 0)`).run(from - 1800, from - 900);
  const f = (await call('GET', '/api/admin/expenses?period=week')).data.ledger.flow;
  assert.equal(f.source, 'snapshot');
  assert.equal(f.start, 47);
  assert.equal(f.complete, true, 'the ledger reaches back before the period');
  db.prepare(`DELETE FROM wallet_snapshots WHERE day = '2000-01-01'`).run();
  db.prepare(`DELETE FROM ledger WHERE key IN ('t1','t2')`).run();
});

test('models are rated by 888API success rate and the videos made here', async () => {
  const { models } = (await call('GET', '/api/models')).data;
  const mix = models.find((m) => m.id === 'seedance2.5-720p-mix');
  // 888API: 97.5% (weight 10); here: 1 of 1 (weight 1).
  assert.deepEqual(mix.rating.own, { ok: 1, failed: 0 });
  assert.equal(mix.rating.score, Math.round((97.5 * 10 + 100) / 11));
  const fast = models.find((m) => m.id === 'seedance2.0-903-fast');
  assert.equal(fast.rating.rate888, null, 'no 888API data for this one');
  assert.deepEqual(fast.rating.own, { ok: 1, failed: 2 });
  assert.equal(fast.rating.score, 33);
  const none = models.find((m) => !m.stats && m.id !== 'seedance2.0-903-fast' && m.id !== 'seedance2.5-720p-mix');
  assert.equal(none.rating.score, null, 'no data at all');
});

const overload = () => {
  mock.behaviour.createStatus = 503;
  mock.behaviour.createBody = { error: { message: 'system cpu overloaded (current: 99.3%, threshold: 90%)', type: 'new_api_error' } };
};

test('888API overloaded: sent once more by itself 2 minutes later', async () => {
  overload();
  let r = await call('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'busy once', seconds: 5 });
  const id = r.data.job.id;
  assert.equal(r.data.job.status, 'queued', 'waits for the resend instead of failing');
  assert.equal(r.data.job.taskId, null);
  assert.ok(r.data.job.retryAt >= Math.floor(Date.now() / 1000) + 100, 'about 2 minutes later');
  await jobs.pollTick();
  assert.equal(db.prepare('SELECT task_id FROM jobs WHERE id = ?').get(id).task_id, null, 'not before its time');

  db.prepare('UPDATE jobs SET retry_at = 0 WHERE id = ?').run(id);
  await jobs.pollTick();
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  assert.ok(row.task_id, 'the resend was accepted');
  assert.equal(row.error, null);
  assert.equal(row.retry_payload, null);
  assert.equal(await finish(id), 'completed');
  r = await call('GET', `/api/jobs/${id}`);
  assert.equal(r.data.job.retryAt, null);

  // Turned away again: only one resend, then it fails with nothing charged.
  overload();
  r = await call('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'busy twice', seconds: 5 });
  const id2 = r.data.job.id;
  db.prepare('UPDATE jobs SET retry_at = 0 WHERE id = ?').run(id2);
  overload();
  await jobs.pollTick();
  r = await call('GET', `/api/jobs/${id2}`);
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /ни сразу, ни при автоповторе/);
  await jobs.pollTick();
  assert.equal(db.prepare('SELECT retries FROM jobs WHERE id = ?').get(id2).retries, 1);
});

test('888API overloaded: old reviews of it are settled', async () => {
  let r;

  // Left in review by the previous version.
  const t = Math.floor(Date.now() / 1000) - 600;
  db.prepare(
    `INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, created_at, updated_at, error)
     SELECT 'busy-review', id, 'seedance2.5-720p-mix', 'old', '{"seconds":5}', 'review', 1000, 1, 1700, ?, ?, ? FROM users LIMIT 1`,
  ).run(t, t, '888API вернул ошибку 503: system cpu overloaded (current: 99.3%, threshold: 90%)');
  r = await call('POST', '/api/jobs/busy-review/check');
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /^888API сейчас перегружен.*\(system cpu overloaded/);
});

test('888API catalog formats: price by resolution, references from image_reference, ratio-sized pictures', async () => {
  const models = (await call('GET', '/api/models')).data;
  const list = models.models || models;
  const hj = list.find((m) => m.id === 'HJ-Happywan');
  assert.deepEqual(hj.resolutions, ['480P', '720P', '1080P'], 'lowest first');
  assert.deepEqual([hj.costsByRes['480P'][5], hj.costsByRes['1080P'][5]], [2.7, 7.7], 'per video, by resolution');
  const az = list.find((m) => m.id === 'AZ-Happywan');
  assert.equal(az.costsByRes['720P'][10], 2.3, 'per second, by resolution');
  const omni4k = list.find((m) => m.id === 'seedance2.5-4k-omni');
  assert.equal(omni4k.maxImages, 30, 'limit from image_reference.max_count');

  let q = await call('POST', '/api/quote', { model: 'HJ-Happywan', seconds: 5, resolution: '1080P', ratio: '16:9', prompt: 'x' });
  assert.equal(q.data.priceUzs, hj.pricesByRes['1080P'][5]);
  assert.ok(hj.pricesByRes['1080P'][5] > hj.pricesByRes['480P'][5] * 2.5);

  const imgs = (await call('GET', '/api/image-models')).data;
  const il = imgs.models || imgs;
  const pro = il.find((m) => m.id === 'image2.6-pro');
  assert.deepEqual(pro.resolutions, ['1K', '2K', '4K']);
  assert.deepEqual(pro.costsByRes, { '1K': 0.0375, '2K': 0.0625, '4K': 0.1 });
  assert.ok(pro.ratios.includes('21:9'));
  const mj = il.find((m) => m.id === 'midjourney-v8.2');
  assert.deepEqual(mj.resolutions, ['auto']);
  assert.match(mj.description, /2×2/);

  // size is the ratio, the tier goes in `resolution`; Midjourney gets no tier.
  const nextImage = async (n) => {
    for (let i = 0; i < 80 && mock.images.length <= n; i++) await new Promise((ok) => setTimeout(ok, 25));
    return mock.images.at(-1).fields;
  };
  let n = mock.images.length;
  let r = await call('POST', '/api/images', { model: 'image2.6-pro', prompt: 'a vase', ratio: '21:9', resolution: '4K' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const sent = await nextImage(n);
  assert.equal(sent.size, '21:9');
  assert.equal(sent.resolution, '4K');
  assert.equal(db.prepare('SELECT cost_cny FROM jobs WHERE id = ?').get(r.data.job.id).cost_cny, 0.1);
  n = mock.images.length;
  r = await call('POST', '/api/images', { model: 'midjourney-v8.2', prompt: 'a vase', ratio: '9:21', resolution: 'auto' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const mjSent = await nextImage(n);
  assert.equal(mjSent.size, '9:21');
  assert.equal(mjSent.resolution, undefined);

  // seedream-5.5-pixel: 2K is «large» only in a squarish ratio; each reference is paid on top.
  q = await call('POST', '/api/images/quote', { model: 'seedream-5.5-pixel', prompt: 'x', ratio: '16:9', resolution: '2K' });
  assert.equal(q.data.costCny, 0.1);
  q = await call('POST', '/api/images/quote', { model: 'seedream-5.5-pixel', prompt: 'x', ratio: '1:1', resolution: '2K' });
  assert.equal(q.data.costCny, 0.175);
});

test('888API rules: first/last frame, file limits, prompt limit, defaults, hints, recommendations, transparent background', async () => {
  const list = (await call('GET', '/api/models')).data.models;
  const hj = list.find((m) => m.id === 'HJ-Happywan');
  assert.equal(hj.firstLast, true);
  assert.equal(hj.promptMax, 10000, 'from the notes');
  assert.equal(hj.defaultDuration, 5);
  assert.ok(hj.hints.includes('Последний кадр — только вместе с первым'));
  const flash = list.find((m) => m.id === 'cc-sd2.5-flash-720p');
  assert.equal(flash.refRules.maxItems, 20);
  const deal = list.find((m) => m.id === 'seedance2.5-720p-deal');
  assert.deepEqual(deal.refRules.image.types, ['image/png', 'image/jpeg']);
  // 888API's own list of stable models (its notice) marks them.
  assert.equal(list.find((m) => m.id === 'sd_2.0_mini_special').recommended, true);
  assert.equal(list.find((m) => m.id === 'seedance2.0-fast-720p').recommended, false);

  // First and last frame go as first_frame / last_frame, not as images, and are not tagged in the text.
  const videosSent = () => mock.calls.filter((c) => c.method === 'POST' && c.path === '/v1/videos');
  const before = videosSent().length;
  const a = 'https://example.com/a.png';
  const b = 'https://example.com/b.png';
  let r = await call('POST', '/api/jobs', { model: 'HJ-Happywan', prompt: 'from day to night', seconds: 5, ratio: '16:9', resolution: '480P', images: [a, b], frames: true });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const sent = JSON.parse(videosSent().at(-1).body.toString());
  assert.equal(videosSent().length, before + 1);
  assert.equal(sent.first_frame, a);
  assert.equal(sent.last_frame, b);
  assert.equal(sent.images, undefined);
  assert.equal(sent.prompt, 'from day to night');
  assert.equal(r.data.job.params.frames, true);
  r = await call('POST', '/api/jobs', { model: 'seedance2.0-fast-720p', prompt: 'x', seconds: 5, images: [a], frames: true });
  assert.equal(r.data.error, 'BAD_MODE');

  // Limits that 888API checked only after sending: refused here, nothing sent.
  const n = videosSent().length;
  // seedance2.5-720p-jm: 30 pictures, 10 videos, 10 audio, but 30 files in all.
  const many = Array.from({ length: 30 }, (_, i) => `https://example.com/${i}.png`);
  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-jm', prompt: 'x', seconds: 5, ratio: '16:9', images: many, audios: ['https://example.com/x.mp3'] });
  assert.equal(r.status, 400);
  assert.equal(r.data.error, 'REF_RULES');
  assert.match(r.data.message, /не больше 30/);
  // A WebP picture for a model that takes only PNG/JPEG.
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(32)]);
  const up = await fetch(`${base}/api/uploads`, { method: 'POST', headers: { 'Content-Type': 'image/webp', Cookie: cookie }, body: webp }).then((x) => x.json());
  assert.ok(up.ref, JSON.stringify(up));
  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-deal', prompt: 'x', seconds: 5, ratio: '16:9', refs: { images: [up.ref] } });
  assert.equal(r.data.error, 'REF_RULES');
  assert.match(r.data.message, /PNG или JPEG/);
  assert.equal(videosSent().length, n, 'nothing was sent');

  // The prompt limit is the model's own.
  r = await call('POST', '/api/jobs', { model: 'HJ-Happywan', prompt: 'y'.repeat(8000), seconds: 5, ratio: '16:9', resolution: '480P' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  r = await call('POST', '/api/jobs', { model: 'seedance2.0-fast-720p', prompt: 'y'.repeat(8000), seconds: 5 });
  assert.equal(r.data.error, 'PROMPT_TOO_LONG');

  // seedream-5.5-pixel: a transparent background is asked for.
  const k = mock.images.length;
  r = await call('POST', '/api/images', { model: 'seedream-5.5-pixel', prompt: 'a logo', ratio: '1:1', resolution: '2K', transparent: true });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  for (let i = 0; i < 80 && mock.images.length <= k; i++) await new Promise((ok) => setTimeout(ok, 25));
  assert.equal(mock.images.at(-1).fields.background, 'transparent');
});

test('888API models sold per resolution are one model with a choice of resolution', async () => {
  const list = (await call('GET', '/api/models')).data.models;
  const jm = list.filter((m) => /^seedance2\.5-\d+p-jm$/.test(m.id));
  assert.equal(jm.length, 3);
  for (const m of jm) {
    assert.equal(m.familyName, 'seedance2.5-jm');
    assert.deepEqual(m.variants.map((v) => v.resolution), ['480P', '720P', '1080P']);
    assert.deepEqual(m.variants.map((v) => v.id), ['seedance2.5-480p-jm', 'seedance2.5-720p-jm', 'seedance2.5-1080p-jm']);
  }
  // A model with several resolutions of its own, or alone in its family, has no variants.
  assert.equal(list.find((m) => m.id === 'HJ-Happywan').variants, undefined);
  assert.equal(list.find((m) => m.id === 'seedance2.5-4k-omni').variants, undefined);
});

test('HappyWan on 888API: reference videos are billed by their seconds, held at their longest', async () => {
  const list = (await call('GET', '/api/models')).data.models;
  const hw = list.find((m) => m.id === 'HappyWan-480p');
  assert.deepEqual(hw.refVideoBilling, { reserveSeconds: 45 });
  assert.ok(hw.hints.includes('Цена: секунды ролика плюс секунды всех референс-видео'), hw.hints.join(' | '));
  assert.equal(hw.familyName, 'HappyWan');
  const c5 = list.find((m) => m.id === 'C5-happywan-480p');
  assert.equal(c5.refVideoBilling, null);
  assert.ok(c5.hints.includes('Платите только за секунды результата, референс-видео не добавляет'));
  assert.equal(c5.refRules.video.maxSeconds, 45, 'max_seconds_each is read');

  const job = async (extra) => call('POST', '/api/jobs', { model: 'HappyWan-480p', prompt: 'Samarkand', seconds: 10, ratio: '16:9', confirmOverBudget: true, ...extra });
  const cny = (r) => db.prepare('SELECT cost_cny, params FROM jobs WHERE id = ?').get(r.data.job.id);
  // 10 s of video + 12 s of reference video at ¥0.18/s.
  let r = await job({ videos: ['https://example.com/ref.mp4'], refVideoSeconds: 12 });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(Math.abs(cny(r).cost_cny - 0.18 * 22) < 1e-9);
  assert.equal(JSON.parse(cny(r).params).refVideoSeconds, 12);
  // Length unknown: the estimate takes what 888API holds (45 s).
  r = await job({ videos: ['https://example.com/ref.mp4'] });
  assert.ok(Math.abs(cny(r).cost_cny - 0.18 * 55) < 1e-9);
  // No video: only the result.
  r = await job({});
  assert.ok(Math.abs(cny(r).cost_cny - 1.8) < 1e-9);
  // The balance must cover the hold, not just the estimate.
  mock.behaviour.walletCny = 5;
  await call('GET', '/api/admin/expenses?refresh=1');
  r = await job({ videos: ['https://example.com/ref.mp4'], refVideoSeconds: 5 });
  assert.equal(r.status, 402);
  assert.match(r.data.message, /нужно ¥9\.90/);
  mock.behaviour.walletCny = 123.45;
  await call('GET', '/api/admin/expenses?refresh=1');

  // 官转sd2.5Flash-条 costs twice as much with a reference video.
  const q = async (extra) => (await call('POST', '/api/quote', { model: '官转sd2.5Flash-条', prompt: 'x', seconds: 5, resolution: '720P', ...extra })).data;
  const plain = await q({});
  const withVideo = await q({ videos: ['https://example.com/ref.mp4'] });
  assert.ok(plain.priceUzs > 0, JSON.stringify(plain));
  assert.ok(Math.abs(withVideo.priceUzs / plain.priceUzs - 2) < 0.01, `${withVideo.priceUzs} vs ${plain.priceUzs}`);
});

test('voice (SeedAudio): translate a video, voice a video, read a text; the audio lands in the library', async () => {
  const v = (await call('GET', '/api/voice')).data;
  assert.deepEqual(v.models.map((m) => m.mode), ['voice_translation', 'voice_video', 'voice_text']);
  const byMode = Object.fromEntries(v.models.map((m) => [m.mode, m]));
  assert.equal(byMode.voice_video.priceCny, 0.6353);
  assert.equal(byMode.voice_text.maxAudios, 5);
  assert.equal(byMode.voice_text.promptMax, 9400);
  assert.ok(byMode.voice_text.hints.some((h) => /не читает строго по тексту/.test(h)), byMode.voice_text.hints.join(' | '));
  assert.ok(v.languages.includes('ru') && v.languages.includes('en'));
  // Voice models are not offered as video models.
  assert.ok(!(await call('GET', '/api/models')).data.models.some((m) => m.id.startsWith('MF-SeedAudio')));

  const upload = async (bytes, type) => {
    const r = await fetch(base + '/api/uploads', { method: 'POST', headers: { 'Content-Type': type, Cookie: cookie }, body: bytes });
    return (await r.json()).ref;
  };
  const video = await upload(Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex'), 'video/mp4');
  const voice = await upload(WAV_BYTES, 'audio/wav');

  // Wrong inputs are refused before anything is sent.
  const sentBefore = mock.voices.length;
  let r = await call('POST', '/api/voice', { model: byMode.voice_translation.id, prompt: 'переведи', refs: {} });
  assert.equal(r.data.error, 'VIDEO_REQUIRED');
  r = await call('POST', '/api/voice', { model: byMode.voice_video.id, prompt: 'озвучь @video1', refs: { videos: [video] } });
  assert.equal(r.data.error, 'VOICE_REQUIRED');
  r = await call('POST', '/api/voice', { model: byMode.voice_text.id, prompt: 'Салом @audio2', refs: { audios: [voice] }, duration: 6 });
  assert.equal(r.data.error, 'BAD_TAG');
  r = await call('POST', '/api/voice', { model: byMode.voice_text.id, prompt: 'Салом', refs: { audios: [voice] }, duration: 6, speech_rate: 33 });
  assert.equal(r.data.error, 'BAD_DIAL');
  r = await call('POST', '/api/voice', { model: byMode.voice_translation.id, prompt: 'x', refs: { videos: [video] }, targetLanguage: 'xx' });
  assert.equal(r.data.error, 'BAD_LANGUAGE');
  assert.equal(mock.voices.length, sentBefore);

  // Translation into Russian.
  r = await call('POST', '/api/voice', { model: byMode.voice_translation.id, prompt: 'Переведи речь @video1 на русский', refs: { videos: [video] }, targetLanguage: 'ru', confirmOverBudget: true });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let sent = mock.voices.at(-1);
  assert.equal(sent.target_language, 'ru');
  assert.equal(sent.videos.length, 1);
  assert.match(sent.videos[0], /^https:\/\//);
  assert.equal(sent.audios, undefined);
  assert.equal(await finish(r.data.job.id), 'completed');
  let job = (await call('GET', `/api/jobs/${r.data.job.id}`)).data.job;
  assert.equal(job.kind, 'audio');
  const asset = db.prepare('SELECT * FROM assets WHERE id = ?').get(job.assetId);
  assert.equal(asset.kind, 'audio');
  assert.equal(asset.mime, 'audio/wav');
  assert.equal(db.prepare('SELECT cost_cny FROM jobs WHERE id = ?').get(job.id).cost_cny, 0.4);
  const file = await fetch(`${base}/api/assets/${job.assetId}/file`, { headers: { Cookie: cookie } });
  assert.equal(Buffer.compare(Buffer.from(await file.arrayBuffer()), WAV_BYTES), 0);

  // A text read in the sample voice, slower and lower.
  r = await call('POST', '/api/voice', { model: byMode.voice_text.id, prompt: 'Голосом @audio1: «Добро пожаловать в Самарканд»', refs: { audios: [voice] }, duration: 8, speech_rate: -25, pitch_rate: -6, loudness_rate: 0, confirmOverBudget: true });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  sent = mock.voices.at(-1);
  assert.deepEqual([sent.duration, sent.speech_rate, sent.pitch_rate, sent.loudness_rate], [8, '-25', '-6', '0']);
  assert.equal(sent.audios.length, 1);
  assert.equal(sent.videos, undefined);

  // The voice lists and the library show it.
  const list = (await call('GET', '/api/jobs?kind=audio')).data.jobs;
  assert.equal(list.length, 2);
  assert.ok((await call('GET', '/api/assets?kind=audio')).data.assets.some((a) => a.id === job.assetId));

  // Refused by 888API: failed, nothing charged.
  mock.behaviour.voiceMode = 'reject';
  r = await call('POST', '/api/voice', { model: byMode.voice_video.id, prompt: 'Озвучь @video1 голосом @audio1', refs: { videos: [video], audios: [voice] }, confirmOverBudget: true });
  assert.equal(r.status, 200);
  assert.equal(r.data.job.status, 'failed');
  assert.ok(r.data.job.error);
});

test('monthly budget asks for confirmation', async () => {
  await call('PUT', '/api/admin/settings', { monthlyBudget: 5000 });
  let r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Khiva', seconds: 5 });
  assert.equal(r.status, 409);
  assert.equal(r.data.error, 'OVER_BUDGET');
  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Khiva', seconds: 5, confirmOverBudget: true });
  assert.equal(r.status, 200);
  const e = (await call('GET', '/api/admin/expenses')).data;
  assert.ok(e.budget.left < 0);
});

test('stops before 888API runs out of money', async () => {
  mock.behaviour.walletCny = 1;
  await call('GET', '/api/admin/expenses?refresh=1');
  const r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Tashkent', seconds: 10, confirmOverBudget: true });
  assert.equal(r.status, 402);
  assert.equal(r.data.error, 'INSUFFICIENT_888');
  assert.equal((await call('GET', '/api/me')).data.wallet.low, true);
});

test('888API notices: parsed, translated on first view, marked read', async () => {
  const notices = await import('../src/notices.js');
  const html = '<div data-notice="a1"><p><strong>【新增 HJ-Happywan 渠道】</strong>：上线 1080p，价格 3 元/条</p><p>发布于 2026-12-21 19:27</p></div>'
    + '<div data-notice="seedance25-recommendation"><strong>推荐</strong> 发布于 2026-12-21 10:00</div>'
    + '<div data-notice="a2"><strong>【magi-2 下架】</strong><br>该模型停售 发布于 2026-12-20 09:05</div>';
  const list = notices.parseNotices(html);
  assert.deepEqual(list.map((n) => [n.id, n.kind]), [['a1', 'new'], ['a2', 'delisted']], 'the stable-models list is not news');
  assert.equal(list[0].title, '新增 HJ-Happywan 渠道');
  assert.equal(list[0].body, '上线 1080p，价格 3 元/条');
  assert.equal(list[0].publishedAt, Date.UTC(2026, 11, 21, 11, 27) / 1000, 'Beijing time is UTC+8');
  assert.equal(notices.noticeKind('通道恢复正常'), 'restored');
  assert.equal(notices.noticeKind('C8 通道维护中'), 'maintenance');
  assert.equal(notices.noticeKind('Seedance 调价通知'), 'price');

  // The fixture's notices were stored at startup; nothing was translated (or paid for) yet.
  await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
  const cost = () => db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE kind = 'text' AND prompt LIKE 'Перевод уведомлений%'").get().n;
  assert.equal(cost(), 0);
  notices.sync(html);
  const unread = (await call('GET', '/api/notices/unread')).data.unread;
  assert.ok(unread >= 1, 'fresh notices count as unread');

  let r = await call('GET', '/api/notices?lang=ru');
  assert.equal(r.status, 200);
  assert.ok(r.data.pending > 0, 'opening the list starts the translation');
  for (let i = 0; i < 50 && r.data.pending; i++) {
    await new Promise((ok) => setTimeout(ok, 20));
    r = await call('GET', '/api/notices?lang=ru');
  }
  assert.equal(r.data.pending, 0);
  const a1 = r.data.notices.find((n) => n.id === 'a1');
  assert.equal(a1.translated, true);
  assert.equal(a1.title, 'RU 新增 HJ-Happywan 渠道');
  assert.equal(a1.original.title, '新增 HJ-Happywan 渠道');
  assert.ok(!r.data.notices.some((n) => /recommendation/.test(n.id)));
  assert.equal((await call('GET', '/api/notices?lang=uz')).data.notices.find((n) => n.id === 'a1').title, 'UZ 新增 HJ-Happywan 渠道');
  assert.ok(cost() >= 1, 'the translation shows in «Расходы»');

  await call('POST', '/api/notices/seen');
  assert.equal((await call('GET', '/api/notices/unread')).data.unread, 0);
  // The same text again is not translated again.
  const before = cost();
  notices.sync(html);
  await notices.translatePending();
  assert.equal(cost(), before);
});

test('notices are for admins only', async () => {
  cookie = '';
  assert.equal((await call('GET', '/api/notices')).status, 401);
});
