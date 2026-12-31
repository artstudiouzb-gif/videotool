import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'notices-'));
process.env.API_BASE = 'http://127.0.0.1:9';
const { noticeHash, translationProblem } = await import('../src/noticeParse.js');
const notices = await import('../src/notices.js');
const { config } = await import('../src/config.js');
const { pending, merge } = await import('../scripts/noticeTranslations.js');

const zh = { id: 'a', publishedAt: 1000, kind: 'new', title: '888API 上新 · MF-G-HappyWan', body: '480p 3.50 元/条，12 月 31 日开放，1 万积分' };
const ru = { title: 'Новинка 888API · MF-G-HappyWan', body: '480p: ¥3,50 за ролик, открыто 31.12, 10000 баллов' };
const uz = { title: '888API yangiligi · MF-G-HappyWan', body: '480p: har bir rolik ¥3.50, 31.12 dan ochiq, 10000 ball' };
const answer = (n = zh) => ({ id: n.id, hash: noticeHash(n), ru, uz });

test('a translation must keep numbers and model names', () => {
  assert.equal(translationProblem(zh, ru), null);
  assert.equal(translationProblem(zh, uz), null);
  assert.match(translationProblem(zh, { ...ru, body: ru.body.replace('3,50', '4,50') }), /lost 3; added 4/);
  assert.match(translationProblem(zh, { ...ru, title: 'Новинка 888API · HappyWan' }), /names lost: MF-G-HappyWan/);
  assert.match(translationProblem(zh, { title: zh.title, body: zh.body.replace('1 万', '10000') }), /Chinese/);
  assert.ok(translationProblem(zh, { ...ru, body: '' }));
  assert.ok(translationProblem(zh, null));
  assert.ok(translationProblem(zh, { title: 1, body: [] }));
});

test('the program shows a translation only for the wording it was made from', () => {
  notices.storeNotices([zh]);
  const shown = () => notices.listNotices(1).notices.find((n) => n.id === 'a');
  assert.equal(shown().ru, null);
  for (const junk of [null, [], 'x', {}, { items: { a: null, b: {} } }, { items: { a: { ...answer(), hash: 'old' } } }]) assert.equal(notices.storeTranslations(junk), 0);
  assert.equal(notices.storeTranslations({ items: { a: answer() } }), 1);
  assert.deepEqual([shown().ru, shown().uz, shown().title], [ru, uz, zh.title]);
  notices.storeNotices([{ ...zh, body: '480p 9.99 元/条' }]);
  assert.equal(shown().ru, null, '888API changed the text');
});

test('no file, no network: nothing breaks', async () => {
  assert.equal(config.noticesTranslationsUrl, '', 'tests stay off the network');
  assert.equal(await notices.fetchTranslations(), 0);
  config.noticesTranslationsUrl = 'http://127.0.0.1:9/x.json';
  assert.equal(await notices.fetchTranslations(), 0);
});

test('the job: what to translate, checking the answer, forgetting old notices', () => {
  const file = { items: { gone: { hash: 'x' } } };
  assert.deepEqual(pending([zh], file).map((n) => n.id), ['a']);
  const r = merge([zh], file, [answer(), { ...answer(), id: 'nope' }]);
  assert.equal(r.added, 1);
  assert.deepEqual(r.problems, [{ id: 'nope', problem: 'no such notice' }]);
  assert.deepEqual(Object.keys(r.file.items), ['a']);
  assert.equal(pending([zh], r.file).length, 0);
  assert.equal(pending([{ ...zh, body: '改' }], r.file).length, 1, 'a changed notice is translated again');
  assert.match(merge([zh], file, [{ ...answer(), uz: { ...uz, body: 'x' } }]).problems[0].problem, /^uz: /);
});

test('only the three newest notices are listed and translated', () => {
  const many = [1, 2, 3, 4, 5].map((i) => ({ ...zh, id: `m${i}`, publishedAt: 5000 + i }));
  assert.deepEqual(pending(many, { items: {} }).map((n) => n.id), ['m5', 'm4', 'm3']);
  notices.storeNotices(many);
  assert.deepEqual(notices.listNotices(1).notices.map((n) => n.id), ['m5', 'm4', 'm3']);
  notices.markSeen(1);
  assert.equal(notices.unreadCount(1), 0);
});
