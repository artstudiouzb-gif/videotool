// Minimal stand-in for api.kie.ai (and its upload host and result CDN), for tests and local demos.
// Run standalone: node test/mockKie.js  (listens on MOCK_KIE_PORT or 4890)
import http from 'node:http';
import { PNG_BYTES, WAV_BYTES } from './mock888.js';

export const MOCK_KIE_KEY = 'kie-test';
const VIDEO_BYTES = Buffer.from('000000186674797069736f6d0000020069736f6d69736f32', 'hex');

// Credits a finished task costs in the mock (kie.ai reports it as creditsConsumed).
const COST = { 'google/gemini-omni-flash-1-2': 72, 'google/gemini-omni-flash-1-2-extend': 72, 'kling-4.0/reference-to-video': 142.5, 'kling-4.0/flash-reference-to-video': 85, 'nano-banana-pro': 18, 'nano-banana-2-1': 4, 'nano-banana-3': 18, 'ace-music-v1-flash/song-generate': 5, 'recraft/remove-background': 1, 'kie/image-upscale': 4, 'ai-music-api/sounds': 2.5, 'nvidia/nemotron-3-5-transcribe': 0.02 };

export function createKieMock() {
  const tasks = new Map();
  const calls = [];
  const uploads = [];
  let seq = 0;
  // createCode: body code for createTask (200 ok, 402 no credits, 422 bad input, 500 unknown…);
  // createLost: the task is created but the reply never comes (connection dropped);
  // failNext: the next task ends as "fail"; steps: polls before a task finishes.
  const behaviour = { credits: 500, createCode: 200, createLost: false, failNext: false, steps: 1, cdnDown: 0, prices: null, docs: null };
  let port = 0;
  const origin = () => `http://127.0.0.1:${port}`;

  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks);
    const url = new URL(req.url, origin());
    calls.push({ method: req.method, path: url.pathname, headers: req.headers, body: raw });
    const json = (status, obj) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    // kie.ai answers errors with HTTP 200 and a code in the body.
    const fail = (code, msg) => json(200, { code, msg, data: null });

    // Result CDN: public, no key.
    if (url.pathname.startsWith('/cdn/')) {
      if (behaviour.cdnDown > 0) {
        behaviour.cdnDown--;
        res.writeHead(503);
        return res.end();
      }
      if (url.pathname.endsWith('.json')) return json(200, { task: 'transcribe', text: 'Привет, друзья. Это Самарканд', words: [['Привет,', 0.3, 0.7], ['друзья.', 0.7, 1.2], ['Это', 2.4, 2.6], ['Самарканд', 2.6, 3.3]].map(([word, start, end]) => ({ word, start, end, speaker: '0' })) });
      if (url.pathname.endsWith('.mp3')) {
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'Content-Length': WAV_BYTES.length });
        return res.end(WAV_BYTES);
      }
      const png = url.pathname.endsWith('.png');
      res.writeHead(200, {
        'Content-Type': png ? 'image/png' : 'video/mp4',
        'Content-Length': png ? PNG_BYTES.length : VIDEO_BYTES.length,
        ...(png ? {} : { 'Content-Disposition': 'attachment' }),
      });
      return res.end(png ? PNG_BYTES : VIDEO_BYTES);
    }
    // Public price list and docs, when a test (or the demo) gives them.
    if (url.pathname === '/client/v1/model-pricing/page' && behaviour.prices) {
      const { pageNum = 1, pageSize = 100 } = JSON.parse(raw.toString() || '{}');
      const from = (pageNum - 1) * pageSize;
      return json(200, { code: 200, msg: 'success', data: { total: behaviour.prices.length, records: behaviour.prices.slice(from, from + pageSize) } });
    }
    if (behaviour.docs && url.pathname === '/llms.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end(Object.keys(behaviour.docs).map((p) => `- Video Models > X [X](${origin()}${p}): X`).join('\n'));
    }
    if (behaviour.docs?.[url.pathname]) {
      res.writeHead(200, { 'Content-Type': 'text/markdown' });
      return res.end(behaviour.docs[url.pathname]);
    }
    if (req.headers.authorization !== `Bearer ${MOCK_KIE_KEY}`) return fail(401, 'You do not have access permissions');

    if (req.method === 'GET' && url.pathname === '/api/v1/chat/credit') return json(200, { code: 200, msg: 'success', data: behaviour.credits });

    if (req.method === 'POST' && url.pathname === '/api/file-stream-upload') {
      const form = await new Request('http://x', { method: 'POST', headers: { 'content-type': req.headers['content-type'] }, body: raw }).formData();
      const file = form.get('file');
      const name = form.get('fileName') || 'file.bin';
      uploads.push({ name, size: file?.size || 0, type: file?.type, uploadPath: form.get('uploadPath') });
      return json(200, { success: true, code: 200, msg: 'File uploaded successfully', data: { fileName: name, downloadUrl: `https://tempfile.example/${name}`, fileSize: file?.size } });
    }

    if (req.method === 'POST' && url.pathname === '/api/v1/jobs/createTask') {
      const body = JSON.parse(raw.toString() || '{}');
      if (behaviour.createCode !== 200) return fail(behaviour.createCode, behaviour.createCode === 402 ? 'Credits insufficient' : 'Something went wrong');
      if (!COST[body.model]) return fail(422, `model ${body.model} not supported`);
      if (!['prompt', 'caption', 'image', 'image_url', 'audio_url'].some((k) => body.input?.[k])) return fail(422, 'prompt is required');
      const taskId = `task_kie_${++seq}`;
      const image = /^nano-banana|remove-background|image-upscale/.test(body.model);
      tasks.set(taskId, { body, polls: 0, fail: behaviour.failNext, image });
      behaviour.failNext = false;
      if (behaviour.createLost) {
        behaviour.createLost = false;
        req.socket.destroy(); // created, but the answer is lost
        return;
      }
      return json(200, { code: 200, msg: 'success', data: { taskId } });
    }

    if (req.method === 'GET' && url.pathname === '/api/v1/jobs/recordInfo') {
      const id = url.searchParams.get('taskId');
      const t = tasks.get(id);
      if (!t) return fail(422, 'recordInfo is null');
      t.polls++;
      const done = t.polls > behaviour.steps;
      const base = { taskId: id, model: t.body.model, param: JSON.stringify({ model: t.body.model, input: JSON.stringify(t.body.input) }), createTime: Date.now() };
      if (!done) return json(200, { code: 200, msg: 'success', data: { ...base, state: t.polls === 1 ? 'waiting' : 'generating', progress: 40 } });
      if (t.fail) return json(200, { code: 200, msg: 'success', data: { ...base, state: 'fail', failCode: '500', failMsg: 'Content flagged', creditsConsumed: 0 } });
      const credits = COST[t.body.model];
      if (!t.charged) {
        t.charged = true;
        behaviour.credits -= credits;
      }
      const file = `${origin()}/cdn/${id}.${t.image ? 'png' : /^ace-|sounds$/.test(t.body.model) ? 'mp3' : 'mp4'}`;
      // Some tasks put the links under data.result_urls (seen at 1080p / 4K); the rest use resultUrls.
      const result = t.body.model === 'kling-4.0/reference-to-video' && t.body.input.resolution !== '720p'
        ? { data: { result_urls: [file], origin_urls: [`${origin()}/cdn/${id}-720.mp4`] } }
        : { resultUrls: [file] };
      if (t.body.model === 'ai-music-api/sounds') return json(200, { code: 200, msg: 'success', data: { ...base, state: 'success', response: { data: [{ id: '1', audio_url: file, duration: 4 }, { id: '2', audio_url: file, duration: 5 }] }, creditsConsumed: credits } });
      if (t.body.model.startsWith('nvidia/')) return json(200, { code: 200, msg: 'success', data: { ...base, state: 'success', resultJson: JSON.stringify({ resultObject: { text: 'Привет, друзья. Это Самарканд', duration: 4, url: file.replace(/mp4$/, 'json') } }), creditsConsumed: credits } });
      return json(200, { code: 200, msg: 'success', data: { ...base, state: 'success', resultJson: JSON.stringify(result), creditsConsumed: credits, costTime: 12 } });
    }
    fail(404, 'Not found');
  });

  return {
    tasks,
    calls,
    uploads,
    behaviour,
    listen: (p = 0) => new Promise((resolve) => server.listen(p, '127.0.0.1', () => resolve((port = server.address().port)))),
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const mock = createKieMock();
  mock.listen(Number(process.env.MOCK_KIE_PORT || 4890)).then((p) => console.log(`mock kie.ai on http://127.0.0.1:${p} (key ${MOCK_KIE_KEY})`));
}
