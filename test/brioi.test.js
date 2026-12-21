// Brioi as the third provider (personal mode): catalog, prices, uploads, videos, pictures,
// the usage-log ledger, its own section of «Расходы», and API keys in Settings.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, PNG_BYTES } from './mock888.js';
import { createBrioiMock, MOCK_BRIOI_KEY } from './mockBrioi.js';

const mock = createMock();
const bm = createBrioiMock();
let base;
let server;
let db;
let jobs;

before(async () => {
  const mockPort = await mock.listen();
  const brioiPort = await bm.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    BRIOI_API_KEY: MOCK_BRIOI_KEY,
    BRIOI_API_BASE: `http://127.0.0.1:${brioiPort}`,
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-brioi-')),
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
  await bm.close();
});

let cookie = '';
async function call(method, url, body, headers = {}) {
  const isRaw = Buffer.isBuffer(body);
  const res = await fetch(base + url, {
    method,
    headers: { ...(body && !isRaw ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: isRaw ? body : body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  const type = res.headers.get('content-type') || '';
  return { status: res.status, data: type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer()) };
}

async function finish(jobId) {
  for (let i = 0; i < 5; i++) {
    db.prepare('UPDATE jobs SET next_poll_at = 0 WHERE id = ?').run(jobId);
    await jobs.pollTick();
    const row = db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId);
    if (['completed', 'failed'].includes(row.status)) break;
  }
  for (let i = 0; i < 40; i++) {
    const r = db.prepare('SELECT local_file, asset_id, status, kind FROM jobs WHERE id = ?').get(jobId);
    if (r.status !== 'completed' || r.local_file || r.asset_id) break;
    await new Promise((r2) => setTimeout(r2, 25));
  }
  return db.prepare('SELECT status FROM jobs WHERE id = ?').get(jobId).status;
}

const creates = () => bm.calls.filter((c) => c.method === 'POST' && c.path === '/v1/videos');
const lastCreate = () => JSON.parse(creates().at(-1).body.toString());

test('Brioi has its own balance and a catalog with prices by resolution', async () => {
  assert.equal((await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' })).status, 200);
  const cfg = (await call('GET', '/api/config')).data;
  assert.deepEqual(cfg.providers, { '888': true, kie: false, brioi: true });
  assert.equal(cfg.wallets.brioi.cny, 100);
  assert.equal(cfg.wallets.brioi.uzs, 170000, 'no Brioi top-ups yet: the 888API yuan rate');
  assert.equal(cfg.wallets.brioi.low, false);
  assert.equal(cfg.brioiRate.source, 'yuan');

  const models = (await call('GET', '/api/models')).data.models;
  const sd = models.find((m) => m.id === 'brioi/seedance-2-5');
  assert.equal(sd.provider, 'brioi');
  assert.equal(sd.costUnit, 'cny');
  // 1.51 CNY/s × group «Seedance 2.0 [按秒]» 0.75 × 5 s; 1080p × 2.4768.
  assert.equal(sd.costsByRes['720P'][5], 5.66);
  assert.equal(sd.pricesByRes['720P'][5], 9630);
  assert.equal(sd.costsByRes['1080P'][5], 14.03);
  assert.equal(sd.build, undefined, 'no server internals in the catalog');
  assert.equal(sd.remote, undefined);
  assert.equal(models.find((m) => m.id === 'brioi/kling-4.0').costsByRes['720P'][5], 2.25, 'Kling group 0.45 (since 2026-12)');
  // New in December 2026.
  const pix = models.find((m) => m.id === 'brioi/pixverse-v7');
  assert.equal(pix.costsByRes['720P'][5], 1.41, '¥0.2347 × 2 (720p) × group 0.6 × 5 s');
  assert.equal(pix.costsByRes['2K'][10], 10.56);
  assert.equal(pix.audioNeedsImage, true);
  assert.deepEqual(pix.refVideoBilling, { reserveSeconds: 30 });
  assert.equal(models.find((m) => m.id === 'brioi/kling-4.5-preview').costsByRes['1080P'][10], 7.38, '¥1.64 × 0.45 × 10 s');
  assert.equal(models.find((m) => m.id === 'brioi/minimax-h3-max-turbo').costsByRes['768P'][5], 1.33);
  const omni = models.find((m) => m.id === 'brioi/gemini-omni-1.2-flash');
  assert.equal(omni.costsByRes['720P'][5], 1.39, 'one price per video');
  assert.equal(omni.costsByRes['4K'][15], 1.39);
  assert.equal(models.find((m) => m.id === 'brioi/wan3.0-video').costsByRes['1080P'][10], 5.6);
  assert.ok(models.some((m) => m.provider === '888'), '888API models are still there');
  assert.ok(!models.some((m) => m.provider === 'kie'), 'no kie.ai key, no kie.ai models');
});

test('a Brioi video: reference upload, @图片 tags, polling, stored file, charge from the usage log', async () => {
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png', 'X-File-Name': 'girl.png' });
  assert.equal(up.status, 200);
  const ref = up.data.ref;
  const r = await call('POST', '/api/jobs', {
    model: 'brioi/seedance-2-5', prompt: '@image1 walks through the bazaar', seconds: 5, ratio: '9:16', resolution: '720P', refs: { images: [ref] },
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const job = r.data.job;
  assert.equal(job.provider, 'brioi');
  assert.equal(job.costUzs, 9630);
  const sent = lastCreate();
  assert.equal(sent.model, 'seedance-2-5');
  assert.equal(sent.prompt, '@图片1 walks through the bazaar');
  assert.equal(sent.duration, 5);
  assert.equal(sent.aspect_ratio, '9:16');
  assert.equal(sent.resolution, '720p');
  assert.equal(sent.ref.length, 1);
  assert.equal(sent.ref[0].type, 'image');
  assert.match(sent.ref[0].url, /^https:\/\/media\.brioi\.example\//);
  // Two-step upload: the ticket from the API, the bytes straight to storage without the key.
  const put = bm.calls.find((c) => c.method === 'PUT');
  assert.ok(put && !put.headers.authorization);
  assert.equal(put.body.length, PNG_BYTES.length);
  assert.equal(job.params.refs.images[0], ref);

  assert.equal(await finish(job.id), 'completed');
  const file = await call('GET', `/api/jobs/${job.id}/video`);
  assert.equal(file.status, 200);
  assert.ok(db.prepare('SELECT local_file FROM jobs WHERE id = ?').get(job.id).local_file, 'kept on this server');
  assert.ok(bm.calls.filter((c) => c.path.startsWith('/cdn/')).length);

  // The ledger reads Brioi's log and puts the real charge on the video.
  await jobs.syncMoney({ force: true });
  const done = (await call('GET', `/api/jobs/${job.id}`)).data.job;
  assert.equal(done.money.charged, 5.66);
  assert.equal(db.prepare(`SELECT provider FROM ledger WHERE job_id = ?`).get(job.id).provider, 'brioi');

  // Tag styles of other models.
  let b = jobs.buildRequest({ model: 'brioi/minimax-h3', prompt: '@image1 dances, voice like @audio1', seconds: 6, ratio: '16:9', resolution: '768P', images: ['https://x.example/a.png'], audios: ['https://x.example/a.mp3'] });
  assert.equal(b.payload.prompt, '<Picture 1> dances, voice like <Audio 1>');
  assert.equal(b.payload.ratio, '16:9');
  assert.equal(b.payload.resolution, '768P');
  b = jobs.buildRequest({ model: 'brioi/wan3.0-video', prompt: 'city', seconds: 5, ratio: '16:9', resolution: '1080P', images: ['https://x.example/a.png'] });
  assert.deepEqual(b.payload.media, [{ type: 'reference_image', url: 'https://x.example/a.png' }]);
  assert.equal(b.payload.resolution, '1080P');
  b = jobs.buildRequest({ model: 'brioi/omni-fast', prompt: 'city', seconds: 10, ratio: '9:16', resolution: '720P' });
  assert.equal(b.payload.size, '720x1280');
  // Seedance 2.6: lower-case 4k; Muse Video 2.0: fixed 720p, @图片 tags; Kling 4.5 Multi: 16:9 and plain refs.
  b = jobs.buildRequest({ model: 'brioi/seedance-2-6', prompt: '@image1 runs', seconds: 8, ratio: '21:9', resolution: '4K', images: ['https://x.example/a.png'] });
  assert.equal(b.payload.resolution, '4k');
  assert.equal(b.payload.prompt, '@图片1 runs');
  b = jobs.buildRequest({ model: 'brioi/muse-video-2.0', prompt: '@image1 smiles', seconds: 10, ratio: '21:9', resolution: '720P', images: ['https://x.example/a.png'] });
  assert.deepEqual([b.payload.resolution, b.payload.aspect_ratio, b.payload.prompt], ['720p', '21:9', '@图片1 smiles']);
  b = jobs.buildRequest({ model: 'brioi/kling-4.5-multi', prompt: 'bike at the store', seconds: 5, ratio: '16:9', resolution: '1080P', images: ['https://x.example/a.png', 'https://x.example/b.png'] });
  assert.deepEqual([b.payload.aspect_ratio, b.payload.resolution, b.payload.ref.length], ['16:9', '1080p', 2]);
  const { checkReferences } = await import('../src/specRules.js');
  const { BRIOI_VIDEO_MODELS } = await import('../src/brioiCatalog.js');
  const multi = BRIOI_VIDEO_MODELS.find((m) => m.remote === 'kling-4.5-multi');
  assert.match(checkReferences(multi.refRules, [{ kind: 'image' }]), /не меньше 2/);
  assert.equal(checkReferences(multi.refRules, [{ kind: 'image' }, { kind: 'image' }]), null);
  assert.equal(checkReferences(multi.refRules, []), null);
});

test('a failed Brioi video is refunded; a refusal costs nothing', async () => {
  bm.behaviour.failNext = true;
  let r = await call('POST', '/api/jobs', { model: 'brioi/kling-4.0-flash', prompt: 'x', seconds: 5, ratio: '16:9', resolution: '720P' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(await finish(r.data.job.id), 'failed');
  assert.match(db.prepare('SELECT error FROM jobs WHERE id = ?').get(r.data.job.id).error, /content moderation/);
  await jobs.syncMoney({ force: true });
  const failed = (await call('GET', `/api/jobs/${r.data.job.id}`)).data.job;
  assert.equal(failed.money.refunded, failed.money.charged, 'Brioi gave the money back');

  bm.behaviour.createStatus = 403;
  r = await call('POST', '/api/jobs', { model: 'brioi/kling-4.0-flash', prompt: 'x', seconds: 5, ratio: '16:9', resolution: '720P' });
  assert.equal(r.data.job.status, 'failed');
  assert.match(r.data.job.error, /^Brioi: не хватает денег/);
  bm.behaviour.createStatus = 200;

  // Not enough on the Brioi balance: stopped before sending.
  const before = creates().length;
  bm.behaviour.balance = 1;
  await call('GET', '/api/admin/expenses?refresh=1');
  r = await call('POST', '/api/jobs', { model: 'brioi/seedance-2-5', prompt: 'x', seconds: 5, ratio: '16:9', resolution: '720P' });
  assert.equal(r.status, 402);
  assert.equal(r.data.error, 'INSUFFICIENT_BRIOI');
  assert.equal(creates().length, before);
  bm.behaviour.balance = 100;
  await call('GET', '/api/admin/expenses?refresh=1');
});

test('Brioi pictures on the canvas are async tasks', async () => {
  const cat = (await call('GET', '/api/image-models')).data;
  const list = cat.models || cat;
  const nb = list.find((m) => m.id === 'brioi/nano-banana-pro');
  assert.ok(nb, 'Brioi image models on the canvas');
  assert.equal(nb.costsByRes['1K'], 0.22);
  assert.equal(nb.pricesByRes['1K'], 380);

  let r = await call('POST', '/api/images', { model: 'brioi/nano-banana-pro', prompt: 'a cat in a teahouse', ratio: '1:1', resolution: '2K' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const sent = JSON.parse(bm.calls.filter((c) => c.path === '/v1/images/async/generations').at(-1).body.toString());
  assert.deepEqual(sent, { model: 'nano-banana-pro', prompt: 'a cat in a teahouse', aspect_ratio: '1:1', image_size: '2K' });
  assert.equal(await finish(r.data.job.id), 'completed');
  assert.ok(db.prepare('SELECT asset_id FROM jobs WHERE id = ?').get(r.data.job.id).asset_id, 'saved to the media library');

  // GPT Image with a reference goes to the edits endpoint.
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png' });
  r = await call('POST', '/api/images', { model: 'brioi/gpt-image-2', prompt: 'make it night', ratio: '16:9', resolution: '1K', images: [up.data.ref] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const edit = JSON.parse(bm.calls.filter((c) => c.path === '/v1/images/async/edits').at(-1).body.toString());
  assert.equal(edit.size, '1536x864');
  assert.equal(edit.images.length, 1);
  assert.equal(await finish(r.data.job.id), 'completed');
});

test('Nano Banana 3 on Brioi: synchronous Gemini call, 8K, references by link or inline', async () => {
  const cat = (await call('GET', '/api/image-models')).data;
  const list = cat.models || cat;
  const nb3 = list.find((m) => m.id === 'brioi/nano-banana-3');
  assert.ok(nb3, 'Nano Banana 3 on the canvas');
  assert.deepEqual(nb3.resolutions, ['1K', '2K', '4K', '8K']);
  assert.ok(nb3.ratios.includes('21:9') && nb3.ratios.includes('4:5'));
  assert.equal(nb3.costsByRes['8K'], 0.68, '8K tier from the billing expression');
  assert.ok(list.find((m) => m.id === 'brioi/nano-banana-2.1'));
  assert.ok(list.find((m) => m.id === 'brioi/seedream-5.0-pro'));

  const wait = async (id) => {
    for (let i = 0; i < 80; i++) {
      const row = db.prepare('SELECT status, asset_id, error FROM jobs WHERE id = ?').get(id);
      if (!['submitting', 'in_progress'].includes(row.status)) return row;
      await new Promise((ok) => setTimeout(ok, 25));
    }
    return db.prepare('SELECT status, asset_id, error FROM jobs WHERE id = ?').get(id);
  };
  const lastGemini = () => bm.calls.filter((c) => c.path === '/v1beta/models/nano-banana-3:generateContent').at(-1);

  // Text only, base64 answer.
  let r = await call('POST', '/api/images', { model: 'brioi/nano-banana-3', prompt: 'a lighthouse at dawn', ratio: '21:9', resolution: '4K' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let row = await wait(r.data.job.id);
  let sent = JSON.parse(lastGemini().body.toString());
  assert.deepEqual(sent.generationConfig, { responseModalities: ['IMAGE'], imageConfig: { imageSize: '4K', aspectRatio: '21:9' } });
  assert.deepEqual(sent.contents[0].parts, [{ text: 'a lighthouse at dawn' }]);
  assert.equal(row.status, 'completed', row.error);
  assert.ok(row.asset_id, 'saved to the media library');

  // With a reference at 2K: sent as a link; the answer comes as a link too.
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png' });
  bm.behaviour.geminiReply = 'url';
  r = await call('POST', '/api/images', { model: 'brioi/nano-banana-3', prompt: 'same, at night', ratio: '1:1', resolution: '2K', images: [up.data.ref] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  row = await wait(r.data.job.id);
  sent = JSON.parse(lastGemini().body.toString());
  assert.equal(sent.contents[0].parts[1].fileData.mimeType, 'image/png');
  assert.match(sent.contents[0].parts[1].fileData.fileUri, /^http/);
  assert.equal(row.status, 'completed', row.error);
  bm.behaviour.geminiReply = '';

  // 8K with a reference: Brioi takes it inline only.
  r = await call('POST', '/api/images', { model: 'brioi/nano-banana-3', prompt: 'poster', ratio: '9:16', resolution: '8K', images: [up.data.ref] });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal((await wait(r.data.job.id)).status, 'completed');
  sent = JSON.parse(lastGemini().body.toString());
  assert.equal(sent.contents[0].parts[1].inlineData.data, PNG_BYTES.toString('base64'));
});

test('Seedream on Brioi is priced by the exact size: only the biggest 2K sizes are dear', async () => {
  const q = async (ratio, resolution) => (await call('POST', '/api/images/quote', { model: 'brioi/seedream-5.5', prompt: 'x', ratio, resolution })).data.costCny;
  assert.equal(await q('1:1', '2K'), 0.161);
  assert.equal(await q('16:9', '2K'), 0.091);
  assert.equal(await q('1:1', '1K'), 0.091);
  // Each reference picture adds ¥0.035 (read from the 1K·1图 tier).
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png' });
  const refs = [up.data.ref, up.data.ref];
  const r = await call('POST', '/api/images/quote', { model: 'brioi/seedream-5.5', prompt: 'x', ratio: '16:9', resolution: '2K', images: refs });
  assert.ok(Math.abs(r.data.costCny - 0.161) < 1e-9, JSON.stringify(r.data));
});

test('«Расходы»: Brioi has its own section with ledger, top-ups and rate', async () => {
  let e = (await call('GET', '/api/admin/expenses?refresh=1&period=month')).data;
  assert.ok(e.brioi);
  assert.equal(e.brioi.wallet.cny, bm.behaviour.balance);
  assert.ok(e.brioi.ledger.entries.length >= 3);
  assert.ok(e.brioi.ledger.entries.every((x) => x.provider === 'brioi'));
  assert.ok(e.brioi.ledger.flow.charged > 0);
  assert.ok(!e.ledger.entries.some((x) => String(x.model).startsWith('brioi/')), '888API ledger has no Brioi rows');
  assert.ok(e.totals.month.by.brioi.count >= 3);
  assert.equal(e.totals.month.cny, e.totals.month.by['888'].amount, '888API yuan stay separate');
  assert.ok(e.daily.some((d) => d.p.brioi.count > 0));
  assert.ok(e.byModel.some((m) => m.provider === 'brioi'));

  const f = await call('POST', '/api/admin/brioi-funding', { cny: 100, uzs: 180000, note: 'card' });
  assert.equal(f.status, 200);
  assert.equal(f.data.brioiRate.rate, 1800);
  e = (await call('GET', '/api/admin/expenses?period=month')).data;
  assert.equal(e.brioi.funding.totalCny, 100);
  assert.equal(e.brioi.rate.source, 'funding');
  const models = (await call('GET', '/api/models')).data.models;
  assert.equal(models.find((m) => m.id === 'brioi/seedance-2-5').pricesByRes['720P'][5], Math.ceil((5.6625 * 1800) / 10) * 10);
  assert.equal((await call('DELETE', `/api/admin/brioi-funding/${f.data.id}`)).status, 200);
});

test('Settings: API keys per provider, checked before saving', async () => {
  let k = (await call('GET', '/api/admin/keys')).data.keys;
  assert.deepEqual(k.map((x) => x.id), ['888', 'kie', 'brioi']);
  const b = k.find((x) => x.id === 'brioi');
  assert.equal(b.set, true);
  assert.equal(b.source, 'env');
  assert.ok(!JSON.stringify(k).includes(MOCK_BRIOI_KEY), 'the page never gets a whole key');
  assert.equal(k.find((x) => x.id === 'kie').set, false);

  let r = await call('POST', '/api/admin/keys/brioi/check', {});
  assert.equal(r.data.status.ok, true);
  assert.equal(r.data.status.balance.cny, bm.behaviour.balance);

  // A key the service turns down is not saved.
  r = await call('PUT', '/api/admin/keys/brioi', { key: 'sk-wrong-key-123' });
  assert.equal(r.status, 400);
  assert.match(r.data.message, /не принял ключ/);
  r = await call('POST', '/api/admin/keys/brioi/check', { key: 'sk-wrong-key-123' });
  assert.equal(r.data.status.ok, false);
  assert.equal(r.data.status.rejected, true);
  assert.equal((await call('PUT', '/api/admin/keys/brioi', { key: 'two words' })).status, 400);

  r = await call('PUT', '/api/admin/keys/brioi', { key: MOCK_BRIOI_KEY });
  assert.equal(r.status, 200);
  assert.equal(r.data.keys.find((x) => x.id === 'brioi').source, 'settings');

  // Remove the 888API key from Settings → falls back to .env.
  r = await call('PUT', '/api/admin/keys/888', { key: MOCK_KEY });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  r = await call('DELETE', '/api/admin/keys/888');
  assert.equal(r.data.keys.find((x) => x.id === '888').source, 'env');

  // Without the Brioi key its models go away; with it they come back.
  r = await call('DELETE', '/api/admin/keys/brioi');
  assert.equal(r.data.keys.find((x) => x.id === 'brioi').source, 'env');
  assert.equal((await call('GET', '/api/admin/keys/x/check')).status, 404);
});

test('Brioi Kling 4.5 Preview: pictures go as first and last frame; PixVerse V7 sends 2k', async () => {
  const up = await call('POST', '/api/uploads', PNG_BYTES, { 'Content-Type': 'image/png', 'X-File-Name': 'frame.png' });
  const ref = up.data.ref;
  let r = await call('POST', '/api/jobs', { model: 'brioi/kling-4.5-preview', prompt: 'from day to night', seconds: 5, ratio: '16:9', resolution: '1080P', refs: { images: [ref, ref] } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  let sent = lastCreate();
  assert.equal(sent.model, 'kling-4.5-preview');
  assert.equal(sent.prompt, 'from day to night', 'no reference tags for frames');
  assert.equal(sent.resolution, '1080p');
  assert.deepEqual(sent.ref.map((x) => x.role), ['first_frame', 'last_frame']);
  assert.equal(sent.aspect_ratio, undefined, 'the frame decides the shape');
  r = await call('POST', '/api/jobs', { model: 'brioi/kling-4.5-preview', prompt: 'rain', seconds: 4, ratio: '9:16', resolution: '480P' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  sent = lastCreate();
  assert.equal(sent.aspect_ratio, '9:16');
  assert.equal(sent.ref, undefined);

  r = await call('POST', '/api/jobs', { model: 'brioi/pixverse-v7', prompt: '@image1 smiles', seconds: 5, ratio: '3:2', resolution: '2K', refs: { images: [ref] } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  sent = lastCreate();
  assert.equal(sent.model, 'pixverse-v7');
  assert.equal(sent.resolution, '2k');
  assert.equal(sent.prompt, '@图片1 smiles');
  assert.equal(sent.ref[0].type, 'image');
});
