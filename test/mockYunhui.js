// Minimal stand-in for ai.yunhuiart.cn (云绘API: new-api gateway, R2-style uploads and result storage).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MOCK_YUNHUI_KEY = 'sk-yunhui-test';
const UNIT = 500000; // quota points per ¥ (custom currency ¥ at rate 1)
const VIDEO_BYTES = Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex');
const PRICING = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'yunhui-pricing.json'), 'utf8'));

export function createYunhuiMock() {
  const tasks = new Map();
  const uploads = new Map();
  const calls = [];
  const log = [];
  let seq = 0;
  let logId = 0;
  const behaviour = { balance: 50, createStatus: 200, failNext: false, notReady: 0 };
  let port = 0;
  const origin = () => `http://127.0.0.1:${port}`;
  const addLog = (type, model, cny, requestId, content) => {
    log.push({ id: ++logId, created_at: Math.floor(Date.now() / 1000), type, model_name: model, quota: Math.round(cny * UNIT), request_id: requestId, content });
  };

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const url = new URL(req.url, origin());
    calls.push({ method: req.method, path: url.pathname, headers: req.headers, body: raw });
    const requestId = `yrq${++seq}`;
    const json = (status, obj) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'X-Oneapi-Request-Id': requestId });
      res.end(JSON.stringify(obj));
    };
    const authed = req.headers.authorization === `Bearer ${MOCK_YUNHUI_KEY}`;

    // Storage: signed links, no key.
    if (url.pathname.startsWith('/r2/')) {
      if (req.headers.authorization) return json(400, { error: { message: 'key leaked to storage' } });
      const body = url.pathname.endsWith('.mp4') ? VIDEO_BYTES : uploads.get(url.pathname)?.bytes;
      if (!body) return json(404, { error: { message: 'no object' } });
      res.writeHead(200, { 'Content-Type': url.pathname.endsWith('.mp4') ? 'video/mp4' : 'image/png', 'Content-Length': body.length });
      return res.end(body);
    }
    if (url.pathname === '/v1/storage/reference-upload' && req.method === 'POST') {
      if (req.headers.authorization) return json(400, { error: { message: 'key sent to the upload' } });
      const text = raw.toString('latin1');
      const ticket = /name="ticket"\r\n\r\n([^\r]+)/.exec(text)?.[1];
      const up = [...uploads.values()].find((u) => u.ticket === ticket);
      const fileAt = text.indexOf('name="file"');
      if (!up || fileAt < 0 || fileAt < text.indexOf('name="signature"')) return json(400, { error: { message: 'bad form' } });
      const start = text.indexOf('\r\n\r\n', fileAt) + 4;
      const end = text.lastIndexOf('\r\n--');
      up.bytes = raw.subarray(start, end);
      if (up.bytes.length !== up.size) return json(400, { error: { message: 'size mismatch' } });
      res.writeHead(204);
      return res.end();
    }
    if (url.pathname === '/api/status') return json(200, { success: true, data: { quota_per_unit: UNIT, usd_exchange_rate: 7.3, quota_display_type: 'CUSTOM', custom_currency_symbol: '¥', custom_currency_exchange_rate: 1 } });
    if (url.pathname === '/api/pricing') return json(200, PRICING);

    if (!authed) return json(401, { error: { message: 'Invalid token' } });

    if (url.pathname === '/api/usage/token/') return json(200, { code: true, data: { name: 'videotool', total_available: Math.round(behaviour.balance * UNIT), total_used: 0 } });
    if (url.pathname === '/api/log/token') return json(200, { success: true, data: [...log].reverse() });
    if (url.pathname === '/v1/storage/uploads' && req.method === 'POST') {
      const p = JSON.parse(raw.toString());
      const key = `/r2/uploads/${++seq}.png`;
      const ticket = `t${seq}`;
      uploads.set(key, { ticket, size: p.size, type: p.content_type });
      return json(200, {
        object_key: key.slice(4),
        upload: { method: 'POST', url: `${origin()}/v1/storage/reference-upload`, fields: { ticket, signature: 'sig' }, expires_in: 900 },
        asset_url: `https://r2.yunhui.example${key.slice(3)}?sig=abc`,
        asset_url_expires_in: 86400,
      });
    }
    if (url.pathname === '/v1/videos' && req.method === 'POST') {
      const p = JSON.parse(raw.toString());
      if (behaviour.createStatus !== 200) return json(behaviour.createStatus, { error: { message: 'insufficient quota' } });
      const id = `yv${++seq}`;
      const cost = Number(p.__cost ?? 0) || 0.23 * (p.seconds || 5);
      tasks.set(id, { id, p, polls: 0, fail: behaviour.failNext });
      behaviour.failNext = false;
      addLog(2, p.model, cost, requestId, `task_id: ${id}`);
      return json(200, { id, status: 'queued', progress: 0 });
    }
    const m = url.pathname.match(/^\/v1\/videos\/([^/]+)(\/content)?$/);
    if (m && req.method === 'GET') {
      const task = tasks.get(decodeURIComponent(m[1]));
      if (!task) return json(404, { error: { message: 'not found' } });
      if (m[2]) {
        if (behaviour.notReady > 0) {
          behaviour.notReady -= 1;
          return json(409, { error: { code: 'artifact_not_ready', message: 'artifact_not_ready' } });
        }
        // Storage is another host (R2): localhost ≠ 127.0.0.1, so the key must not follow.
        res.writeHead(302, { Location: `http://localhost:${port}/r2/videos/${task.id}.mp4?sig=x` });
        return res.end();
      }
      task.polls += 1;
      if (task.polls === 1) return json(200, { id: task.id, status: 'in_progress', progress: 99 });
      if (task.fail) {
        if (!task.refunded) {
          task.refunded = true;
          addLog(6, task.p.model, 0.23 * (task.p.seconds || 5), null, `task_id: ${task.id} refund`);
        }
        return json(200, { id: task.id, status: 'failed', error: { message: 'upstream failed' } });
      }
      return json(200, { id: task.id, status: 'completed', progress: 100, url: 'https://upstream.example/raw.mp4' });
    }
    return json(404, { error: { message: `no route ${req.method} ${url.pathname}` } });
  });

  return {
    calls,
    behaviour,
    tasks,
    listen: () => new Promise((r) => server.listen(0, '127.0.0.1', () => r((port = server.address().port)))),
    close: () => new Promise((r) => server.close(() => r())),
  };
}
