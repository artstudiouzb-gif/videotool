// OpenAI, Anthropic and Google in one: model lists and one answer to every chat.
import http from 'node:http';

export const AI_KEY = 'own-key-123456';

export function createAiMock() {
  const calls = [];
  const state = { answer: 'A calm sea at dawn, slow dolly in.', fail: null };
  const server = http.createServer(async (req, res) => {
    let raw = '';
    for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : null;
    const [, p] = req.url.split('/');
    const send = (code, data) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };
    const key = p === 'anthropic' ? req.headers['x-api-key'] : String(req.headers.authorization || '').replace('Bearer ', '');
    if (key !== AI_KEY) {
      return p === 'google' ? send(400, [{ error: { code: 400, message: 'Please pass a valid API key', status: 'INVALID_ARGUMENT' } }]) : send(401, { error: { message: `bad key ${key}` } });
    }
    if (body) {
      calls.push({ p, url: req.url, headers: req.headers, body });
      if (state.fail) return send(state.fail.status, { error: state.fail.error });
      if (p === 'anthropic') {
        return send(200, state.refuse ? { stop_reason: 'refusal', content: [], usage: {} }
          : { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: state.answer }], usage: { input_tokens: 900, output_tokens: 100 } });
      }
      return send(200, { choices: [{ message: { content: state.answer } }], usage: { prompt_tokens: 500, completion_tokens: 50 } });
    }
    send(200, { data: {
      openai: [{ id: 'gpt-6.1-sol', created: 200 }, { id: 'gpt-6-mini', created: 300 }, { id: 'gpt-image-2', created: 400 }, { id: 'text-embedding-3-small', created: 1 }],
      anthropic: [{ id: 'claude-haiku-5-5', display_name: 'Claude Haiku 5.5', created_at: '2026-10-01T00:00:00Z' }, { id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', created_at: '2026-12-01T00:00:00Z' }],
      google: [{ id: 'models/gemini-4-neon' }, { id: 'models/gemini-4-image' }, { id: 'models/gemini-embedding-2' }],
    }[p] });
  });
  return {
    calls, state,
    listen: (port = 0) => new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server.address().port))),
    close: () => new Promise((ok) => { server.close(ok); server.closeAllConnections(); }),
    env: (port) => ({ OPENAI_API_BASE: `http://127.0.0.1:${port}/openai`, ANTHROPIC_API_BASE: `http://127.0.0.1:${port}/anthropic`, GOOGLE_AI_API_BASE: `http://127.0.0.1:${port}/google` }),
  };
}
