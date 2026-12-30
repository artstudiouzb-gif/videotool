// Thin client for https://api.kie.ai — the second provider (Gemini Omni, Kling 4.0, Nano Banana…).
// Docs: https://docs.kie.ai · every generation is an async task:
//   POST /api/v1/jobs/createTask  →  GET /api/v1/jobs/recordInfo?taskId=…
// Errors come back with HTTP 200 and an error `code` in the body, so the code is what counts.
import { config } from './config.js';

export class KieError extends Error {
  constructor(message, { code = 0, status = 0, body = null, network = false } = {}) {
    super(message);
    this.code = code; // kie.ai body code (402 no credits, 422 bad input, 429 rate limit…)
    this.status = status; // HTTP status
    this.body = body;
    // network=true: we do not know whether kie.ai accepted the request.
    this.network = network;
  }
}

export const enabled = () => Boolean(config.kieApiKey);

function authHeaders(extra = {}, key = config.kieApiKey) {
  if (!key) throw new KieError('KIE_API_KEY is not configured');
  return { Authorization: `Bearer ${key}`, ...extra };
}

async function request(base, method, path, { body, headers = {}, timeoutMs = 30000, apiKey } = {}) {
  let res;
  try {
    res = await fetch(base + path, { method, headers: authHeaders(headers, apiKey ?? config.kieApiKey), body, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    throw new KieError(`Network error: ${err.message}`, { network: true });
  }
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  const code = Number(data?.code ?? res.status);
  if (!res.ok || !data || code !== 200) {
    const msg = data?.msg || data?.message || (typeof data?.error === 'string' ? data.error : '') || text.slice(0, 300) || `HTTP ${res.status}`;
    throw new KieError(String(msg), { code: data ? code : res.status, status: res.status, body: data ?? text.slice(0, 500) });
  }
  return data;
}

const api = (method, path, opts) => request(config.kieApiBase, method, path, opts);

/**
 * kie.ai turned the request away before creating a task, so nothing was charged:
 * no credits (402), bad input (422), rate limit (429: "rejected requests do not enter
 * the queue"), sub-key limit (433), maintenance (455), generation refused (501),
 * feature disabled (505), unknown model (404), bad key (401). A 500 or a network
 * error leaves the outcome unknown.
 */
export function isRejected(err) {
  if (!(err instanceof KieError) || err.network) return false;
  if ([400, 401, 402, 404, 422, 429, 433, 455, 501, 505].includes(err.code)) return true;
  return err.status >= 400 && err.status < 500 && err.status !== 408;
}

/** Remaining credits of the account (1 credit ≈ $0.005). */
export async function getCredits(apiKey) {
  const r = await api('GET', '/api/v1/chat/credit', { timeoutMs: 15000, apiKey });
  return Number(r.data);
}

/** Create a task. NOT idempotent: never retry automatically. Returns the task id. */
export async function createTask(model, input) {
  const r = await api('POST', '/api/v1/jobs/createTask', {
    body: JSON.stringify({ model, input }),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 120000,
  });
  const taskId = r?.data?.taskId || r?.data?.task_id;
  if (!taskId) throw new KieError('kie.ai ответил без номера задачи', { code: 200, body: r });
  return String(taskId);
}

/** Task state: waiting | queuing | generating | success | fail. */
export async function getTask(taskId) {
  const r = await api('GET', `/api/v1/jobs/recordInfo?taskId=${encodeURIComponent(taskId)}`, { timeoutMs: 15000 });
  return r.data || null;
}

/** Result links of a finished task (resultJson is a JSON string; some models keep them under data.result_urls). */
export function resultUrls(task) {
  let res = task?.response && typeof task.response === 'object' ? task.response : null;
  if (!res && task?.resultJson) {
    try {
      res = JSON.parse(task.resultJson);
    } catch {
      res = null;
    }
  }
  const lists = [res?.resultUrls, res?.data?.result_urls, res?.result_urls, res?.data?.resultUrls, res?.originUrls, res?.data?.origin_urls];
  // Suno: clips with an audio_url each.
  const clips = Array.isArray(res?.data) ? res.data : [];
  lists.push(clips.map((c) => c?.audio_url || c?.audioUrl).filter(Boolean));
  for (const l of lists) if (Array.isArray(l) && l.length) return l.map(String);
  return [];
}

/** The answer itself of tasks that give data instead of files (speech-to-text). */
export function resultObject(task) {
  try {
    return JSON.parse(task?.resultJson || 'null')?.resultObject || null;
  } catch {
    return null;
  }
}

/** Map kie.ai states onto ours. */
export function normalizeState(s) {
  const v = String(s || '').toLowerCase();
  if (['waiting', 'queuing', 'pending', 'queued'].includes(v)) return 'queued';
  if (['generating', 'processing', 'running'].includes(v)) return 'in_progress';
  if (v === 'success') return 'completed';
  if (['fail', 'failed', 'error'].includes(v)) return 'failed';
  return null;
}

/**
 * Upload a reference file (raw bytes) so a task can use it. kie.ai deletes uploads after
 * 24 hours. Returns a public download link.
 */
export async function uploadFile(buffer, mime, name) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mime }), name);
  form.append('uploadPath', 'videotool');
  form.append('fileName', name);
  const r = await request(config.kieUploadBase, 'POST', '/api/file-stream-upload', { body: form, timeoutMs: 180000 });
  const url = r?.data?.downloadUrl || r?.data?.fileUrl || r?.data?.url;
  if (!url) throw new KieError('Файл загрузился, но kie.ai не вернул ссылку', { body: r });
  return String(url);
}

/** Download a result file. Result links are public CDN links: the key is never sent there. */
export async function openResult(url, { range } = {}) {
  const headers = {};
  if (range) headers.Range = range;
  let res;
  try {
    res = await fetch(url, { headers, signal: AbortSignal.timeout(900000) });
  } catch (err) {
    throw new KieError(`Network error: ${err.message}`, { network: true });
  }
  if (!res.ok) throw new KieError(`Download failed: HTTP ${res.status}`, { status: res.status });
  return res;
}

/** Result links are public: hand the link itself to the browser if it still answers. */
export async function directLink(url, opts = {}) {
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) return null;
    const res = await fetch(u, { headers: { Range: 'bytes=0-0' }, signal: AbortSignal.timeout(10000) });
    res.body?.cancel().catch(() => {});
    if ((opts.attachment && !/attachment/i.test(res.headers.get('content-disposition') || ''))) return null;
    return res.ok ? res.url || u.href : null;
  } catch {
    return null;
  }
}
