// Picture generation for the canvas (sync 888API call run in the background) and
// AI prompt help. Both are recorded in `jobs` so they show up in spending reports.
import crypto from 'node:crypto';
import { config } from './config.js';
import { db, tx, now, applyBalance } from './db.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import {
  findModel, findImageModel, imagePriceUzs, imageCost, currentRate, rateFor, getWallet, getKieWallet, getBrioiWallet,
} from './pricing.js';
import { UserError, checkSpend, failAndRefund, getJob, kieRefusal } from './jobs.js';
import { resolveRef, readRef, saveAsset, sniffImage, referenceUrl } from './media.js';
import { openRemote } from './providers.js';
import * as textAi from './textAi.js';
import { systemPrompt, checkAnswer, correction, tidy } from './promptGuide.js';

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

const MAX_PICTURES = 8;
const PICTURE_RE = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;

/** What the page tells about the request the prompt is for: the model, the length, the references. */
function enhanceContext(input) {
  const mode = ['image', 'translate'].includes(input.mode) ? input.mode : 'video';
  const id = String(input.model || '');
  const model = (id && (mode === 'image' ? findImageModel(id) : findModel(id))) || null;
  const count = (k) => Math.min(50, Math.max(0, Math.floor(Number(input.counts?.[k]) || 0)));
  return {
    mode,
    model,
    seconds: mode === 'video' && Number(input.seconds) > 0 ? Math.min(600, Number(input.seconds)) : 0,
    ratio: /^(\d+:\d+|auto|adaptive)$/.test(input.ratio) ? input.ratio : '',
    frames: Boolean(input.frames),
    counts: { image: count('image'), video: count('video'), audio: count('audio') },
    roles: input.roles && typeof input.roles === 'object' ? input.roles : {},
    promptMax: model ? model.promptMax || 5000 : 0,
  };
}

/** Small copies of the references, each after its tag, for the text model to look at. */
function pictureParts(list, ctx) {
  if (!Array.isArray(list) || ctx.mode === 'translate') return [];
  const parts = [];
  for (const p of list.slice(0, MAX_PICTURES)) {
    const data = String(p?.data || '');
    const m = /^@(image|video)(\d{1,2})$/.exec(String(p?.tag || ''));
    if (!m || Number(m[2]) < 1 || Number(m[2]) > ctx.counts[m[1]] || data.length > 600000 || !PICTURE_RE.test(data)) continue;
    const name = ctx.frames && m[1] === 'image' ? (m[2] === '1' ? 'First frame' : 'Last frame') : p.tag;
    parts.push(
      { type: 'text', text: m[1] === 'video' ? `${name} (moments of the video, left to right):` : `${name}:` },
      { type: 'image_url', image_url: { url: data } },
    );
  }
  return parts;
}

export async function enhancePrompt(user, input) {
  const text = String(input.text || '').trim();
  if (!text) throw new UserError('PROMPT_REQUIRED', 'Сначала напишите идею');
  if (text.length > 5000) throw new UserError('PROMPT_TOO_LONG', 'Текст слишком длинный');
  const ctx = enhanceContext(input);
  const { mode } = ctx;
  const ai = textAi.current();
  if (!ai) throw new UserError('NO_TEXT_MODEL', 'Для вашего ключа 888API нет текстовой модели. Выберите другой ИИ: «Настройки» → «API-ключи» → «ИИ для „Улучшить“»', 503);

  let pictures = pictureParts(input.pictures, ctx);
  const usage = { prompt_tokens: 0, completion_tokens: 0 };
  let requestId = null;
  const ask = async (more = []) => {
    const send = () => textAi.chat(ai, {
      system: systemPrompt(ctx),
      messages: [{ role: 'user', content: pictures.length ? [{ type: 'text', text }, ...pictures] : text }, ...more],
      temperature: mode === 'translate' ? 0.2 : 0.7,
    });
    let r;
    try {
      r = await send();
    } catch (err) {
      // The text model of this key may not take pictures: then the words alone (a refusal is free).
      if (!pictures.length || ![400, 413, 415, 422].includes(err.status)) throw err;
      pictures = [];
      r = await send();
    }
    usage.prompt_tokens += Number(r.usage.prompt_tokens || 0);
    usage.completion_tokens += Number(r.usage.completion_tokens || 0);
    requestId = r.requestId || requestId;
    const said = r.text.trim().replace(/^```\w*\n|\n?```$/g, '').trim();
    // The whole answer in quotes: take them off, but not those of a phrase inside it.
    return /^"[^"]*"$|^«[^»]*»$/.test(said) ? said.slice(1, -1).trim() : said;
  };

  let out;
  try {
    out = await ask();
  } catch (err) {
    if (err instanceof textAi.TextAiError) throw new UserError('TEXT_AI', err.message, 502);
    throw err;
  }
  let bad = out ? checkAnswer(text, out, ctx) : null;
  if (bad) {
    // One more try with the mistakes named; the better answer stays.
    const again = await ask([{ role: 'assistant', content: out }, { role: 'user', content: correction(bad, ctx) }]).catch(() => '');
    const worse = (b) => (b ? b.lost.length + b.extra.length + b.quotes.length * 2 + (b.late ? 1 : 0) + (b.long ? 1 : 0) : 0);
    const next = again ? checkAnswer(text, again, ctx) : bad;
    if (again && worse(next) < worse(bad)) [out, bad] = [again, next];
  }
  out = tidy(out, bad, ctx);
  if (!out) throw new UserError('EMPTY_ANSWER', 'Модель вернула пустой ответ, попробуйте ещё раз', 502);
  // The owner's own key: the money is at that service, nothing to record here.
  const own = ai.provider !== '888';
  const reply = {
    text: out,
    model: ai.model,
    saw: pictures.length / 2,
    lostQuotes: bad?.quotes?.length ? bad.quotes : undefined,
  };
  if (own) return { ...reply, tokens: config.personalMode ? usage.prompt_tokens + usage.completion_tokens : undefined, via: ai.via };
  return { ...reply, costCny: recordText(user, ai, { prompt: text, mode, usage, requestId }) };
}

/** A request to the text AI, for «Расходы». The owner's own key is paid at that service: nothing to record. */
export function recordText(user, ai, { prompt, mode, usage, requestId }) {
  if (ai.provider !== '888') return undefined;
  // Token cost is tiny, but the owner should see every yuan in «Расходы».
  const cny = textAi.costOf(ai, usage);
  const rate = currentRate();
  const t = now();
  db.prepare(
    `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, progress, created_at, updated_at, completed_at, request_id)
     VALUES(?, ?, 'text', ?, ?, ?, 'completed', ?, ?, ?, 100, ?, ?, ?, ?)`,
  ).run(
    crypto.randomUUID(),
    user.id,
    ai.model,
    prompt.slice(0, 500),
    JSON.stringify({ mode, usage }),
    config.personalMode ? Math.round(cny * rate) : 0, // resold service: prompt help is free for clients
    cny,
    rate,
    t,
    t,
    t,
    requestId ? String(requestId).slice(0, 200) : null,
  );
  return config.personalMode ? Math.round(cny * 10000) / 10000 : undefined;
}
