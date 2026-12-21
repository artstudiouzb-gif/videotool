// Canvas: media library, picture generation, prompt help, canvas refs for videos, boards and prompts.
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

before(async () => {
  const mockPort = await mock.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-canvas-')),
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
async function call(method, url, body, headers = {}) {
  const raw = Buffer.isBuffer(body);
  const res = await fetch(base + url, {
    method,
    headers: { ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: raw ? body : body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()), type };
}

async function waitJob(id) {
  for (let i = 0; i < 100; i++) {
    const { data } = await call('GET', `/api/jobs?ids=${id}`);
    const job = data.jobs[0];
    if (!['in_progress', 'queued', 'submitting'].includes(job.status)) return job;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error('job did not finish');
}

let uploaded;

test('canvas API needs a login; catalog lists picture and text models', async () => {
  assert.equal((await call('GET', '/api/canvases')).status, 401);
  assert.equal((await call('GET', '/api/no-such-thing')).status, 404, 'unknown API paths stay 404');
  await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
  const { data } = await call('GET', '/api/image-models');
  const img = data.models.find((m) => m.id === 'gpt-image-2');
  assert.ok(img);
  assert.equal(img.priceUzs, 90); // 0.05 ¥ × 1700 = 85 → rounded up to 10
  assert.equal(img.sizes['16:9']['2K'], '2048x1152');
  assert.equal(img.maxImages, 14);
  assert.equal(data.textModel, 'gemini-4-hydrogen', 'only text models of our key group');
  const videos = (await call('GET', '/api/models')).data.models.map((m) => m.id);
  assert.ok(!videos.includes('gpt-image-2'));
});

test('upload to the media library and read it back', async () => {
  let r = await call('POST', '/api/assets', PNG_BYTES, { 'Content-Type': 'image/png', 'X-File-Name': encodeURIComponent('фото.png') });
  assert.equal(r.status, 200);
  uploaded = r.data.asset;
  assert.equal(uploaded.kind, 'image');
  assert.equal(uploaded.name, 'фото.png');
  assert.equal(uploaded.ref, `a:${uploaded.id}`);
  r = await call('GET', uploaded.url);
  assert.equal(r.status, 200);
  assert.ok(r.data.equals(PNG_BYTES));
  r = await call('POST', '/api/assets', Buffer.from('not an image'), { 'Content-Type': 'image/png' });
  assert.equal(r.status, 415, 'bytes must really be a picture');
  r = await call('POST', '/api/assets', Buffer.from('x'), { 'Content-Type': 'application/pdf' });
  assert.equal(r.status, 415);
});

test('text-to-image: exact size, picture saved, cost tracked', async () => {
  let r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'Плов в казане', ratio: '16:9', resolution: '2K' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.job.kind, 'image');
  assert.equal(r.data.job.costUzs, 90);
  const job = await waitJob(r.data.job.id);
  assert.equal(job.status, 'completed', job.error);
  assert.ok(job.assetId);
  const sent = mock.images.at(-1);
  assert.equal(sent.path, '/v1/images/generations');
  assert.deepEqual(
    { model: sent.fields.model, size: sent.fields.size, n: sent.fields.n, response_format: sent.fields.response_format },
    { model: 'gpt-image-2', size: '2048x1152', n: 1, response_format: 'url' },
  );
  r = await call('GET', `/api/assets/${job.assetId}/file`);
  assert.equal(r.type, 'image/png', 'type is taken from the bytes, not the storage header');
  const lib = (await call('GET', '/api/assets?kind=image')).data.assets;
  assert.ok(lib.find((a) => a.id === job.assetId && a.generated));
  // Pictures are not videos: "My videos" stays clean, spending includes them.
  assert.ok(!(await call('GET', '/api/jobs')).data.jobs.some((j) => j.id === job.id));
  const e = (await call('GET', '/api/admin/expenses')).data;
  assert.equal(e.totals.today.uzs, 90);
  assert.deepEqual(e.byModel.map((x) => x.model), ['gpt-image-2']);
  assert.equal(e.counts.completed, 0, 'video counters ignore pictures');
});

test('reference pictures go as multipart files to /v1/images/edits', async () => {
  mock.behaviour.imageMode = 'b64';
  const r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'Тот же кот в шляпе', ratio: '1:1', resolution: '4K', images: [uploaded.ref, uploaded.ref] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const job = await waitJob(r.data.job.id);
  assert.equal(job.status, 'completed', job.error);
  const sent = mock.images.at(-1);
  assert.equal(sent.path, '/v1/images/edits');
  assert.equal(sent.files, 2);
  assert.equal(sent.fields.fileField, 'image[]');
  assert.equal(sent.fields.size, '2880x2880');
  mock.behaviour.imageMode = 'url';
});

test('picture errors: rejection is not counted, an unknown outcome goes to review', async () => {
  mock.behaviour.imageMode = 'reject';
  let r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'x', ratio: '1:1' });
  let job = await waitJob(r.data.job.id);
  assert.equal(job.status, 'failed');
  assert.match(job.error, /size not supported/);
  mock.behaviour.imageMode = 'down';
  r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'y', ratio: '1:1' });
  job = await waitJob(r.data.job.id);
  assert.equal(job.status, 'review', 'a 5xx may still have been charged');
  mock.behaviour.imageMode = 'url';
  const before = mock.images.length;
  r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'z', ratio: '7:3' });
  assert.equal(r.status, 400);
  r = await call('POST', '/api/images', { model: 'gpt-image-2', prompt: 'z', images: ['a:nope'] });
  assert.equal(r.status, 404);
  assert.equal(mock.images.length, before, 'invalid requests never reach 888API');
  const resume = await call('POST', `/api/admin/jobs/${job.id}/resume`, { taskId: 'x' });
  assert.equal(resume.status, 400, 'pictures have no task id to poll');
});

test('prompt help uses the cheapest text model and records its cost', async () => {
  const r = await call('POST', '/api/prompt/enhance', { text: 'девушка на Регистане', mode: 'video' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.text, 'Cinematic shot: девушка на Регистане');
  assert.equal(r.data.model, 'gemini-4-hydrogen');
  // 1000 input × 1.2 ¥/M + 200 output × 6 ¥/M = 0.0024 ¥
  assert.equal(r.data.costCny, 0.0024);
  const row = db.prepare(`SELECT * FROM jobs WHERE kind = 'text' ORDER BY created_at DESC LIMIT 1`).get();
  assert.equal(row.status, 'completed');
  assert.ok(Math.abs(row.cost_cny - 0.0024) < 1e-9);
  assert.equal((await call('POST', '/api/prompt/enhance', { text: '  ' })).status, 400);
});

test('a canvas video takes library files and finished videos as references', async () => {
  let r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'Первое видео', seconds: 5, ratio: '16:9' });
  const first = r.data.job.id;
  for (let i = 0; i < 4; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(first);
    await jobs.pollTick();
  }
  assert.equal(db.prepare('SELECT status FROM jobs WHERE id = ?').get(first).status, 'completed');

  r = await call('POST', '/api/jobs', {
    model: 'seedance2.5-720p-mix',
    prompt: '@image1 идёт, продолжение @video1',
    seconds: 5,
    ratio: '16:9',
    refs: { images: [uploaded.ref], videos: [`j:${first}`] },
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const task = [...mock.tasks.values()].at(-1);
  assert.equal(task.payload.images.length, 1);
  assert.match(task.payload.images[0], /^https:\/\/cdn\.example\.com\/ref\/\d+\.png$/);
  assert.match(task.payload.videos[0], /^https:\/\/cdn\.example\.com\/ref\/\d+\.mp4$/);

  // The 6-hour reference link is reused instead of uploading again.
  const uploads = mock.calls.filter((c) => c.path === '/creative/api/reference').length;
  await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'ещё', seconds: 5, refs: { images: [uploaded.ref] } });
  assert.equal(mock.calls.filter((c) => c.path === '/creative/api/reference').length, uploads);

  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'x', seconds: 5, refs: { videos: [uploaded.ref] } });
  assert.equal(r.status, 400, 'a picture cannot be a video reference');

  const media = (await call('GET', '/api/assets')).data.assets;
  assert.ok(media.find((a) => a.ref === `j:${first}` && a.kind === 'video'), 'finished videos appear in the library');
});

test('boards and the prompt library', async () => {
  let r = await call('POST', '/api/canvases', { title: 'Реклама' });
  const id = r.data.canvas.id;
  const data = { nodes: [{ id: 'n1', type: 'text', x: 10, y: 20, data: { text: 'Привет' } }], edges: [], view: { x: 0, y: 0, z: 1 } };
  r = await call('PUT', `/api/canvases/${id}`, { data, title: '  Реклама плова ' });
  assert.equal(r.status, 200);
  r = await call('GET', `/api/canvases/${id}`);
  assert.deepEqual(r.data.canvas.data, data);
  assert.equal(r.data.canvas.title, 'Реклама плова');
  assert.equal((await call('GET', '/api/canvases')).data.canvases.length, 1);
  const big = { nodes: [{ id: 'x', type: 'text', data: { text: 'a'.repeat(1_600_000) } }] };
  assert.equal((await call('PUT', `/api/canvases/${id}`, { data: big })).status, 413);
  assert.equal((await call('PUT', `/api/canvases/${id}`, { data: [1] })).status, 400);
  assert.equal((await call('DELETE', `/api/canvases/${id}`)).status, 200);
  assert.equal((await call('GET', `/api/canvases/${id}`)).status, 404);

  r = await call('POST', '/api/prompts', { text: 'Аэросъёмка ночного Ташкента' });
  assert.equal(r.data.prompt.title, 'Аэросъёмка ночного Ташкента');
  assert.equal((await call('GET', '/api/prompts')).data.prompts.length, 1);
  await call('DELETE', `/api/prompts/${r.data.prompt.id}`);
  assert.equal((await call('GET', '/api/prompts')).data.prompts.length, 0);

  assert.equal((await call('DELETE', `/api/assets/${uploaded.id}`)).status, 200);
  assert.equal((await call('GET', uploaded.url)).status, 404);
});

test('delete all media: one kind or everything, finished videos stay', async () => {
  const up = async (body, type) => (await call('POST', '/api/assets', body, { 'Content-Type': type })).data.asset;
  const pic = await up(PNG_BYTES, 'image/png');
  const pic2 = await up(PNG_BYTES, 'image/png');
  const sound = await up(Buffer.from('ID3\x03\x00\x00\x00fake mp3 bytes'), 'audio/mpeg');
  const fileOf = (a) => fs.readdirSync(path.join(process.env.DATA_DIR, 'assets')).some((f) => f.startsWith(a.id));
  assert.ok(fileOf(pic) && fileOf(sound));

  let r = await call('DELETE', '/api/assets?kind=image');
  assert.equal(r.status, 200);
  assert.ok(r.data.deleted >= 2);
  let lib = (await call('GET', '/api/assets')).data.assets;
  assert.ok(!lib.some((a) => a.kind === 'image' && a.ref.startsWith('a:')), 'no pictures left');
  assert.ok(lib.some((a) => a.id === sound.id), 'audio kept when only pictures are deleted');
  assert.equal(fileOf(pic) || fileOf(pic2), false, 'files removed from disk');

  r = await call('DELETE', '/api/assets');
  assert.ok(r.data.deleted >= 1);
  lib = (await call('GET', '/api/assets')).data.assets;
  assert.ok(lib.every((a) => a.ref.startsWith('j:')), 'only finished videos remain');
  assert.ok(lib.length > 0, 'finished videos are not deleted');
});

test('media folders: create, upload into, move, filter, delete keeps files', async () => {
  let r = await call('POST', '/api/media-folders', { name: '  Клиент   А ' });
  assert.equal(r.status, 200);
  const fa = r.data.folder;
  assert.equal(fa.name, 'Клиент А');
  assert.equal((await call('POST', '/api/media-folders', { name: '   ' })).status, 400, 'a name is needed');
  const fb = (await call('POST', '/api/media-folders', { name: 'Б' })).data.folder;

  // Uploaded while folder A is open: the file is in A.
  r = await call('POST', '/api/assets', PNG_BYTES, { 'Content-Type': 'image/png', 'X-Folder-Id': fa.id });
  assert.equal(r.data.asset.folder, fa.id);
  const one = r.data.asset;
  const two = (await call('POST', '/api/assets', PNG_BYTES, { 'Content-Type': 'image/png' })).data.asset;
  let lib = (await call('GET', '/api/assets')).data.assets;
  assert.equal(lib.find((a) => a.ref === one.ref).folder, fa.id);
  assert.equal(lib.find((a) => a.ref === two.ref).folder, null);

  // Move: into B, unknown refs are skipped; then out of any folder.
  r = await call('PUT', '/api/media-folders/items', { refs: [one.ref, two.ref, 'a:nope', 'x:bad'], folderId: fb.id });
  assert.equal(r.data.moved, 2);
  let folders = (await call('GET', '/api/media-folders')).data.folders;
  assert.deepEqual(folders.map((f) => [f.name, f.count]), [['Б', 2], ['Клиент А', 0]]);
  await call('PUT', '/api/media-folders/items', { refs: [two.ref], folderId: null });
  assert.equal((await call('PUT', '/api/media-folders/items', { refs: [two.ref], folderId: 'no-such' })).status, 404);

  // Rename; delete-all in one folder deletes only its files.
  assert.equal((await call('PATCH', `/api/media-folders/${fb.id}`, { name: 'Проект Б' })).status, 200);
  r = await call('DELETE', `/api/assets?folder=${fb.id}`);
  assert.equal(r.data.deleted, 1);
  lib = (await call('GET', '/api/assets')).data.assets;
  assert.ok(!lib.some((a) => a.ref === one.ref));
  assert.ok(lib.some((a) => a.ref === two.ref));

  // Deleting a folder keeps its files, without a folder.
  await call('PUT', '/api/media-folders/items', { refs: [two.ref], folderId: fa.id });
  assert.equal((await call('DELETE', `/api/media-folders/${fa.id}`)).status, 200);
  lib = (await call('GET', '/api/assets')).data.assets;
  assert.equal(lib.find((a) => a.ref === two.ref).folder, null);
  folders = (await call('GET', '/api/media-folders')).data.folders;
  assert.deepEqual(folders.map((f) => f.name), ['Проект Б']);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM media_folder_items').get().n, 0);
});

test('studio project: uploads and the finished video go into its folder; counts show ready items only', async () => {
  const f = (await call('POST', '/api/media-folders', { name: 'Студийный проект' })).data.folder;
  let r = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png', 'X-Folder-Id': f.id });
  assert.equal(r.status, 200);
  const up = r.data.ref;
  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'В проект', seconds: 5, ratio: '16:9', folderId: f.id });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const id = r.data.job.id;
  const count = () => (call('GET', '/api/media-folders')).then((x) => x.data.folders.find((y) => y.id === f.id).count);
  assert.equal(await count(), 1, 'the video counts once it is ready');
  for (let i = 0; i < 4; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(id);
    await jobs.pollTick();
  }
  assert.equal(await count(), 2);
  const lib = (await call('GET', '/api/assets')).data.assets;
  assert.equal(lib.find((a) => a.ref === up).folder, f.id);
  assert.equal(lib.find((a) => a.ref === `j:${id}`).folder, f.id);
  // A folder that is gone does not stop the video.
  r = await call('POST', '/api/jobs', { model: 'seedance2.5-720p-mix', prompt: 'без папки', seconds: 5, ratio: '16:9', folderId: 'gone' });
  assert.equal(r.status, 200);
});
