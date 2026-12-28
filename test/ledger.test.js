// The usage log numbers its records anew at every reading: a charge must still be counted once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-ledger-'));
const { db, dedupeLedger, ledgerKey } = await import('../src/db.js');

test('a record keeps its key; different records differ', () => {
  const r = { provider: '888', at: 100, type: 2, model: 'm', quota: 625000, requestId: 'q1', taskId: 'task_1', content: 'x' };
  assert.equal(ledgerKey(r), ledgerKey({ ...r, content: 'x again' }));
  for (const other of [{ requestId: 'q2' }, { type: 6 }, { quota: 1 }, { provider: 'brioi' }, { requestId: null }]) assert.notEqual(ledgerKey(r), ledgerKey({ ...r, ...other }));
  assert.notEqual(ledgerKey({ ...r, requestId: null }), ledgerKey({ ...r, requestId: null }, 1));
});

test('charges stored twice become one and the video shows what was really paid', () => {
  const user = db.prepare('SELECT id FROM users LIMIT 1').get()?.id
    ?? db.prepare("INSERT INTO users(login, password_hash, created_at) VALUES('u', 'x', 0)").run().lastInsertRowid;
  const job = db.prepare("INSERT INTO jobs(id, user_id, model, prompt, status, cost_uzs, cost_cny, rate, money_charged, money_refunded, created_at, updated_at) VALUES(?, ?, 'm', 'p', 'completed', 0, 0, 0, ?, 0, 0, 0)");
  job.run('a', user, 2.5);
  job.run('b', user, 5);
  const add = db.prepare("INSERT INTO ledger(key, at, type, model, quota, cny, request_id, task_id, content, job_id, seen_at) VALUES(?, 100, 2, 'm', ?, ?, ?, NULL, '', ?, 0)");
  add.run('id:1|100|2|625000', 625000, 1.25, 'q1', null);
  add.run('id:2|100|2|625000', 625000, 1.25, 'q1', 'a');
  add.run('id:1|100|2|2500000', 2500000, 5, 'q2', 'b');
  dedupeLedger();
  assert.deepEqual(db.prepare('SELECT request_id AS r, job_id AS j FROM ledger ORDER BY id').all().map((x) => [x.r, x.j]), [['q1', 'a'], ['q2', 'b']]);
  assert.deepEqual(db.prepare('SELECT money_charged AS c FROM jobs ORDER BY id').all().map((x) => x.c), [1.25, 5]);
  dedupeLedger();
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM ledger').get().c, 2);
});
