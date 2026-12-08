// Video job lifecycle: charge → submit to 888api → poll → store / refund.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { config } from './config.js';
import { db, tx, now, applyBalance } from './db.js';
import * as api from './api888.js';
import { findModel, priceUzs, costCny, currentRate, getWallet, moneySettings, markModelDown, markModelUp, invalidateRatings } from './pricing.js';
import { spentSince, periodStart } from './expenses.js';
import { notifyJob } from './notify.js';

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
  if (list.some((u) => u == null || ['', 'undefined', 'null'].includes(String(u).trim()))) {
    throw new UserError('BAD_REF_URL', `${label}: файл не загрузился. Обновите страницу (Ctrl+F5) и добавьте его заново`);
  }
  const urls = list.map((u) => String(u).trim()).filter(Boolean);
  if (urls.length > max) throw new UserError('TOO_MANY_REFS', `${label}: не больше ${max}`);
  for (const u of urls) if (!URL_RE.test(u)) throw new UserError('BAD_REF_URL', `${label}: нужна https-ссылка`);
  return urls;
}

const TAG_KINDS = { image: ['картинок', 'картинки'], video: ['видео', 'видео'], audio: ['аудио', 'аудио'] };

/**
 * Tie the attached references to the prompt: every file gets its tag (@image1, @video1, @audio1),
 * the ones the user did not write are added at the end. A tag with no file behind it is an error,
 * caught before anything is paid.
 */
export function linkRefTags(prompt, counts) {
  const missing = [];
  for (const [kind, [many, one]] of Object.entries(TAG_KINDS)) {
    const n = counts[kind] || 0;
    for (const m of prompt.matchAll(new RegExp(`@${kind}(\\d+)`, 'gi'))) {
      const i = Number(m[1]);
      if (i < 1 || i > n) {
        throw new UserError(
          'BAD_REF_TAG',
          n ? `В описании есть @${kind}${i}, а ${many} прикреплено: ${n}. Уберите метку или добавьте файл`
            : `В описании есть @${kind}${i}, но ${one} не прикреплено. Уберите метку или добавьте файл`,
        );
      }
    }
    for (let i = 1; i <= n; i++) if (!new RegExp(`@${kind}${i}(?!\\d)`, 'i').test(prompt)) missing.push(`@${kind}${i}`);
  }
  return missing.length ? `${prompt}\n\nReferences: ${missing.join(', ')}.` : prompt;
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
  const fullPrompt = linkRefTags(prompt, { image: images.length, video: videos.length, audio: audios.length });
  if (fullPrompt.length > 5000) throw new UserError('PROMPT_TOO_LONG', 'Описание слишком длинное (макс. 5000 символов)');

  const payload = {
    model: model.id,
    prompt: fullPrompt,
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
  // Library refs behind the 888API links, so the video can be repeated after the links expire.
  if (input.sourceRefs && typeof input.sourceRefs === 'object') {
    const refs = {};
    for (const slot of ['images', 'videos', 'audios']) {
      const list = input.sourceRefs[slot];
      if (Array.isArray(list) && list.length) refs[slot] = list.filter((r) => /^[aj]:[\w-]{1,80}$/.test(r)).slice(0, 50);
    }
    if (Object.keys(refs).length) params.refs = refs;
  }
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

  await submit(id, model, payload);
  return getJob(id);
}

/** Seconds to wait before the one automatic resend of a video 888API turned away as overloaded. */
export const RETRY_AFTER = Number(process.env.OVERLOAD_RETRY_SEC) || 120;

/** Send a job that is in 'submitting' to 888API and record the outcome. */
async function submit(id, model, payload) {
  const retried = db.prepare('SELECT retries FROM jobs WHERE id = ?').get(id)?.retries || 0;
  try {
    const { data: res, requestId } = await api.createVideo(payload);
    if (requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(requestId).slice(0, 200), id);
    const taskId = res?.id || res?.task_id || res?.data?.id || res?.data?.task_id;
    markModelUp(model.id);
    if (!taskId) {
      // Accepted state unknown → keep money held, admin reviews (docs: never resubmit blindly).
      markReview(id, '888API ответил без номера задачи');
    } else {
      db.prepare(
        `UPDATE jobs SET task_id = ?, status = ?, updated_at = ?, next_poll_at = ? WHERE id = ?`,
      ).run(String(taskId), normalizeStatus(res.status) || 'queued', now(), now() + 5, id);
    }
    if (config.personalMode) getWallet(true).catch(() => {});
  } catch (err) {
    if (err?.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(err.requestId).slice(0, 200), id);
    if (api.isOverloaded(err) && !retried) {
      // The gateway turned the request away before taking it: nothing was created and
      // nothing was charged, so sending it once more later is safe. The poller does it.
      db.prepare(
        `UPDATE jobs SET status = 'queued', task_id = NULL, retries = 1, retry_at = ?, retry_payload = ?, error = ?, updated_at = ?,
           prev_request_id = request_id, request_id = NULL WHERE id = ?`,
      ).run(now() + RETRY_AFTER, JSON.stringify(payload), String(err.message).slice(0, 500), now(), id);
    } else if (api.isOverloaded(err)) {
      failAndRefund(id, `${OVERLOADED_TWICE} (${err.message})`);
    } else if (api.isModelUnavailable(err)) {
      // No working channel at 888API right now: nothing was created.
      markModelDown(model.id, err.message);
      failAndRefund(id, `${MODEL_DOWN} (${err.message})`);
    } else if (api.isRejected(err)) {
      // Definitive rejection: nothing was created, give the money back.
      failAndRefund(id, err.message);
    } else {
      markReview(id, reviewReason(err));
    }
  }
  // The resend was the last try: forget the stored request, keep only its overload note if it worked.
  if (retried) {
    db.prepare(`UPDATE jobs SET retry_payload = NULL, retry_at = NULL, error = CASE WHEN status IN ('failed','review') THEN error END WHERE id = ?`).run(id);
  }
}

/** Resend the videos that waited out an overload (once each). Survives restarts: the payload is stored. */
async function resendDue() {
  const due = db
    .prepare(`SELECT * FROM jobs WHERE kind = 'video' AND status = 'queued' AND task_id IS NULL AND retry_at IS NOT NULL AND retry_at <= ? LIMIT 5`)
    .all(now());
  for (const job of due) {
    // Claim it first, so two ticks never send the same video twice.
    const r = db.prepare(`UPDATE jobs SET status = 'submitting', updated_at = ? WHERE id = ? AND status = 'queued' AND task_id IS NULL`).run(now(), job.id);
    if (!r.changes) continue;
    let payload;
    try {
      payload = JSON.parse(job.retry_payload);
    } catch {
      failAndRefund(job.id, OVERLOADED);
      continue;
    }
    await submit(job.id, { id: job.model }, payload);
  }
}

export const MODEL_DOWN = 'Модель сейчас недоступна в 888API — у сервиса нет рабочего канала. Выберите другую модель';
const DOWN_RE = /model_not_found|no available channel|get_channel_failed/i;
export const OVERLOADED = '888API сейчас перегружен и задачу не принял, денег не взял. Нажмите «Повторить» через минуту-две';
const OVERLOADED_TWICE = '888API перегружен: задачу не принял ни сразу, ни при автоповторе через 2 минуты. Денег не взял. Нажмите «Повторить» позже';

/** Plain-language reason why the outcome of a create call is unknown. */
function reviewReason(err) {
  if (err?.network) {
    return /timeout|aborted/i.test(err.message)
      ? '888API не ответил вовремя на создание задачи'
      : `Связь с 888API прервалась при создании задачи (${err.message.replace(/^Network error:\s*/, '')})`;
  }
  if (err?.status >= 500) return `888API вернул ошибку ${err.status}: ${err.message}`;
  return err?.message || 'Неизвестный ответ 888API';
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
  let ended = false;
  tx(() => {
    const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
    if (!job) return;
    ended = job.status !== 'failed';
    db.prepare(`UPDATE jobs SET status = 'failed', error = ?, updated_at = ?, completed_at = ? WHERE id = ?`).run(
      String(message || 'Ошибка генерации').slice(0, 1000),
      now(),
      now(),
      id,
    );
    invalidateRatings();
    if (!job.refunded) {
      // Personal mode: 888API refunds failed tasks itself; just stop counting the cost.
      if (!config.personalMode) applyBalance(job.user_id, job.cost_uzs, 'refund', { jobId: id, note: job.model, adminId });
      db.prepare('UPDATE jobs SET refunded = 1 WHERE id = ?').run(id);
    }
  });
  if (ended) notifyJob(id);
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
    reviewNote: row.status === 'review' ? row.review_note || null : null,
    // Turned away by an overloaded 888API: sent once more by itself at this time.
    retryAt: row.status === 'queued' && !row.task_id && row.retry_at ? row.retry_at : null,
    // Personal mode: what 888API really charged and returned, from its usage log.
    money: config.personalMode ? publicMoney(row) : undefined,
    checkedAt: row.status === 'review' ? row.checked_at || null : null,
    taskId: row.task_id || null,
    hasVideo: (row.kind || 'video') === 'video' && row.status === 'completed' && Boolean(row.local_file || row.remote_url),
    assetId: row.asset_id || null,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

// ---------------------------------------------------------------- tasks with a lost create response
//
// When 888API's answer to "create" is lost we do not know the task number, so the
// task cannot be polled. The key's usage log (GET /api/log/token) still records
// the call: a charge means the task was accepted, an error that it was not. The
// task number is taken from the log only when it is unambiguous, and it is always
// confirmed with a read-only GET /v1/videos/{id} before use. Nothing is resubmitted.

const TASK_ID_RE = /\btask_[A-Za-z0-9-][A-Za-z0-9_-]{5,}/g;
const LOG_CHARGE = 2;
const LOG_ERROR = 5;
const LOG_REFUND = 6;
const REVIEW_MAX_AGE = 2 * 86400;

let logCache = { at: 0, data: null };
async function tokenLog(maxAge, newerThan = 0) {
  if (logCache.data && now() - logCache.at < maxAge && logCache.at > newerThan) return logCache.data;
  const data = await api.getTokenLog();
  logCache = { at: now(), data };
  return data;
}

const logTime = (r) => {
  const t = Number(r?.created_at);
  return t > 1e12 ? Math.floor(t / 1000) : t; // tolerate milliseconds
};
const logModel = (r) => String(r?.model_name || r?.model || '');
const logText = (r) => String(r?.content || r?.message || '').trim();

function taskIdsIn(records) {
  const ids = new Set();
  for (const r of records) {
    if (r?.task_id) ids.add(String(r.task_id));
    for (const m of JSON.stringify(r).matchAll(TASK_ID_RE)) ids.add(m[0]);
  }
  return [...ids];
}

/**
 * Log records that belong to this job: by request number, else by model and time,
 * leaving out records that belong to other jobs (their request or task number).
 */
function recordsFor(job, logs, known) {
  if (job.request_id) {
    const exact = logs.filter((r) => r?.request_id && String(r.request_id) === job.request_id);
    if (exact.length) return { records: exact, exact: true };
    // The log is known to carry the same request numbers as our replies: no match means no record.
    if (logs.some((r) => r?.request_id && known.requestIds.has(String(r.request_id)))) return { records: [], exact: false };
  }
  // Allow for clock skew between servers and for a long create call.
  const from = job.created_at - 300;
  const to = job.created_at + 1200;
  const records = logs.filter((r) => {
    if (logModel(r) !== job.model || logTime(r) < from || logTime(r) > to) return false;
    if (r?.request_id && known.requestIds.has(String(r.request_id))) return false;
    return !taskIdsIn([r]).some((t) => known.taskIds.has(t));
  });
  return { records, exact: false };
}

function knownNumbers(exceptId) {
  const rows = db
    .prepare('SELECT id, task_id, request_id, prev_request_id FROM jobs WHERE task_id IS NOT NULL OR request_id IS NOT NULL OR prev_request_id IS NOT NULL')
    .all();
  const others = rows.filter((r) => r.id !== exceptId);
  return {
    taskIds: new Set(rows.filter((r) => r.task_id).map((r) => r.task_id)),
    requestIds: new Set(others.flatMap((r) => [r.request_id, r.prev_request_id]).filter(Boolean)),
  };
}

function setReviewNote(id, note) {
  db.prepare('UPDATE jobs SET review_note = ?, checked_at = ? WHERE id = ? AND status = ?').run(
    note ? String(note).slice(0, 500) : null,
    now(),
    id,
    'review',
  );
}

/** Attach a 888API task number and resume polling. Returns false if 888API does not know it. */
export async function attachTask(jobId, taskId, note = null) {
  let task;
  try {
    task = await api.getVideo(taskId);
  } catch (err) {
    if (err instanceof api.ApiError && (err.status === 404 || err.status === 400)) return false;
    task = null; // query failed: the task may still exist (docs), let the poller find out
  }
  // A reply that is neither a task nor an error is not a task we can follow.
  if (task !== null && !(task && typeof task === 'object' && (task.id || normalizeStatus(task.status)))) return false;
  const r = db
    .prepare(
      `UPDATE jobs SET task_id = ?, status = 'queued', error = NULL, review_note = ?, next_poll_at = 0, poll_errors = 0, updated_at = ?
       WHERE id = ? AND status = 'review'`,
    )
    .run(String(taskId), note, now(), jobId);
  return r.changes > 0;
}

/** Look one job in review up in the usage log. */
async function checkOne(job, logs, reviewJobs) {
  // Left in review by an older version for a refusal that never creates a task.
  if (api.OVERLOAD_RE.test(job.error || '')) return failAndRefund(job.id, `${OVERLOADED} (${job.error.replace(/^888API вернул ошибку \d+:\s*/, '')})`);
  if (DOWN_RE.test(job.error || '')) return failAndRefund(job.id, `${MODEL_DOWN} (${job.error})`);
  const known = knownNumbers(job.id);
  const { records, exact } = recordsFor(job, logs, known);
  // While another video of this model is still being sent, its records may already
  // be in the log without our knowing them: matching by time waits for the next round.
  const inFlight = db
    .prepare(`SELECT COUNT(*) AS c FROM jobs WHERE kind = 'video' AND status = 'submitting' AND model = ? AND id != ?`)
    .get(job.model, job.id).c;
  if (!exact && inFlight) return;
  if (!records.length) {
    setReviewNote(job.id, 'В журнале 888API пока нет записи об этой задаче');
    return;
  }
  const charged = records.some((r) => Number(r.type) === LOG_CHARGE);
  const refunded = records.some((r) => Number(r.type) === LOG_REFUND);
  const errors = records.filter((r) => Number(r.type) === LOG_ERROR);

  // Only take a task number from the log when no other job could own it.
  const ids = taskIdsIn(records).filter((t) => !known.taskIds.has(t));
  const rivals = reviewJobs.filter((j) => j.id !== job.id && j.model === job.model && Math.abs(j.created_at - job.created_at) < 1500);
  if (ids.length === 1 && (exact || !rivals.length)) {
    if (await attachTask(job.id, ids[0], 'Номер задачи найден в журнале 888API')) return;
  }

  const text = logText(errors[0]);
  if (exact && !charged && (errors.length || refunded)) {
    // The call itself is in the log as an error and nothing was charged: no task exists.
    failAndRefund(job.id, DOWN_RE.test(text) ? `${MODEL_DOWN} (${text})` : `888API: ${text || 'задача не создана'}`);
    return;
  }
  // Matched by model and time: only errors, no charge for this model in the window,
  // and no other video of the model that could own them. A refusal before acceptance
  // ("no channel") settles it at once; any other error once a charge would have shown.
  const neighbours = db
    .prepare(`SELECT COUNT(*) AS c FROM jobs WHERE kind = 'video' AND model = ? AND id != ? AND ABS(created_at - ?) < 1500`)
    .get(job.model, job.id, job.created_at).c;
  if (!exact && !charged && errors.length && !neighbours && (DOWN_RE.test(text) || now() - job.created_at > 900)) {
    failAndRefund(job.id, DOWN_RE.test(text) ? `${MODEL_DOWN} (${text})` : `888API: ${text || 'задача не создана'}`);
    return;
  }
  if (charged && !refunded) {
    setReviewNote(job.id, '888API списал деньги — видео, скорее всего, создаётся. Номер задачи есть в консоли 888API → «Задачи»');
  } else if (refunded) {
    setReviewNote(job.id, '888API вернул деньги за эту задачу — видео не будет');
  } else if (errors.length) {
    setReviewNote(job.id, `888API записал ошибку: ${logText(errors[0]) || 'без описания'}`);
  } else {
    setReviewNote(job.id, 'В журнале 888API есть запись, но номера задачи в ней нет');
  }
}

/**
 * Check video jobs in review against the usage log. `jobId` checks just that one
 * (on request); otherwise every recent job not checked in the last 2 minutes.
 */
export async function checkReview({ jobId = null } = {}) {
  if (!config.apiKey) return;
  const reviewJobs = db
    .prepare(`SELECT * FROM jobs WHERE kind = 'video' AND status = 'review' AND task_id IS NULL AND created_at > ?`)
    .all(now() - REVIEW_MAX_AGE);
  const due = jobId
    ? reviewJobs.filter((j) => j.id === jobId)
    : reviewJobs.filter((j) => !j.checked_at || j.checked_at < now() - 120);
  if (!due.length) return;
  // A request from the page is already rate-limited; a job that went to review after
  // the last read needs a fresh log.
  const logs = await tokenLog(jobId ? 0 : 60, Math.max(...due.map((j) => j.updated_at)));
  for (const job of due) await checkOne(job, logs, reviewJobs);
}

// ---------------------------------------------------------------- real charges from the usage log
//
// Personal mode: the app never holds money, 888API charges its own wallet. To show
// what really happened, match usage-log records to videos by request number or task
// number and keep the sums: type 2 charge, type 6 refund, type 5 error (no charge).
// The log only holds recent records, so values are kept once seen, never lowered.

let quotaUnit = { value: 500000, at: 0 }; // docs: currently 500000 points = 1 CNY
async function quotaPerUnit() {
  if (Date.now() - quotaUnit.at > 86400000) {
    quotaUnit.at = Date.now();
    try {
      const v = Number((await api.getStatus())?.data?.quota_per_unit);
      if (v > 0) quotaUnit.value = v;
    } catch {
      /* keep the last value */
    }
  }
  return quotaUnit.value;
}

function publicMoney(row) {
  if (!row.money_at) return null;
  return {
    charged: Math.round((row.money_charged || 0) * 100) / 100,
    refunded: Math.round((row.money_refunded || 0) * 100) / 100,
    error: Boolean(row.money_error),
    at: row.money_at,
  };
}

/** Is there nothing more to learn about this video's money? */
function moneySettled(row) {
  if (row.status === 'completed') return row.money_charged > 0;
  if (row.status === 'failed') return row.money_refunded > 0 || (row.money_error && !row.money_charged);
  return false;
}

/** A stable key for one log record, so reading the log again never doubles it. */
function ledgerKey(r) {
  // The record number together with its time, type and amount: a number alone could repeat
  // (a reset log, another key's records), and a lost record is a lost yuan.
  if (r?.id != null && r.id !== '') return `id:${r.id}|${logTime(r)}|${Number(r?.type)}|${Number(r?.quota) || 0}`;
  const base = [logTime(r), Number(r?.type), logModel(r), Number(r?.quota) || 0, r?.request_id || '', logText(r)].join('|');
  return 'h:' + crypto.createHash('sha1').update(base).digest('hex');
}

/** Store charges, errors and refunds of the 888API log; link them to our jobs. */
function storeLedger(logs, unit) {
  const ins = db.prepare(
    `INSERT OR IGNORE INTO ledger(key, at, type, model, quota, cny, request_id, task_id, content, seen_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const t = now();
  for (const r of Array.isArray(logs) ? logs : []) {
    const type = Number(r?.type);
    if (![LOG_CHARGE, LOG_ERROR, LOG_REFUND].includes(type)) continue;
    const quota = Math.abs(Number(r.quota) || 0);
    ins.run(
      ledgerKey(r),
      logTime(r) || t,
      type,
      logModel(r).slice(0, 200),
      quota,
      quota / unit,
      r.request_id ? String(r.request_id).slice(0, 200) : null,
      taskIdsIn([r])[0] || null,
      logText(r).slice(0, 1000),
      t,
    );
  }
  // Link records to jobs: by our request id first, then by the task number.
  const open = db.prepare(`SELECT id, request_id, task_id FROM ledger WHERE job_id IS NULL AND at > ?`).all(t - 14 * 86400);
  const byReq = db.prepare('SELECT id FROM jobs WHERE request_id = ?1 OR prev_request_id = ?1');
  const byTask = db.prepare('SELECT id FROM jobs WHERE task_id = ?');
  const link = db.prepare('UPDATE ledger SET job_id = ? WHERE id = ?');
  for (const l of open) {
    const job = (l.request_id && byReq.get(l.request_id)) || (l.task_id && byTask.get(l.task_id));
    if (job) link.run(job.id, l.id);
  }
}

let ledgerAt = 0;
const LEDGER_EVERY = 300; // read the log for the ledger at least every 5 minutes

export async function syncMoney({ force = false, jobId = null } = {}) {
  if (!config.personalMode || !config.apiKey) return;
  // Finished generations (the log is read again right after one ends); give up
  // looking 6 hours after the end, records may never come for some.
  const rows = jobId
    ? db.prepare(`SELECT * FROM jobs WHERE id = ?`).all(jobId)
    : db
        .prepare(
          `SELECT * FROM jobs WHERE kind IN ('video','image') AND status IN ('completed','failed') AND completed_at > ?
             AND (task_id IS NOT NULL OR request_id IS NOT NULL)`,
        )
        .all(now() - 6 * 3600)
        .filter((r) => !moneySettled(r));
  if (!rows.length && !force && now() - ledgerAt < LEDGER_EVERY) return;
  const logs = await tokenLog(force ? 0 : 120, Math.max(0, ...rows.map((r) => r.completed_at || 0)));
  ledgerAt = now();
  storeLedger(logs, await quotaPerUnit());
  const agg = db.prepare(
    `SELECT COALESCE(SUM(CASE WHEN type = ${LOG_CHARGE} THEN cny END), 0) AS charged,
            COALESCE(SUM(CASE WHEN type = ${LOG_REFUND} THEN cny END), 0) AS refunded,
            MAX(type = ${LOG_ERROR}) AS error, COUNT(*) AS n
       FROM ledger WHERE job_id = ?`,
  );
  for (const job of rows) {
    const a = agg.get(job.id);
    if (!a.n) continue;
    // The log only holds recent records: values are kept once seen, never lowered.
    const charged = Math.max(job.money_charged || 0, a.charged);
    const refunded = Math.max(job.money_refunded || 0, a.refunded);
    const error = job.money_error || a.error ? 1 : 0;
    if (charged === (job.money_charged || 0) && refunded === (job.money_refunded || 0) && error === (job.money_error || 0) && job.money_at) continue;
    db.prepare('UPDATE jobs SET money_charged = ?, money_refunded = ?, money_error = ?, money_at = ? WHERE id = ?').run(
      charged,
      refunded,
      error,
      now(),
      job.id,
    );
  }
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
    invalidateRatings();
    // The message carries the video itself when it is already stored here.
    if (config.storeVideos) {
      storeVideo(job.id)
        .catch((e) => console.warn('[store]', job.id, e.message))
        .finally(() => notifyJob(job.id));
    } else notifyJob(job.id);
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
    await resendDue().catch((e) => console.warn('[resend]', e.message));
    await checkReview().catch((e) => console.warn('[review]', e.message));
    await syncMoney().catch((e) => console.warn('[money]', e.message));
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
