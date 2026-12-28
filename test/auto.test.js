// Prices and models picked up automatically (kie.ai, Brioi) and protection from an accidental second launch.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY } from './mock888.js';
import { createKieMock, MOCK_KIE_KEY } from './mockKie.js';

const mock = createMock();
const kieMock = createKieMock();
let base;
let server;
let cookie = '';

const page = (model, properties, required) => `# Docs

\`\`\`yaml
openapi: 3.0.1
paths:
  /api/v1/jobs/createTask:
    post:
      description: |-
        An example inside the text must not end the schema:
            \`\`\`json
            {}
            \`\`\`
      requestBody:
        content:
          application/json:
            schema: ${JSON.stringify({ type: 'object', properties: { model: { type: 'string', enum: [model] }, input: { type: 'object', required, properties } } })}
\`\`\`
`;
const prompt = { type: 'string', maxLength: 9000, description: 'Text. Refer to pictures as @Image1.' };
const DOCS = {
  '/market/newline/text-to-video.md': page('newline-3/text-to-video', {
    prompt, duration: { type: 'integer', minimum: 3, maximum: 12 }, resolution: { type: 'string', enum: ['480p', '1080p', '4k'], description: '4k is available only for short videos.' }, aspect_ratio: { type: 'string', enum: ['9:16', '16:9'] },
  }, ['prompt', 'duration']),
  '/market/newline/reference-to-video.md': page('newline-3/reference-to-video', {
    prompt, duration: { type: 'integer', minimum: 3, maximum: 12 }, resolution: { type: 'string', enum: ['480p', '1080p', '4k'], description: '4k is available only for short videos.' }, aspect_ratio: { type: 'string', enum: ['9:16', '16:9'] }, image_urls: { type: 'array', maxItems: 4 },
  }, ['prompt', 'duration', 'image_urls']),
  '/market/newline/old.md': page('newline-2/text-to-video', { prompt, duration: { type: 'integer', minimum: 3, maximum: 12 } }, ['prompt', 'duration']),
  // Wants a field the studio does not know: never offered.
  '/market/strange/video.md': page('strange-1/text-to-video', { prompt, duration: { type: 'integer', minimum: 3, maximum: 5 }, mood_id: { type: 'string' } }, ['prompt', 'mood_id']),
};
const line = (modelDescription, creditPrice, model) => ({ modelDescription, interfaceType: 'video', creditPrice, creditUnit: 'per second', anchor: `https://kie.ai/x?model=${encodeURIComponent(model)}` });
const PRICES = [
  ...['text-to-video', 'reference-to-video'].flatMap((mode) => [line(`Newline 3, ${mode}, 480p`, '5', `newline-3/${mode}`), line(`Newline 3, ${mode}, 1080p`, '12.5', `newline-3/${mode}`)]),
  line('Newline 3, reference-to-video, with video input, 1080p', '99', 'newline-3/reference-to-video'),
  line('Newline 2, 720p', '3', 'newline-2/text-to-video'),
  line('Strange, 720p', '3', 'strange-1/text-to-video'),
  line('Kling 4.0, 720p', '30', 'kling-4.0/reference-to-video'),
];

before(async () => {
  const mockPort = await mock.listen();
  const kiePort = await kieMock.listen();
  Object.assign(kieMock.behaviour, { prices: PRICES, docs: DOCS });
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    KIE_API_KEY: MOCK_KIE_KEY,
    KIE_API_BASE: `http://127.0.0.1:${kiePort}`,
    KIE_UPLOAD_BASE: `http://127.0.0.1:${kiePort}`,
    KIE_DOCS_BASE: `http://127.0.0.1:${kiePort}`,
    USD_UZS_RATE: '12000',
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-auto-')),
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com',
    ADMIN_PASSWORD: 'mypassword',
    CNY_UZS_RATE: '1700',
    CBU_URL: 'http://127.0.0.1:9',
    RATE_SOURCE: 'manual',
    POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
  await (await import('../src/autoCatalog.js')).refreshKieAuto(true);
});
after(async () => {
  server?.close();
  await mock.close();
  await kieMock.close();
});

async function call(method, url, body) {
  const res = await fetch(base + url, { method, headers: { 'Content-Type': 'application/json', cookie }, body: body ? JSON.stringify(body) : undefined });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return { status: res.status, data: await res.json().catch(() => null) };
}
const creates = () => kieMock.calls.filter((c) => c.path === '/api/v1/jobs/createTask').map((c) => JSON.parse(c.body.toString()));

test('kie.ai: a new model from the docs is offered with the listed price; unclear ones are not', async () => {
  const { models } = (await call('GET', '/api/models')).data;
  const m = models.find((x) => x.id === 'kie/newline-3');
  assert.ok(m, 'the new model is in the catalog');
  assert.equal(m.auto, true);
  assert.deepEqual([m.durations[0], m.durations.at(-1), m.maxImages, m.maxVideos], [3, 12, 4, 0]);
  assert.deepEqual(m.resolutions, ['480P', '1080P'], '4k has conditions: left out');
  assert.equal(m.costsByRes['1080P'][10], 125);
  assert.equal(m.build, undefined);
  assert.ok(!models.some((x) => /newline-2|strange/.test(x.id)), 'an old version and a model with an unknown required field are left out');

  const r = await call('POST', '/api/jobs', { model: 'kie/newline-3', prompt: 'Samarkand', seconds: 5, ratio: '16:9', resolution: '1080P' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(creates().at(-1), { model: 'newline-3/text-to-video', input: { prompt: 'Samarkand', duration: 5, resolution: '1080p', aspect_ratio: '16:9' } });
});

test('kie.ai: the price list goes over the built-in prices, and stays when kie.ai does not answer', async () => {
  const { refreshKieAuto } = await import('../src/autoCatalog.js');
  const cost = async () => (await call('GET', '/api/models')).data.models.find((x) => x.id === 'kling-4.0').costsByRes;
  assert.equal((await cost())['720P'][10], 300, 'listed today: 30 a second');
  assert.equal((await cost())['1080P'][10], 425, 'not listed: the built-in price');
  Object.assign(kieMock.behaviour, { prices: null, docs: null });
  await refreshKieAuto(true);
  assert.equal((await cost())['720P'][10], 300);
  assert.ok((await call('GET', '/api/models')).data.models.some((x) => x.id === 'kie/newline-3'));
  const info = (await call('GET', '/api/admin/models')).data.auto.kie;
  assert.equal(info.auto, 1);
  assert.ok(info.pricesAt > 0);
});

test('Brioi: the price by resolution comes from the billing formula', async () => {
  const { brioiRates, brioiSpec, brioiModel, brioiImageTiers } = await import('../src/autoBrioi.js');
  const raw = (o) => ({ model_price: 0.066, supported_endpoint_types: ['openai-video'], per_call_field_ratio: { fields: { duration: {} } }, ...o });
  const kling = brioiRates(raw({ billing_plugin_variants: [
    { billing_expr: 'u("resolution") == "1080p" ? tier("1080p", u("seconds") * 0.9) : tier("480p", u("seconds") * 0.3)' },
    { billing_expr: 'u("resolution") == "1080p" ? tier("1080p", u("seconds") * 0.246) : tier("480p", u("seconds") * 0.066)' },
  ] }));
  assert.equal(Math.round(kling.byRes['1080P'] * 1000) / 1000, 3.727, 'the formula in the units of the listed price');
  const wan = brioiRates(raw({ model_price: 0.045, billing_expr: 'u("resolution") == "480p" ? tier("480p", (u("output_seconds") + u("input_seconds")) * 0.045) : tier("720p", (u("output_seconds") + u("input_seconds")) * 0.09)' }));
  assert.deepEqual([wan.byRes, wan.refSecond], [{ '480P': 1, '720P': 2 }, 1]);
  assert.equal(brioiRates(raw({ description: '4–30 秒；含参考视频统一按 1.5 倍计费' })).video, 1.5);
  assert.deepEqual(brioiImageTiers({ billing_expr: 'u("resolution") == "4k" ? tier("4k", u("image_count") * 0.54 + u("ref_image_count") * 0.018) : tier("2k", u("image_count") * 0.36 + u("ref_image_count") * 0.018)' }), { '4K': { image: 0.54, ref: 0.018 }, '2K': { image: 0.36, ref: 0.018 } });

  const md = [
    'POST https://vip.brioi.com/v1/videos', '| 参数 | 类型 | 必填 | 默认值 | 说明 |', '|---|---|---:|---|---|',
    '| `model` | string | 是 | — | 固定为 `nova-2`。 |', '| `prompt` | string | 是 | — | 视频描述，最长 `15,000` 字符，用 `@图片1` 引用。 |',
    '| `ref` | object[] | 否 | — | 图片最多 7 张、视频最多 1 段。 |', '| `duration` | integer | 否 | `5` | 支持 `4–12` 秒。 |',
    '| `aspect_ratio` | string | 否 | `16:9` | 支持 `9:16`、`16:9`。 |', '| `resolution` | string | 否 | `720p` | 支持 `480p`、`720p`；仅 `X | Official` 分组支持 `4k`。 |',
  ].join('\n').replace('`X | Official`', '`X \\| Official`');
  const nova = raw({ model_name: 'nova-2', per_call_field_ratio: { fields: { duration: {}, resolution: { values: { '480p': { ratio: 1 }, '720p': { ratio: 2 } } } } } });
  const m = brioiModel(brioiSpec(md, nova), nova);
  assert.deepEqual([m.id, m.resolutions, m.maxImages, m.promptMax, m.durations.length], ['brioi/nova-2', ['480P', '720P'], 7, 15000, 9]);
  assert.deepEqual(m.build({ prompt: '@image1 runs', seconds: 5, ratio: '16:9', resolution: '720P', images: ['U'], videos: [], audios: [] }),
    { prompt: '@图片1 runs', duration: 5, aspect_ratio: '16:9', resolution: '720p', ref: [{ type: 'image', url: 'U' }] });
  assert.equal(brioiModel(brioiSpec(md, nova), raw({ model_name: 'nova-2' })), null, 'no price by resolution: not offered');
});

test('the same launch twice makes and pays one video', async () => {
  const ask = { model: 'kling-4.0', prompt: 'Registan at dawn', seconds: 5, ratio: '16:9', resolution: '720P' };
  const before = creates().length;
  // A double click: two identical requests at once.
  const two = await Promise.all([call('POST', '/api/jobs', { ...ask, requestKey: 'press-0001' }), call('POST', '/api/jobs', { ...ask, requestKey: 'press-0002' })]);
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 409]);
  assert.equal(two.find((r) => r.status === 409).data.error, 'DUPLICATE');
  assert.equal(creates().length - before, 1);
  const first = two.find((r) => r.status === 200).data.job.id;

  // The answer was lost and the browser repeats the same press: the same job comes back.
  const key = two[0].status === 200 ? 'press-0001' : 'press-0002';
  assert.equal((await call('POST', '/api/jobs', { ...ask, requestKey: key })).data.job.id, first);
  assert.equal(creates().length - before, 1);

  // A new press a moment later: asked first, sent after «yes».
  let r = await call('POST', '/api/jobs', { ...ask, prompt: ' Registan at dawn ', requestKey: 'press-0003', folderId: '' });
  assert.equal(r.status, 409);
  assert.equal(r.data.details.jobId, first);
  assert.equal(r.data.details.running, true);
  r = await call('POST', '/api/jobs', { ...ask, requestKey: 'press-0003', confirmDuplicate: true });
  assert.equal(r.status, 200);
  assert.notEqual(r.data.job.id, first);

  // Another setting is another video.
  assert.equal((await call('POST', '/api/jobs', { ...ask, seconds: 6 })).status, 200);
});

test('a failed launch may be repeated at once', async () => {
  const ask = { model: 'kling-4.0', prompt: 'Khiva walls', seconds: 5, ratio: '16:9', resolution: '720P' };
  kieMock.behaviour.createCode = 422;
  assert.equal((await call('POST', '/api/jobs', ask)).data.job.status, 'failed');
  kieMock.behaviour.createCode = 200;
  const r = await call('POST', '/api/jobs', ask);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.notEqual(r.data.job.status, 'failed');
});

test('one model at several services is one entry, and can be switched off for all of them', async () => {
  const { groupOf } = await import('../src/groups.js');
  const key = (provider, id, name, kind) => groupOf({ provider, id, name }, kind).key;
  assert.equal(key('888', 'C5-PixVerseV7'), key('kie', 'kie/pixverse-v7', 'PixVerse V7'));
  assert.equal(key('888', 'cc-happywan-prime-720'), key('brioi', 'brioi/happywan-prime', 'HappyWan Prime'));
  assert.notEqual(key('888', 'HappyWan-480p'), key('888', 'cc-happywan-prime-720'));
  assert.equal(key('888', 'QK-NanoBanana3', '', 'image'), key('kie', 'nano-banana-3', 'Nano Banana 3', 'image'));
  assert.notEqual(key('888', 'gpt-image-2', '', 'image'), key('888', 'gpt-image-2.6', '', 'image'));

  const groups = (await call('GET', '/api/admin/models')).data.groups;
  const id = 'video:seedance-2.0-mini';
  assert.ok(groups.find((g) => g.id === id)?.on);
  const has = async () => (await call('GET', '/api/models')).data.models.some((m) => m.group.key === 'seedance-2.0-mini');
  assert.ok(await has());
  await call('PUT', '/api/admin/settings', { modelGroups: [{ id, on: false }, { id: 'nonsense', on: false }] });
  assert.equal(await has(), false);
  const after = await call('GET', '/api/models');
  assert.ok(Object.values(after.data.hiddenNames).includes('Seedance 2.0 Mini'), 'old videos keep a readable name');
  assert.equal((await call('GET', '/api/admin/models')).data.groups.find((g) => g.id === id).on, false);
  await call('PUT', '/api/admin/settings', { modelGroups: [{ id, on: true }] });
  assert.ok(await has());
});

test('photo studio: variants of one picture are made, a picture can be deleted', async () => {
  const ask = { model: 'nano-banana-3', prompt: 'Pomegranate juice', ratio: '1:1', resolution: '2K', images: [] };
  const a = await call('POST', '/api/images', { ...ask, requestKey: 'photo-0001' });
  assert.equal(a.status, 200, JSON.stringify(a.data));
  assert.equal((await call('POST', '/api/images', { ...ask, requestKey: 'photo-0002' })).status, 409);
  const b = await call('POST', '/api/images', { ...ask, requestKey: 'photo-0002', confirmDuplicate: true });
  assert.notEqual(b.data.job.id, a.data.job.id);
  assert.equal((await call('GET', '/api/jobs?kind=image')).data.jobs.length, 2);
  const { db } = await import('../src/db.js');
  db.prepare("UPDATE jobs SET status = 'failed' WHERE id = ?").run(a.data.job.id);
  assert.equal((await call('DELETE', `/api/jobs/${a.data.job.id}`)).status, 200);
  assert.equal((await call('DELETE', `/api/jobs/${b.data.job.id}`)).status, 409, 'not while it is being made');
});
