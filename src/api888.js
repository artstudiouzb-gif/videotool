// Thin client for https://888api.xin (new-api based gateway).
// Docs: https://888api.xin/docs  ·  public price list: GET /api/pricing
import { config } from './config.js';

export class ApiError extends Error {
  constructor(message, { status = 0, body = null, network = false, requestId = null } = {}) {
    super(message);
    this.status = status;
    this.body = body;
    // 888API request number (X-Oneapi-Request-Id): finds the call in the key's usage log.
    this.requestId = requestId;
    // network=true means we do not know whether the server accepted the request.
    this.network = network;
  }
}

function errorMessage(body, fallback) {
  if (!body) return fallback;
  if (typeof body === 'string') return body.slice(0, 500);
  return (
    body.error?.message ||
    (typeof body.error === 'string' ? body.error : '') ||
    body.message ||
    body.msg ||
    fallback
  );
}

const requestIdOf = (res) => res.headers.get('x-oneapi-request-id') || res.headers.get('x-request-id') || null;

/**
 * A new-api gateway connection. 888API and Brioi run the same engine, so one client
 * serves both: `base()` and `key()` are read on every call (keys can change in Settings).
 */
export function connection({ name, base, key }) {
  const authHeaders = (extra = {}, k = key()) => {
    if (!k) throw new ApiError(`${name}: API key is not configured`, { status: 0 });
    return { Authorization: `Bearer ${k}`, ...extra };
  };
  async function request(method, path, { body, headers = {}, timeoutMs = 30000, auth = true, raw = false, meta = false, apiKey } = {}) {
    let res;
    try {
      res = await fetch(base() + path, {
        method,
        headers: auth ? authHeaders(headers, apiKey ?? key()) : headers,
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (err) {
      throw new ApiError(`Network error: ${err.message}`, { network: true });
    }
    if (raw) return res;
    const text = await res.text();
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {
      /* keep text */
    }
    if (!res.ok || (data && typeof data === 'object' && data.success === false)) {
      throw new ApiError(errorMessage(data, `HTTP ${res.status}`), { status: res.status, body: data, requestId: requestIdOf(res) });
    }
    return meta ? { data, requestId: requestIdOf(res) } : data;
  }
  /**
   * Download stream for a result. Follows redirects by hand so the key is only ever
   * sent to the gateway's own origin, never to external storage.
   */
  async function openVideoStream(url, { range } = {}) {
    let current = new URL(url, base());
    const apiOrigin = new URL(base()).origin;
    for (let hop = 0; hop < 5; hop++) {
      const headers = {};
      if (range) headers.Range = range;
      if (current.origin === apiOrigin) Object.assign(headers, authHeaders());
      let res;
      try {
        res = await fetch(current, { headers, redirect: 'manual', signal: AbortSignal.timeout(900000) });
      } catch (err) {
        throw new ApiError(`Network error: ${err.message}`, { network: true });
      }
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        current = new URL(res.headers.get('location'), current);
        continue;
      }
      if (!res.ok) throw new ApiError(`Download failed: HTTP ${res.status}`, { status: res.status });
      return res;
    }
    throw new ApiError('Too many redirects');
  }
  /**
   * A link the browser can download the result from by itself (the provider's own storage,
   * like the links on its task page), or null when the file is only reachable with the key.
   * Follows redirects by hand; the key goes to the gateway's origin only, and the final link
   * is checked with a one-byte request so an expired one is never handed out.
   * With { attachment: true } only a link that the storage serves as a download (Content-Disposition:
   * attachment) — a video shown inline would replace the app instead of being saved.
   */
  async function directLink(url, opts = {}) {
    let current = new URL(url, base());
    const apiOrigin = new URL(base()).origin;
    for (let hop = 0; hop < 5; hop++) {
      if (!/^https?:$/.test(current.protocol)) return null;
      const own = current.origin === apiOrigin;
      const headers = { Range: 'bytes=0-0' };
      if (own) Object.assign(headers, authHeaders());
      let res;
      try {
        res = await fetch(current, { headers, redirect: 'manual', signal: AbortSignal.timeout(10000) });
      } catch {
        return null;
      }
      res.body?.cancel().catch(() => {});
      if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
        current = new URL(res.headers.get('location'), current);
        continue;
      }
      if ((opts.attachment && !/attachment/i.test(res.headers.get('content-disposition') || ''))) return null;
      return res.ok && !own ? current.href : null;
    }
    return null;
  }
  return {
    name,
    request,
    openVideoStream,
    directLink,
    async fetchResult(url) {
      const res = await openVideoStream(url);
      return { buffer: Buffer.from(await res.arrayBuffer()), mime: (res.headers.get('content-type') || '').split(';')[0].trim() };
    },
    /** Public site status; data.quota_per_unit is how many log quota points make 1 CNY. */
    getStatus: () => request('GET', '/api/status', { auth: false, timeoutMs: 15000 }),
    /** Public: full model/price catalog. */
    getPricing: () => request('GET', '/api/pricing', { auth: false, timeoutMs: 60000 }),
    /** Public notices (HTML): new models, maintenance and the list of stable models. */
    getNotice: () => request('GET', '/api/notice', { auth: false, timeoutMs: 30000 }),
    /**
     * Create a video task. NOT idempotent: never retry automatically.
     * Returns { data, requestId }; the task id is data.id (or task_id on compat responses).
     */
    createVideo: (payload) =>
      request('POST', '/v1/videos', {
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
        // The server reads every reference before accepting (docs: wait at least 300 s).
        // A longer wait means fewer tasks whose outcome is unknown.
        timeoutMs: 600000,
        meta: true,
      }),
    getVideo: (taskId) => request('GET', `/v1/videos/${encodeURIComponent(taskId)}`, { timeoutMs: 15000 }),
    /** Voice (SeedAudio) task. NOT idempotent: never retry automatically (docs). */
    createAudio: (payload) =>
      request('POST', '/v1/audio/generations', {
        body: JSON.stringify(payload),
        headers: { 'Content-Type': 'application/json' },
        timeoutMs: 300000,
        meta: true,
      }),
    getAudio: (taskId) => request('GET', `/v1/audio/generations/${encodeURIComponent(taskId)}`, { timeoutMs: 15000 }),
    /**
     * Recent usage records of this key, newest first (type 2 charge, 5 error, 6 refund).
     * Read-only: used to find tasks whose create response was lost.
     */
    async getTokenLog() {
      const r = await request('GET', '/api/log/token', { timeoutMs: 15000 });
      if (Array.isArray(r?.data)) return r.data;
      if (Array.isArray(r?.data?.items)) return r.data.items;
      return [];
    },
  };
}

const gw = connection({ name: '888API', base: () => config.apiBase, key: () => config.apiKey });
const request = gw.request;

const errorCode = (err) => String(err?.body?.error?.code || err?.body?.code || err?.body?.error?.type || '');

/**
 * 888API has no working channel for the model (new-api distributor: "model_not_found",
 * "No available channel for model … under group …"). Raised before anything is sent
 * on, so nothing was created or charged, whatever the HTTP status (often 503).
 */
export function isModelUnavailable(err) {
  if (!(err instanceof ApiError) || err.network) return false;
  return /^(model_not_found|get_channel_failed)$/.test(errorCode(err)) || /no available channel/i.test(err.message);
}

/**
 * 888API's gateway sheds load before taking a request: 503 "system cpu overloaded
 * (current: 99.3%, threshold: 90%)" (also memory / disk). Nothing was created or charged.
 */
export const OVERLOAD_RE = /system (cpu|memory|disk) overloaded/i;
export function isOverloaded(err) {
  return err instanceof ApiError && !err.network && OVERLOAD_RE.test(err.message);
}

/**
 * True when 888API definitely refused the request, so nothing was created:
 * a 4xx (except 408), or a refusal that is known to happen before acceptance.
 * Anything else (timeouts, other 5xx) leaves the outcome unknown.
 */
export function isRejected(err) {
  if (!(err instanceof ApiError) || err.network) return false;
  if (err.status >= 400 && err.status < 500 && err.status !== 408) return true;
  return isModelUnavailable(err) || isOverloaded(err) || errorCode(err) === 'video_reference_missing';
}

export const { getStatus, getPricing, getNotice, createVideo, getVideo, createAudio, getAudio, getTokenLog, openVideoStream, directLink, fetchResult } = gw;

/** Per-model on_sale / success_rate / avg_duration_ms (rate-limited to 6/min per user). */
export const getModelStatus = () => request('GET', '/v1/model-status', { timeoutMs: 20000 });

/** Real wallet balance of the account owning API_KEY, in CNY (apiKey: check another key). */
export const getWalletBalance = (apiKey) => request('GET', '/v1/wallet/balance', { timeoutMs: 15000, apiKey });

/** Upload a reference asset (raw bytes). Images → /creative/api/reference, video/audio → reference-media. */
export async function uploadReference(buffer, contentType) {
  const path = contentType.startsWith('image/') ? '/creative/api/reference' : '/creative/api/reference-media';
  const data = await request('POST', path, {
    body: buffer,
    headers: { 'Content-Type': contentType },
    timeoutMs: 120000,
  });
  const url = data?.url || data?.data?.url;
  if (!url) throw new ApiError('Upload succeeded but no url returned', { body: data });
  return url;
}

// ---------------------------------------------------------------- images & text

/**
 * Text-to-image (or image with reference URLs). Synchronous: the response carries
 * the picture. NOT idempotent: never retry automatically (docs).
 */
/** Returns { data, requestId }. */
export const generateImage = (payload) =>
  request('POST', '/v1/images/generations', {
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 2400000, // 4K pictures can take a long time (docs: 2400 s)
    meta: true,
  });

/**
 * Edit / compose from reference pictures: multipart with one `image` or repeated `image[]`.
 * files: [{ buffer, mime, name }]. NOT idempotent.
 */
export function editImage(fields, files) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) form.append(k, String(v));
  const field = files.length > 1 ? 'image[]' : 'image';
  for (const f of files) form.append(field, new Blob([f.buffer], { type: f.mime }), f.name);
  return request('POST', '/v1/images/edits', { body: form, timeoutMs: 2400000, meta: true });
}

/** OpenAI-compatible chat completion (Gemini 4 text models in the default group). */
export const chatCompletion = (payload) =>
  request('POST', '/v1/chat/completions', {
    body: JSON.stringify({ ...payload, stream: false }),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 120000,
    meta: true,
  });
