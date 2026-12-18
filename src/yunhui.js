// Client for https://ai.yunhuiart.cn (云绘API) — the fourth provider. It runs the same new-api
// engine as 888API and Brioi: videos, the usage log and errors work the same way (api888.connection).
// Docs: https://ai.yunhuiart.cn/yunhui-docs/ · its own parts:
//   videos: POST /v1/videos {model, prompt, seconds, resolution, aspect_ratio, images, videos, audios}
//           → GET /v1/videos/{id} (queued / in_progress / completed / failed)
//           → GET /v1/videos/{id}/content with the key, following the redirect (only once completed;
//             409 artifact_not_ready means "try the download again later", never a new task)
//   media:  POST /v1/storage/uploads {content_type, size} → POST multipart to upload.url with
//           upload.fields, the file last, no key → asset_url (signed, 24 h)
//   money:  prices are in yuan (custom currency ¥ at rate 1); /api/status quota_per_unit points = ¥1
//   balance: GET /api/usage/token/ (quota points)
import { config } from './config.js';
import { ApiError, connection } from './api888.js';

export { ApiError };

export const enabled = () => Boolean(config.yunhuiApiKey);

const gw = connection({ name: '云绘API', base: () => config.yunhuiApiBase, key: () => config.yunhuiApiKey });
const { request } = gw;

export const { getStatus, getPricing, createVideo, getVideo, getTokenLog, openVideoStream, directLink, fetchResult } = gw;

let unit = { value: 500000, rate: 1, at: 0 };
/**
 * Quota points per 1 CNY, read once a day. The site shows money in its own currency (¥ at
 * custom_currency_exchange_rate, 1 today): quota_per_unit points are one unit of it.
 */
export async function quotaPerUnit() {
  if (Date.now() - unit.at > 86400000) {
    unit.at = Date.now();
    try {
      const d = (await getStatus())?.data || {};
      const v = Number(d.quota_per_unit);
      if (v > 0) unit.value = v;
      const custom = d.quota_display_type === 'CUSTOM' && d.custom_currency_symbol === '¥' ? Number(d.custom_currency_exchange_rate) : NaN;
      unit.rate = custom > 0 ? custom : 1;
    } catch {
      unit.at = Date.now() - 86400000 + 600000; // try again in 10 minutes
    }
  }
  return unit.value / unit.rate;
}

/** Yuan per one unit of the price list (model_price is already in yuan). */
export const yuanPerPriceUnit = () => unit.rate;

/** Money left on the account that owns the key, in CNY (`apiKey` checks another key). */
export async function getBalance(apiKey) {
  const r = await request('GET', '/api/usage/token/', { timeoutMs: 15000, apiKey });
  const d = r?.data || {};
  const points = Number(d.user_quota?.total_available ?? d.total_available ?? NaN);
  if (!Number.isFinite(points)) throw new ApiError('云绘API: в ответе нет баланса', { body: r });
  const u = await quotaPerUnit();
  return {
    cny: points / u,
    used: Number(d.user_quota?.total_used ?? d.total_used ?? 0) / u,
    keyName: d.name ? String(d.name).slice(0, 60) : '',
  };
}

/** Upload a reference file and return its signed link (lives 24 hours). */
export async function uploadMedia(buffer, mime, name = '') {
  const r = await request('POST', '/v1/storage/uploads', {
    body: JSON.stringify({ content_type: mime, size: buffer.length }),
    headers: { 'Content-Type': 'application/json' },
    timeoutMs: 30000,
  });
  const d = r?.data && typeof r.data === 'object' && !Array.isArray(r.data) && r.data.upload ? r.data : r;
  const up = d?.upload;
  if (!up?.url || !d.asset_url) throw new ApiError('云绘API не выдал адрес для загрузки файла', { body: r });
  const form = new FormData();
  for (const [k, v] of Object.entries(up.fields || {})) form.append(k, String(v));
  // The file goes last (docs); the upload ticket is the authorisation, the key is not sent.
  form.append('file', new Blob([buffer], { type: mime }), name || 'file');
  let res;
  try {
    res = await fetch(up.url, { method: up.method || 'POST', body: form, signal: AbortSignal.timeout(300000) });
  } catch (err) {
    throw new ApiError(`Network error: ${err.message}`, { network: true });
  }
  res.body?.cancel().catch(() => {});
  if (!res.ok) throw new ApiError(`云绘API: файл не загрузился (HTTP ${res.status})`, { status: res.status });
  return String(d.asset_url);
}

/** Where a finished video is: always the content endpoint (docs: the site moves the file first). */
export const videoUrl = (taskId) => `/v1/videos/${encodeURIComponent(taskId)}/content`;
