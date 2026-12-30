// «Ролик из идеи», heroes, and «Продлить».
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, PNG_BYTES } from './mock888.js';
import { createKieMock, MOCK_KIE_KEY } from './mockKie.js';
import { heroText, dropHero } from '../public/heroes.js';
import { frameRequest, snap } from '../public/film.js';

const mock = createMock();
const kieMock = createKieMock();
let base;
let server;
let db;
let jobs;
let cookie = '';

async function call(method, url, body, headers = {}) {
  const raw = Buffer.isBuffer(body);
  const res = await fetch(base + url, {
    method,
    headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) [cookie] = set.split(';');
  return { status: res.status, data: await res.json().catch(() => null) };
}

before(async () => {
  const mockPort = await mock.listen();
  const kiePort = await kieMock.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true', API_BASE: `http://127.0.0.1:${mockPort}`, API_KEY: MOCK_KEY,
    KIE_API_KEY: MOCK_KIE_KEY, KIE_API_BASE: `http://127.0.0.1:${kiePort}`, KIE_UPLOAD_BASE: `http://127.0.0.1:${kiePort}`,
    USD_UZS_RATE: '12000', DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-film-')), PORT: '0', HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com', ADMIN_PASSWORD: 'mypassword', CNY_UZS_RATE: '1700', CBU_URL: 'http://127.0.0.1:9', RATE_SOURCE: 'manual', POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  jobs = await import('../src/jobs.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' })).status, 200);
});
after(async () => {
  server?.close();
  await mock.close();
  await kieMock.close();
});

const photo = async () => (await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png' })).data.ref;
let hero;
let ref;

test('heroes are kept with their photos; a deleted photo leaves the hero', async () => {
  ref = await photo();
  assert.equal((await call('POST', '/api/heroes', { name: '', kind: 'person', refs: [ref] })).status, 400);
  assert.equal((await call('POST', '/api/heroes', { name: 'Азиз', kind: 'person', refs: [] })).status, 400);
  assert.equal((await call('POST', '/api/heroes', { name: 'Азиз', kind: 'person', refs: ['a:nope'] })).status, 404);
  const r = await call('POST', '/api/heroes', { name: '«Азиз»', kind: 'person', note: 'в синей куртке', refs: [ref, ref] });
  [hero] = r.data.heroes;
  assert.deepEqual([hero.name, hero.kind, hero.refs], ['Азиз', 'person', [ref]]);
  const extra = await photo();
  let up = await call('PUT', `/api/heroes/${hero.id}`, { ...hero, refs: [ref, extra] });
  assert.equal(up.data.heroes[0].refs.length, 2);
  await call('DELETE', `/api/assets/${extra.slice(2)}`);
  up = await call('GET', '/api/heroes');
  assert.deepEqual(up.data.heroes[0].refs, [ref]);
});

test('the script: scenes are read, cleaned, tied to heroes and paid once', async () => {
  let asked;
  let n = 0;
  mock.chatAnswer = (p) => {
    asked = p;
    // The first answer is not a script: one more try.
    if (!n++) return 'Конечно! Вот сценарий';
    return `\`\`\`json\n${JSON.stringify({ title: 'Плов', look: 'warm light', scenes: [
      { title: 'Утро', seconds: 40, who: ['азиз', 'Кто-то'], image: 'Азиз at the cauldron', motion: 'steam rises', line: 'Доброе утро' },
      { title: 'Пусто', image: '' },
      { title: 'Стол', seconds: 'x', image: 'friends at a table', motion: 'they laugh', line: 'Ждём вас' },
    ] })}\n\`\`\``;
  };
  const before = db.prepare("SELECT COUNT(*) AS c FROM jobs WHERE kind = 'text'").get().c;
  const r = await call('POST', '/api/film/script', { idea: 'Реклама чайханы', seconds: 30, ratio: '9:16', lang: 'uz', heroes: [hero.id] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.scenes.map((s) => [s.seconds, s.who, s.line]), [[10, [hero.id], 'Доброе утро'], [5, [], 'Ждём вас']]);
  const system = asked.messages[0].content;
  assert.match(system, /Exactly 5 scenes/);
  assert.match(system, /Uzbek/);
  assert.match(system, /Азиз \(person: в синей куртке\)/);
  const rows = db.prepare("SELECT params, cost_cny FROM jobs WHERE kind = 'text'").all();
  assert.equal(rows.length - before, 1);
  assert.equal(JSON.parse(rows.at(-1).params).usage.prompt_tokens, 2000); // both tries are counted
  mock.chatAnswer = () => 'нет';
  assert.equal((await call('POST', '/api/film/script', { idea: 'x' })).status, 502);
  mock.chatAnswer = undefined;
  assert.equal((await call('POST', '/api/film/script', { idea: ' ' })).status, 400);
});

test('films are saved and belong to their owner', async () => {
  const { data: { id } } = await call('POST', '/api/films', { title: 'Плов', data: { idea: 'x', scenes: [] } });
  await call('PUT', `/api/films/${id}`, { title: 'Плов 2', data: { idea: 'y' } });
  assert.deepEqual((await call('GET', `/api/films/${id}`)).data, { id, title: 'Плов 2', data: { idea: 'y' } });
  assert.equal((await call('POST', '/api/films', { title: 'x', data: [] })).status, 400);
  const mine = cookie;
  cookie = '';
  assert.equal((await call('GET', `/api/films/${id}`)).status, 401);
  cookie = mine;
  await call('DELETE', `/api/films/${id}`);
  assert.equal((await call('GET', `/api/films/${id}`)).status, 404);
});

test('a frame request names the heroes by their pictures and respects the limit', () => {
  const heroes = [{ id: '1', name: 'Аня', note: '', refs: ['a:1', 'a:2'] }, { id: '2', name: 'Tea', note: 'red (box)', refs: ['a:3'] }, { id: '3', name: 'Дом', note: '', refs: ['a:4'] }];
  const r = frameRequest({ image: 'Таня и Аня drink Tea', who: ['1', '2', '3'] }, 'soft light', heroes, 3);
  assert.deepEqual(r.images, ['a:1', 'a:2', 'a:3']);
  assert.match(r.prompt, /^Таня и Аня \(@image1, @image2\) drink Tea \(@image3; red ,box,\)/);
  assert.match(r.prompt, /Style: soft light$/);
  assert.deepEqual(r.left, ['Дом']);
  assert.equal(heroText('', heroes[0], 2), 'Аня (@image2, @image3)');
  assert.equal(dropHero('Кот @image1 и Аня (@image2, @image3; в шляпе) у @image4', [2, 3]), 'Кот @image1 и Аня у @image2');
  assert.equal(snap([5, 10], 6), 10);
  assert.equal(snap([4, 8], 10), 8);
});

async function finished(id) {
  for (let i = 0; i < 6; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(id);
    await jobs.pollTick();
    const j = (await call('GET', `/api/jobs?ids=${id}`)).data.jobs[0];
    if (['completed', 'failed'].includes(j.status)) return j;
  }
  return null;
}

test('«Продлить»: kie.ai adds seconds to its own Gemini Omni video, others are refused', async () => {
  const made = await call('POST', '/api/jobs', { model: 'gemini-omni-1.2-flash', prompt: 'A walk', seconds: 8, ratio: '9:16', resolution: '720P', refs: { images: [ref] } });
  assert.equal(made.status, 200, JSON.stringify(made.data));
  const src = made.data.job;
  assert.ok((await call('GET', `/api/jobs/${src.id}/extend`)).data.why); // not ready yet
  assert.equal((await finished(src.id)).status, 'completed');
  const o = (await call('GET', `/api/jobs/${src.id}/extend`)).data.native;
  assert.equal(o.from, 8);
  assert.equal(o.prices[5], 45 * 60); // 9 credits a second

  assert.equal((await call('POST', `/api/jobs/${src.id}/extend`, { prompt: 'x', seconds: 12 })).status, 400);
  const r = await call('POST', `/api/jobs/${src.id}/extend`, { prompt: 'She turns and smiles', seconds: 8, requestKey: 'extend-key-1' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.params.seconds, 16);
  assert.equal(r.data.job.costCredits, 72);
  const sent = JSON.parse(kieMock.calls.filter((c) => c.path.endsWith('/createTask')).at(-1).body);
  assert.equal(sent.model, 'google/gemini-omni-flash-1-2-extend');
  assert.deepEqual([sent.input.task_id, sent.input.duration, sent.input.image_urls.length], [src.taskId, 8, 1]);
  const twin = await call('POST', `/api/jobs/${src.id}/extend`, { prompt: 'She turns and smiles', seconds: 8, requestKey: 'extend-key-2' });
  assert.equal(twin.data.error, 'DUPLICATE');
  const long = await finished(r.data.job.id);
  assert.equal(long.status, 'completed');
  assert.match((await call('GET', `/api/jobs/${long.id}/extend`)).data.why, /15/); // 16 seconds: too long to go on

  db.prepare("UPDATE jobs SET params = json_set(params, '$.resolution', '1080P') WHERE id = ?").run(src.id);
  assert.match((await call('GET', `/api/jobs/${src.id}/extend`)).data.why, /720P/);
  db.prepare("UPDATE jobs SET status = 'failed' WHERE id = ?").run(long.id);
  assert.deepEqual((await call('GET', `/api/jobs/${long.id}/alternatives`)).data, { alternatives: [] });
});
