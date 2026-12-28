// Picture generation for the canvas (sync 888API call run in the background) and
// AI prompt help. Both are recorded in `jobs` so they show up in spending reports.
import crypto from 'node:crypto';
import { config } from './config.js';
import { db, tx, now, applyBalance } from './db.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import {
  findImageModel, imagePriceUzs, imageCost, currentRate, rateFor, getWallet, getKieWallet, getBrioiWallet, textModel, textCostCny,
} from './pricing.js';
import { UserError, checkSpend, failAndRefund, getJob, kieRefusal } from './jobs.js';
import { resolveRef, readRef, saveAsset, sniffImage, referenceUrl } from './media.js';
import { openRemote } from './providers.js';

/** Validate canvas input against the model and build the request. */
export function buildImageRequest(user, input) {
  const model = findImageModel(String(input.model || ''));
  if (!model) throw new UserError('MODEL_UNAVAILABLE', 'Модель недоступна');
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Опишите, что должно быть на картинке');
  const promptMax = model.promptMax || 5000;
  if (prompt.length > promptMax) throw new UserError('PROMPT_TOO_LONG', `Описание слишком длинное (макс. ${promptMax} символов)`);
  const ratio = String(input.ratio || model.ratios[0]);
  if (!model.sizes[ratio]) throw new UserError('BAD_RATIO', 'Недопустимое соотношение сторон');
  const tiers = model.sizes[ratio];
  const resolution = String(input.resolution || '').toUpperCase();
  const res = tiers[resolution] ? resolution : tiers[model.defaultResolution] ? model.defaultResolution : Object.keys(tiers)[0];
  const refs = Array.isArray(input.images) ? input.images.slice(0, 64) : [];
  if (refs.length > model.maxImages) throw new UserError('TOO_MANY_REFS', `Не больше ${model.maxImages} референсов для этой модели`);
  const resolved = refs.map((r) => resolveRef(user, r));
  if (resolved.some((r) => r.kind !== 'image')) throw new UserError('BAD_REFS', 'В картинку можно подключать только изображения');
  const big = model.refMaxBytes && resolved.find((r) => r.type === 'asset' && r.row.size > model.refMaxBytes);
  if (big) throw new UserError('REF_TOO_BIG', `Картинка-референс больше ${Math.floor(model.refMaxBytes / 1048576)} МБ — эта модель такую не примет`);
  const fields = { model: model.id, prompt, n: 1, size: tiers[res], response_format: 'url' };
  if (model.geminiFields) Object.assign(fields, { aspect_ratio: ratio, image_size: res, quality: res });
  // Seedream 5.x / Image 2.x: size is the ratio, the tier goes in `resolution` (Midjourney has none).
  if (model.ratioSize && res !== 'auto') fields.resolution = res;
  // A transparent background where the model can make one (seedream-5.5-pixel, Nano Banana 3).
  const transparent = Boolean(input.transparent) && Boolean(model.transparent);
  if (transparent && model.provider === '888') fields.background = 'transparent';
  const params = { ratio, resolution: res, size: tiers[res], images: refs };
  if (transparent) params.transparent = true;
  return { model, fields, resolved, params };
}

export function quoteImage(user, input) {
  const { model, params } = buildImageRequest(user, input);
  const cost = imageCost(model, params.resolution, { ratio: params.ratio, refs: params.images.length });
  return {
    model: model.id,
    provider: model.provider,
    priceUzs: imagePriceUzs(model, undefined, params.resolution, { ratio: params.ratio, refs: params.images.length }),
    costCny: config.personalMode && model.provider !== 'kie' ? Math.round(cost * 10000) / 10000 : undefined,
    costCredits: config.personalMode && model.provider === 'kie' ? cost : undefined,
  };
}

export async function createImageJob(user, input) {
  const { model, fields, resolved, params } = buildImageRequest(user, input);
  if (model.provider === 'kie') return createKieImageJob(user, input, { model, fields, resolved, params });
  if (model.provider === 'brioi') return createBrioiImageJob(user, input, { model, fields, resolved, params });
  const rate = currentRate();
  const opts = { ratio: params.ratio, refs: params.images.length };
  const price = imagePriceUzs(model, rate, params.resolution, opts);
  const cny = imageCost(model, params.resolution, opts);
  await checkSpend(cny, price, input.confirmOverBudget);
  const files = resolved.map(readRef);
  const id = crypto.randomUUID();
  const t = now();
  tx(() => {
    db.prepare(
      `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, created_at, updated_at)
       VALUES(?, ?, 'image', ?, ?, ?, 'in_progress', ?, ?, ?, ?, ?)`,
    ).run(id, user.id, model.id, fields.prompt, JSON.stringify(params), price, cny, rate, t, t);
    if (config.personalMode) return;
    try {
      applyBalance(user.id, -price, 'charge', { jobId: id, note: model.id, requireFunds: true });
    } catch (err) {
      if (err.code === 'INSUFFICIENT_FUNDS') throw new UserError('INSUFFICIENT_FUNDS', 'Недостаточно средств на балансе', 402);
      throw err;
    }
  });
  // The call can take minutes (4K): answer now, the canvas polls the job.
  run(id, user.id, fields, files).catch((err) => console.error('[image]', id, err));
  return getJob(id);
}

async function run(id, userId, fields, files) {
  let res;
  try {
    const r = files.length ? await api.editImage(fields, files) : await api.generateImage(fields);
    res = r.data;
    if (r.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(r.requestId).slice(0, 200), id);
  } catch (err) {
    if (err?.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(err.requestId).slice(0, 200), id);
    if (api.isRejected(err)) {
      // Rejected before generation: nothing charged.
      failAndRefund(
        id,
        api.isOverloaded(err) ? `888API сейчас перегружен и картинку не принял, денег не взял. Попробуйте через минуту-две (${err.message})`
          : api.isModelUnavailable(err) ? `Модель сейчас недоступна в 888API — выберите другую (${err.message})`
            : err.message,
      );
    } else {
      // Timeout / 5xx: the picture may have been made and paid (docs) — never resubmit.
      markReview(id, err.message);
    }
    return;
  } finally {
    if (config.personalMode) getWallet(true).catch(() => {});
  }
  const item = res?.data?.[0] || {};
  try {
    let buffer;
    let mime;
    if (item.b64_json) {
      buffer = Buffer.from(String(item.b64_json).replace(/^data:[^,]+,/, ''), 'base64');
    } else if (item.url) {
      // Docs: download soon (signed link may expire); retry the GET only, up to 3 times.
      for (let attempt = 0; ; attempt++) {
        try {
          ({ buffer, mime } = await api.fetchResult(item.url));
          break;
        } catch (err) {
          if (attempt >= 2) throw err;
          await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        }
      }
    } else {
      throw new Error('Ответ без картинки');
    }
    const type = sniffImage(buffer) || (mime?.startsWith('image/') ? mime : null);
    if (!type) throw new Error('Получен файл, который не похож на изображение');
    const asset = saveAsset(userId, buffer, type, { name: fields.prompt.slice(0, 80), jobId: id, kind: 'image' });
    db.prepare(
      `UPDATE jobs SET status = 'completed', progress = 100, asset_id = ?, remote_url = ?, updated_at = ?, completed_at = ? WHERE id = ?`,
    ).run(asset.id, item.url || null, now(), now(), id);
  } catch (err) {
    // Generated and billed, but we could not save it: keep the cost, tell the owner.
    db.prepare(`UPDATE jobs SET status = 'review', remote_url = ?, error = ?, updated_at = ? WHERE id = ?`).run(
      item.url || null,
      `Картинка создана, но не сохранилась: ${String(err.message).slice(0, 300)}`,
      now(),
      id,
    );
  }
}

/**
 * kie.ai pictures are tasks: create it here, the poller follows it and saves the picture
 * into the media library when it is ready (jobs.pollKie).
 */
async function createKieImageJob(user, input, { model, fields, resolved, params }) {
  const rate = rateFor(model);
  const opts = { refs: params.images.length };
  const price = imagePriceUzs(model, rate, params.resolution, opts);
  const credits = imageCost(model, params.resolution, opts);
  await checkSpend(credits, price, input.confirmOverBudget, 'kie');
  // Reference pictures need a public link: kie.ai's own upload (lives 24 h).
  const images = await Promise.all(resolved.map((r) => referenceUrl(r, 'kie')));
  const id = crypto.randomUUID();
  const t = now();
  tx(() => {
    db.prepare(
      `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, cost_credits, created_at, updated_at)
       VALUES(?, ?, 'image', ?, ?, ?, 'submitting', ?, 0, ?, 'kie', ?, ?, ?)`,
    ).run(id, user.id, model.id, fields.prompt, JSON.stringify(params), price, rate, credits, t, t);
    if (config.personalMode) return;
    try {
      applyBalance(user.id, -price, 'charge', { jobId: id, note: model.id, requireFunds: true });
    } catch (err) {
      if (err.code === 'INSUFFICIENT_FUNDS') throw new UserError('INSUFFICIENT_FUNDS', 'Недостаточно средств на балансе', 402);
      throw err;
    }
  });
  try {
    const taskId = await kie.createTask(model.kieModelFor?.({ images }) || model.kieModel, model.build({ prompt: fields.prompt, ratio: params.ratio, resolution: params.resolution, images, transparent: params.transparent }));
    db.prepare(`UPDATE jobs SET task_id = ?, status = 'in_progress', next_poll_at = ?, updated_at = ? WHERE id = ?`).run(taskId, now() + 3, now(), id);
  } catch (err) {
    if (kie.isRejected(err)) failAndRefund(id, kieRefusal(err));
    else markReview(id, `kie.ai не подтвердил создание картинки: ${err.message}`);
  } finally {
    if (config.personalMode) getKieWallet(true).catch(() => {});
  }
  return getJob(id);
}

/**
 * Brioi pictures are async tasks too: create it here, the poller follows it
 * (jobs.pollBrioiImage). GPT Image with reference pictures goes to the edits endpoint.
 */
async function createBrioiImageJob(user, input, { model, fields, resolved, params }) {
  const rate = rateFor(model);
  const opts = { ratio: params.ratio, refs: params.images.length };
  const price = imagePriceUzs(model, rate, params.resolution, opts);
  const cny = imageCost(model, params.resolution, opts);
  await checkSpend(cny, price, input.confirmOverBudget, 'brioi');
  // Nano Banana 2.1 / 3 (sync Gemini call) need the type of each reference; 8K takes them inline only.
  const inline = model.sync && params.resolution === '8K';
  const images = inline ? [] : await Promise.all(resolved.map((r) => referenceUrl(r, 'brioi')));
  const refs = model.sync
    ? resolved.map((r, i) => {
      const f = readRef(r);
      return inline ? { mime: f.mime, data: f.buffer.toString('base64') } : { mime: f.mime, url: images[i] };
    })
    : [];
  const edit = Boolean(model.edit && images.length);
  const id = crypto.randomUUID();
  const t = now();
  tx(() => {
    db.prepare(
      `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, created_at, updated_at)
       VALUES(?, ?, 'image', ?, ?, ?, 'submitting', ?, ?, ?, 'brioi', ?, ?)`,
    ).run(id, user.id, model.id, fields.prompt, JSON.stringify({ ...params, edit }), price, cny, rate, t, t);
    if (config.personalMode) return;
    try {
      applyBalance(user.id, -price, 'charge', { jobId: id, note: model.id, requireFunds: true });
    } catch (err) {
      if (err.code === 'INSUFFICIENT_FUNDS') throw new UserError('INSUFFICIENT_FUNDS', 'Недостаточно средств на балансе', 402);
      throw err;
    }
  });
  if (model.sync) {
    // Takes up to minutes (8K): answer now, the canvas polls the job.
    runBrioiSync(id, user.id, model, fields.prompt, model.build({ prompt: fields.prompt, ratio: params.ratio, resolution: params.resolution, refs }))
      .catch((err) => console.error('[image]', id, err));
    return getJob(id);
  }
  try {
    const body = { model: model.remote, ...model.build({ prompt: fields.prompt, ratio: params.ratio, resolution: params.resolution, size: params.size, images }) };
    const { taskId, requestId } = await brioi.createImage(body, { edit });
    db.prepare(`UPDATE jobs SET task_id = ?, request_id = ?, status = 'in_progress', next_poll_at = ?, updated_at = ? WHERE id = ?`).run(
      taskId,
      requestId ? String(requestId).slice(0, 200) : null,
      now() + 3,
      now(),
      id,
    );
  } catch (err) {
    if (err?.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(err.requestId).slice(0, 200), id);
    if (api.isRejected(err)) {
      failAndRefund(
        id,
        err.status === 403 ? `Brioi: не хватает денег на балансе или нет доступа к модели (${err.message})`
          : err.status === 401 ? `Brioi не принял API-ключ — проверьте его в Настройках (${err.message})`
            : `Brioi: ${err.message}`,
      );
    } else markReview(id, `Brioi не подтвердил создание картинки: ${err.message}`);
  } finally {
    if (config.personalMode) getBrioiWallet(true).catch(() => {});
  }
  return getJob(id);
}

/** Nano Banana 2.1 / 3 on Brioi: one synchronous call, then keep the picture (base64 or a link). */
async function runBrioiSync(id, userId, model, prompt, payload) {
  db.prepare(`UPDATE jobs SET status = 'in_progress', updated_at = ? WHERE id = ?`).run(now(), id);
  let r;
  try {
    r = await brioi.generateContent(model.remote, payload);
    if (r.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(r.requestId).slice(0, 200), id);
  } catch (err) {
    if (err?.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(err.requestId).slice(0, 200), id);
    if (api.isRejected(err)) {
      failAndRefund(
        id,
        err.status === 403 ? `Brioi: не хватает денег на балансе или нет доступа к модели (${err.message})`
          : err.status === 401 ? `Brioi не принял API-ключ — проверьте его в Настройках (${err.message})`
            : `Brioi: ${err.message}`,
      );
    } else markReview(id, `Brioi не подтвердил создание картинки: ${err.message}`); // may be made and paid: never resend
    return;
  } finally {
    if (config.personalMode) getBrioiWallet(true).catch(() => {});
  }
  const pic = r.picture;
  if (!pic) {
    // A blocked prompt comes back as an answer without a picture.
    failAndRefund(id, `Brioi не вернул картинку${brioi.geminiNoPictureReason(r.data) ? `: ${brioi.geminiNoPictureReason(r.data)}` : ''}`);
    return;
  }
  try {
    let { buffer, mime } = pic;
    if (!buffer) {
      for (let attempt = 0; ; attempt++) {
        try {
          const res = await openRemote('brioi', pic.url);
          buffer = Buffer.from(await res.arrayBuffer());
          mime = (res.headers.get('content-type') || '').split(';')[0].trim();
          break;
        } catch (err) {
          if (attempt >= 2) throw err;
          await new Promise((ok) => setTimeout(ok, 2000 * (attempt + 1)));
        }
      }
    }
    const type = sniffImage(buffer) || (mime?.startsWith('image/') ? mime : null);
    if (!type) throw new Error('Получен файл, который не похож на изображение');
    const asset = saveAsset(userId, buffer, type, { name: prompt.slice(0, 80), jobId: id, kind: 'image' });
    db.prepare(
      `UPDATE jobs SET status = 'completed', progress = 100, asset_id = ?, remote_url = ?, updated_at = ?, completed_at = ? WHERE id = ?`,
    ).run(asset.id, pic.url || null, now(), now(), id);
  } catch (err) {
    db.prepare(`UPDATE jobs SET status = 'review', remote_url = ?, error = ?, updated_at = ? WHERE id = ?`).run(
      pic.url || null,
      `Картинка создана, но не сохранилась: ${String(err.message).slice(0, 300)}`,
      now(),
      id,
    );
  }
}

/** A billed picture that did not save the first time: download it again (button «Проверить»). */
export async function retrySave(row) {
  if (row.kind !== 'image' || row.status !== 'review' || !row.remote_url || row.asset_id) return false;
  const res = await openRemote(row.provider || '888', row.remote_url);
  const buffer = Buffer.from(await res.arrayBuffer());
  const mime = (res.headers.get('content-type') || '').split(';')[0].trim();
  const type = sniffImage(buffer) || (mime.startsWith('image/') ? mime : null);
  if (!type) throw new Error('Получен файл, который не похож на изображение');
  const asset = saveAsset(row.user_id, buffer, type, { name: String(row.prompt || '').slice(0, 80), jobId: row.id, kind: 'image' });
  db.prepare(
    `UPDATE jobs SET status = 'completed', progress = 100, asset_id = ?, error = NULL, updated_at = ?, completed_at = ? WHERE id = ?`,
  ).run(asset.id, now(), now(), row.id);
  return true;
}

function markReview(id, message) {
  db.prepare(`UPDATE jobs SET status = 'review', error = ?, updated_at = ? WHERE id = ?`).run(String(message).slice(0, 1000), now(), id);
}

/** Restarted while a picture was being generated: whether it was charged is unknown. */
export function recoverInterrupted() {
  db.prepare(
    `UPDATE jobs SET status = 'review', error = 'Сервер перезапущен во время генерации картинки', updated_at = ?
     WHERE kind = 'image' AND status IN ('submitting','queued','in_progress')
       AND NOT (provider IN ('kie','brioi') AND task_id IS NOT NULL)`, // kie.ai and Brioi pictures are tasks: the poller picks them up again
  ).run(now());
}

// ---------------------------------------------------------------- prompt help

const SYSTEM = {
  video:
    'You are a prompt engineer for AI video generation models (Seedance, Wan, MiniMax, Sora). ' +
    'Rewrite the user idea (any language: Russian, Uzbek, English) into one vivid, concrete English prompt: subject, action, setting, ' +
    'camera movement and framing, lighting, mood, style. Keep every reference tag such as @image1, @video2, @audio1 exactly as written. ' +
    'Do not invent text overlays. Answer with the prompt only, no quotes, no explanations, at most 120 words.',
  image:
    'You are a prompt engineer for AI image generation models (GPT Image, Gemini, Seedream). ' +
    'Rewrite the user idea (any language: Russian, Uzbek, English) into one detailed English prompt: subject, composition, setting, ' +
    'lighting, colors, lens or art style, quality cues. Keep reference tags such as @image1 exactly as written. ' +
    'If the user asks for text in the picture, keep that text verbatim in quotes. Answer with the prompt only, at most 100 words.',
  translate:
    'Translate the user text into natural English suitable as a prompt for AI image and video models. ' +
    'Keep reference tags such as @image1 exactly as written. Answer with the translation only.',
};

export async function enhancePrompt(user, input) {
  const text = String(input.text || '').trim();
  if (!text) throw new UserError('PROMPT_REQUIRED', 'Сначала напишите идею');
  if (text.length > 4000) throw new UserError('PROMPT_TOO_LONG', 'Текст слишком длинный');
  const mode = SYSTEM[input.mode] ? input.mode : 'video';
  const model = textModel();
  if (!model) throw new UserError('NO_TEXT_MODEL', 'Для вашего ключа 888API нет текстовой модели (нужна группа с Gemini 4)', 503);
  const { data: res, requestId } = await api.chatCompletion({
    model: model.id,
    messages: [
      { role: 'system', content: SYSTEM[mode] },
      { role: 'user', content: text },
    ],
    max_tokens: 600,
    temperature: mode === 'translate' ? 0.2 : 0.8,
  });
  const out = String(res?.choices?.[0]?.message?.content || '').trim().replace(/^["«]|["»]$/g, '');
  if (!out) throw new UserError('EMPTY_ANSWER', 'Модель вернула пустой ответ, попробуйте ещё раз', 502);
  // Token cost is tiny, but the owner should see every yuan in «Расходы».
  const cny = textCostCny(model, res?.usage);
  const rate = currentRate();
  const t = now();
  db.prepare(
    `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, progress, created_at, updated_at, completed_at, request_id)
     VALUES(?, ?, 'text', ?, ?, ?, 'completed', ?, ?, ?, 100, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    user.id,
    model.id,
    text.slice(0, 500),
    JSON.stringify({ mode, usage: res?.usage || null }),
    config.personalMode ? Math.round(cny * rate) : 0, // resold service: prompt help is free for clients
    cny,
    rate,
    t,
    t,
    t,
    requestId ? String(requestId).slice(0, 200) : null,
  );
  return { text: out, model: model.id, costCny: config.personalMode ? Math.round(cny * 10000) / 10000 : undefined };
}
