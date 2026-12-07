// Video job lifecycle: charge → submit to 888api → poll → store / refund.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { config } from './config.js';
import { db, tx, now, applyBalance } from './db.js';
import * as api from './api888.js';
import { findModel, priceUzs, costCny, currentRate, getWallet, moneySettings } from './pricing.js';
import { spentSince, periodStart } from './expenses.js';

export class UserError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

// Exact output sizes 888api lists for the common tiers (billing_usage_schema.size).
const SIZES = {
  '480P': { '16:9': '854x480', '9:16': '480x854', '1:1': '480x480', '4:3': '640x480', '3:4': '480x640', '21:9': '1120x480' },
  '720P': { '16:9': '1280x720', '9:16': '720x1280', '1:1': '960x960', '4:3': '960x720', '3:4': '720x960', '21:9': '1680x720' },
  '1080P': { '16:9': '1920x1080', '9:16': '1080x1920', '1:1': '1080x1080', '4:3': '1440x1080', '3:4': '1080x1440', '21:9': '2520x1080' },
};

const URL_RE = /^https:\/\/[^\s"'<>]+$/i;

function cleanUrls(list, max, label) {
  if (list == null) return [];
  if (!Array.isArray(list)) throw new UserError('BAD_REFS', `${label}: ожидается список ссылок`);
  const urls = list.map((u) => String(u).trim()).filter(Boolean);
  if (urls.length > max) throw new UserError('TOO_MANY_REFS', `${label}: не больше ${max}`);
  for (const u of urls) if (!URL_RE.test(u)) throw new UserError('BAD_REF_URL', `${label}: нужна https-ссылка`);
  return urls;
}

/** Validate user input against the model spec and build the 888api payload. */
export function buildRequest(input) {
  const model = findModel(String(input.model || ''));
  if (!model) throw new UserError('MODEL_UNAVAILABLE', 'Модель недоступна');

  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Опишите, что должно быть в видео');
  if (prompt.length > 5000) throw new UserError('PROMPT_TOO_LONG', 'Описание слишком длинное (макс. 5000 символов)');

  const seconds = Number(input.seconds);
  if (!model.durations.includes(seconds)) throw new UserError('BAD_DURATION', 'Недопустимая длительность для этой модели');

  const ratio = String(input.ratio || model.ratios[0]);
  if (!model.ratios.includes(ratio)) throw new UserError('BAD_RATIO', 'Недопустимое соотношение сторон');

  const resolution = String(input.resolution || model.resolutions[0] || '').toUpperCase();
  if (model.resolutions.length && !model.resolutions.includes(resolution)) {
    throw new UserError('BAD_RESOLUTION', 'Недопустимое разрешение');
  }

  const images = cleanUrls(input.images, model.maxImages, 'Изображения');
  const videos = cleanUrls(input.videos, model.maxVideos, 'Видео');
  const audios = cleanUrls(input.audios, model.maxAudios, 'Аудио');
  if (!model.textToVideo && !images.length) throw new UserError('IMAGE_REQUIRED', 'Эта модель требует референс-изображение');
  if (audios.length && !images.length && !videos.length) {
    throw new UserError('AUDIO_NEEDS_IMAGE', 'Аудио-референс нужно дополнить изображением или видео');
  }

  const payload = {
    model: model.id,
    prompt,
    seconds, // docs: duration/seconds are both accepted and must match
    duration: seconds,
    ratio,
  };
  if (resolution) payload.resolution = resolution.toLowerCase();
  const size = SIZES[resolution]?.[ratio];
  if (size) payload.size = size;
  if (images.length) payload.images = images;
  if (videos.length) payload.videos = videos;
  if (audios.length) payload.audios = audios;

  return { model, payload, params: { seconds, ratio, resolution, images, videos, audios } };
}

export function quote(input) {
  const { model, params } = buildRequest(input);
  return { model: model.id, seconds: params.seconds, priceUzs: priceUzs(model, params.seconds) };
}

/**
 * Personal mode: spending goes straight to the 888API account, so check it can pay
 * and respect the monthly budget (unless the owner confirmed going over it).
 */
export async function checkSpend(cny, price, confirmOverBudget = false) {
  if (!config.personalMode) return;
  const wallet = await getWallet();
  const available = Number(wallet?.available_balance ?? wallet?.wallet_balance ?? NaN);
  if (Number.isFinite(available) && available < cny) {
    throw new UserError('INSUFFICIENT_888', `На балансе 888API ¥${available.toFixed(2)}, нужно ¥${cny.toFixed(2)}. Пополните через Alipay.`, 402);
  }
  const { monthlyBudget } = moneySettings();
  if (monthlyBudget > 0 && !confirmOverBudget) {
    const spent = spentSince(periodStart('month')).uzs;
    if (spent + price > monthlyBudget) {
      throw new UserError('OVER_BUDGET', `Будет превышен бюджет месяца: потрачено ${spent} из ${monthlyBudget} сум`, 409);
    }
  }
}

/**
 * Charge the user and submit the task. The user's money is held up-front and
 * returned automatically when 888api rejects the request or the task fails.
 */
export async function createJob(userId, input) {
  const { model, payload, params } = buildRequest(input);
  const rate = currentRate();
  const price = priceUzs(model, params.seconds, rate);
  const cny = costCny(model, params.seconds);
  const id = crypto.randomUUID();
  const t = now();

  await checkSpend(cny, price, input.confirmOverBudget);

  tx(() => {
    db.prepare(
      `INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, created_at, updated_at)
       VALUES(?, ?, ?, ?, ?, 'submitting', ?, ?, ?, ?, ?)`,
    ).run(id, userId, model.id, payload.prompt, JSON.stringify(params), price, cny, rate, t, t);
    if (config.personalMode) return; // no internal wallet: 888API charges the account directly
    try {
      applyBalance(userId, -price, 'charge', { jobId: id, note: model.id, requireFunds: true });
    } catch (err) {
      if (err.code === 'INSUFFICIENT_FUNDS') throw new UserError('INSUFFICIENT_FUNDS', 'Недостаточно средств на балансе', 402);
      throw err;
    }
  });

  try {
    const res = await api.createVideo(payload);
    const taskId = res?.id || res?.task_id || res?.data?.id || res?.data?.task_id;
    if (!taskId) {
      // Accepted state unknown → keep money held, admin reviews (docs: never resubmit blindly).
      markReview(id, 'Ответ без номера задачи');
    } else {
      db.prepare(
        `UPDATE jobs SET task_id = ?, status = ?, updated_at = ?, next_poll_at = ? WHERE id = ?`,
      ).run(String(taskId), normalizeStatus(res.status) || 'queued', now(), now() + 5, id);
    }
    if (config.personalMode) getWallet(true).catch(() => {});
  } catch (err) {
    if (err instanceof api.ApiError && !err.network && err.status >= 400 && err.status < 500 && err.status !== 408) {
      // Definitive rejection: nothing was created, give the money back.
      failAndRefund(id, err.message);
    } else {
      markReview(id, err.message);
    }
  }
  return getJob(id);
}

function markReview(id, message) {
  db.prepare(`UPDATE jobs SET status = 'review', error = ?, updated_at = ? WHERE id = ?`).run(
    String(message).slice(0, 1000),
    now(),
    id,
  );
}

/** Mark failed and refund once (idempotent). */
export function failAndRefund(id, message, adminId = null) {
  tx(() => {
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
    if (!job) return;
    db.prepare(`UPDATE jobs SET status = 'failed', error = ?, updated_at = ?, completed_at = ? WHERE id = ?`).run(
      String(message || 'Ошибка генерации').slice(0, 1000),
      now(),
      now(),
      id,
    );
    if (!job.refunded) {
      // Personal mode: 888API refunds failed tasks itself; just stop counting the cost.
      if (!config.personalMode) applyBalance(job.user_id, job.cost_uzs, 'refund', { jobId: id, note: job.model, adminId });
      db.prepare('UPDATE jobs SET refunded = 1 WHERE id = ?').run(id);
    }
  });
}

function normalizeStatus(s) {
  const v = String(s || '').toLowerCase();
  if (['queued', 'pending', 'submitted', 'not_start', 'not_started'].includes(v)) return 'queued';
  if (['in_progress', 'processing', 'running', 'generating'].includes(v)) return 'in_progress';
  if (['completed', 'succeeded', 'success', 'done'].includes(v)) return 'completed';
  if (['failed', 'failure', 'error', 'cancelled', 'canceled'].includes(v)) return 'failed';
  return null;
}

export function getJob(id) {
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  return row ? publicJob(row) : null;
}

export function publicJob(row) {
  return {
    id: row.id,
    kind: row.kind || 'video',
    model: row.model,
    prompt: row.prompt,
    params: JSON.parse(row.params || '{}'),
    status: row.status,
    progress: row.progress,
    costUzs: row.cost_uzs,
    refunded: Boolean(row.refunded),
    error: row.status === 'failed' || row.status === 'review' ? row.error : null,
    hasVideo: (row.kind || 'video') === 'video' && row.status === 'completed' && Boolean(row.local_file || row.remote_url),
    assetId: row.asset_id || null,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

// ---------------------------------------------------------------- polling

async function pollOne(job) {
  let task;
  try {
    task = await api.getVideo(job.task_id);
  } catch (err) {
    // A failed query never means a failed task (docs). Back off and keep going.
    const delay = Math.min(300, 10 * 2 ** Math.min(job.poll_errors, 5));
    db.prepare('UPDATE jobs SET poll_errors = poll_errors + 1, next_poll_at = ?, updated_at = ? WHERE id = ?').run(
      now() + delay,
      now(),
      job.id,
    );
    return;
  }
  const status = normalizeStatus(task?.status);
  const progress = Math.max(0, Math.min(100, Number(task?.progress) || 0));
  if (status === 'completed') {
    const url = task.url || task.video_url || task.data?.url || `/v1/videos/${encodeURIComponent(job.task_id)}/content`;
    db.prepare(
      `UPDATE jobs SET status = 'completed', progress = 100, remote_url = ?, poll_errors = 0, updated_at = ?, completed_at = ? WHERE id = ?`,
    ).run(url, now(), now(), job.id);
    if (config.storeVideos) storeVideo(job.id).catch((e) => console.warn('[store]', job.id, e.message));
  } else if (status === 'failed') {
    const msg = task.error?.message || (typeof task.error === 'string' ? task.error : '') || task.message || 'Генерация не удалась';
    failAndRefund(job.id, msg);
  } else {
    // Slow down polling for long-running tasks.
    const age = now() - job.created_at;
    const interval = age < 600 ? 8 : age < 3600 ? 20 : 60;
    db.prepare(
      'UPDATE jobs SET status = ?, progress = ?, poll_errors = 0, next_poll_at = ?, updated_at = ? WHERE id = ?',
    ).run(status || job.status, progress, now() + interval, now(), job.id);
  }
}

let polling = false;
export async function pollTick() {
  if (polling || !config.apiKey) return;
  polling = true;
  try {
    const due = db
      .prepare(
        `SELECT * FROM jobs WHERE kind = 'video' AND status IN ('queued','in_progress') AND task_id IS NOT NULL AND next_poll_at <= ?
         ORDER BY next_poll_at LIMIT 20`,
      )
      .all(now());
    await Promise.all(due.map(pollOne));
    // Retry downloads that did not finish (e.g. after a restart).
    if (config.storeVideos) {
      const missing = db
        .prepare(`SELECT id FROM jobs WHERE kind = 'video' AND status = 'completed' AND local_file IS NULL AND completed_at > ? LIMIT 3`)
        .all(now() - 86400);
      for (const j of missing) storeVideo(j.id).catch(() => {});
    }
  } finally {
    polling = false;
  }
}

export function startPoller() {
  const timer = setInterval(() => pollTick().catch((e) => console.error('[poll]', e)), config.pollIntervalMs);
  timer.unref();
  return timer;
}

// ---------------------------------------------------------------- storage

const storing = new Set();

/** Download the finished video into DATA_DIR/videos so it outlives 888api's link. */
export async function storeVideo(id) {
  if (storing.has(id)) return;
  storing.add(id);
  try {
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
    if (!job || job.local_file || !job.remote_url) return;
    const file = path.join(config.dataDir, 'videos', `${id}.mp4`);
    const part = `${file}.part`;
    const res = await api.openVideoStream(job.remote_url);
    await pipeline(Readable.fromWeb(res.body), fs.createWriteStream(part));
    const size = fs.statSync(part).size;
    const expected = Number(res.headers.get('content-length') || 0);
    if (!size || (expected && !res.headers.get('content-encoding') && size !== expected)) {
      fs.rmSync(part, { force: true });
      throw new Error('incomplete download');
    }
    fs.renameSync(part, file);
    db.prepare('UPDATE jobs SET local_file = ? WHERE id = ?').run(path.basename(file), id);
  } finally {
    storing.delete(id);
  }
}

export function localVideoPath(row) {
  if (!row.local_file) return null;
  const file = path.join(config.dataDir, 'videos', path.basename(row.local_file));
  return fs.existsSync(file) ? file : null;
}
