// Minimal stand-in for vip.brioi.com (new-api gateway, media upload host and result CDN),
// for tests and local demos. Run standalone: node test/mockBrioi.js  (MOCK_BRIOI_PORT or 4891)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG_BYTES } from './mock888.js';

export const MOCK_BRIOI_KEY = 'sk-brioi-test';
// Like vip.brioi.com since December 2026: new-api counts in dollars. UNIT quota points are $1,
// USD yuan make $1; prices of models sold only in named groups are in dollars, the default
// group's ratio is 1 / USD, so every price in yuan stays what the fixture says.
const USD = 20 / 3;
const UNIT = 500000 / USD; // quota points per CNY
const VIDEO_BYTES = Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex');
const PRICING = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'brioi-pricing.json'), 'utf8'));
for (const m of PRICING.data) if (!(m.enable_groups || []).includes('default')) m.model_price = m.model_price / USD;
PRICING.group_ratio = { ...PRICING.group_ratio, default: 1 / USD };

// What a finished task costs in the mock, CNY.
const COST = { video: 5.66, image: 0.22 };

export function createBrioiMock() {
  const tasks = new Map();
  const images = new Map();
  const tickets = new Map();
  const calls = [];
  const log = []; // the key's usage log, newest last
  let seq = 0;
  let logId = 0;
  // createStatus: HTTP status of create (200 ok, 403 no money, 500 unknown…);
  // failNext: the next video ends as failed (refunded); steps: polls before a task finishes.
  const behaviour = { balance: 100, createStatus: 200, failNext: false, steps: 1, putStatus: 200 };
  let port = 0;
  const origin = () => `http://127.0.0.1:${port}`;
  const addLog = (type, model, cny, requestId, taskId, content = '') => {
    log.push({ id: ++logId, created_at: Math.floor(Date.now() / 1000), type, model_name: model, quota: Math.round(cny * UNIT), request_id: requestId, content: taskId ? `${content} task_id: ${taskId}`.trim() : content });
  };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const url = new URL(req.url, origin());
    calls.push({ method: req.method, path: url.pathname, headers: req.headers, body: raw });
    const requestId = `brq${++seq}`;
    const json = (status, obj) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'X-Oneapi-Request-Id': requestId });
      res.end(JSON.stringify(obj));
    };
    const err = (status, code, message) => json(status, { error: { code, message, type: 'brioi_error' } });

    // Public: result CDN, storage upload links, price list and site status.
    if (url.pathname.startsWith('/cdn/')) {
      const png = url.pathname.endsWith('.png');
      res.writeHead(200, { 'Content-Type': png ? 'image/png' : 'video/mp4', 'Content-Length': png ? PNG_BYTES.length : VIDEO_BYTES.length });
      return res.end(png ? PNG_BYTES : VIDEO_BYTES);
    }
    if (req.method === 'PUT' && url.pathname.startsWith('/upload/')) {
      const t = tickets.get(url.pathname.slice('/upload/'.length));
      if (!t || req.headers.authorization) return err(403, 'bad_ticket', 'no such ticket');
      if (raw.length !== t.size || req.headers['content-type'] !== t.type) return err(403, 'size_mismatch', 'size or type differs');
      t.done = true;
      res.writeHead(behaviour.putStatus);
      return res.end();
    }
    if (url.pathname === '/api/pricing') return json(200, PRICING);
    if (url.pathname === '/api/status') return json(200, { success: true, data: { quota_per_unit: 500000, usd_exchange_rate: USD, quota_display_type: 'CNY' } });

    if (req.headers.authorization !== `Bearer ${MOCK_BRIOI_KEY}`) return err(401, 'invalid_api_key', '无效的令牌');

    if (req.method === 'GET' && url.pathname === '/api/usage/token/') {
      return json(200, { code: true, data: { name: 'test', unlimited_quota: true, user_quota: { total_available: Math.round(behaviour.balance * UNIT), total_used: 0 } } });
    }
    if (req.method === 'GET' && url.pathname === '/api/log/token') return json(200, { success: true, data: [...log].reverse() });

    if (req.method === 'POST' && url.pathname === '/v1/media/upload') {
      const body = JSON.parse(raw.toString() || '{}');
      if (!body.content_type || !(body.size > 0)) return err(400, 'bad_request', 'content_type and size are required');
      const id = `u${++seq}`;
      const ext = body.content_type.split('/')[1];
      tickets.set(id, { size: body.size, type: body.content_type, name: body.filename });
      return json(200, {
        success: true,
        data: {
          upload_url: `${origin()}/upload/${id}`,
          upload_method: 'PUT',
          upload_headers: { 'Content-Type': body.content_type },
          url: `https://media.brioi.example/${id}.${ext}`,
          expires_in: 21600,
          size: body.size,
        },
      });
    }

    if (req.method === 'POST' && url.pathname === '/v1/videos') {
      const body = JSON.parse(raw.toString() || '{}');
      if (behaviour.createStatus === 403) return err(403, 'insufficient_user_quota', '用户额度不足');
      if (behaviour.createStatus !== 200) return err(behaviour.createStatus, 'upstream_error', 'upstream error');
      const id = `task_brioi${++seq}`;
      tasks.set(id, { body, polls: 0, fail: behaviour.failNext, requestId });
      behaviour.failNext = false;
      behaviour.balance -= COST.video;
      addLog(2, body.model, COST.video, requestId, id, 'video');
      return json(200, { id, task_id: id, object: 'video', model: body.model, status: 'queued', progress: 0 });
    }
    const vm = url.pathname.match(/^\/v1\/videos\/([\w-]+)$/);
    if (req.method === 'GET' && vm) {
      const t = tasks.get(vm[1]);
      if (!t) return err(400, 'task_not_exist', 'task_not_exist');
      t.polls++;
      if (t.polls <= behaviour.steps) return json(200, { id: vm[1], status: 'in_progress', progress: 40 });
      if (t.fail) {
        if (!t.refunded) {
          t.refunded = true;
          behaviour.balance += COST.video;
          addLog(6, t.body.model, COST.video, t.requestId, vm[1], 'refund');
        }
        return json(200, { id: vm[1], status: 'failed', error: { code: 'generation_failed', message: 'content moderation' } });
      }
      return json(200, { id: vm[1], status: 'completed', progress: 100, metadata: { url: `${origin()}/cdn/${vm[1]}.mp4` } });
    }

    // Nano Banana 2.1 / 3: synchronous Gemini call; behaviour.geminiReply 'url' answers with a link instead of base64.
    const gm = url.pathname.match(/^\/v1beta\/models\/([\w.-]+):generateContent$/);
    if (gm && req.method === 'POST') {
      const body = JSON.parse(raw.toString() || '{}');
      if (behaviour.createStatus !== 200) return err(behaviour.createStatus, 'error', 'no money');
      behaviour.balance -= COST.image;
      addLog(2, gm[1], COST.image, requestId, '', 'image');
      res.setHeader('X-Oneapi-Request-Id', requestId);
      const part = behaviour.geminiReply === 'url'
        ? { fileData: { mimeType: 'image/png', fileUri: `${origin()}/cdn/gm${seq}.png` } }
        : { inlineData: { mimeType: 'image/png', data: PNG_BYTES.toString('base64') } };
      images.set(`gemini${seq}`, { body, kind: 'gemini', model: gm[1] });
      return json(200, { candidates: [{ content: { role: 'model', parts: [part] }, finishReason: 'STOP' }] });
    }

    const im = url.pathname.match(/^\/v1\/images\/async\/(generations|edits)(?:\/([\w-]+))?$/);
    if (im && req.method === 'POST') {
      const body = JSON.parse(raw.toString() || '{}');
      const id = `task_img${++seq}`;
      images.set(id, { body, polls: 0, kind: im[1] });
      behaviour.balance -= COST.image;
      addLog(2, body.model, COST.image, requestId, id, 'image');
      return json(200, { task_id: id, status: 'SUBMITTED', images: [] });
    }
    if (im && req.method === 'GET' && im[2]) {
      const t = images.get(im[2]);
      if (!t || t.kind !== im[1]) return err(404, 'task_not_exist', 'task_not_exist');
      t.polls++;
      if (t.polls <= behaviour.steps) return json(200, { task_id: im[2], status: 'IN_PROGRESS', images: [] });
      return json(200, { task_id: im[2], status: 'SUCCESS', images: [{ index: 0, url: `${origin()}/cdn/${im[2]}.png`, mime_type: 'image/png' }] });
    }
    return err(404, 'not_found', `no route ${req.method} ${url.pathname}`);
  });

  return {
    calls,
    log,
    tasks,
    images,
    tickets,
    behaviour,
    listen: (p = 0) =>
      new Promise((resolve) =>
        server.listen(p, '127.0.0.1', () => {
          port = server.address().port;
          resolve(port);
        }),
      ),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const m = createBrioiMock();
  m.listen(Number(process.env.MOCK_BRIOI_PORT) || 4891).then((p) => console.log(`mock Brioi on http://127.0.0.1:${p} (key ${MOCK_BRIOI_KEY})`));
}
