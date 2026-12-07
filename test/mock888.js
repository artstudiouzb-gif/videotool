// Minimal stand-in for 888api.xin used by tests and local demos.
// Run standalone: node test/mock888.js  (listens on MOCK_PORT or 4888)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const MOCK_KEY = 'sk-test';
export const MOCK_BOT_TOKEN = '123456789:AAEtestTOKENtestTOKENtestTOKEN_test';

const pricing = JSON.parse(fs.readFileSync(process.env.MOCK_PRICING || path.join(__dirname, 'fixtures', 'pricing.json'), 'utf8'));
// Tiny valid-enough MP4 payload (the bytes are not inspected by the app).
const VIDEO_BYTES = Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex');
// 1×1 PNG returned by the picture endpoints.
export const PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cfc0f01f0005000201b0e2d2e40000000049454e44ae426082',
  'hex',
);

export function createMock() {
  const tasks = new Map();
  const calls = [];
  let seq = 0;
  // imageMode: url | b64 | reject (400) | down (502) ; images: what picture requests carried.
  const behaviour = { createStatus: 200, failNext: false, walletCny: 123.45, imageMode: 'url', imageDelayMs: 0 };
  const images = [];
  // Telegram Bot API stand-in: sent messages and incoming updates.
  const telegram = { sent: [], updates: [], seq: 0, down: false };
  telegram.userSays = (text, chatId = 555001, username = 'owner') => {
    telegram.updates.push({
      update_id: ++telegram.seq,
      message: { message_id: telegram.seq, chat: { id: chatId, type: 'private' }, from: { id: chatId, first_name: 'Owner', username }, text },
    });
  };
  telegram.lastCode = () => {
    const m = [...telegram.sent].reverse().find((x) => /<b>(\d{6})<\/b>/.test(x.text));
    return m && m.text.match(/<b>(\d{6})<\/b>/)[1];
  };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    calls.push({ method: req.method, path: url.pathname, headers: req.headers, body });
    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(data));
    };
    const authed = req.headers.authorization === `Bearer ${MOCK_KEY}`;

    const bot = url.pathname.match(/^\/bot([^/]+)\/(\w+)$/);
    if (bot) {
      if (telegram.down) return json(502, { ok: false, error_code: 502, description: 'Bad Gateway' });
      if (bot[1] !== MOCK_BOT_TOKEN) return json(401, { ok: false, error_code: 401, description: 'Unauthorized' });
      const p = body.length ? JSON.parse(body.toString()) : {};
      if (bot[2] === 'getMe') return json(200, { ok: true, result: { id: 123456789, is_bot: true, first_name: 'My VideoTool', username: 'my_videotool_bot' } });
      if (bot[2] === 'sendMessage') {
        telegram.sent.push({ chatId: String(p.chat_id), text: p.text });
        return json(200, { ok: true, result: { message_id: telegram.sent.length } });
      }
      if (bot[2] === 'getUpdates') {
        telegram.updates = telegram.updates.filter((u) => u.update_id >= (p.offset || 0));
        return json(200, { ok: true, result: telegram.updates });
      }
      return json(404, { ok: false, error_code: 404, description: 'Not Found' });
    }
    // Demo helpers: pretend the owner wrote to the bot, read what the bot sent.
    if (url.pathname === '/mock/tg/say') {
      telegram.userSays(url.searchParams.get('text') || '/start');
      return json(200, { ok: true });
    }
    if (url.pathname === '/mock/tg/sent') return json(200, telegram.sent);
    if (req.method === 'GET' && url.pathname === '/api/pricing') return json(200, pricing);
    if (url.pathname === '/storage/video.mp4') {
      // External storage: must NOT receive our API key.
      if (req.headers.authorization) return json(400, { error: 'auth header leaked to storage' });
      res.writeHead(200, { 'Content-Type': 'video/mp4', 'Content-Length': VIDEO_BYTES.length });
      return res.end(VIDEO_BYTES);
    }
    if (url.pathname === '/storage/image.png') {
      if (req.headers.authorization) return json(400, { error: 'auth header leaked to storage' });
      res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Length': PNG_BYTES.length });
      return res.end(PNG_BYTES);
    }
    if (!authed) return json(401, { error: { message: 'Invalid token' } });

    if (req.method === 'POST' && (url.pathname === '/v1/images/generations' || url.pathname === '/v1/images/edits')) {
      const type = String(req.headers['content-type'] || '');
      let fields;
      let files = 0;
      if (type.startsWith('multipart/form-data')) {
        const form = await new Response(body, { headers: { 'Content-Type': type } }).formData();
        fields = {};
        for (const [k, v] of form.entries()) {
          if (typeof v === 'string') fields[k] = v;
          else files += 1;
        }
        fields.fileField = [...form.keys()].find((k) => k.startsWith('image'));
      } else {
        fields = JSON.parse(body.toString());
      }
      images.push({ path: url.pathname, fields, files });
      if (behaviour.imageDelayMs) await new Promise((r) => setTimeout(r, behaviour.imageDelayMs));
      if (behaviour.imageMode === 'reject') return json(400, { error: { message: 'size not supported' } });
      if (behaviour.imageMode === 'down') return json(502, { error: { message: 'bad gateway' } });
      if (behaviour.imageMode === 'b64') return json(200, { created: 1, data: [{ b64_json: PNG_BYTES.toString('base64') }] });
      return json(200, { created: 1, data: [{ url: `http://localhost:${server.address().port}/storage/image.png?sig=1` }] });
    }
    if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
      const p = JSON.parse(body.toString());
      const user = p.messages.find((m) => m.role === 'user')?.content || '';
      return json(200, {
        id: 'chat_1',
        model: p.model,
        choices: [{ index: 0, message: { role: 'assistant', content: `Cinematic shot: ${user}` }, finish_reason: 'stop' }],
        usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 },
      });
    }

    if (req.method === 'GET' && url.pathname === '/v1/model-status') {
      return json(200, {
        success: true,
        data: {
          models: [
            { model_name: 'seedance2.5-720p-mix', on_sale: true, status: 'normal', success_rate: 97.5, avg_duration_ms: 240000 },
            { model_name: 'sora2-480p', on_sale: false, status: 'off_sale', success_rate: null, avg_duration_ms: null },
          ],
        },
      });
    }
    if (req.method === 'GET' && url.pathname === '/v1/wallet/balance') {
      return json(200, { success: true, data: { currency: 'CNY', wallet_balance: behaviour.walletCny, available_balance: behaviour.walletCny, key_unlimited: true } });
    }
    if (req.method === 'POST' && url.pathname === '/creative/api/reference') {
      return json(200, { url: `https://cdn.example.com/ref/${++seq}.png` });
    }
    if (req.method === 'POST' && url.pathname === '/creative/api/reference-media') {
      return json(200, { url: `https://cdn.example.com/ref/${++seq}.mp4` });
    }
    if (req.method === 'POST' && url.pathname === '/v1/videos') {
      if (behaviour.createStatus !== 200) {
        const status = behaviour.createStatus;
        behaviour.createStatus = 200;
        return json(status, { error: { message: `mock error ${status}` } });
      }
      const payload = JSON.parse(body.toString());
      const id = `task_${++seq}`;
      tasks.set(id, { id, payload, polls: 0, fail: behaviour.failNext });
      behaviour.failNext = false;
      return json(200, { id, object: 'video', status: 'queued' });
    }
    const m = url.pathname.match(/^\/v1\/videos\/([^/]+)(\/content)?$/);
    if (m && req.method === 'GET') {
      const task = tasks.get(decodeURIComponent(m[1]));
      if (!task) return json(404, { error: { message: 'not found' } });
      if (m[2]) {
        // Content: redirect to "external" storage (localhost ≠ 127.0.0.1 origin) like the real service may do.
        res.writeHead(302, { Location: `http://localhost:${server.address().port}/storage/video.mp4` });
        return res.end();
      }
      task.polls += 1;
      if (task.polls === 1) return json(200, { id: task.id, status: 'in_progress', progress: 40 });
      if (task.fail) return json(200, { id: task.id, status: 'failed', error: { message: 'content policy' } });
      return json(200, { id: task.id, status: 'completed', progress: 100, url: `/v1/videos/${task.id}/content` });
    }
    json(404, { error: { message: 'Invalid URL' } });
  });

  return {
    server,
    tasks,
    calls,
    behaviour,
    images,
    telegram,
    listen: (port = 0) => new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server.address().port))),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mock = createMock();
  mock.listen(Number(process.env.MOCK_PORT || 4888)).then((port) => console.log(`mock 888api on http://127.0.0.1:${port} (key ${MOCK_KEY})`));
}
