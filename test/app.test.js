import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, PNG_BYTES } from './mock888.js';

const mock = createMock();
let base;
let server;
let db;
let jobs;
let config;

before(async () => {
  const mockPort = await mock.listen();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-test-'));
  Object.assign(process.env, {
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    PERSONAL_MODE: 'false',
    DATA_DIR: dir,
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'admin@example.com',
    ADMIN_PASSWORD: 'adminpass',
    RATE_SOURCE: 'manual',
    CNY_UZS_RATE: '1700',
    CBU_URL: 'http://127.0.0.1:9',
    MARKUP_PERCENT: '30',
    PRICE_ROUND_TO: '100',
    MIN_TOPUP_UZS: '10000',
    WELCOME_BONUS_UZS: '0',
    POLL_INTERVAL_MS: '3600000', // we drive polling manually
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  jobs = await import('../src/jobs.js');
  ({ config } = await import('../src/config.js'));
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mock.close();
});

/** Tiny client with a cookie jar. */
function client() {
  let cookie = '';
  return async (method, url, body, headers = {}) => {
    const isRaw = Buffer.isBuffer(body);
    const res = await fetch(base + url, {
      method,
      headers: { ...(body && !isRaw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
      body: isRaw ? body : body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
    });
    const set = res.headers.get('set-cookie');
    if (set) cookie = set.split(';')[0];
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
    return { status: res.status, data, headers: res.headers };
  };
}

async function drivePolling(jobId) {
  for (let i = 0; i < 5; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(jobId);
    await jobs.pollTick();
    const row = db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId);
    if (['completed', 'failed'].includes(row.status)) return row.status;
  }
  return db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId).status;
}

const admin = client();
const alice = client();
const bob = client();
let aliceId;

test('registration, login normalisation and catalog', async () => {
  let r = await alice('POST', '/api/auth/register', { login: '90 123-45-67', password: 'secret1', name: 'Alice' });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.login, '+998901234567');
  assert.equal(r.data.user.balance, 0);
  aliceId = r.data.user.id;

  r = await alice('POST', '/api/auth/register', { login: '+998901234567', password: 'secret1' });
  assert.equal(r.status, 409);

  r = await bob('POST', '/api/auth/register', { login: 'bob@example.com', password: 'secret2' });
  assert.equal(r.status, 200);

  r = await admin('POST', '/api/auth/login', { login: 'admin@example.com', password: 'wrong' });
  assert.equal(r.status, 401);
  r = await admin('POST', '/api/auth/login', { login: 'ADMIN@example.com', password: 'adminpass' });
  assert.equal(r.status, 200);
  assert.equal(r.data.user.isAdmin, true);

  r = await alice('GET', '/api/models');
  const ids = r.data.models.map((m) => m.id);
  assert.ok(ids.includes('seedance2.5-720p-mix'));
  assert.ok(!ids.includes('sora2-480p'), 'off_sale models are hidden');
  assert.ok(!ids.includes('gpt-image-2'), 'image models are not listed');
  const mix = r.data.models.find((m) => m.id === 'seedance2.5-720p-mix');
  assert.equal(mix.perSecond, true);
  // 0.24 ¥/s × 10 s × 1700 × 1.3 = 5304 → rounded up to 5400
  assert.equal(mix.prices[10], 5400);
  assert.equal(mix.priceCny, undefined, 'wholesale price is not exposed');
  assert.equal(mix.stats.successRate, 97.5);
  const fast = r.data.models.find((m) => m.id === 'seedance2.0-903-fast');
  assert.equal(fast.perSecond, false);
  // 2 ¥ per video × 1700 × 1.3 = 4420 → 4500 regardless of length
  assert.equal(fast.prices[4], 4500);
  assert.equal(fast.prices[15], 4500);
  const mm = r.data.models.find((m) => m.id === 'minimax-h3-480p-t');
  assert.equal(mm.perSecond, true, 'description "元/秒" marks per-second billing');
});

test('permissions', async () => {
  assert.equal((await alice('GET', '/api/admin/overview')).status, 403);
  assert.equal((await client()('GET', '/api/wallet')).status, 401);
  const r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 5 }, { Origin: 'https://evil.example' });
  assert.equal(r.status, 403, 'cross-origin POST is rejected');
});

test('cannot generate without funds', async () => {
  const r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Sunset', seconds: 5, ratio: '16:9' });
  assert.equal(r.status, 402);
  assert.equal(r.data.error, 'INSUFFICIENT_FUNDS');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM jobs').get().c, 0, 'no job row left behind');
});

test('top-up request approved by admin', async () => {
  let r = await alice('POST', '/api/topups', { amount: 5000, method: 'card' });
  assert.equal(r.status, 400, 'below minimum');
  r = await alice('POST', '/api/topups', { amount: 50000, method: 'click', note: '1234' });
  assert.equal(r.status, 200);
  const id = r.data.id;

  r = await admin('GET', '/api/admin/topups?status=pending');
  assert.equal(r.data.topups.length, 1);
  r = await admin('POST', `/api/admin/topups/${id}/approve`, {});
  assert.equal(r.status, 200);
  r = await admin('POST', `/api/admin/topups/${id}/approve`, {});
  assert.equal(r.status, 400, 'cannot approve twice');

  r = await alice('GET', '/api/wallet');
  assert.equal(r.data.balance, 50000);
  assert.equal(r.data.topups[0].status, 'approved');
  assert.equal(r.data.transactions[0].type, 'topup');
});

test('validation against model spec', async () => {
  let r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 3 });
  assert.equal(r.data.error, 'BAD_DURATION');
  r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: '', seconds: 5 });
  assert.equal(r.data.error, 'PROMPT_REQUIRED');
  r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 5, ratio: '7:3' });
  assert.equal(r.data.error, 'BAD_RATIO');
  r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 5, images: ['http://insecure/a.png'] });
  assert.equal(r.data.error, 'BAD_REF_URL');
  r = await alice('POST', '/api/jobs', { model: 'sora2-480p', prompt: 'x', seconds: 5 });
  assert.equal(r.data.error, 'MODEL_UNAVAILABLE');
});

test('upload reference, generate, poll, store and stream the video', async () => {
  // The file is kept on this server; the 888API link is made from it when needed.
  let r = await alice('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png', 'X-File-Name': encodeURIComponent('регистан.png') });
  assert.equal(r.status, 200);
  const ref = r.data.ref;
  assert.match(ref, /^a:/);
  assert.equal(r.data.asset.name, 'регистан.png');
  assert.match(r.data.url, /^https:\/\//, 'pages opened before an update still get a link');
  assert.equal((await alice('GET', r.data.asset.url)).data.length, PNG_BYTES.length);
  assert.equal((await bob('GET', r.data.asset.url)).status, 404);
  assert.equal((await alice('POST', '/api/uploads', Buffer.from('fakepng'), { 'Content-Type': 'image/png' })).status, 415, 'bytes are checked');
  r = await alice('POST', '/api/uploads', Buffer.from('x'), { 'Content-Type': 'application/pdf' });
  assert.equal(r.status, 415);
  for (let i = 0; i < 50 && !db.prepare('SELECT ref_url FROM assets WHERE id = ?').get(ref.slice(2)).ref_url; i++) {
    await new Promise((res) => setTimeout(res, 10));
  }
  const imageUrl = db.prepare('SELECT ref_url FROM assets WHERE id = ?').get(ref.slice(2)).ref_url;
  assert.match(imageUrl, /^https:\/\//, 'the 888API link is made right after upload');

  assert.equal((await bob('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 10, refs: { images: [ref] } })).status, 404);
  r = await alice('POST', '/api/jobs', {
    model: 'seedance2.5-720p-mix', prompt: 'Registan at sunset @image1', seconds: 10, ratio: '9:16', resolution: '720P', refs: { images: [ref] },
  });
  assert.equal(r.status, 200);
  const job = r.data.job;
  assert.deepEqual(job.params.refs, { images: [ref] }, 'the job remembers the file, not the 6-hour link');
  assert.equal(job.status, 'queued');
  assert.equal(job.costUzs, 5400);
  assert.equal(r.data.balance, 50000 - 5400);

  const sent = mock.calls.filter((c) => c.method === 'POST' && c.path === '/v1/videos').at(-1);
  const payload = JSON.parse(sent.body.toString());
  assert.deepEqual(payload, {
    model: 'seedance2.5-720p-mix', prompt: 'Registan at sunset @image1', seconds: 10, duration: 10, ratio: '9:16',
    resolution: '720p', size: '720x1280', images: [imageUrl],
  });
  assert.equal(sent.headers.authorization, `Bearer ${MOCK_KEY}`);

  assert.equal(await drivePolling(job.id), 'completed');
  // storeVideo runs in the background; wait for it.
  for (let i = 0; i < 50 && !db.prepare('SELECT local_file FROM jobs WHERE id = ?').get(job.id).local_file; i++) {
    await new Promise((res) => setTimeout(res, 20));
  }
  assert.ok(db.prepare('SELECT local_file FROM jobs WHERE id = ?').get(job.id).local_file, 'video stored locally (and key not leaked to storage)');

  r = await alice('GET', `/api/jobs/${job.id}/video`);
  assert.equal(r.status, 200);
  assert.ok(r.data.length > 0);
  // «Скачать» goes straight to the provider's storage (no key in the link, checked first).
  r = await alice('GET', `/api/jobs/${job.id}/video?download=1`);
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /^http:\/\/localhost:\d+\/storage\/video\.mp4$/);
  assert.equal((await bob('GET', `/api/jobs/${job.id}/video?download=1`)).status, 404, 'no link for other users');
  // Storage that shows the video inline (no attachment): the browser would open it instead of saving,
  // so the download comes from this server as a file.
  mock.behaviour.storageInline = true;
  r = await alice('GET', `/api/jobs/${job.id}/video?download=1`);
  mock.behaviour.storageInline = false;
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-disposition') || '', /attachment/);
  // Direct links off: the copy on this server, as a file.
  config.directDownloads = false;
  r = await alice('GET', `/api/jobs/${job.id}/video?download=1`);
  config.directDownloads = true;
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-disposition') || '', /attachment/);
  assert.equal((await bob('GET', `/api/jobs/${job.id}/video`)).status, 404, 'other users cannot see it');
  assert.equal((await bob('GET', `/api/jobs/${job.id}`)).status, 404);

  r = await alice('GET', '/api/jobs');
  assert.equal(r.data.jobs[0].status, 'completed');
  assert.equal(r.data.jobs[0].hasVideo, true);

  // Hours later the 888API link has expired: repeating uploads the kept file again.
  db.prepare('UPDATE assets SET ref_url_at = ref_url_at - 6 * 3600 WHERE id = ?').run(ref.slice(2));
  const uploads = mock.calls.filter((c) => c.path === '/creative/api/reference').length;
  r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'again', seconds: 10, refs: job.params.refs });
  assert.equal(r.status, 200);
  assert.equal(mock.calls.filter((c) => c.path === '/creative/api/reference').length, uploads + 1);
  const again = JSON.parse(mock.calls.filter((c) => c.path === '/v1/videos').at(-1).body.toString());
  assert.notEqual(again.images[0], imageUrl);
  assert.equal(again.prompt, 'again\n\nReferences: @image1.', 'tags the user did not write are added');
  await drivePolling(r.data.job.id);
  r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 10, images: [imageUrl], refs: { images: [ref] } });
  assert.equal(r.data.error, 'BAD_REFS', 'links and library files are not mixed in one row');
  r = await alice('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 10, images: [null] });
  assert.match(r.data.message, /не загрузился/);
  const page = await fetch(`${base}/app.js`);
  assert.equal(page.headers.get('cache-control'), 'no-cache', 'a deploy reaches open browsers at once');
});

test('failed task is refunded exactly once', async () => {
  mock.behaviour.failNext = true;
  let r = await alice('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'Plov', seconds: 8 });
  assert.equal(r.status, 200);
  const before = r.data.balance;
  assert.equal(await drivePolling(r.data.job.id), 'failed');
  jobs.failAndRefund(r.data.job.id, 'again'); // idempotent
  r = await alice('GET', '/api/wallet');
  assert.equal(r.data.balance, before + 4500);
  assert.equal(r.data.transactions.filter((t) => t.type === 'refund').length, 1);
});

test('upstream 4xx refunds immediately; 5xx holds money for review', async () => {
  const start = (await alice('GET', '/api/wallet')).data.balance;

  mock.behaviour.createStatus = 400;
  let r = await alice('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'A', seconds: 5 });
  assert.equal(r.data.job.status, 'failed');
  assert.equal(r.data.job.refunded, true);
  assert.equal(r.data.balance, start);

  mock.behaviour.createStatus = 502;
  r = await alice('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'B', seconds: 5 });
  assert.equal(r.data.job.status, 'review');
  assert.equal(r.data.balance, start - 4500);
  const reviewId = r.data.job.id;

  r = await admin('GET', '/api/admin/jobs?status=review');
  assert.equal(r.data.jobs.length, 1);
  r = await admin('POST', `/api/admin/jobs/${reviewId}/refund`, {});
  assert.equal(r.status, 200);
  assert.equal((await admin('POST', `/api/admin/jobs/${reviewId}/refund`, {})).status, 400);
  assert.equal((await alice('GET', '/api/wallet')).data.balance, start);
});

test('lost create reply: the 888API usage log finds the task or shows it failed', async () => {
  const start = (await alice('GET', '/api/wallet')).data.balance;
  const make = async (prompt) => (await alice('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt, seconds: 5 })).data.job;

  // Accepted and charged, but the reply was a 502: the task number comes from the log.
  mock.behaviour.createLost = 'charged';
  let job = await make('lost but created');
  assert.equal(job.status, 'review');
  assert.match(job.error, /502/);
  let r = await alice('POST', `/api/jobs/${job.id}/check`);
  assert.equal(r.status, 200);
  assert.equal(r.data.job.status, 'queued');
  assert.match(r.data.job.taskId, /^task_/);
  assert.ok(mock.tasks.has(r.data.job.taskId));
  assert.equal(await drivePolling(job.id), 'completed');
  const posts = mock.calls.filter((c) => c.method === 'POST' && c.path === '/v1/videos' && c.body.toString().includes('lost but created'));
  assert.equal(posts.length, 1, 'never resubmitted');

  // The call is in the log as an error and nothing was charged: refund.
  mock.behaviour.createLost = 'error';
  job = await make('lost and rejected');
  assert.equal((await alice('GET', '/api/wallet')).data.balance, start - 4500 * 2);
  r = await alice('POST', `/api/jobs/${job.id}/check`);
  assert.equal(r.data.job.status, 'failed');
  assert.equal(r.data.job.refunded, true);
  assert.match(r.data.job.error, /прочитать файл-референс/, "put in plain Russian");
  assert.match(r.data.job.errorOriginal, /video_reference_unavailable/, "the service's words are kept");
  assert.equal((await alice('GET', '/api/wallet')).data.balance, start - 4500);

  // Nothing in the log yet: stays in review with an explanation.
  mock.behaviour.createStatus = 502;
  job = await make('lost, no trace');
  r = await alice('POST', `/api/jobs/${job.id}/check`);
  assert.equal(r.data.job.status, 'review');
  assert.match(r.data.job.reviewNote, /нет записи/);

  // Another user cannot check it; the owner can enter the number from the console.
  assert.equal((await bob('POST', `/api/jobs/${job.id}/check`)).status, 404);
  r = await admin('POST', `/api/admin/jobs/${job.id}/resume`, { taskId: 'task_doesnotexist' });
  assert.equal(r.status, 400);
  const used = db.prepare('SELECT task_id FROM jobs WHERE task_id IS NOT NULL').get().task_id;
  r = await admin('POST', `/api/admin/jobs/${job.id}/resume`, { taskId: used });
  assert.equal(r.status, 400, 'a number already used by another video');
  mock.tasks.set('task_fromconsole1', { id: 'task_fromconsole1', payload: {}, polls: 0, fail: false });
  r = await admin('POST', `/api/admin/jobs/${job.id}/resume`, { taskId: 'task_fromconsole1' });
  assert.equal(r.status, 200);
  assert.equal(r.data.job.status, 'queued');
  assert.equal(await drivePolling(job.id), 'completed');

  // A record of a video still being sent is not taken for this one.
  mock.behaviour.createStatus = 502;
  job = await make('lost while another is sent');
  db.prepare('UPDATE jobs SET request_id = NULL WHERE id = ?').run(job.id);
  const sending = db.prepare(`SELECT id FROM jobs WHERE status = 'completed' AND model = 'seedance2.0-903-fast' LIMIT 1`).get().id;
  db.prepare(`UPDATE jobs SET status = 'submitting', task_id = NULL WHERE id = ?`).run(sending);
  mock.tasks.set('task_inflight001', { id: 'task_inflight001', payload: {}, polls: 0, fail: false });
  mock.addLog({ type: 2, model_name: 'seedance2.0-903-fast', content: '异步任务 task_inflight001' });
  r = await alice('POST', `/api/jobs/${job.id}/check`);
  assert.equal(r.data.job.status, 'review');
  assert.equal(r.data.job.taskId, null);
  db.prepare(`UPDATE jobs SET status = 'completed', task_id = 'task_inflight001' WHERE id = ?`).run(sending);
  assert.equal((await admin('POST', `/api/admin/jobs/${job.id}/refund`, {})).status, 200);

  // No request number (the call timed out): matched by model and time.
  mock.behaviour.createStatus = 502;
  job = await make('timed out');
  db.prepare('UPDATE jobs SET request_id = NULL WHERE id = ?').run(job.id);
  mock.tasks.set('task_bytime0001', { id: 'task_bytime0001', payload: {}, polls: 0, fail: false });
  mock.addLog({ type: 2, model_name: 'seedance2.0-903-fast', content: '异步任务 task_bytime0001' });
  r = await alice('POST', `/api/jobs/${job.id}/check`);
  assert.equal(r.data.job.status, 'queued');
  assert.equal(r.data.job.taskId, 'task_bytime0001');
});

test('no working channel at 888API: refused at once, model flagged, old reviews settled', async () => {
  // Here the refusal itself is checked: no other channel of the model is tried (channels.test.js covers that).
  await admin('PUT', '/api/admin/settings', { autoFailover: 'off' });
  const start = (await alice('GET', '/api/wallet')).data.balance;
  const noChannel = {
    error: { message: 'No available channel for model DM-sd2.5 under group vip (distributor)', type: 'new_api_error', code: 'model_not_found' },
  };
  mock.behaviour.createStatus = 503;
  mock.behaviour.createBody = noChannel;
  let r = await alice('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'no channel', seconds: 5 });
  assert.equal(r.data.job.status, 'failed', 'a 503 model_not_found is a refusal, not an unknown outcome');
  assert.equal(r.data.job.refunded, true);
  assert.match(r.data.job.error, /недоступна/);
  assert.equal((await alice('GET', '/api/wallet')).data.balance, start);
  let fast = (await alice('GET', '/api/models')).data.models.find((m) => m.id === 'seedance2.0-903-fast');
  assert.ok(fast.down?.since, 'the studio warns about the model');

  // A later accepted video clears the warning.
  r = await alice('POST', '/api/jobs', { model: 'seedance2.0-903-fast', prompt: 'channel back', seconds: 5 });
  assert.equal(r.data.job.status, 'queued');
  fast = (await alice('GET', '/api/models')).data.models.find((m) => m.id === 'seedance2.0-903-fast');
  assert.equal(fast.down, null);
  await drivePolling(r.data.job.id);

  // A video left in review by an older version (no request number): the log shows the refusal.
  const old = Math.floor(Date.now() / 1000) - 86400 + 3600;
  db.prepare(
    `INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, created_at, updated_at, error)
     SELECT 'old-review', id, 'minimax-h3-480p-t', 'old', '{"seconds":6}', 'review', 1000, 1, 1700, ?, ?, 'HTTP 503' FROM users WHERE login = ?`,
  ).run(old, old, '+998901234567');
  mock.addLog({ type: 5, model_name: 'minimax-h3-480p-t', created_at: old + 63, content: 'No available channel for model DM-sd2.5 under group vip (distributor)' });
  r = await alice('POST', '/api/jobs/old-review/check');
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /недоступна/);
  await admin('PUT', '/api/admin/settings', { autoFailover: 'on' });
});

test('admin settings change prices; admin balance adjustments', async () => {
  let r = await admin('PUT', '/api/admin/settings', { markupPercent: 50, hiddenModels: ['minimax-h3-480p-t'], featuredModels: ['seedance2.0-903-fast'] });
  assert.equal(r.status, 200);
  r = await alice('GET', '/api/models');
  const fast = r.data.models.find((m) => m.id === 'seedance2.0-903-fast');
  assert.equal(fast.prices[5], 5100); // 2 × 1700 × 1.5
  assert.equal(fast.featured, true);
  assert.ok(!r.data.models.some((m) => m.id === 'minimax-h3-480p-t'));

  r = await admin('GET', '/api/admin/models');
  assert.ok(r.data.models.some((m) => m.id === 'minimax-h3-480p-t' && m.hidden));

  const bal = (await alice('GET', '/api/wallet')).data.balance;
  r = await admin('POST', `/api/admin/users/${aliceId}/balance`, { amount: -(bal + 1) });
  assert.equal(r.status, 400, 'cannot go negative');
  r = await admin('POST', `/api/admin/users/${aliceId}/balance`, { amount: 10000, note: 'gift' });
  assert.equal(r.data.balance, bal + 10000);

  r = await admin('GET', '/api/admin/overview');
  assert.equal(r.data.wallet.wallet_balance, 123.45);
  assert.equal(r.data.users, 3);

  r = await admin('POST', `/api/admin/users/${aliceId}/block`, { blocked: true });
  assert.equal((await alice('GET', '/api/me')).status, 401, 'blocked user is logged out');
});

test('reference tags are tied to the prompt', async () => {
  const { linkRefTags } = await import('../src/jobs.js');
  assert.equal(linkRefTags('кот', { image: 2, video: 1 }), 'кот\n\nReferences: @image1, @image2, @video1.');
  assert.equal(linkRefTags('кот как на @image2', { image: 2 }), 'кот как на @image2\n\nReferences: @image1.');
  assert.equal(linkRefTags('@Image1 и @image2', { image: 2 }), '@Image1 и @image2', 'all written: nothing added');
  assert.equal(linkRefTags('просто текст', {}), 'просто текст');
  assert.equal(linkRefTags('@image10 крупно', { image: 10 }).includes('@image1,'), true, '@image10 does not count as @image1');
  assert.throws(() => linkRefTags('как @image3', { image: 2 }), (e) => e.code === 'BAD_REF_TAG' && /@image3/.test(e.message));
  assert.throws(() => linkRefTags('под @audio1', { image: 1 }), (e) => e.code === 'BAD_REF_TAG');
  // The same tag may be written several times: each mention is checked, nothing is added twice.
  assert.equal(linkRefTags('@image1 идёт, @image1 машет, рядом @image2', { image: 2 }), '@image1 идёт, @image1 машет, рядом @image2');
  assert.equal(linkRefTags('@image2 и снова @image2', { image: 2 }), '@image2 и снова @image2\n\nReferences: @image1.');
  assert.throws(() => linkRefTags('@image1 и @image1 и @image3', { image: 2 }), (e) => e.code === 'BAD_REF_TAG' && /@image3/.test(e.message));
});

test('888 video models without specs are read from their description (kk-muse)', async () => {
  const { specsOf } = await import('../src/pricing.js');
  const s = specsOf({
    model_name: 'kk-muse-10s',
    tags: 'kk-muse,video,720p',
    supported_endpoint_types: ['openai', 'video-create', 'task-query'],
    description: 'kk-muse 视频模型，720P，时长固定 10 秒；最多 4 张参考图，不支持参考视频/参考音频；支持 16:9 / 9:16；支持真人写实（不卡脸）；0.8 元/条。',
  });
  assert.deepEqual(s.durations, [10]);
  assert.deepEqual(s.resolutions, ['720P']);
  assert.deepEqual(s.ratios, ['16:9', '9:16']);
  assert.equal(s.max_images, 4);
  assert.equal(s.type, 'video');
  // Not a video model: nothing is made up.
  assert.deepEqual(specsOf({ model_name: 'x', tags: 'chat', description: '720P，时长固定 10 秒' }), {});
  // Real specs win.
  assert.equal(specsOf({ specs: { type: 'image' }, tags: 'video' }).type, 'image');
});
