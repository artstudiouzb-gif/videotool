// Personal mode: one owner, spending tracked against the real 888API balance.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY } from './mock888.js';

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

test('888API overloaded: refused at once, and old reviews of it are settled', async () => {
  mock.behaviour.createStatus = 503;
  mock.behaviour.createBody = { error: { message: 'system cpu overloaded (current: 99.3%, threshold: 90%)', type: 'new_api_error' } };
  let r = await call('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'busy', seconds: 5 });
  assert.equal(r.data.job.status, 'failed', 'the gateway turned it away: no task exists');
  assert.match(r.data.job.error, /перегружен/);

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
