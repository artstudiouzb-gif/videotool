// One model, many 888API channels: "auto" picks the cheapest working one, and a video that failed on
// one channel goes on by itself to the next.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY } from './mock888.js';
import { lineOf, tagLineOf, linkLines, retryableError } from '../src/channels.js';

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
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-channels-')),
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com',
    ADMIN_PASSWORD: 'mypassword',
    CNY_UZS_RATE: '1700',
    CBU_URL: 'http://127.0.0.1:9',
    POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  jobs = await import('../src/jobs.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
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
  for (let i = 0; i < 8; i++) {
    const row = db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId);
    if (['completed', 'failed'].includes(row.status)) break;
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(jobId);
    await jobs.pollTick();
  }
  return db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId).status;
}

const created = () => [...mock.tasks.values()].filter((t) => !t.audio).map((t) => t.payload.model);
const job = (id) => db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
// The same request over and over: confirmed, or the studio would take it for an accidental repeat.
const ask = { confirmDuplicate: true, prompt: 'Registan at dawn', seconds: 10, ratio: '16:9', resolution: '720P' };

test('channels of one model are one line; Flash and Fast are other lines', async () => {
  assert.equal(lineOf({ id: 'C8-seedance2.5-720p' }).key, 'seedance-2.5');
  assert.equal(lineOf({ id: 'C3-seedance25-720-full' }).key, 'seedance-2.5');
  assert.equal(lineOf({ id: 'sd-2.5-f2-480' }).key, 'seedance-2.5');
  assert.equal(lineOf({ id: 'C8-seedance2.5flash-720p' }).key, 'seedance-2.5-flash');
  assert.equal(lineOf({ id: 'cc-sd2.5-flash-720p' }).key, 'seedance-2.5-flash');
  assert.equal(lineOf({ id: 'C11-seedance2.6-720pSpecialCall' }).key, 'seedance-2.6');
  assert.equal(lineOf({ id: 'MF-seedance2.6-4K' }).key, 'seedance-2.6');
  assert.equal(lineOf({ id: 'C4-seedance2.6flash-C' }).key, 'seedance-2.6-flash');
  // 888API's new ids: code, optional tier letter, series and version — no resolution.
  assert.equal(lineOf({ id: 'QC-D-Seedance2.6' }).key, 'seedance-2.6');
  assert.equal(lineOf({ id: 'C11-seedance2.5-SpecialB' }).key, 'seedance-2.5');
  assert.equal(lineOf({ id: 'C11-Magi-2' }).key, 'magi-2');
  assert.equal(lineOf({ id: 'MF-Magi2' }).key, 'magi-2');
  // The next version is another model, not one more channel.
  for (const id of ['MF-MAGI2.5', 'MF-B-MAGI2.5', 'MF-C-MAGI2.5']) assert.equal(lineOf({ id }).key, 'magi-2.5');
  assert.equal(lineOf({ id: 'C3-seedance2.6flash-720pSec' }).key, 'seedance-2.6-flash');
  assert.equal(lineOf({ id: 'C4-seedance2.0-fast-720p-omni' }).key, 'seedance-2.0-fast');
  assert.equal(lineOf({ id: 'AZ-Happywan' }).key, 'happywan');
  assert.equal(lineOf({ id: 'C3-happywan4-720p-sec' }).key, 'happywan');
  assert.equal(lineOf({ id: 'C3-wan3.0-720p' }).key, 'wan-3');
  assert.equal(lineOf({ id: 'C3-happywan4-720p-sec', provider: 'brioi' }), null, 'only 888API channels');

  const { models } = (await call('GET', '/api/models')).data;
  const by = (id) => models.find((m) => m.id === id);
  assert.deepEqual(by('seedance2.5-720p-mix').line, { key: 'seedance-2.5', name: 'Seedance 2.5' });
  assert.equal(by('seedance2.5-720p-jm').line.key, 'seedance-2.5');
  assert.equal(by('HJ-Happywan').line.key, 'happywan');
  assert.equal(by('cc-sd2.5-flash-720p').line?.key, 'seedance-2.5-flash');
});

test('another channel will not cure a refused text or file', () => {
  assert.equal(retryableError('content policy'), false);
  assert.equal(retryableError('内容审核未通过'), false);
  assert.equal(retryableError('参考图包含真人人脸'), false);
  assert.equal(retryableError('token quota is not enough'), false);
  assert.equal(retryableError('生成失败'), true);
  assert.equal(retryableError('upstream timeout'), true);
  assert.equal(retryableError('生成服务未提供具体失败原因'), true);
});

test('auto picks the cheapest working channel that can make the video', async () => {
  // jm costs 3.3 ¥ for 10 s, mix 2.4 ¥: auto takes mix whatever was chosen.
  let r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-jm', autoChannel: true });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.model, 'seedance2.5-720p-mix');
  assert.equal(r.data.job.params.auto, true);
  assert.equal(job(r.data.job.id).cost_cny, 2.4);
  assert.equal(await finish(r.data.job.id), 'completed');

  // Without auto the chosen channel stays.
  r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-jm' });
  assert.equal(r.data.job.model, 'seedance2.5-720p-jm');
  assert.equal(r.data.job.params.auto, undefined);
  await finish(r.data.job.id);

  // The quote tells the channel too.
  const q = (await call('POST', '/api/quote', { ...ask, model: 'seedance2.5-720p-jm', autoChannel: true })).data;
  assert.equal(q.model, 'seedance2.5-720p-mix');

  // A channel 888API just refused is skipped while it is marked down.
  const { markModelDown, markModelUp } = await import('../src/pricing.js');
  markModelDown('seedance2.5-720p-mix', 'No available channel');
  assert.equal(jobs.pickChannel({ ...ask, model: 'seedance2.5-720p-mix' }).model.id, 'seedance2.5-720p-jm');
  markModelUp('seedance2.5-720p-mix');

  // A channel that cannot make this duration is not offered.
  const ranked = jobs.rankChannels({ ...ask, seconds: 4, model: 'seedance2.5-720p-mix' }).map((c) => c.model.id);
  assert.ok(!ranked.includes('seedance2.5-720p-mix'), 'mix starts at 5 s');
});

test('a video that failed on one channel goes on to the next, once paid', async () => {
  const before = created().length;
  mock.behaviour.failNext = true;
  mock.behaviour.failMessage = '生成失败';
  const r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-mix', autoChannel: true });
  assert.equal(await finish(r.data.job.id), 'completed');
  assert.deepEqual(created().slice(before), ['seedance2.5-720p-mix', 'seedance2.5-720p-jm']);
  const row = job(r.data.job.id);
  assert.equal(row.model, 'seedance2.5-720p-jm');
  assert.equal(Math.round(row.cost_cny * 100) / 100, 3.3, 'the cost follows the channel that made it');
  const pub = (await call('GET', `/api/jobs?ids=${row.id}`)).data.jobs[0];
  assert.equal(pub.attempts.length, 1);
  assert.equal(pub.attempts[0].model, 'seedance2.5-720p-mix');
  assert.match(pub.attempts[0].error, /Генерация не удалась/);
  assert.equal(pub.refunded, false);
});

test('a refused text is not sent anywhere else; the setting turns failover off', async () => {
  let before = created().length;
  mock.behaviour.failNext = true; // "content policy"
  let r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-mix', autoChannel: true });
  assert.equal(await finish(r.data.job.id), 'failed');
  assert.equal(created().length - before, 1);
  assert.equal(job(r.data.job.id).attempts, null);

  assert.equal((await call('PUT', '/api/admin/settings', { autoFailover: 'off' })).status, 200);
  assert.equal((await call('GET', '/api/admin/settings')).data.settings.autoFailover, false);
  before = created().length;
  mock.behaviour.failNext = true;
  mock.behaviour.failMessage = '生成失败';
  r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-mix', autoChannel: true });
  assert.equal(await finish(r.data.job.id), 'failed');
  assert.equal(created().length - before, 1);
  await call('PUT', '/api/admin/settings', { autoFailover: 'on' });
});

test('no channel at create time: the next channel takes the video at once', async () => {
  const before = created().length;
  mock.behaviour.createStatus = 503;
  mock.behaviour.createBody = { error: { message: 'No available channel for model seedance2.5-720p-mix', type: 'new_api_error', code: 'model_not_found' } };
  const r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-mix' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.model, 'seedance2.5-720p-jm');
  assert.equal(r.data.job.attempts.length, 1);
  assert.deepEqual(created().slice(before), ['seedance2.5-720p-jm']);
  assert.equal(await finish(r.data.job.id), 'completed');
  const { markModelUp } = await import('../src/pricing.js');
  markModelUp('seedance2.5-720p-mix');
});

test('failover never takes a channel much dearer than the first', async () => {
  // jm (3.3 ¥) is at most 1.5 × 2.4; the per-video deal channel (6.5 ¥) is not.
  const before = created().length;
  mock.behaviour.failNext = true;
  mock.behaviour.failMessage = '生成失败';
  const r = await call('POST', '/api/jobs', { ...ask, model: 'seedance2.5-720p-jm' });
  // From jm (3.3 ¥) the cheaper mix is fine; the 6.5 ¥ deal is not.
  assert.equal(await finish(r.data.job.id), 'completed');
  assert.deepEqual(created().slice(before), ['seedance2.5-720p-jm', 'seedance2.5-720p-mix']);
});

test('models no known line covers are grouped by 888API tags', () => {
  // A model 888API adds later: its channels become one line with auto choice, no release needed.
  const models = [
    { id: 'C3-seedance3.0-720p', tags: 'video,seedance3.0,720p' },
    { id: 'QH-Seedance3', tags: 'video,seedance3,1080p,per-second' },
    { id: 'C3-seedance3.0flash-720p', tags: 'video,seedance3.0,flash,720p' },
    { id: 'QH-PixVerseV7', tags: 'video,pixverse,720p' },
    { id: 'C5-PixVerseV7', tags: 'video,pixverse' },
    { id: 'QH-HappyWanPrime', tags: 'video,happywan,720p' },
    { id: 'MF-HappyWanPrime', tags: 'video,happywan' },
    { id: 'kk-muse-10s', tags: 'video,kk-muse' },
    { id: 'kk-muse-30s', tags: 'video,kk-muse' },
    { id: 'AZ-Happywan', tags: 'video,happywan' },
    { id: 'C3-happywan4-720p-sec', tags: 'video,wan' },
    { id: 'lonely-1', tags: 'video,lonely' },
    { id: 'no-tags' },
    { id: 'QH-PixVerseV7', tags: 'video,pixverse', provider: 'brioi' },
  ];
  linkLines(models);
  const line = (i) => models[i].line;
  assert.deepEqual(line(0), { key: 'tag-seedance3', name: 'Seedance 3.0' });
  assert.equal(line(1).key, 'tag-seedance3', '«3.0» and «3» are one model');
  assert.equal(line(2), undefined, 'Flash is another model, alone here');
  assert.equal(tagLineOf(models[2]).key, 'tag-seedance3-flash');
  assert.deepEqual(line(3), { key: 'tag-pixverse', name: 'Pixverse' });
  assert.equal(line(4).key, 'tag-pixverse');
  assert.deepEqual(line(5), { key: 'tag-happywan-prime', name: 'HappyWan Prime' }, 'Prime is not HappyWan');
  assert.equal(line(6).key, 'tag-happywan-prime');
  assert.deepEqual(line(7), { key: 'tag-kk-muse', name: 'Muse' });
  // Known lines win over the tags.
  assert.equal(line(9).key, 'happywan');
  assert.equal(line(10).key, 'happywan');
  assert.equal(line(11), undefined, 'one channel is not a line');
  assert.equal(line(12), undefined);
  assert.equal(line(13), undefined, 'only 888API channels');
  assert.equal(tagLineOf({ id: 'x', tags: 'video,720p,recommended' }), null);
});
