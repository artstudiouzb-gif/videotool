// Voice (888API SeedAudio): dub a video in another language, voice a video with a sample voice,
// or read a text in a sample voice. Paid per call; the result is an audio file kept in the media library.
import crypto from 'node:crypto';
import { config } from './config.js';
import { db, tx, now, applyBalance } from './db.js';
import * as api from './api888.js';
import { findAudioModel, audioPriceUzs, currentRate, getWallet, musicModels, musicRate } from './pricing.js';
import { UserError, checkSpend, failAndRefund, getJob, markReview, submitKie } from './jobs.js';
import { resolveRef, referenceUrl } from './media.js';

// Target languages of the translation (docs), in that order.
export const LANGUAGES = [
  'ar', 'zh', 'cs', 'da', 'nl', 'en', 'fil', 'fi', 'fr', 'de', 'el', 'hi', 'hu', 'id', 'it', 'ja', 'ko', 'ms', 'no',
  'pl', 'pt-BR', 'pt-PT', 'ro', 'ru', 'es-MX', 'es-ES', 'sv', 'th', 'tr', 'vi',
];
// Allowed values of the text-to-voice dials (docs).
export const DIALS = {
  speech_rate: [-50, -25, 0, 50, 100],
  pitch_rate: [-12, -6, 0, 6, 12],
  loudness_rate: [-50, 0, 50, 100],
};
const AUDIO_MAX_BYTES = 32 * 1024 * 1024; // each voice sample (docs)

function refList(refs, slot) {
  const list = refs?.[slot];
  if (list == null) return [];
  if (!Array.isArray(list) || list.length > 10) throw new UserError('BAD_REFS', 'Неверный список файлов');
  return list.map(String);
}

/** Check the request against the model's mode and build what 888API needs (references still as library refs). */
export function buildAudioRequest(user, input) {
  const model = findAudioModel(String(input.model || ''));
  if (!model) throw new UserError('MODEL_UNAVAILABLE', 'Модель озвучки недоступна');
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Напишите, что нужно озвучить');
  if (prompt.length > model.promptMax) throw new UserError('PROMPT_TOO_LONG', `Текст слишком длинный (макс. ${model.promptMax} символов)`);

  const videoRefs = refList(input.refs, 'videos');
  const audioRefs = refList(input.refs, 'audios');
  const needVideo = model.mode !== 'voice_text';
  const needVoice = model.mode !== 'voice_translation';
  if (needVideo && videoRefs.length !== 1) throw new UserError('VIDEO_REQUIRED', 'Нужно одно видео');
  if (!needVideo && videoRefs.length) throw new UserError('BAD_REFS', 'Здесь видео не нужно');
  if (needVoice && (audioRefs.length < 1 || audioRefs.length > model.maxAudios)) {
    throw new UserError('VOICE_REQUIRED', `Нужно от 1 до ${model.maxAudios} образцов голоса`);
  }
  if (!needVoice && audioRefs.length) throw new UserError('BAD_REFS', 'Для перевода образец голоса не нужен');

  const videos = videoRefs.map((r) => resolveRef(user, r));
  const audios = audioRefs.map((r) => resolveRef(user, r));
  if (videos.some((r) => r.kind !== 'video')) throw new UserError('BAD_REFS', 'Ожидается видео');
  if (audios.some((r) => r.kind !== 'audio')) throw new UserError('BAD_REFS', 'Образец голоса должен быть аудиофайлом');
  if (audios.some((r) => (r.row.size || 0) > AUDIO_MAX_BYTES)) throw new UserError('REF_RULES', 'Образец голоса больше 32 МБ');

  // Tags point to the files by number: @video1, @audio2.
  for (const [kind, n] of [['video', videos.length], ['audio', audios.length]]) {
    for (const m of prompt.matchAll(new RegExp(`@${kind}(\\d+)`, 'gi'))) {
      if (Number(m[1]) < 1 || Number(m[1]) > n) {
        throw new UserError('BAD_TAG', `В тексте есть @${kind}${m[1]}, а ${kind === 'video' ? 'видео' : 'образцов голоса'} прикреплено: ${n}`);
      }
    }
  }

  const params = { mode: model.mode, refs: { videos: videoRefs, audios: audioRefs } };
  const extra = {};
  if (model.mode === 'voice_translation') {
    const lang = String(input.targetLanguage || 'en');
    if (!LANGUAGES.includes(lang)) throw new UserError('BAD_LANGUAGE', 'Этот язык не поддерживается');
    extra.target_language = lang;
    params.targetLanguage = lang;
  }
  if (model.mode === 'voice_text') {
    const duration = Number(input.duration ?? 120);
    if (!Number.isInteger(duration) || duration < 2 || duration > 120) throw new UserError('BAD_DURATION', 'Длительность — от 2 до 120 секунд');
    extra.duration = duration;
    params.duration = duration;
    for (const [key, allowed] of Object.entries(DIALS)) {
      const v = Number(input[key] ?? 0);
      if (!allowed.includes(v)) throw new UserError('BAD_DIAL', 'Недопустимое значение настройки голоса');
      extra[key] = String(v);
      params[key] = v;
    }
  }
  return { model, prompt, videos, audios, extra, params };
}

export function quoteAudio(user, input) {
  const { model } = buildAudioRequest(user, input);
  return {
    model: model.id,
    priceUzs: audioPriceUzs(model),
    costCny: config.personalMode ? model.priceCny : undefined,
  };
}

export async function createAudioJob(user, input) {
  const { model, prompt, videos, audios, extra, params } = buildAudioRequest(user, input);
  const rate = currentRate();
  const price = audioPriceUzs(model, rate);
  const cny = model.priceCny;
  await checkSpend(cny, price, input.confirmOverBudget);
  // Public links 888API can read (its own reference upload, kept 6 h). Before the job: a failed upload costs nothing.
  const videoUrls = await Promise.all(videos.map((r) => referenceUrl(r, '888')));
  const audioUrls = await Promise.all(audios.map((r) => referenceUrl(r, '888')));
  const payload = { model: model.id, prompt, ...extra };
  if (videoUrls.length) payload.videos = videoUrls;
  if (audioUrls.length) payload.audios = audioUrls;

  const id = insertJob(user, { model, prompt, params, price, cny, rate });
  await send888(id, payload);
  return getJob(id);
}

/** Record a paid job (and hold the money of an ordinary user) before it is sent. */
export function insertJob(user, { kind = 'audio', model, prompt, params, price, cny, credits = null, rate }) {
  const id = crypto.randomUUID();
  const t = now();
  tx(() => {
    db.prepare(
      `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, cost_credits, created_at, updated_at)
       VALUES(?, ?, ?, ?, ?, ?, 'submitting', ?, ?, ?, ?, ?, ?, ?)`,
    ).run(id, user.id, kind, model.id, prompt, JSON.stringify(params), price, cny, rate, model.provider || '888', credits, t, t);
    if (config.personalMode) return;
    try {
      applyBalance(user.id, -price, 'charge', { jobId: id, note: model.id, requireFunds: true });
    } catch (err) {
      if (err.code === 'INSUFFICIENT_FUNDS') throw new UserError('INSUFFICIENT_FUNDS', 'Недостаточно средств на балансе', 402);
      throw err;
    }
  });

  return id;
}

async function send888(id, payload) {
  try {
    const r = await api.createAudio(payload);
    if (r.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(r.requestId).slice(0, 200), id);
    const taskId = r.data?.id || r.data?.task_id || r.data?.data?.id;
    if (!taskId) {
      markReview(id, '888API принял озвучку, но не прислал номер задачи. Проверьте «Расходы» перед повтором');
    } else {
      db.prepare(`UPDATE jobs SET task_id = ?, status = 'in_progress', next_poll_at = ?, updated_at = ? WHERE id = ?`)
        .run(String(taskId).slice(0, 200), now() + 5, now(), id);
    }
  } catch (err) {
    if (err?.requestId) db.prepare('UPDATE jobs SET request_id = ? WHERE id = ?').run(String(err.requestId).slice(0, 200), id);
    if (api.isRejected(err)) {
      failAndRefund(
        id,
        api.isOverloaded(err) ? `888API сейчас перегружен и озвучку не принял, денег не взял. Попробуйте через минуту-две (${err.message})`
          : api.isModelUnavailable(err) ? `Модель озвучки сейчас недоступна в 888API (${err.message})`
            : err.message,
      );
    } else {
      // Timeout or a cut answer: the task may exist and be paid (docs) — never resubmit.
      markReview(id, `888API не подтвердил создание озвучки: ${err.message}. Не запускайте заново, пока не проверите «Расходы»`);
    }
  } finally {
    if (config.personalMode) getWallet(true).catch(() => {});
  }
}

// ---------------------------------------------------------------- music for «Монтаж»

/** One instrumental track from a description; `seconds` is brought to what the service takes. */
export async function createMusicJob(user, input) {
  const list = musicModels();
  const model = input.model ? list.find((m) => m.id === input.model) : list[0];
  if (!model) throw new UserError('MODEL_UNAVAILABLE', 'Сервис музыки сейчас недоступен');
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Опишите музыку');
  if (prompt.length > model.promptMax) throw new UserError('PROMPT_TOO_LONG', `Текст слишком длинный (макс. ${model.promptMax} символов)`);
  const asked = Number(input.seconds);
  if (!Number.isFinite(asked) || asked <= 0) throw new UserError('BAD_DURATION', 'Укажите длину музыки');
  const seconds = Math.min(model.seconds[1], Math.max(model.seconds[0], Math.ceil(asked)));
  const onKie = model.provider === 'kie';
  const cost = onKie ? model.credits : model.priceCny;
  await checkSpend(cost, model.priceUzs, input.confirmOverBudget, model.provider);
  const params = { mode: 'music', duration: seconds };
  const id = insertJob(user, {
    model, prompt, params, price: model.priceUzs, rate: musicRate(model), cny: onKie ? 0 : cost, credits: onKie ? cost : null,
  });
  if (onKie) await submitKie(id, model, { model: 'ace-music-v1-flash/song-generate', input: { caption: prompt, instrumental: true, duration_sec: seconds } });
  else await send888(id, { model: model.id, prompt, duration: seconds });
  return getJob(id);
}

/** Restarted while a voice task was being created: whether it exists is unknown. */
export function recoverInterrupted() {
  db.prepare(
    `UPDATE jobs SET status = 'review', error = 'Сервер перезапущен, пока создавалась озвучка. Проверьте «Расходы» перед повтором', updated_at = ?
     WHERE kind = 'audio' AND status = 'submitting' AND task_id IS NULL`,
  ).run(now());
}
