// Minimal stand-in for 888api.xin used by tests and local demos.
// Run standalone: node test/mock888.js  (listens on MOCK_PORT or 4888)
import http from 'node:http';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const MOCK_KEY = 'sk-test';
export const MOCK_BOT_TOKEN = '123456789:AAEtestTOKENtestTOKENtestTOKEN_test';

const pricing = JSON.parse(fs.readFileSync(process.env.MOCK_PRICING || path.join(__dirname, 'fixtures', 'pricing.json'), 'utf8'));
const notice = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'notice.json'), 'utf8'));
// Tiny valid-enough MP4 payload (the bytes are not inspected by the app).
const VIDEO_BYTES = Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex');
// A small gradient PNG returned by the picture endpoints (visible in local demos).
export const PNG_BYTES = gradientPng(320, 180);
// 0.1 s of silence, 8 kHz mono 8-bit WAV.
export const WAV_BYTES = (() => {
  const data = Buffer.alloc(800, 0x80);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(8000, 24);
  h.writeUInt32LE(8000, 28); h.writeUInt16LE(1, 32); h.writeUInt16LE(8, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
})();

function gradientPng(w, h) {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const i = y * (w * 3 + 1) + 1 + x * 3;
      raw[i] = 124 + Math.round((x / w) * 100);
      raw[i + 1] = 92 + Math.round((y / h) * 80);
      raw[i + 2] = 255 - Math.round((x / w) * 60);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function createMock() {
  const tasks = new Map();
  const calls = [];
  let seq = 0;
  // imageMode: url | b64 | reject (400) | down (502) ; images: what picture requests carried.
  // createLost: 'charged' → the task is created and charged but the reply is a 502;
  //             'error' → the call is logged as an error and the reply is a 502.
  // logCharges: write a charge to the usage log for every accepted video, a refund when it fails.
  const behaviour = { createStatus: 200, createLost: null, logCharges: false, failNext: false, walletCny: 123.45, imageMode: 'url', imageDelayMs: 0 };
  // Usage log of the key (GET /api/log/token), newest first.
  const logs = [];
  let logSeq = 0;
  const addLog = (rec) => logs.unshift({ id: ++logSeq, created_at: Math.floor(Date.now() / 1000), quota: 0, ...rec });
  const images = [];
  const chats = []; // requests to the text model; self.chatAnswer(p): its answer (null = refuses pictures)
  const voices = []; // what voice (SeedAudio) requests carried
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
    const requestId = `req${Date.now()}${++seq}`;
    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'X-Oneapi-Request-Id': requestId });
      res.end(JSON.stringify(data));
    };
    const authed = req.headers.authorization === `Bearer ${MOCK_KEY}`;

    const bot = url.pathname.match(/^\/bot([^/]+)\/(\w+)$/);
    if (bot) {
      if (telegram.down) return json(502, { ok: false, error_code: 502, description: 'Bad Gateway' });
      if (bot[1] !== MOCK_BOT_TOKEN) return json(401, { ok: false, error_code: 401, description: 'Unauthorized' });
      const p = body.length && !/multipart/.test(req.headers['content-type'] || '') ? JSON.parse(body.toString()) : {};
      if (bot[2] === 'getMe') return json(200, { ok: true, result: { id: 123456789, is_bot: true, first_name: 'My ArtStudio', username: 'my_videotool_bot' } });
      if (bot[2] === 'sendMessage') {
        telegram.sent.push({ chatId: String(p.chat_id), text: p.text });
        return json(200, { ok: true, result: { message_id: telegram.sent.length } });
      }
      if (bot[2] === 'sendVideo') {
        const caption = /name="caption"\r\n\r\n([\s\S]*?)\r\n--/.exec(body.toString('latin1'))?.[1] || '';
        telegram.sent.push({ chatId: /name="chat_id"\r\n\r\n(\S+)/.exec(body.toString('latin1'))?.[1], text: Buffer.from(caption, 'latin1').toString('utf8'), video: body.length });
        return json(200, { ok: true, result: { message_id: telegram.sent.length } });
      }
      if (bot[2] === 'getUpdates') {
        telegram.updates = telegram.updates.filter((u) => u.update_id >= (p.offset || 0));
        return json(200, { ok: true, result: telegram.updates });
      }
      return json(404, { ok: false, error_code: 404, description: 'Not Found' });
    }
    // Demo helpers: pretend the owner wrote to the bot, read what the bot sent.
    // Demo helper: make the next create call lose its reply (charged | error | none).
    if (url.pathname === '/mock/set') {
      for (const [k, v] of url.searchParams) behaviour[k] = v === 'true' ? true : v === 'false' ? false : v;
      return json(200, behaviour);
    }
    if (url.pathname === '/mock/lost') {
      const mode = url.searchParams.get('mode');
      if (mode === 'none') behaviour.createStatus = 502;
      else if (mode === 'nochannel') {
        behaviour.createStatus = 503;
        behaviour.createBody = { error: { message: 'No available channel for model DM-sd2.5 under group vip (distributor)', type: 'new_api_error', code: 'model_not_found' } };
      }
      else if (mode === 'busy') {
        behaviour.createStatus = 503;
        behaviour.createBody = { error: { message: 'system cpu overloaded (current: 99.3%, threshold: 90%)', type: 'new_api_error' } };
      }
      else behaviour.createLost = mode;
      return json(200, { ok: true });
    }
    if (url.pathname === '/mock/tg/say') {
      telegram.userSays(url.searchParams.get('text') || '/start');
      return json(200, { ok: true });
    }
    if (url.pathname === '/mock/tg/sent') return json(200, telegram.sent);
    if (req.method === 'GET' && url.pathname === '/api/pricing') return json(200, pricing);
    if (req.method === 'GET' && url.pathname === '/api/notice') return json(200, notice);
    if (url.pathname === '/storage/video.mp4') {
      // External storage: must NOT receive our API key.
      if (req.headers.authorization) return json(400, { error: 'auth header leaked to storage' });
      res.writeHead(200, {
        'Content-Type': 'video/mp4',
        'Content-Length': VIDEO_BYTES.length,
        ...(behaviour.storageInline ? {} : { 'Content-Disposition': 'attachment; filename="video.mp4"' }),
      });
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
      if (behaviour.logCharges && behaviour.imageMode !== 'reject') {
        addLog({ type: 2, model_name: fields.model, request_id: requestId, content: '图片生成', quota: 100000 });
      }
      if (behaviour.imageDelayMs) await new Promise((r) => setTimeout(r, behaviour.imageDelayMs));
      if (behaviour.imageMode === 'reject') return json(400, { error: { message: 'size not supported' } });
      if (behaviour.imageMode === 'down') return json(502, { error: { message: 'bad gateway' } });
      if (behaviour.imageMode === 'b64') return json(200, { created: 1, data: [{ b64_json: PNG_BYTES.toString('base64') }] });
      return json(200, { created: 1, data: [{ url: `http://localhost:${server.address().port}/storage/image.png?sig=1` }] });
    }
    if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
      const p = JSON.parse(body.toString());
      chats.push(p);
      const said = p.messages.find((m) => m.role === 'user')?.content || '';
      const user = Array.isArray(said) ? said[0].text : said;
      const answer = self.chatAnswer?.(p);
      if (answer === null) return json(400, { error: { message: 'image input is not supported', type: 'invalid_request_error' } });
      return json(200, {
        id: 'chat_1',
        model: p.model,
        choices: [{ index: 0, message: { role: 'assistant', content: answer ?? `Cinematic shot: ${user}` }, finish_reason: 'stop' }],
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
    if (req.method === 'GET' && url.pathname === '/api/status') {
      return json(200, { success: true, data: { quota_per_unit: 500000 } });
    }
    if (req.method === 'GET' && url.pathname === '/api/log/token') {
      if (!authed) return json(401, { success: false, message: 'unauthorized' });
      return json(200, { success: true, message: '', data: logs });
    }
    if (req.method === 'POST' && url.pathname === '/v1/videos') {
      if (behaviour.createLost) {
        const mode = behaviour.createLost;
        behaviour.createLost = null;
        const payload = JSON.parse(body.toString());
        if (mode === 'charged') {
          const id = `task_${++seq}x${Date.now().toString(36)}`;
          tasks.set(id, { id, payload, polls: 0, fail: false });
          addLog({ type: 2, model_name: payload.model, request_id: requestId, content: `异步任务 ${id} 预扣费`, quota: 2600000 });
        } else {
          addLog({ type: 5, model_name: payload.model, request_id: requestId, content: 'video_reference_unavailable: 素材无法读取' });
        }
        return json(502, { error: { message: 'Bad Gateway' } });
      }
      if (behaviour.createStatus !== 200) {
        const status = behaviour.createStatus;
        behaviour.createStatus = 200;
        const errBody = behaviour.createBody || { error: { message: `mock error ${status}` } };
        behaviour.createBody = null;
        if (behaviour.logCharges) addLog({ type: 5, model_name: JSON.parse(body.toString()).model, request_id: requestId, content: errBody.error.message });
        return json(status, errBody);
      }
      const payload = JSON.parse(body.toString());
      const id = `task_${String(++seq).padStart(6, '0')}mk`;
      tasks.set(id, { id, payload, polls: 0, fail: behaviour.failNext, failMessage: behaviour.failMessage });
      behaviour.failNext = false;
      behaviour.failMessage = null;
      if (behaviour.logCharges) addLog({ type: 2, model_name: payload.model, request_id: requestId, content: `异步任务 ${id} 预扣费`, quota: 600000 });
      return json(200, { id, object: 'video', status: 'queued' });
    }
    // Voice (SeedAudio): a task, then the audio file on this host (needs the key).
    if (req.method === 'POST' && url.pathname === '/v1/audio/generations') {
      const payload = JSON.parse(body.toString());
      voices.push(payload);
      if (behaviour.voiceMode === 'reject') {
        behaviour.voiceMode = null;
        return json(400, { error: { message: 'audio_reference_too_short: 参考音频须为 2–30 秒', code: 'invalid_request' } });
      }
      const id = `task_${String(++seq).padStart(6, '0')}au`;
      tasks.set(id, { id, payload, polls: 0, fail: behaviour.failNext, audio: true });
      behaviour.failNext = false;
      if (behaviour.logCharges) addLog({ type: 2, model_name: payload.model, request_id: requestId, content: `异步任务 ${id} 预扣费`, quota: 200000 });
      return json(200, { id, object: 'audio.generation', status: 'queued' });
    }
    const au = url.pathname.match(/^\/v1\/audio\/generations\/([^/]+)$/);
    if (au && req.method === 'GET') {
      const task = tasks.get(decodeURIComponent(au[1]));
      if (!task?.audio) return json(404, { error: { message: 'not found' } });
      task.polls += 1;
      if (task.polls === 1) return json(200, { id: task.id, status: 'in_progress', progress: 50 });
      if (task.fail) return json(200, { id: task.id, status: 'failed', error: { message: 'voice_reference_unreadable' } });
      return json(200, { id: task.id, status: 'completed', progress: 100, result_url: `http://127.0.0.1:${server.address().port}/v1/tasks/${task.id}/artifacts/output/content` });
    }
    const art = url.pathname.match(/^\/v1\/tasks\/([^/]+)\/artifacts\/output\/content$/);
    if (art && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'audio/wav', 'Content-Length': WAV_BYTES.length });
      return res.end(WAV_BYTES);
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
      if (behaviour.holdNote) return json(200, { id: task.id, status: 'queued', progress: 0, error: { message: behaviour.holdNote } });
      task.polls += 1;
      if (task.polls === 1) return json(200, { id: task.id, status: 'in_progress', progress: 40 });
      if (task.fail) {
        if (behaviour.logCharges && !task.refundLogged) {
          task.refundLogged = true;
          addLog({ type: 6, model_name: task.payload.model, content: `异步任务 ${task.id} 失败，补偿`, quota: 600000 });
        }
        return json(200, { id: task.id, status: 'failed', error: { message: task.failMessage || 'content policy' } });
      }
      return json(200, { id: task.id, status: 'completed', progress: 100, url: `/v1/videos/${task.id}/content` });
    }
    json(404, { error: { message: 'Invalid URL' } });
  });

  const self = {
    server,
    tasks,
    calls,
    behaviour,
    logs,
    addLog,
    images,
    chats,
    chatAnswer: null,
    voices,
    telegram,
    listen: (port = 0) => new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server.address().port))),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
  return self;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mock = createMock();
  mock.listen(Number(process.env.MOCK_PORT || 4888)).then((port) => console.log(`mock 888api on http://127.0.0.1:${port} (key ${MOCK_KEY})`));
}
