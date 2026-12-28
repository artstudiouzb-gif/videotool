// The AI behind «Улучшить»: a model of 888API or the owner's own key.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY } from './mock888.js';
import { createAiMock, AI_KEY } from './mockAi.js';

const mock = createMock();
const ai = createAiMock();
let base;
let server;
let db;
let config;
let cookie = '';
const JPG = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';

async function call(method, url, body, auth = true) {
  const r = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', ...(auth ? { Cookie: cookie } : {}) }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json(), headers: r.headers };
}
const enhance = (more = {}) => call('POST', '/api/prompt/enhance', { text: 'море на рассвете', mode: 'video', ...more });
const textJobs = () => db.prepare("SELECT COUNT(*) AS n FROM jobs WHERE kind = 'text'").get().n;
const use = async (p, model) => {
  assert.equal((await call('PUT', `/api/admin/text-ai/${p}/key`, { key: AI_KEY })).status, 200);
  const r = await call('PUT', '/api/admin/text-ai', { provider: p, model });
  assert.equal(r.data.now, model);
};

before(async () => {
  const [port, aiPort] = [await mock.listen(), await ai.listen()];
  Object.assign(process.env, {
    PERSONAL_MODE: 'true', API_BASE: `http://127.0.0.1:${port}`, API_KEY: MOCK_KEY, ...ai.env(aiPort),
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-ai-')), PORT: '0', HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com', ADMIN_PASSWORD: 'mypassword', CNY_UZS_RATE: '1700', CBU_URL: 'http://127.0.0.1:9', RATE_SOURCE: 'manual', POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  ({ config } = await import('../src/config.js'));
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await call('POST', '/api/auth/login', { email: 'me@example.com', login: 'me@example.com', password: 'mypassword' });
  cookie = r.headers.get('set-cookie').split(';')[0];
});
after(async () => { server?.close(); await mock.close(); await ai.close(); });

test('by default the cheap 888API model works; its models are listed with prices', async () => {
  assert.equal((await call('GET', '/api/admin/text-ai', undefined, false)).status, 401);
  const { data } = await call('GET', '/api/admin/text-ai');
  assert.deepEqual([data.provider, data.model, data.now], ['888', '', 'gemini-4-hydrogen']);
  assert.deepEqual(data.models888, [{ id: 'gemini-4-hydrogen', inputPerM: 1.2, outputPerM: 6 }]);
  assert.equal((await call('PUT', '/api/admin/text-ai', { provider: '888', model: 'gone-model' })).data.now, 'gemini-4-hydrogen');
  assert.equal((await enhance()).data.model, 'gemini-4-hydrogen');
  assert.equal(textJobs(), 1);
});

test('own keys: a wrong one is not saved, a saved one is never shown', async () => {
  for (const p of ['openai', 'anthropic', 'google']) {
    const bad = await call('PUT', `/api/admin/text-ai/${p}/key`, { key: 'wrong-key-123456' });
    assert.equal(bad.status, 400, p);
    assert.match(bad.data.message, /не принял ключ$/);
    assert.equal((await call('PUT', '/api/admin/text-ai', { provider: p, model: 'x' })).status, 400);
    const ok = await call('PUT', `/api/admin/text-ai/${p}/key`, { key: AI_KEY });
    assert.equal(ok.status, 200);
    assert.ok(!JSON.stringify(ok.data).includes(AI_KEY));
    assert.equal(ok.data.provider, '888', 'a key alone does not switch');
  }
  const ids = async (p) => (await call('GET', `/api/admin/text-ai/${p}/models`)).data.models.map((m) => m.id);
  assert.deepEqual(await ids('openai'), ['gpt-6-mini', 'gpt-6.1-sol']);
  assert.deepEqual(await ids('anthropic'), ['claude-opus-5-6', 'claude-haiku-5-5']);
  assert.deepEqual(await ids('google'), ['gemini-4-neon']);
  assert.equal((await call('GET', '/api/admin/text-ai/888/models')).status, 404);
  assert.equal((await call('PUT', '/api/admin/text-ai', { provider: 'openai', model: '' })).status, 400);
});

test('each service gets its own kind of request, with the pictures', async () => {
  const more = { counts: { image: 1 }, pictures: [{ tag: '@image1', data: JPG }] };
  const before888 = mock.chats.length;
  const beforeJobs = textJobs();
  for (const [p, model] of [['anthropic', 'claude-haiku-5-5'], ['openai', 'gpt-6-mini'], ['google', 'gemini-4-neon']]) {
    await use(p, model);
    const r = await enhance(more);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.model, model);
    assert.match(r.data.text, /calm sea/);
    assert.equal(r.data.costCny, undefined);
    assert.ok(r.data.tokens > 0);
  }
  const of = (p) => ai.calls.find((c) => c.p === p);
  const a = of('anthropic');
  assert.equal(a.url, '/anthropic/v1/messages');
  assert.equal(a.headers['anthropic-version'], '2023-06-01');
  assert.equal(typeof a.body.system, 'string');
  assert.ok(!('temperature' in a.body));
  assert.ok(a.body.messages.every((m) => m.role !== 'system'));
  assert.equal(of('openai').url, '/openai/chat/completions');
  assert.ok(of('openai').body.max_completion_tokens && !of('openai').body.max_tokens);
  assert.equal(of('google').body.messages[0].role, 'system');
  assert.match(JSON.stringify(a.body.messages), /"type":"image","source":\{"type":"base64","media_type":"image\/jpeg","data":"\/9j/);
  assert.match(JSON.stringify(of('openai').body.messages), /"image_url"/);
  assert.equal(mock.chats.length, before888, '888API is not asked');
  assert.equal(textJobs(), beforeJobs, 'no 888API spending is written');
});

test('works without an 888API key; clear words when the service refuses', async () => {
  const key = config.apiKey;
  config.apiKey = '';
  await use('anthropic', 'claude-haiku-5-5');
  assert.equal((await enhance()).status, 200);
  config.apiKey = key;
  ai.state.fail = { status: 400, error: { message: 'Your credit balance is too low to access the API' } };
  assert.match((await enhance()).data.message, /нет денег/);
  ai.state.fail = { status: 404, error: { message: 'model: claude-x' } };
  assert.match((await enhance()).data.message, /Anthropic \(Claude\): model: claude-x/);
  ai.state.fail = null;
  ai.state.refuse = true;
  assert.match((await enhance()).data.message, /отказался/);
  ai.state.refuse = false;
});

test('removing the key in use goes back to 888API', async () => {
  const r = await call('DELETE', '/api/admin/text-ai/anthropic/key');
  assert.deepEqual([r.data.provider, r.data.now], ['888', 'gemini-4-hydrogen']);
  assert.equal((await enhance()).data.model, 'gemini-4-hydrogen');
});
