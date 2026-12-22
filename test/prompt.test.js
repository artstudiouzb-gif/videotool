// «Улучшить» and the roles of references.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY } from './mock888.js';
import { systemPrompt, checkAnswer, correction, tidy, shotPlan } from '../src/promptGuide.js';

const mock = createMock();
let base;
let server;
let jobs;
let cookie = '';

before(async () => {
  const port = await mock.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true', API_BASE: `http://127.0.0.1:${port}`, API_KEY: MOCK_KEY,
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-prompt-')), PORT: '0', HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com', ADMIN_PASSWORD: 'mypassword', CNY_UZS_RATE: '1700', CBU_URL: 'http://127.0.0.1:9', RATE_SOURCE: 'manual', POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  jobs = await import('../src/jobs.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'me@example.com', login: 'me@example.com', password: 'mypassword' }) });
  assert.equal(r.status, 200);
  cookie = r.headers.get('set-cookie').split(';')[0];
});
after(async () => { server?.close(); await mock.close(); });

async function enhance(body) {
  const r = await fetch(`${base}/api/prompt/enhance`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });
  return { status: r.status, data: await r.json() };
}
const none = { image: 0, video: 0, audio: 0 };
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

test('each model gets its own rules, the length sets the shots', () => {
  const p = (name, o = {}) => systemPrompt({ mode: 'video', model: { id: name, name }, seconds: 12, ratio: '9:16', counts: none, promptMax: 5000, ...o });
  assert.match(p('seedance-2-fast'), /Do not write seconds/);
  assert.match(p('seedance2.0-720p'), /Do not write seconds/);
  for (const id of ['seedance2.5-720p-mix', 'brioi/seedance-2-5', 'brioi/seedance-2-6']) assert.match(p(id), /"\[0-4s\]".*ending at 12s/, id);
  assert.match(p('kling-4.0'), /Kling:/);
  assert.match(p('brioi/minimax-h3'), /MiniMax:/);
  assert.match(p('happywan'), /Wan:/);
  assert.match(p('omni-fast'), /single continuous shot/);
  assert.match(p('kling-4.0', { seconds: 5 }), /one shot with one clear action/);
  assert.match(p('x', { model: { id: 'x', sound: false } }), /only when the user asks/);
  assert.match(systemPrompt({ mode: 'image', model: { id: 'gpt-image-2' }, counts: none }), /GPT Image:/);
  for (let s = 1; s <= 60; s++) assert.ok(shotPlan(s)[0] <= shotPlan(s)[1], s);
});

test('references: roles, frames', () => {
  const s = systemPrompt({ mode: 'video', seconds: 5, counts: { image: 2, video: 1, audio: 0 }, roles: { images: ['person', null], videos: ['camera'] } });
  assert.match(s, /@image1: the person/);
  assert.match(s, /@image2: a picture/);
  assert.match(s, /@video1: the camera movement/);
  const f = systemPrompt({ mode: 'video', seconds: 5, frames: true, counts: { image: 2, video: 0, audio: 0 } });
  assert.match(f, /FIRST frame/);
  assert.match(f, /arrives naturally at the last/);
});

test('the answer is checked: tags, quoted words, seconds, length', () => {
  const ctx = { mode: 'video', seconds: 10, counts: { image: 2, video: 0, audio: 0 }, promptMax: 200 };
  const idea = '@image1 говорит «Скидка до пятницы»';
  assert.equal(checkAnswer(idea, '[0-5s] @image1 says "Скидка до пятницы". [5-10s] @image2 behind.', ctx), null);
  const bad = checkAnswer(idea, '[0-12s] @image3 says "Discount until Friday"', ctx);
  assert.deepEqual([bad.lost, bad.extra, bad.quotes, bad.late, bad.long], [['@image1'], ['@image3'], ['Скидка до пятницы'], true, false]);
  assert.match(correction(bad, ctx), /@image1[\s\S]*@image3[\s\S]*Скидка до пятницы[\s\S]*10s/);
  assert.equal(tidy('A cat @image3 runs.', bad, ctx), 'A cat runs.');
  assert.ok(tidy(`${'Long sentence here. '.repeat(20)}`, null, ctx).length <= 200);
  assert.equal(checkAnswer('a “b c” d', 'x', { ...ctx, frames: true }).quotes.length, 1);
});

test('the text model sees the pictures, the model and the length; a wrong answer is asked again', async () => {
  const answers = ['A woman smiles.', '@image1 smiles and says "Салом".'];
  mock.chatAnswer = () => answers.shift();
  mock.chats.length = 0;
  const r = await enhance({ text: '@image1 говорит «Салом»', mode: 'video', model: 'seedance2.5-720p-mix', seconds: 5, ratio: '9:16', counts: { image: 1 }, roles: { images: ['person'] }, pictures: [{ tag: '@image1', data: JPG }, { tag: '@image9', data: JPG }, { tag: '@image1', data: 'https://evil.example/x' }] });
  mock.chatAnswer = null;
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.text, '@image1 smiles and says "Салом".');
  assert.equal(r.data.saw, 1);
  assert.equal(r.data.lostQuotes, undefined);
  assert.equal(r.data.costCny, 0.0048, 'both requests are counted');
  const [first, second] = mock.chats;
  assert.match(first.messages[0].content, /5 seconds long/);
  assert.match(first.messages[0].content, /@image1: the person/);
  assert.equal(first.messages[1].content.filter((x) => x.type === 'image_url').length, 1);
  assert.match(second.messages.at(-1).content, /@image1/);
});

test('a text model without eyes still helps', async () => {
  mock.chatAnswer = (p) => (Array.isArray(p.messages[1].content) ? null : 'A cat runs.');
  const r = await enhance({ text: 'кот бежит', mode: 'video', counts: { image: 1 }, pictures: [{ tag: '@image1', data: JPG }] });
  mock.chatAnswer = null;
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.text, 'A cat runs.');
  assert.equal(r.data.saw, 0);
});

test('chosen roles reach the video model', () => {
  const { linkRefTags, buildRequest } = jobs;
  assert.equal(linkRefTags('кот', { image: 2 }, { roles: { image: ['bad', null] } }), 'кот\n\nReferences: @image1, @image2.');
  assert.match(linkRefTags('@image1 идёт', { image: 2 }, { roles: { image: ['person'] } }), /References: @image1 is the person[^;]*; @image2\.$/);
  const b = buildRequest({ model: 'seedance2.5-720p-mix', prompt: '@image1 идёт', seconds: 5, ratio: '16:9', images: ['https://x.example/a.png'], roles: { images: ['product'], videos: ['camera'] } });
  assert.match(b.payload.prompt, /@image1 is the product/);
  assert.deepEqual(b.params.roles, { images: ['product'] });
  // Once more with the finished text (another channel): nothing doubles.
  const again = buildRequest({ model: 'seedance2.5-720p-mix', prompt: b.prompt, seconds: 5, ratio: '16:9', images: ['https://x.example/a.png'] });
  assert.equal(again.prompt, b.prompt);
});
