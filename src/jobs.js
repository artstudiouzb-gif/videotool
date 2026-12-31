// Video job lifecycle: charge → submit to 888API, kie.ai or Brioi → poll → store / refund.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { config } from './config.js';
import { ledgerKey, db, tx, now, applyBalance } from './db.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import { gateway, label, enabled as providerOn, openRemote } from './providers.js';
import {
  findModel, priceUzs, costCny, costCredits, rateFor, getWallet, getKieWallet, getBrioiWallet, moneySettings, markModelDown, markModelUp,
  invalidateRatings, videoModels, modelRating, modelDown,
} from './pricing.js';
import { lineOf, retryableError } from './channels.js';
import { serviceNote, stuckInfo } from './stuck.js';
import { groupById } from './groups.js';
import { saveAsset, sniffImage, sniffAudio } from './media.js';
import { checkReferences, rolePhrase } from './specRules.js';
import { explainError } from './errorText.js';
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
  // From the 888api examples; other ratios at these tiers go without a size (the ratio is enough).
  '768P': { '16:9': '1344x768', '9:16': '768x1344' },
  '2K': { '16:9': '2560x1440', '9:16': '1440x2560' },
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
 * caught before anything is paid. A file with a chosen role (the person, the camera move...) is always
 * listed with it: { image: ['person', null], ... }.
 */
export function linkRefTags(prompt, counts, { quiet = [], roles = {} } = {}) {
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
    if (quiet.includes(kind)) continue; // first/last frames are not tagged in the text
    for (let i = 1; i <= n; i++) {
      const role = rolePhrase(kind, roles[kind]?.[i - 1]);
      if (role) missing.push(`@${kind}${i} is ${role}`);
      else if (!new RegExp(`@${kind}${i}(?!\\d)`, 'i').test(prompt)) missing.push(`@${kind}${i}`);
    }
  }
  if (!missing.length) return prompt;
  return `${prompt}\n\nReferences: ${missing.join(missing.some((x) => x.includes(' ')) ? '; ' : ', ')}.`;
}

/** The chosen roles as they are kept with the video: { images: ['person', null] }, only known ones. */
function cleanRoles(input, counts) {
  const out = {};
  for (const [slot, kind] of [['images', 'image'], ['videos', 'video'], ['audios', 'audio']]) {
    const list = Array.isArray(input?.[slot]) ? input[slot].slice(0, counts[kind]).map((r) => (rolePhrase(kind, r) ? String(r) : null)) : [];
    if (list.some(Boolean)) out[slot] = list;
  }
  return Object.keys(out).length ? out : null;
}

/** Models that take the files without tags read plain words: @image1 → image 1. */
const plainTags = (s) => s.replace(/@(image|video|audio)(\d+)(?!\d)/gi, (_, k, n) => `${k.toLowerCase()} ${n}`);

/** Validate user input against the model spec and build the 888api payload. */
export function buildRequest(input) {
  const model = findModel(String(input.model || ''));
  if (!model) throw new UserError('MODEL_UNAVAILABLE', 'Модель недоступна');

  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Опишите, что должно быть в видео');
  const promptMax = model.promptMax || 5000;
  const tooLong = () => new UserError('PROMPT_TOO_LONG', `Описание слишком длинное (макс. ${promptMax} символов)`);
  if (prompt.length > promptMax) throw tooLong();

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
  // First and last frame (picture 1 starts the video, picture 2 ends it) instead of plain references.
  const frames = Boolean(input.frames);
  if (frames) {
    if (!model.firstLast) throw new UserError('BAD_MODE', 'Эта модель не умеет «первый и последний кадр»');
    if (!images.length || images.length > 2) throw new UserError('BAD_FRAMES', 'Для режима «первый и последний кадр» нужны 1–2 картинки');
    if (videos.length) throw new UserError('BAD_FRAMES', 'Первый и последний кадр нельзя смешивать с референс-видео');
  }
  // Limits only the provider used to check: all files together, PNG/JPEG, audio with a picture.
  const problem = checkReferences(model.refRules, [
    ...images.map(() => ({ kind: 'image' })),
    ...videos.map(() => ({ kind: 'video' })),
    ...audios.map(() => ({ kind: 'audio' })),
  ], { frames });
  if (problem) throw new UserError('REF_RULES', problem);
  const counts = { image: images.length, video: videos.length, audio: audios.length };
  const roles = cleanRoles(input.roles, counts);
  if (roles && frames) delete roles.images;
  const linked = { quiet: frames ? ['image'] : [], roles: { image: roles?.images, video: roles?.videos, audio: roles?.audios } };
  const fullPrompt = linkRefTags(prompt, counts, linked);
  if (fullPrompt.length > promptMax) throw tooLong();
  const params = { seconds, ratio, resolution, images, videos, audios };
  if (frames) params.frames = true;
  if (roles && Object.keys(roles).length) params.roles = roles;
  // Models that bill the reference videos' seconds too: the studio measures them and sends the total;
  // without it the estimate takes what 888API holds at submit (the most it can be).
  if (videos.length && model.refVideoBilling) {
    const given = Number(input.refVideoSeconds);
    params.refVideoSeconds = Number.isFinite(given) && given > 0
      ? Math.min(600, Math.round(given * 10) / 10)
      : model.refVideoBilling.reserveSeconds || 0;
  }

  if (model.provider === 'kie') {
    // Models without tags (tagStyle 'none') take pictures as materials: nothing is added to the text
    // but the chosen roles (linkRefTags above has already caught tags that point to no file).
    const plain = model.tagStyle === 'none';
    const text = plain && !params.roles ? prompt : fullPrompt;
    const payload = { model: model.kieModelFor?.({ images, videos, audios }) || model.kieModel, input: model.build({ prompt: plain ? plainTags(text) : text, seconds, ratio, resolution, images, videos, audios }) };
    return { model, payload, prompt: text, params };
  }

  if (model.provider === 'brioi') {
    // Brioi models write tags their own way (@图片1, <Picture 1>); the build does it.
    const plain = model.tagStyle === 'none';
    const text = plain && !params.roles ? prompt : fullPrompt;
    const payload = { model: model.remote, ...model.build({ prompt: plain ? plainTags(text) : text, seconds, ratio, resolution, images, videos, audios }) };
    return { model, payload, prompt: text, params };
  }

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
  if (frames) {
    // Documented as first_frame / last_frame (the last one only together with the first).
    payload.first_frame = images[0];
    if (images[1]) payload.last_frame = images[1];
  } else if (images.length) payload.images = images;
  if (videos.length) payload.videos = videos;
  if (audios.length) payload.audios = audios;

  return { model, payload, prompt: fullPrompt, params };
}

// ---------------------------------------------------------------- channels of one model

/** A channel counts as working when nothing says it fails and its success rate is not low. */
export const MIN_CHANNEL_SCORE = 70;

/**
 * The 888API channels of the input's model line that can make exactly this video (duration, frame,
 * resolution, references), cheapest working one first, then the others by how often they succeed.
 * Each item: { model, payload, prompt, params, cny, score, working }.
 */
export function rankChannels(input, { exclude = [] } = {}) {
  const base = findModel(String(input.model || ''));
  const line = base?.line;
  if (!line) return [];
  const skip = new Set(exclude);
  const out = [];
  for (const m of videoModels()) {
    if (m.line?.key !== line.key || skip.has(m.id)) continue;
    let built;
    try {
      built = buildRequest({ ...input, model: m.id });
    } catch {
      continue; // this channel cannot make this video
    }
    const rating = modelRating(m, modelDown(m.id));
    const cny = costCny(m, built.params.seconds, built.params.resolution, billOpts(built.params));
    const working = !rating.failing && (rating.score == null || rating.score >= MIN_CHANNEL_SCORE);
    out.push({ ...built, cny, score: rating.score, working });
  }
  const sc = (c) => (c.score == null ? MIN_CHANNEL_SCORE + 10 : c.score);
  return out.sort((a, b) => (b.working - a.working) || (a.working ? a.cny - b.cny || sc(b) - sc(a) : sc(b) - sc(a) || a.cny - b.cny));
}

/** The channel "auto" picks for this input, or null when the model has no other channels. */
export function pickChannel(input) {
  return rankChannels(input)[0] || null;
}


export function quote(input) {
  const picked = input.autoChannel ? pickChannel(input) : null;
  const { model, params } = picked || buildRequest(input);
  return { model: model.id, provider: model.provider, seconds: params.seconds, priceUzs: priceUzs(model, params.seconds, undefined, params.resolution, billOpts(params)) };
}

/** What changes the bill besides duration and resolution: a reference video attached and its seconds. */
function billOpts(params) {
  return { withVideo: params.videos.length > 0, refSeconds: params.refVideoSeconds || 0 };
}

/**
 * Personal mode: spending goes straight to the 888API account, so check it can pay
 * and respect the monthly budget (unless the owner confirmed going over it).
 */
export async function checkSpend(cny, price, confirmOverBudget = false, provider = '888', holdCny = cny) {
  if (!config.personalMode) return;
  if (provider === 'kie') {
    // cny is the kie.ai estimate in credits here.
    const credits = await getKieWallet();
    if (Number.isFinite(credits) && credits < cny) {
      throw new UserError('INSUFFICIENT_KIE', `На балансе kie.ai ${fmtCredits(credits)} кр., нужно ${fmtCredits(cny)} кр. Пополните kie.ai.`, 402);
    }
  } else if (provider === 'brioi') {
    const w = await getBrioiWallet();
    if (Number.isFinite(w?.cny) && w.cny < cny) {
      throw new UserError('INSUFFICIENT_BRIOI', `На балансе Brioi ¥${w.cny.toFixed(2)}, нужно около ¥${cny.toFixed(2)}. Пополните Brioi.`, 402);
    }
  } else {
    const wallet = await getWallet();
    const available = Number(wallet?.available_balance ?? wallet?.wallet_balance ?? NaN);
    // Some models hold more than they finally take (reference videos at their longest).
    const need = Math.max(cny, holdCny || 0);
    if (Number.isFinite(available) && available < need) {
      throw new UserError('INSUFFICIENT_888', `На балансе 888API ¥${available.toFixed(2)}, нужно ¥${need.toFixed(2)}. Пополните через Alipay.`, 402);
    }
  }
  const { monthlyBudget } = moneySettings();
  if (monthlyBudget > 0 && !confirmOverBudget) {
    const spent = spentSince(periodStart('month')).uzs;
    if (spent + price > monthlyBudget) {
      throw new UserError('OVER_BUDGET', `Будет превышен бюджет месяца: потрачено ${spent} из ${monthlyBudget} сум`, 409);
    }
  }
}

const fmtCredits = (n) => String(Math.round(n * 10) / 10);

/**
 * Charge the user and submit the task. The user's money is held up-front and
 * returned automatically when 888api rejects the request or the task fails.
 */
export async function createJob(userId, input) {
  // "Auto": the cheapest working 888API channel of this model that can make this video.
  const picked = input.autoChannel ? pickChannel(input) : null;
  const { model, payload, prompt, params } = picked || buildRequest(input);
  if (picked) params.auto = true;
  // Library refs behind the 888API links, so the video can be repeated after the links expire.
  if (input.sourceRefs && typeof input.sourceRefs === 'object') {
    const refs = {};
    for (const slot of ['images', 'videos', 'audios']) {
      const list = input.sourceRefs[slot];
      if (Array.isArray(list) && list.length) refs[slot] = list.filter((r) => /^[aj]:[\w-]{1,80}$/.test(r)).slice(0, 50);
    }
    if (Object.keys(refs).length) params.refs = refs;
  }
  const rate = rateFor(model); // UZS per CNY (888API) or per credit (kie.ai)
  const bill = billOpts(params);
  const price = priceUzs(model, params.seconds, rate, params.resolution, bill);
  const cny = costCny(model, params.seconds, params.resolution, bill);
  // 888API holds the reference videos at their longest while the task is created.
  const reserve = model.refVideoBilling?.reserveSeconds;
  const hold = reserve && params.videos.length
    ? costCny(model, params.seconds, params.resolution, { ...bill, refSeconds: Math.max(bill.refSeconds, reserve) })
    : cny;
  const credits = model.provider === 'kie' ? costCredits(model, params.seconds, params.resolution) : null;
  const id = crypto.randomUUID();
  const t = now();

  await checkSpend(credits ?? cny, price, input.confirmOverBudget, model.provider, credits ?? hold);

  tx(() => {
    db.prepare(
      `INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, cost_credits, created_at, updated_at)
       VALUES(?, ?, ?, ?, ?, 'submitting', ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, userId, model.id, prompt, JSON.stringify(params), price, cny, rate, model.provider || '888', credits, t, t);
    if (config.personalMode) return; // no internal wallet: 888API charges the account directly
    try {
      applyBalance(userId, -price, 'charge', { jobId: id, note: model.id, requireFunds: true });
    } catch (err) {
      if (err.code === 'INSUFFICIENT_FUNDS') throw new UserError('INSUFFICIENT_FUNDS', 'Недостаточно средств на балансе', 402);
      throw err;
    }
  });

  if (model.provider === 'kie') await submitKie(id, model, payload);
  else await submit(id, model, payload);
  return getJob(id);
}

/** Send a job to kie.ai and record the outcome (no automatic resend: createTask is not idempotent). */
export async function submitKie(id, model, payload) {
  try {
    const taskId = await kie.createTask(payload.model, payload.input);
    markModelUp(model.id);
    db.prepare(`UPDATE jobs SET task_id = ?, status = 'queued', updated_at = ?, next_poll_at = ? WHERE id = ?`).run(taskId, now(), now() + 5, id);
  } catch (err) {
    if (kie.isRejected(err)) {
      // kie.ai refused before creating a task: nothing was charged.
      failAndRefund(id, kieRefusal(err));
    } else {
      markReview(id, kieReviewReason(err), KIE_REVIEW_NOTE);
    }
  } finally {
    if (config.personalMode) getKieWallet(true).catch(() => {});
  }
}

const KIE_REVIEW_NOTE = 'Номер задачи можно найти на kie.ai → Logs и указать его кнопкой «Указать номер»';

/** Plain-language reason kie.ai gave for not creating a task. */
export function kieRefusal(err) {
  switch (err.code) {
    case 402: return `На балансе kie.ai не хватает кредитов — пополните kie.ai. Задача не создана, кредиты не списаны (${err.message})`;
    case 429: return `kie.ai: слишком много запросов подряд. Задача не создана — нажмите «Повторить» через минуту (${err.message})`;
    case 455: return `kie.ai на техобслуживании. Задача не создана — повторите позже (${err.message})`;
    case 401: return `kie.ai не принял API-ключ (KIE_API_KEY). Задача не создана (${err.message})`;
    default: return `kie.ai: ${err.message}`;
  }
}

function kieReviewReason(err) {
  if (err?.network) {
    return /timeout|aborted/i.test(err.message)
      ? 'kie.ai не ответил вовремя на создание задачи'
      : `Связь с kie.ai прервалась при создании задачи (${err.message.replace(/^Network error:\s*/, '')})`;
  }
  return `Неизвестный ответ kie.ai: ${err?.message || 'без описания'}`;
}

/** Seconds to wait before the one automatic resend of a video 888API turned away as overloaded. */
export const RETRY_AFTER = Number(process.env.OVERLOAD_RETRY_SEC) || 120;

/** Fresh balance of a provider after something was spent. */
function refreshWallet(p) {
  if (!config.personalMode) return;
  const f = p === 'kie' ? getKieWallet : p === 'brioi' ? getBrioiWallet : getWallet;
  f(true).catch(() => {});
}

/** Send a job that is in 'submitting' to its gateway (888API or Brioi) and record the outcome. */
async function submit(id, model, payload) {
  const retried = db.prepare('SELECT retries FROM jobs WHERE id = ?').get(id)?.retries || 0;
  const p = model.provider || '888';
  try {
    const { data: res, requestId } = await gateway(p).createVideo(payload);
    if (requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(requestId).slice(0, 200), id);
    const taskId = res?.id || res?.task_id || res?.data?.id || res?.data?.task_id;
    markModelUp(model.id);
    if (!taskId) {
      // Accepted state unknown → keep money held, admin reviews (docs: never resubmit blindly).
      markReview(id, `${label(p)} ответил без номера задачи`);
    } else {
      db.prepare(
        `UPDATE jobs SET task_id = ?, status = ?, updated_at = ?, next_poll_at = ? WHERE id = ?`,
      ).run(String(taskId), normalizeStatus(res.status) || 'queued', now(), now() + 5, id);
    }
    refreshWallet(p);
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
      failAndRefund(id, `${overloadedTwice(p)} (${err.message})`);
    } else if (api.isModelUnavailable(err)) {
      // No working channel at the gateway right now: nothing was created. Another channel may have one.
      markModelDown(model.id, err.message);
      if (!(await failover(id, err.message))) failAndRefund(id, `${modelDownText(p)} (${err.message})`);
    } else if (api.isRejected(err)) {
      // Definitive rejection: nothing was created, give the money back.
      failAndRefund(id, gatewayRefusal(p, err));
    } else {
      markReview(id, reviewReason(err, p));
    }
  }
  // The resend was the last try: forget the stored request, keep only its overload note if it worked.
  if (retried) {
    db.prepare(`UPDATE jobs SET retry_payload = NULL, retry_at = NULL, error = CASE WHEN status IN ('failed','review') THEN error END WHERE id = ?`).run(id);
  }
}

// ---------------------------------------------------------------- another channel after a failure

/** How many more channels a failed video is sent to, and how much dearer such a channel may be (personal mode). */
export const MAX_FAILOVER = 2;
export const FAILOVER_PRICE_LIMIT = 1.5;

const attemptsOf = (row) => {
  try {
    const a = JSON.parse(row?.attempts || '[]');
    return Array.isArray(a) ? a : [];
  } catch {
    return [];
  }
};

/**
 * A video failed on one 888API channel for a reason another channel may not have: send the same request
 * to the next working channel of the same model, on the same job. The failed task costs nothing
 * (888API refunds it), so only the new one is paid. Returns true when the video went on.
 * Not for refusals of the text or the files: no channel would take them.
 */
async function failover(id, message) {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  if (!job || (job.provider || '888') !== '888' || (job.kind || 'video') !== 'video') return false;
  if (!moneySettings().autoFailover || !retryableError(message)) return false;
  const tried = attemptsOf(job);
  if (tried.length >= MAX_FAILOVER) return false;
  const params = JSON.parse(job.params || '{}');
  const input = {
    model: job.model, prompt: job.prompt, seconds: params.seconds, ratio: params.ratio, resolution: params.resolution,
    images: params.images, videos: params.videos, audios: params.audios, frames: params.frames, refVideoSeconds: params.refVideoSeconds,
  };
  let next;
  try {
    next = rankChannels(input, { exclude: [job.model, ...tried.map((a) => a.model)] }).find((c) => {
      if (!c.working) return false;
      // Never dearer than what the user paid (service) or than half as much again (personal mode).
      if (!config.personalMode) return priceUzs(c.model, c.params.seconds, job.rate, c.params.resolution, billOpts(c.params)) <= job.cost_uzs;
      return c.cny <= (job.cost_cny || 0) * FAILOVER_PRICE_LIMIT + 0.01;
    });
  } catch {
    return false;
  }
  if (!next) return false;
  if (config.personalMode) {
    try {
      await checkSpend(next.cny, 0, true, '888');
    } catch {
      return false; // not enough money on 888API for the next channel
    }
  }
  const attempts = [...tried, { model: job.model, taskId: job.task_id || null, error: String(message || '').slice(0, 300), at: now() }];
  const nextParams = { ...next.params, ...(params.refs ? { refs: params.refs } : {}), ...(params.roles ? { roles: params.roles } : {}), ...(params.auto ? { auto: true } : {}) };
  const costUzs = config.personalMode
    ? priceUzs(next.model, next.params.seconds, job.rate, next.params.resolution, billOpts(next.params))
    : job.cost_uzs;
  const r = db.prepare(
    `UPDATE jobs SET attempts = ?, model = ?, prompt = ?, params = ?, cost_cny = ?, cost_uzs = ?, status = 'submitting', task_id = NULL,
       request_id = NULL, progress = 0, poll_errors = 0, error = NULL, service_note = NULL, updated_at = ?
     WHERE id = ? AND status IN ('submitting','queued','in_progress')`,
  ).run(JSON.stringify(attempts), next.model.id, next.prompt, JSON.stringify(nextParams), next.cny, costUzs, now(), id);
  if (!r.changes) return false;
  invalidateRatings();
  console.log(`[failover] ${id}: ${job.model} → ${next.model.id} (${String(message || '').slice(0, 120)})`);
  await submit(id, next.model, next.payload);
  return true;
}

/** Resend the videos that waited out an overload (once each). Survives restarts: the payload is stored. */
async function resendDue() {
  const due = db
    .prepare(
      `SELECT * FROM jobs WHERE kind = 'video' AND provider IN ('888','brioi') AND status = 'queued' AND task_id IS NULL AND retry_at IS NOT NULL AND retry_at <= ? LIMIT 5`,
    )
    .all(now())
    .filter((j) => providerOn(j.provider));
  for (const job of due) {
    // Claim it first, so two ticks never send the same video twice.
    const r = db.prepare(`UPDATE jobs SET status = 'submitting', updated_at = ? WHERE id = ? AND status = 'queued' AND task_id IS NULL`).run(now(), job.id);
    if (!r.changes) continue;
    let payload;
    try {
      payload = JSON.parse(job.retry_payload);
    } catch {
      failAndRefund(job.id, overloadedText(job.provider));
      continue;
    }
    await submit(job.id, { id: job.model, provider: job.provider }, payload);
  }
}

export const modelDownText = (p = '888') => `Модель сейчас недоступна в ${label(p)} — у сервиса нет рабочего канала. Выберите другую модель`;
export const MODEL_DOWN = modelDownText('888');
const DOWN_RE = /model_not_found|no available channel|get_channel_failed/i;
const overloadedText = (p = '888') => `${label(p)} сейчас перегружен и задачу не принял, денег не взял. Нажмите «Повторить» через минуту-две`;
export const OVERLOADED = overloadedText('888');
const overloadedTwice = (p) =>
  `${label(p)} перегружен: задачу не принял ни сразу, ни при автоповторе через 2 минуты. Денег не взял. Нажмите «Повторить» позже`;

/** Plain-language reason a gateway gave for not creating a task (nothing was charged). */
function gatewayRefusal(p, err) {
  if (p !== 'brioi') return err.message;
  if (err.status === 401) return `Brioi не принял API-ключ — проверьте его в Настройках. Задача не создана (${err.message})`;
  if (err.status === 403) return `Brioi: не хватает денег на балансе или нет доступа к модели. Задача не создана (${err.message})`;
  if (err.status === 429) return `Brioi: слишком много запросов подряд. Задача не создана — нажмите «Повторить» через минуту (${err.message})`;
  return `Brioi: ${err.message}`;
}

/** Plain-language reason why the outcome of a create call is unknown. */
function reviewReason(err, p = '888') {
  const name = label(p);
  if (err?.network) {
    return /timeout|aborted/i.test(err.message)
      ? `${name} не ответил вовремя на создание задачи`
      : `Связь с ${name} прервалась при создании задачи (${err.message.replace(/^Network error:\s*/, '')})`;
  }
  if (err?.status >= 500) return `${name} вернул ошибку ${err.status}: ${err.message}`;
  return err?.message || `Неизвестный ответ ${name}`;
}

export function markReview(id, message, note = null) {
  db.prepare(`UPDATE jobs SET status = 'review', error = ?, review_note = COALESCE(?, review_note), updated_at = ? WHERE id = ?`).run(
    String(message).slice(0, 1000),
    note,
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

/**
 * A failed job's error in plain Russian (888API mostly answers in Chinese); the service's own words and
 * the request id stay for support. Jobs under review keep their text as it is: it says what to check.
 */
function publicError(row) {
  if (row.status === 'review') return { error: row.error || null };
  if (row.status !== 'failed' || !row.error) return { error: null };
  const e = explainError(row.error);
  return { error: e.text, errorOriginal: e.original || undefined, errorRequestId: e.requestId || undefined };
}

export function publicJob(row) {
  return {
    id: row.id,
    kind: row.kind || 'video',
    provider: row.provider || '888',
    model: row.model,
    group: (row.kind || 'video') === 'video' ? groupById(row.model) : undefined,
    prompt: row.prompt,
    params: JSON.parse(row.params || '{}'),
    status: row.status,
    progress: row.progress,
    costUzs: row.cost_uzs,
    refunded: Boolean(row.refunded),
    ...publicError(row),
    reviewNote: row.status === 'review' ? row.review_note || null : null,
    // Turned away by an overloaded 888API: sent once more by itself at this time.
    retryAt: row.status === 'queued' && !row.task_id && row.retry_at ? row.retry_at : null,
    // Waiting far too long: what the service says and a message for its support.
    stuck: stuckInfo(row, now(), config.personalMode),
    // Personal mode: what 888API really charged and returned, from its usage log.
    money: config.personalMode ? (row.provider === 'kie' ? publicKieMoney(row) : publicMoney(row)) : undefined,
    costCredits: config.personalMode && row.provider === 'kie' ? row.cost_credits : undefined,
    checkedAt: row.status === 'review' ? row.checked_at || null : null,
    taskId: row.task_id || null,
    // Channels that failed before the one shown: the video was sent on by itself.
    attempts: attemptsOf(row).map((a) => ({ model: a.model, error: explainError(a.error).text })),
    hasVideo: (row.kind || 'video') === 'video' && row.status === 'completed' && Boolean(row.local_file || row.remote_url),
    hasPoster: Boolean(row.poster),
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

const logCache = new Map(); // provider → { at, data }
async function tokenLog(p, maxAge, newerThan = 0) {
  const c = logCache.get(p);
  if (c?.data && now() - c.at < maxAge && c.at > newerThan) return c.data;
  const data = await gateway(p).getTokenLog();
  logCache.set(p, { at: now(), data });
  return data;
}

/** The model name the gateway's log uses (Brioi models are kept here as brioi/<name>). */
const remoteModel = (job) => (job.provider === 'brioi' ? String(job.model).replace(/^brioi\//, '') : job.model);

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
    if (logModel(r) !== remoteModel(job) || logTime(r) < from || logTime(r) > to) return false;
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
  const job = db.prepare('SELECT provider FROM jobs WHERE id = ?').get(jobId);
  let task;
  if (job?.provider === 'kie') {
    try {
      task = await kie.getTask(taskId);
    } catch (err) {
      // 422: no such task on this account.
      if (err instanceof kie.KieError && !err.network && [400, 404, 422].includes(err.code)) return false;
      task = null;
    }
    if (task !== null && !(task && typeof task === 'object' && (task.taskId || kie.normalizeState(task.state)))) return false;
  } else {
    try {
      task = await gateway(job?.provider).getVideo(taskId);
    } catch (err) {
      if (err instanceof api.ApiError && (err.status === 404 || err.status === 400)) return false;
      task = null; // query failed: the task may still exist (docs), let the poller find out
    }
    // A reply that is neither a task nor an error is not a task we can follow.
    if (task !== null && !(task && typeof task === 'object' && (task.id || normalizeStatus(task.status)))) return false;
  }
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
  const p = job.provider || '888';
  const name = label(p);
  // Left in review by an older version for a refusal that never creates a task.
  if (api.OVERLOAD_RE.test(job.error || '')) return failAndRefund(job.id, `${overloadedText(p)} (${job.error.replace(/^\S+ вернул ошибку \d+:\s*/, '')})`);
  if (DOWN_RE.test(job.error || '')) return failAndRefund(job.id, `${modelDownText(p)} (${job.error})`);
  const known = knownNumbers(job.id);
  const { records, exact } = recordsFor(job, logs, known);
  // While another video of this model is still being sent, its records may already
  // be in the log without our knowing them: matching by time waits for the next round.
  const inFlight = db
    .prepare(`SELECT COUNT(*) AS c FROM jobs WHERE kind = 'video' AND status = 'submitting' AND model = ? AND id != ?`)
    .get(job.model, job.id).c;
  if (!exact && inFlight) return;
  if (!records.length) {
    setReviewNote(job.id, `В журнале ${name} пока нет записи об этой задаче`);
    return;
  }
  const charged = records.some((r) => Number(r.type) === LOG_CHARGE);
  const refunded = records.some((r) => Number(r.type) === LOG_REFUND);
  const errors = records.filter((r) => Number(r.type) === LOG_ERROR);

  // Only take a task number from the log when no other job could own it.
  const ids = taskIdsIn(records).filter((t) => !known.taskIds.has(t));
  const rivals = reviewJobs.filter((j) => j.id !== job.id && j.model === job.model && Math.abs(j.created_at - job.created_at) < 1500);
  if (ids.length === 1 && (exact || !rivals.length)) {
    if (await attachTask(job.id, ids[0], `Номер задачи найден в журнале ${name}`)) return;
  }

  const text = logText(errors[0]);
  if (exact && !charged && (errors.length || refunded)) {
    // The call itself is in the log as an error and nothing was charged: no task exists.
    failAndRefund(job.id, DOWN_RE.test(text) ? `${modelDownText(p)} (${text})` : `${name}: ${text || 'задача не создана'}`);
    return;
  }
  // Matched by model and time: only errors, no charge for this model in the window,
  // and no other video of the model that could own them. A refusal before acceptance
  // ("no channel") settles it at once; any other error once a charge would have shown.
  const neighbours = db
    .prepare(`SELECT COUNT(*) AS c FROM jobs WHERE kind = 'video' AND model = ? AND id != ? AND ABS(created_at - ?) < 1500`)
    .get(job.model, job.id, job.created_at).c;
  if (!exact && !charged && errors.length && !neighbours && (DOWN_RE.test(text) || now() - job.created_at > 900)) {
    failAndRefund(job.id, DOWN_RE.test(text) ? `${modelDownText(p)} (${text})` : `${name}: ${text || 'задача не создана'}`);
    return;
  }
  if (charged && !refunded) {
    setReviewNote(job.id, `${name} списал деньги — видео, скорее всего, создаётся. Номер задачи есть в консоли ${name} → «Задачи»`);
  } else if (refunded) {
    setReviewNote(job.id, `${name} вернул деньги за эту задачу — видео не будет`);
  } else if (errors.length) {
    setReviewNote(job.id, `${name} записал ошибку: ${logText(errors[0]) || 'без описания'}`);
  } else {
    setReviewNote(job.id, `В журнале ${name} есть запись, но номера задачи в ней нет`);
  }
}

/**
 * Check video jobs in review against the usage log. `jobId` checks just that one
 * (on request); otherwise every recent job not checked in the last 2 minutes.
 */
export async function checkReview({ jobId = null } = {}) {
  for (const p of ['888', 'brioi']) {
    if (!providerOn(p)) continue;
    const reviewJobs = db
      .prepare(`SELECT * FROM jobs WHERE kind = 'video' AND provider = ? AND status = 'review' AND task_id IS NULL AND created_at > ?`)
      .all(p, now() - REVIEW_MAX_AGE);
    const due = jobId
      ? reviewJobs.filter((j) => j.id === jobId)
      : reviewJobs.filter((j) => !j.checked_at || j.checked_at < now() - 120);
    if (!due.length) continue;
    // A request from the page is already rate-limited; a job that went to review after
    // the last read needs a fresh log.
    const logs = await tokenLog(p, jobId ? 0 : 60, Math.max(...due.map((j) => j.updated_at)));
    for (const job of due) await checkOne(job, logs, reviewJobs);
  }
}

// ---------------------------------------------------------------- real charges from the usage log
//
// Personal mode: the app never holds money, 888API charges its own wallet. To show
// what really happened, match usage-log records to videos by request number or task
// number and keep the sums: type 2 charge, type 6 refund, type 5 error (no charge).
// The log only holds recent records, so values are kept once seen, never lowered.

let quotaUnit = { value: 500000, at: 0 }; // docs: currently 500000 points = 1 CNY
async function quotaPerUnit(p = '888') {
  if (p === 'brioi') return brioi.quotaPerUnit();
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

/** kie.ai: what the task really cost, from the task itself (creditsConsumed). */
function publicKieMoney(row) {
  if (!row.money_at) return null;
  return { credits: Math.round((row.money_credits || 0) * 100) / 100, at: row.money_at };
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

/** Store charges, errors and refunds of a gateway's log (888API or Brioi); link them to our jobs. */
function storeLedger(logs, unit, p = '888') {
  const ins = db.prepare(
    `INSERT OR IGNORE INTO ledger(key, at, type, model, quota, cny, request_id, task_id, content, seen_at, provider)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const t = now();
  const same = new Map(); // identical records of this reading without a request id
  for (const r of Array.isArray(logs) ? logs : []) {
    const type = Number(r?.type);
    if (![LOG_CHARGE, LOG_ERROR, LOG_REFUND].includes(type)) continue;
    const quota = Math.abs(Number(r.quota) || 0);
    const rec = {
      provider: p, type, quota, at: logTime(r) || 0, model: logModel(r).slice(0, 200), content: logText(r).slice(0, 1000),
      requestId: r.request_id ? String(r.request_id).slice(0, 200) : null, taskId: taskIdsIn([r])[0] || null,
    };
    let key = ledgerKey(rec);
    const nth = same.get(key) || 0;
    same.set(key, nth + 1);
    if (nth && !rec.requestId) key = ledgerKey(rec, nth);
    ins.run(key, rec.at || t, type, rec.model, quota, quota / unit, rec.requestId, rec.taskId, rec.content, t, p);
  }
  // Link records to jobs: by our request id first, then by the task number.
  const open = db.prepare(`SELECT id, request_id, task_id FROM ledger WHERE job_id IS NULL AND provider = ? AND at > ?`).all(p, t - 14 * 86400);
  const byReq = db.prepare('SELECT id FROM jobs WHERE provider = ?2 AND (request_id = ?1 OR prev_request_id = ?1)');
  const byTask = db.prepare('SELECT id FROM jobs WHERE provider = ? AND task_id = ?');
  const link = db.prepare('UPDATE ledger SET job_id = ? WHERE id = ?');
  for (const l of open) {
    const job = (l.request_id && byReq.get(l.request_id, p)) || (l.task_id && byTask.get(p, l.task_id));
    if (job) link.run(job.id, l.id);
  }
}

const ledgerAt = {};
const LEDGER_EVERY = 300; // read the log for the ledger at least every 5 minutes

/** Read new usage-log records of every gateway with a key (888API, Brioi). */
export async function syncMoney({ force = false, jobId = null } = {}) {
  if (!config.personalMode) return;
  for (const p of ['888', 'brioi']) {
    if (!providerOn(p)) continue;
    try {
      await syncMoneyOf(p, { force, jobId });
    } catch (err) {
      if (p === '888' || jobId) throw err;
      console.warn('[money]', label(p), err.message);
    }
  }
}

async function syncMoneyOf(p, { force, jobId }) {
  // Finished generations (the log is read again right after one ends); give up
  // looking 6 hours after the end, records may never come for some.
  const rows = jobId
    ? db.prepare(`SELECT * FROM jobs WHERE id = ? AND provider = ?`).all(jobId, p)
    : db
        .prepare(
          `SELECT * FROM jobs WHERE kind IN ('video','image','audio') AND provider = ? AND status IN ('completed','failed') AND completed_at > ?
             AND (task_id IS NOT NULL OR request_id IS NOT NULL)`,
        )
        .all(p, now() - 6 * 3600)
        .filter((r) => !moneySettled(r));
  if (jobId && !rows.length) return;
  if (!rows.length && !force && now() - (ledgerAt[p] || 0) < LEDGER_EVERY) return;
  const logs = await tokenLog(p, force ? 0 : 120, Math.max(0, ...rows.map((r) => r.completed_at || 0)));
  ledgerAt[p] = now();
  storeLedger(logs, await quotaPerUnit(p), p);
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
  if (job.provider === 'kie') return pollKie(job);
  if (job.provider === 'brioi' && job.kind === 'image') return pollBrioiImage(job);
  if (job.kind === 'audio') return pollAudio(job);
  let task;
  try {
    task = await gateway(job.provider).getVideo(job.task_id);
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
    const url = job.provider === 'brioi'
      ? brioi.videoUrl(task, job.task_id)
      : task.url || task.video_url || task.data?.url || `/v1/videos/${encodeURIComponent(job.task_id)}/content`;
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
    if (await failover(job.id, msg)) return;
    failAndRefund(job.id, msg);
  } else {
    // Slow down polling for long-running tasks.
    const age = now() - job.created_at;
    const interval = age < 600 ? 8 : age < 3600 ? 20 : 60;
    db.prepare(
      'UPDATE jobs SET status = ?, progress = ?, service_note = ?, poll_errors = 0, next_poll_at = ?, updated_at = ? WHERE id = ?',
    ).run(status || job.status, progress, serviceNote(task), now() + interval, now(), job.id);
  }
}

function backoff(job) {
  // A failed query never means a failed task (docs). Back off and keep going.
  const delay = Math.min(300, 10 * 2 ** Math.min(job.poll_errors, 5));
  db.prepare('UPDATE jobs SET poll_errors = poll_errors + 1, next_poll_at = ?, updated_at = ? WHERE id = ?').run(now() + delay, now(), job.id);
}

/** One kie.ai task: video or picture. */
async function pollKie(job) {
  let task;
  try {
    task = await kie.getTask(job.task_id);
  } catch {
    return backoff(job);
  }
  if (!task) return backoff(job);
  // What kie.ai really charged for it (kept once seen).
  const credits = Number(task.creditsConsumed);
  if (Number.isFinite(credits) && credits >= 0 && (task.creditsConsumed != null)) {
    db.prepare('UPDATE jobs SET money_credits = ?, money_at = ? WHERE id = ?').run(Math.max(credits, job.money_credits || 0), now(), job.id);
  }
  const status = kie.normalizeState(task.state);
  if (status === 'completed' && job.kind === 'text') return finishTranscript(job, kie.resultObject(task));
  if (status === 'completed') {
    const url = kie.resultUrls(task)[0];
    if (!url) {
      markReview(job.id, 'kie.ai сообщил, что задача готова, но не прислал ссылку на результат', KIE_REVIEW_NOTE);
      return;
    }
    if (job.kind === 'image') return finishImage(job, url);
    if (job.kind === 'audio') return finishAudio(job, url);
    db.prepare(
      `UPDATE jobs SET status = 'completed', progress = 100, remote_url = ?, poll_errors = 0, updated_at = ?, completed_at = ? WHERE id = ?`,
    ).run(url, now(), now(), job.id);
    invalidateRatings();
    if (config.storeVideos) {
      storeVideo(job.id)
        .catch((e) => console.warn('[store]', job.id, e.message))
        .finally(() => notifyJob(job.id));
    } else notifyJob(job.id);
    refreshWallet('kie');
  } else if (status === 'failed') {
    failAndRefund(job.id, `kie.ai: ${task.failMsg || 'генерация не удалась'}${task.failCode ? ` (код ${task.failCode})` : ''}`);
  } else {
    const age = now() - job.created_at;
    const interval = job.kind !== 'video' ? 5 : age < 600 ? 8 : age < 3600 ? 20 : 60;
    const progress = Math.max(0, Math.min(99, Math.round(Number(task.progress) || 0)));
    db.prepare('UPDATE jobs SET status = ?, progress = ?, poll_errors = 0, next_poll_at = ?, updated_at = ? WHERE id = ?').run(
      status || job.status,
      Math.max(progress, job.progress || 0),
      now() + interval,
      now(),
      job.id,
    );
  }
}

/** One Brioi picture task (async images API). */
async function pollBrioiImage(job) {
  let task;
  const edit = Boolean(JSON.parse(job.params || '{}').edit);
  try {
    task = await brioi.getImage(job.task_id, { edit });
  } catch {
    return backoff(job);
  }
  const status = brioi.imageState(task?.status);
  if (status === 'completed') {
    const url = (task.images || []).map((i) => i?.url).find(Boolean);
    if (!url) return markReview(job.id, 'Brioi сообщил, что картинка готова, но не прислал ссылку');
    return finishImage(job, url);
  }
  if (status === 'failed') return failAndRefund(job.id, `Brioi: ${String(task.fail_reason || 'картинка не получилась').slice(0, 500)}`);
  const progress = Math.max(0, Math.min(99, parseInt(task?.progress, 10) || 0));
  db.prepare('UPDATE jobs SET status = ?, progress = ?, poll_errors = 0, next_poll_at = ?, updated_at = ? WHERE id = ?').run(
    status,
    Math.max(progress, job.progress || 0),
    now() + 5,
    now(),
    job.id,
  );
}

const finishing = new Set();

/** One 888API voice task (SeedAudio). */
async function pollAudio(job) {
  let task;
  try {
    task = await api.getAudio(job.task_id);
  } catch {
    return backoff(job);
  }
  const status = normalizeStatus(task?.status);
  if (status === 'completed') {
    const url = task.result_url || task.url || `/v1/tasks/${encodeURIComponent(job.task_id)}/artifacts/output/content`;
    return finishAudio(job, url);
  }
  if (status === 'failed') {
    const msg = task.error?.message || (typeof task.error === 'string' ? task.error : '') || task.message || 'Озвучка не получилась';
    return failAndRefund(job.id, msg);
  }
  const progress = Math.max(0, Math.min(99, Math.round(Number(task?.progress) || 0)));
  db.prepare('UPDATE jobs SET status = ?, progress = ?, poll_errors = 0, next_poll_at = ?, updated_at = ? WHERE id = ?').run(
    status || job.status,
    Math.max(progress, job.progress || 0),
    now() + 5,
    now(),
    job.id,
  );
}

/** A finished voice: keep the audio in the media library (888API keeps it 7 days). */
/** Speech-to-text: every word with its time goes into the job; the page makes captions of them. */
async function finishTranscript(job, result) {
  if (finishing.has(job.id)) return;
  finishing.add(job.id);
  try {
    if (!result?.url) throw new Error('нет файла с текстом');
    const file = await (await openRemote('kie', result.url)).json();
    const words = (Array.isArray(file.words) ? file.words : [])
      .map((w) => [String(w.word ?? '').trim().slice(0, 80), Number(w.start), Number(w.end)])
      .filter(([w, a, b]) => w && Number.isFinite(a) && Number.isFinite(b)).slice(0, 5000);
    if (!words.length && String(file.text || '').trim()) throw new Error('в ответе нет времени слов');
    const params = { ...JSON.parse(job.params || '{}'), words, ...(file.truncated ? { truncated: true } : {}) };
    db.prepare(`UPDATE jobs SET status = 'completed', progress = 100, params = ?, poll_errors = 0, updated_at = ?, completed_at = ? WHERE id = ?`).run(JSON.stringify(params), now(), now(), job.id);
    refreshWallet('kie');
  } catch (err) {
    // A dropped connection: the file stays there for days, ask again.
    if (err?.network || err?.status >= 500) return backoff(job);
    failAndRefund(job.id, `kie.ai распознал речь, но прочитать ответ не удалось: ${String(err.message).slice(0, 200)}`);
  } finally {
    finishing.delete(job.id);
  }
}

async function finishAudio(job, url) {
  if (finishing.has(job.id)) return;
  finishing.add(job.id);
  try {
    let buffer;
    let mime;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await openRemote(job.provider, url);
        buffer = Buffer.from(await res.arrayBuffer());
        mime = (res.headers.get('content-type') || '').split(';')[0].trim();
        break;
      } catch (err) {
        if (attempt >= 2) throw err;
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
    const type = sniffAudio(buffer) || (mime?.startsWith('audio/') ? mime : null);
    if (!type) throw new Error('Получен файл, который не похож на аудио');
    const asset = saveAsset(job.user_id, buffer, type, { name: job.prompt.slice(0, 80), jobId: job.id, kind: 'audio' });
    db.prepare(
      `UPDATE jobs SET status = 'completed', progress = 100, asset_id = ?, remote_url = ?, error = NULL, poll_errors = 0, updated_at = ?, completed_at = ? WHERE id = ?`,
    ).run(asset.id, url, now(), now(), job.id);
    refreshWallet(job.provider);
  } catch (err) {
    db.prepare(`UPDATE jobs SET status = 'review', remote_url = ?, error = ?, updated_at = ? WHERE id = ?`).run(
      url,
      `Аудио готово, но не сохранилось: ${String(err.message).slice(0, 300)}. Нажмите «Проверить» — ${job.provider === 'kie' ? 'kie.ai хранит файл недолго' : '888API хранит его 7 дней'}`,
      now(),
      job.id,
    );
  } finally {
    finishing.delete(job.id);
  }
}

/** «Проверить» on a voice task: ask 888API again (and download the audio if it is ready). */
export async function recheckAudio(row) {
  if (row.kind !== 'audio' || !row.task_id || !['review', 'in_progress', 'queued'].includes(row.status)) return;
  return row.provider === 'kie' ? pollKie(row) : pollAudio(row);
}

/** A kie.ai or Brioi picture is ready: keep it in the media library. */
async function finishImage(job, url) {
  if (finishing.has(job.id)) return;
  finishing.add(job.id);
  try {
    let buffer;
    let mime;
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await openRemote(job.provider, url);
        buffer = Buffer.from(await res.arrayBuffer());
        mime = (res.headers.get('content-type') || '').split(';')[0].trim();
        break;
      } catch (err) {
        if (attempt >= 2) throw err;
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      }
    }
    const type = sniffImage(buffer) || (mime?.startsWith('image/') ? mime : null);
    if (!type) throw new Error('Получен файл, который не похож на изображение');
    const asset = saveAsset(job.user_id, buffer, type, { name: job.prompt.slice(0, 80), jobId: job.id, kind: 'image' });
    db.prepare(
      `UPDATE jobs SET status = 'completed', progress = 100, asset_id = ?, remote_url = ?, poll_errors = 0, updated_at = ?, completed_at = ? WHERE id = ?`,
    ).run(asset.id, url, now(), now(), job.id);
    refreshWallet(job.provider);
  } catch (err) {
    // Made and paid, but not saved here: keep the cost, tell the owner (the provider keeps the file a while).
    db.prepare(`UPDATE jobs SET status = 'review', remote_url = ?, error = ?, updated_at = ? WHERE id = ?`).run(
      url,
      `Картинка создана, но не сохранилась: ${String(err.message).slice(0, 300)}`,
      now(),
      job.id,
    );
  } finally {
    finishing.delete(job.id);
  }
}

let polling = false;
export async function pollTick() {
  if (polling || !['888', 'kie', 'brioi'].some(providerOn)) return;
  polling = true;
  try {
    // Videos, and the pictures of kie.ai and Brioi (they are tasks too).
    const due = db
      .prepare(
        `SELECT * FROM jobs WHERE (kind = 'video' OR (kind = 'image' AND provider IN ('kie','brioi')) OR (kind = 'audio' AND provider IN ('888','kie')) OR (kind = 'text' AND provider = 'kie'))
           AND status IN ('queued','in_progress')
           AND task_id IS NOT NULL AND next_poll_at <= ? ORDER BY next_poll_at LIMIT 20`,
      )
      .all(now())
      .filter((j) => providerOn(j.provider));
    await Promise.all(due.map(pollOne));
    if (providerOn('888') || providerOn('brioi')) {
      await resendDue().catch((e) => console.warn('[resend]', e.message));
      await checkReview().catch((e) => console.warn('[review]', e.message));
      await syncMoney().catch((e) => console.warn('[money]', e.message));
    }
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
    const res = await openRemote(job.provider, job.remote_url);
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
