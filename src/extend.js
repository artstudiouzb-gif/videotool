// «Продлить»: kie.ai adds 3–10 seconds to the end of a finished Gemini Omni 1.2 video and returns
// it whole. Other models have no such task: for them the page starts a new video from the last frame.
import * as kie from './kie.js';
import { kieToolPrice } from './autoCatalog.js';
import { findModel, kieRate } from './pricing.js';
import { UserError, checkSpend, getJob, submitKie } from './jobs.js';
import { insertJob } from './audio.js';
import { quote } from './tools.js';
import { resolveRef, referenceUrl } from './media.js';

const SOURCE = 'gemini-omni-1.2-flash';
const REMOTE = 'google/gemini-omni-flash-1-2-extend';
const MAX_SOURCE = 15;
export const EXTEND_SECONDS = [3, 4, 5, 6, 7, 8, 9, 10];

/** Why kie.ai cannot extend this video itself, or '' when it can. */
function refusal(row, p) {
  if (row.kind !== 'video' || row.status !== 'completed') return 'Видео ещё не готово';
  if (row.model !== SOURCE || row.provider !== 'kie' || !row.task_id) return 'Продлить готовое видео умеет только Gemini Omni 1.2 на kie.ai';
  if (!['360P', '720P'].includes(p.resolution)) return 'Продлить можно видео в 360P или 720P';
  if (!(p.seconds <= MAX_SOURCE)) return `Продлить можно видео не длиннее ${MAX_SOURCE} секунд`;
  return '';
}

/** What the page shows: { native: { perSecond, seconds } } or { why }. */
export function extendOptions(row) {
  const p = JSON.parse(row.params || '{}');
  const why = refusal(row, p);
  if (why) return { why };
  const credits = kie.enabled() && findModel(SOURCE) ? kieToolPrice(`extend:${p.resolution}`) : null;
  if (credits == null) return { why: 'Продление на kie.ai сейчас недоступно' };
  return { native: { seconds: EXTEND_SECONDS, from: p.seconds, prices: Object.fromEntries(EXTEND_SECONDS.map((s) => [s, quote(credits * s).priceUzs])) } };
}

export async function createExtend(user, row, input) {
  const p = JSON.parse(row.params || '{}');
  const why = refusal(row, p);
  if (why) throw new UserError('CANNOT_EXTEND', why);
  const model = findModel(SOURCE);
  const perSecond = kie.enabled() && model ? kieToolPrice(`extend:${p.resolution}`) : null;
  if (perSecond == null) throw new UserError('MODEL_UNAVAILABLE', 'Продление на kie.ai сейчас недоступно');
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Напишите, что происходит дальше');
  if (prompt.length > 5000) throw new UserError('PROMPT_TOO_LONG', 'Описание слишком длинное (макс. 5000 символов)');
  const add = Number(input.seconds);
  if (!EXTEND_SECONDS.includes(add)) throw new UserError('BAD_DURATION', 'Можно добавить от 3 до 10 секунд');
  const credits = perSecond * add;
  const price = quote(credits).priceUzs;
  await checkSpend(credits, price, input.confirmOverBudget, 'kie');
  // The model sees only the end of the video: the pictures it was made from keep people the same.
  const urls = [];
  const refs = [];
  for (const ref of (p.refs?.images || []).slice(0, 3)) {
    try {
      urls.push(await referenceUrl(resolveRef(user, ref), 'kie'));
      refs.push(ref);
    } catch { /* deleted since: extend without it */ }
  }
  const params = {
    seconds: p.seconds + add, ratio: p.ratio, resolution: p.resolution, images: urls, videos: [], audios: [],
    ...(refs.length ? { refs: { images: refs } } : {}), extend: { from: row.id, add },
  };
  const id = insertJob(user, { kind: 'video', model, prompt, params, price, cny: 0, credits, rate: kieRate() });
  // Its own name: a refusal here says nothing about the model that makes new videos.
  await submitKie(id, { ...model, id: 'kie/extend' }, {
    model: REMOTE, input: { task_id: row.task_id, prompt, duration: add, ...(urls.length ? { image_urls: urls } : {}) },
  });
  return getJob(id);
}
