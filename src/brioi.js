// Client for https://vip.brioi.com — the third provider. Brioi runs the same new-api engine
// as 888API, so videos, the usage log and errors work the same way (see api888.connection).
// Docs: https://docs.brioi.com · its own parts:
//   media:  POST /v1/media/upload (JSON) → PUT the bytes to upload_url → public url (20 h)
//   images: POST /v1/images/async/generations → GET …/{task_id} (SUBMITTED … SUCCESS / FAILURE);
//           Nano Banana 2.1 / 3 only through the synchronous Gemini call POST /v1beta/models/{model}:generateContent
//   balance: GET /api/usage/token/ (quota points; /api/status: quota_per_unit points = $1, usd_exchange_rate ¥ = $1)
import { config } from './config.js';
import { ApiError, connection } from './api888.js';

export { ApiError };

export const enabled = () => Boolean(config.brioiApiKey);

const gw = connection({ name: 'Brioi', base: () => config.brioiApiBase, key: () => config.brioiApiKey });
const { request } = gw;

export const { getStatus, getPricing, createVideo, getVideo, getTokenLog, openVideoStream, directLink, fetchResult } = gw;

let unit = { value: 500000, usd: 1, at: 0 };
/**
 * How many quota points make 1 CNY, read once a day. new-api counts in dollars: quota_per_unit
 * points are $1 and usd_exchange_rate yuan make $1. Brioi set the rate to 6.67 in December 2026
 * (its prices went to dollars too), 888API keeps 1.
 */
export async function quotaPerUnit() {
  if (Date.now() - unit.at > 86400000) {
    unit.at = Date.now();
    try {
      const d = (await getStatus())?.data || {};
      const v = Number(d.quota_per_unit);
      if (v > 0) unit.value = v;
      const usd = Number(d.usd_exchange_rate);
      unit.usd = usd > 0 ? usd : 1;
    } catch {
      unit.at = Date.now() - 86400000 + 600000; // try again in 10 minutes
    }
  }
  return unit.value / unit.usd;
}

/** Yuan per one unit of Brioi's price list (model_price is in dollars since 2026-12). */
export const yuanPerPriceUnit = () => unit.usd;

/**
 * Money left on the account that owns the key, in CNY. `apiKey` checks another key
 * (Settings → «Проверить»). A key with its own limit reports that limit instead.
 */
export async function getBalance(apiKey) {
  const r = await request('GET', '/api/usage/token/', { timeoutMs: 15000, apiKey });
  const d = r?.data || {};
  const points = Number(d.user_quota?.total_available ?? d.total_available ?? NaN);
  if (!Number.isFinite(points)) throw new ApiError('Brioi: в ответе нет баланса', { body: r });
  const u = await quotaPerUnit();
  return {
    cny: points / u,
    used: Number(d.user_quota?.total_used ?? d.total_used ?? 0) / u,
    keyName: d.name ? String(d.name).slice(0, 60) : '',
  };
}

/** Upload a reference file in two steps and return its public link (lives 6 hours). */
export async function uploadMedia(buffer, mime, name = '') {
  const r = await request('POST', '/v1/media/upload', {
    body: JSON.stringify({ content_type: mime, size: buffer.length, filename: name || undefined }),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 30000,
  });
  const d = r?.data || {};
  if (!d.upload_url || !d.url) throw new ApiError('Brioi не выдал адрес для загрузки файла', { body: r });
  let res;
  try {
    // The bytes go straight to storage: no key, exact length, the headers Brioi gave.
    res = await fetch(d.upload_url, {
      method: d.upload_method || 'PUT',
      headers: d.upload_headers || { 'Content-Type': mime },
      body: buffer,
      signal: AbortSignal.timeout(300000),
    });
  } catch (err) {
    throw new ApiError(`Network error: ${err.message}`, { network: true });
  }
  if (!res.ok) throw new ApiError(`Brioi: файл не загрузился (HTTP ${res.status})`, { status: res.status });
  return String(d.url);
}

/**
 * Start a picture. `edit` sends reference pictures to the edits endpoint (GPT Image).
 * NOT idempotent. Returns { taskId, requestId }.
 */
export async function createImage(payload, { edit = false } = {}) {
  const { data, requestId } = await request('POST', `/v1/images/async/${edit ? 'edits' : 'generations'}`, {
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 120000,
    meta: true,
  });
  const taskId = data?.task_id || data?.data?.task_id || data?.id;
  if (!taskId) throw new ApiError('Brioi ответил без номера задачи', { body: data, requestId });
  return { taskId: String(taskId), requestId };
}

/**
 * Gemini-native picture (Nano Banana 2.1 / 3): waits for the picture. NOT idempotent: on a timeout or
 * 5xx it may have been made and paid, so it must not be repeated. Returns { picture, requestId }.
 */
export async function generateContent(model, payload) {
  const { data, requestId } = await request('POST', `/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    body: JSON.stringify(payload),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 900000, // 8K pictures take minutes
    meta: true,
  });
  return { picture: geminiPicture(data), requestId, data };
}

/**
 * The picture of a generateContent answer, in the order the docs give: inlineData (base64),
 * then fileData.fileUri, then a Markdown image link in the text. → { buffer, mime } | { url } | null
 */
export function geminiPicture(data) {
  const parts = (data?.candidates || []).flatMap((c) => c?.content?.parts || []);
  for (const p of parts) {
    const inline = p?.inlineData || p?.inline_data;
    if (inline?.data) return { buffer: Buffer.from(String(inline.data), 'base64'), mime: inline.mimeType || inline.mime_type || '' };
  }
  for (const p of parts) {
    const file = p?.fileData || p?.file_data;
    const uri = file?.fileUri || file?.file_uri;
    if (uri) return { url: String(uri) };
  }
  for (const p of parts) {
    const m = /!\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/.exec(p?.text || '');
    if (m) return { url: m[1] };
  }
  return null;
}

/** Why Gemini gave no picture (safety block, text answer), for the error shown. */
export function geminiNoPictureReason(data) {
  const c = data?.candidates?.[0];
  const text = (c?.content?.parts || []).map((p) => p?.text).filter(Boolean).join(' ').trim();
  return [data?.promptFeedback?.blockReason, c?.finishReason && c.finishReason !== 'STOP' ? c.finishReason : '', text].filter(Boolean).join(': ').slice(0, 400);
}

/** Picture task: { status: SUBMITTED | IN_PROGRESS | SUCCESS | FAILURE, images: [{url}], fail_reason }. */
export async function getImage(taskId, { edit = false } = {}) {
  const r = await request('GET', `/v1/images/async/${edit ? 'edits' : 'generations'}/${encodeURIComponent(taskId)}`, { timeoutMs: 15000 });
  return r?.data && typeof r.data === 'object' && r.data.status ? r.data : r;
}

/** Map picture task states onto ours. */
export function imageState(s) {
  const v = String(s || '').toUpperCase();
  if (v === 'SUCCESS') return 'completed';
  if (v === 'FAILURE' || v === 'FAILED') return 'failed';
  if (v === 'IN_PROGRESS' || v === 'RUNNING') return 'in_progress';
  return 'queued';
}

/** Where a finished video is: metadata.url (docs), else result_url / url. */
export function videoUrl(task, taskId) {
  return task?.metadata?.url || task?.result_url || task?.url || task?.video_url || `/v1/videos/${encodeURIComponent(taskId)}/content`;
}
