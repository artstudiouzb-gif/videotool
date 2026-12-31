// A video that waits far too long: the warning, the service's own words, no second paid task.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serviceNote, stuckInfo } from '../src/stuck.js';
import { retryableError } from '../src/channels.js';
import { explainError } from '../src/errorText.js';

const NOTE = '本站已保留核验回执，生成服务是否受理尚未确认，请勿重复提交。';
const T = 1_800_000_000;
const job = (over = {}) => ({ kind: 'video', provider: '888', status: 'queued', task_id: 'task_abc', model: 'QD-L-Seedance2.5', created_at: T, attempts: null, service_note: null, money_charged: null, ...over });

test('a normal wait says nothing; after an hour there is a warning with a text for support', () => {
  assert.equal(stuckInfo(job(), T + 3599, true), null);
  const s = stuckInfo(job({ money_charged: 5.55 }), T + 3600, true);
  assert.equal(s.unconfirmed, false);
  assert.match(s.support, /task_abc/);
  assert.match(s.support, /QD-L-Seedance2\.5/);
  assert.match(s.support, /5\.55 元/);
  assert.match(s.support, /2027-01-15 16:00:00/); // Beijing time
  assert.equal(s.contact.qq, '1062453479');
  assert.equal(stuckInfo(job({ provider: 'kie' }), T + 3600, true).contact, null);
  assert.ok(stuckInfo(job({ status: 'in_progress' }), T + 3600, true));
});

test('the service saying "not confirmed" warns after ten minutes', () => {
  assert.equal(stuckInfo(job({ service_note: NOTE }), T + 599, true), null);
  const s = stuckInfo(job({ service_note: NOTE }), T + 600, true);
  assert.equal(s.unconfirmed, true);
  assert.equal(s.original, NOTE);
});

test('finished, unsent and home-made videos and pictures are never stuck', () => {
  for (const over of [{ status: 'completed' }, { status: 'failed' }, { status: 'review' }, { task_id: null }, { provider: 'local' }, { kind: 'image' }]) {
    assert.equal(stuckInfo(job(over), T + 9e5, true), null, JSON.stringify(over));
  }
});

test('another channel starts the clock anew', () => {
  const attempts = JSON.stringify([{ model: 'x', at: T + 3000 }]);
  assert.equal(stuckInfo(job({ attempts }), T + 4000, true), null);
  assert.ok(stuckInfo(job({ attempts }), T + 6600, true));
});

test('users of a shared service get the warning without the owner\'s support text', () => {
  assert.deepEqual(stuckInfo(job({ service_note: NOTE }), T + 3600, false), { unconfirmed: true, original: null, support: null, contact: null });
});

test('the note is found wherever the service puts it', () => {
  for (const task of [{ error: { message: NOTE } }, { error: NOTE }, { fail_reason: NOTE }, { message: NOTE }, { data: { fail_reason: NOTE } }]) assert.equal(serviceNote(task), NOTE);
  assert.equal(serviceNote({ status: 'queued', error: null, message: '' }), null);
  assert.equal(serviceNote(undefined), null);
});

test('an unconfirmed task is never sent to another channel by itself', () => {
  assert.equal(retryableError(NOTE), false);
  assert.equal(retryableError('生成失败'), true);
  assert.match(explainError(NOTE).text, /Не отправляйте это видео повторно/);
});

test('the server keeps the service\'s words and shows the warning; the finished video clears it', async () => {
  const [{ createMock, MOCK_KEY }, fs, os, path] = await Promise.all([import('./mock888.js'), import('node:fs'), import('node:os'), import('node:path')]);
  const mock = createMock();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true', API_BASE: `http://127.0.0.1:${await mock.listen()}`, API_KEY: MOCK_KEY, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-stuck-')),
    ADMIN_LOGIN: 'me@example.com', ADMIN_PASSWORD: 'mypassword', STORE_VIDEOS: 'false', RATE_SOURCE: 'manual', CNY_UZS_RATE: '1700', CBU_URL: 'http://127.0.0.1:9',
  });
  const { db, now } = await import('../src/db.js');
  const jobs = await import('../src/jobs.js');
  const made = await fetch(`${process.env.API_BASE}/v1/videos`, { method: 'POST', headers: { Authorization: `Bearer ${MOCK_KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'm', prompt: 'p' }) }).then((r) => r.json());
  db.prepare("INSERT INTO users(login, password_hash, created_at) VALUES('u', 'x', 1)").run();
  const uid = db.prepare('SELECT id FROM users').get().id;
  db.prepare(`INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, created_at, updated_at, task_id, next_poll_at)
    VALUES('j1', ?, 'QD-L-Seedance2.5', 'p', '{}', 'queued', 0, 5.55, 1700, '888', ?, 1, ?, 0)`).run(uid, now() - 5400, made.id || made.task_id);
  const poll = async () => { db.prepare('UPDATE jobs SET next_poll_at = 0').run(); await jobs.pollTick(); return jobs.getJob('j1'); };
  mock.behaviour.holdNote = NOTE;
  let j = await poll();
  assert.equal(j.status, 'queued');
  assert.equal(j.stuck.unconfirmed, true);
  assert.equal(j.stuck.original, NOTE);
  assert.ok(j.stuck.support.includes(j.taskId));
  mock.behaviour.holdNote = null;
  j = await poll();
  assert.equal(j.stuck.unconfirmed, false);
  j = await poll();
  assert.equal(j.status, 'completed');
  assert.equal(j.stuck, null);
  await mock.close();
});
