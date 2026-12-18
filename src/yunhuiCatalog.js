// 云绘API video models, read from its live price list (GET /api/pricing).
//
// The list has no structured specs like 888API's: what a model takes is in its Chinese description
// ("Seedance 2.5；720p；支持5–30秒整数；最多30张参考图片、10段参考视频、10段参考音频；支持16:9、9:16…"),
// the bill in billing_expr / resolution_prices (yuan, per second or per video). The resellers behind it
// come and go every few days, so nothing here is fixed: a model whose length or price can not be read
// is left out rather than offered with a guess.
import * as rules from './specRules.js';

export const ID_PREFIX = 'yunhui/';
export const idOf = (name) => `${ID_PREFIX}${name}`;
export const remoteOf = (id) => String(id).replace(/^yunhui\//, '');

const RES_ORDER = { '480P': 1, '720P': 2, '768P': 3, '1080P': 4, '2K': 5, '4K': 6 };
const ALL_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];

/** '720p' / '1080P' / '2k' / '720' → '720P' / '2K'; null when it is not a resolution. */
export function normRes(r) {
  const v = String(r || '').trim().toUpperCase().replace(/^(\d{3,4})$/, '$1P');
  return RES_ORDER[v] ? v : null;
}
const byRes = (a, b) => (RES_ORDER[a] || 9) - (RES_ORDER[b] || 9);
const uniq = (list) => [...new Set(list.filter(Boolean))];

// A resolution in the model's name: mi-seedance2.5-1080p, cc-seedance-2.5-720, Sc-minimax-h3-2K.
const RES_IN_NAME = /(?<![0-9a-z.])(480p?|720p?|768p|1080p?|2k|4k)(?![0-9a-z])/i;

function resolutionsOf(raw, desc) {
  const priced = (raw.resolution_prices || []).map((p) => normRes(p.resolution)).filter(Boolean);
  if (priced.length) return uniq(priced).sort(byRes);
  const inName = RES_IN_NAME.exec(raw.model_name || '');
  if (inName) return [normRes(inName[1].replace(/^(\d+)$/, '$1p'))];
  // "480p/720p/1080p", "支持720p、1080p", "720P", "2K", "480/720/1080".
  const found = [...desc.matchAll(/(?<![\d.])(480|720|768|1080)\s*[pP]|(?<![\d.])([24])\s*K(?![a-z])/g)].map((m) => normRes(m[1] ? `${m[1]}P` : `${m[2]}K`));
  const slash = /(?<![\d.])(480|720|1080)(?:\s*\/\s*(480|720|1080))+/.exec(desc);
  if (slash) found.push(...slash[0].split('/').map((x) => normRes(x.trim())));
  if (found.length) return uniq(found).sort(byRes);
  const schema = raw.billing_usage_schema?.resolution?.enum;
  if (Array.isArray(schema) && schema.length === 1) return [normRes(schema[0])].filter(Boolean);
  return [];
}

const range = (a, b) => (a > 0 && b >= a && b - a <= 120 ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : []);

function durationsOf(raw, desc) {
  // "固定5、10、20、30秒", "固定15秒".
  const fixed = /固定\s*((?:\d+\s*[、,，/]\s*)*\d+)\s*秒/.exec(desc);
  if (fixed) return uniq(fixed[1].split(/[、,，/]/).map((x) => Number(x.trim()))).filter((n) => n > 0).sort((a, b) => a - b);
  // "480p 2–40秒、720p 2–20秒": the longest every resolution takes.
  const perRes = [...desc.matchAll(/(?:480|720|1080)\s*p\s*(\d+)\s*[–\-~至]\s*(\d+)\s*秒/gi)];
  if (perRes.length > 1) {
    return range(Math.max(...perRes.map((m) => Number(m[1]))), Math.min(...perRes.map((m) => Number(m[2]))));
  }
  // The length of the result, not of the references ("视频与音频各段2–15秒", "音视频每段3–30秒").
  for (const m of desc.matchAll(/(\d+)\s*[–\-~至]\s*(\d+)\s*秒/g)) {
    const before = desc.slice(Math.max(0, m.index - 8), m.index);
    if (/各段|每段|参考|音频|视频每|素材/.test(before)) continue;
    const list = range(Number(m[1]), Number(m[2]));
    if (list.length) return list;
  }
  for (const text of [raw.billing_usage_schema?.seconds?.description?.zh, raw.tags]) {
    const m = /(\d+)\s*[–\-~]\s*(\d+)\s*秒/.exec(String(text || ''));
    if (m) return range(Number(m[1]), Number(m[2]));
  }
  return [];
}

function ratiosOf(desc) {
  if (/全比例|全部画面比例|全部比例/.test(desc)) return ALL_RATIOS;
  const found = uniq([...desc.matchAll(/(?<!\d)(21:9|16:9|9:16|4:3|3:4|1:1)(?!\d)/g)].map((m) => m[1]));
  return found.length ? ALL_RATIOS.filter((r) => found.includes(r)) : ['16:9', '9:16'];
}

const KIND = { 图片: 'images', 图: 'images', 视频: 'videos', 音频: 'audios' };

/** Most references of each kind: "最多30张参考图、10段参考视频、10段参考音频", "9 图3 视频3音频", "50张图片、0个视频". */
function referencesOf(desc) {
  const out = {};
  for (const m of desc.matchAll(/(\d+)\s*(?:张|段|个|条|份)?\s*(?:参考)?(图片|图|视频|音频)/g)) {
    const kind = KIND[m[2]];
    // "参考视频合计≤30秒" and the like are lengths, not counts; a kind is counted once (the first).
    if (out[kind] == null) out[kind] = Number(m[1]);
  }
  if (out.videos == null && /不支持(?:参考)?视频(?!参考带)|不支持视频或音频参考|不支持音频、视频参考/.test(desc)) out.videos = 0;
  if (out.audios == null && /不支持(?:参考)?音频|不支持视频或音频参考|不支持音频、视频参考/.test(desc)) out.audios = 0;
  const total = /最多\s*(\d+)\s*个参考素材|合计(?:最多|≤)\s*(\d+)\s*[个份件项]|共\s*(\d+)\s*项/.exec(desc);
  return {
    maxImages: out.images ?? 0,
    maxVideos: out.videos ?? 0,
    maxAudios: out.audios ?? 0,
    maxItems: total ? Number(total[1] || total[2] || total[3]) : null,
  };
}

/** Yuan per second or per video, by resolution, from billing_expr / resolution_prices. */
function billingOf(raw, desc, resolutions) {
  const expr = String(raw.billing_expr || '');
  const tags = String(raw.tags || '');
  const perSecond = /u\("seconds"\)/.test(expr) || /按秒计费/.test(tags) || (!/按次|按条|不乘时长/.test(desc + tags) && /元\s*\/\s*秒/.test(desc));
  const cnyByRes = {};
  let base = null;
  for (const p of raw.resolution_prices || []) {
    const v = Number(p.price);
    if (!(v > 0)) continue;
    const r = normRes(p.resolution);
    if (r) cnyByRes[r] = v;
    else if (String(p.resolution) === 'base') base = v;
  }
  // tier("720p", u("seconds") * 0.18) / tier("720p", 4.5): the price of each resolution.
  for (const m of expr.matchAll(/tier\("([^"]+)",\s*(?:u\("seconds"\)\s*\*\s*)?([\d.]+)\)/g)) {
    const r = normRes(m[1]);
    const v = Number(m[2]);
    if (!(v > 0)) continue;
    if (r && cnyByRes[r] == null) cnyByRes[r] = v;
    else if (m[1] === 'base' && base == null) base = v;
  }
  // u("has_video") > 0 ? tier("video", …* 1.4) : …: dearer with a reference video.
  const withVideo = /tier\("video",\s*u\("seconds"\)\s*\*\s*([\d.]+)\)/.exec(expr);
  const priceCny = Number(raw.model_price) > 0 ? Number(raw.model_price) : base ?? (Object.values(cnyByRes)[0] || 0);
  const cnyWithVideo = withVideo ? Object.fromEntries(resolutions.map((r) => [r, Number(withVideo[1])])) : null;
  return {
    perSecond,
    priceCny,
    cnyByRes: Object.keys(cnyByRes).length ? cnyByRes : null,
    cnyWithVideo,
  };
}

// Plain-language notes of the descriptions (888API phrases are read by specRules too).
const HINTS = [
  [/提示词会翻译为英文/, 'Описание переводится на английский; иногда пропускает сцены'],
  [/吞分镜|吞提示词/, 'Может пропустить часть сцен из описания'],
  [/排队生成/, 'Работает через очередь — ждать может долго'],
  [/约\s*(\d+)\s*秒出视频/, (m) => `Видео готово примерно через ${Math.round(Number(m[1]) / 60)} мин`],
  [/一般约\s*(\d+)\s*[–-]\s*(\d+)\s*分钟|平均生成时间\s*(\d+)\s*-\s*(\d+)\s*分钟/, (m) => `Обычно ${m[1] || m[3]}–${m[2] || m[4]} мин`],
  [/技术人脸/, 'Лица «технические»: без групп людей, на референс-видео лица нужно закрыть'],
  [/不支持群像/, 'Без групп людей'],
  [/参考视频[^；。]*另计|参考视频实测总秒数|参考视频实测时长按同单价另计|生成时长与参考视频实测总时长按秒同价计费/, 'Цена: секунды ролика плюс секунды референс-видео'],
  [/无水印/, 'Без водяного знака'],
  [/宽高均至少\s*(\d+)\s*像素/, (m) => `Картинки — не меньше ${m[1]}×${m[1]} пикселей`],
  [/介意勿用/, 'Дешёвая версия: результат может быть хуже'],
];

function hintsOf(desc) {
  const out = rules.noteHints({}, desc);
  for (const [re, text] of HINTS) {
    const m = re.exec(desc);
    if (!m) continue;
    const s = typeof text === 'function' ? text(m) : text;
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

const FAMILIES = [
  [/seedance|即梦/i, 'Seedance'],
  [/happywan|wan\s*4|wan4/i, 'HappyWan'],
  [/wan\s*3|wan3/i, 'Wan'],
  [/kling/i, 'Kling'],
  [/pixverse/i, 'PixVerse'],
  [/magi/i, 'MAGI'],
  [/muse/i, 'Muse'],
  [/minimax|h3/i, 'MiniMax'],
];
const familyOf = (raw, desc) => FAMILIES.find(([re]) => re.test(`${raw.model_name} ${desc}`))?.[1] || 'Other';

/** One price-list record → a studio video model, or null when it is not usable as one. */
export function parseModel(raw, { group = 'default' } = {}) {
  const name = String(raw?.model_name || '');
  const desc = String(raw?.description || '');
  const tags = String(raw?.tags || '');
  if (!name || !/视频/.test(tags + desc)) return null;
  if (Array.isArray(raw.enable_groups) && raw.enable_groups.length && !raw.enable_groups.includes(group)) return null;
  if (/维护|暂停提供|下架|已隐藏|当前隐藏/.test(desc)) return null;
  const resolutions = resolutionsOf(raw, desc);
  const durations = durationsOf(raw, desc);
  if (!resolutions.length || !durations.length) return null;
  const bill = billingOf(raw, desc, resolutions);
  if (!(bill.priceCny > 0)) return null;
  const refs = referencesOf(desc);
  const ratios = ratiosOf(desc);
  const promptMax = Number(/提示词(?:最多|上限|最长|≤|\s*1\s*[–-])\s*(\d+)\s*(?:字|个)/.exec(desc)?.[1]) || 5000;
  const imageRequired = /至少\s*1\s*张/.test(desc);
  const refRules = rules.referenceRules({ notes: [desc] });
  if (refs.maxItems) refRules.maxItems = refs.maxItems;
  if (imageRequired) refRules.imageRequired = true;
  // "参考视频/音频累计≤15秒", "参考视频合计≤30秒，参考音频合计≤30秒", "参考音频合计≤15秒".
  const vTotal = /参考视频(?:\/音频)?(?:累计|合计)\s*≤\s*(\d+)\s*秒/.exec(desc);
  const aTotal = /参考(?:视频\/)?音频(?:累计|合计)\s*≤\s*(\d+)\s*秒/.exec(desc);
  if (vTotal) refRules.video.totalSeconds ??= Number(vTotal[1]);
  if (aTotal) refRules.audio.totalSeconds ??= Number(aTotal[1]);
  // "视频与音频各段2–15秒", "音视频每段3–30秒", "参考视频和参考音频时长均不得超过15秒".
  const each = /(?:视频与音频各段|音视频每段)\s*(\d+)\s*[–-]\s*(\d+)\s*秒/.exec(desc);
  if (each) {
    for (const k of ['video', 'audio']) {
      refRules[k].minSeconds ??= Number(each[1]);
      refRules[k].maxSeconds ??= Number(each[2]);
    }
  }
  const notOver = /参考视频和参考音频时长均不得超过\s*(\d+)\s*秒/.exec(desc);
  if (notOver) for (const k of ['video', 'audio']) refRules[k].maxSeconds ??= Number(notOver[1]);
  const refVideoBilling = bill.perSecond && refs.maxVideos > 0 && /参考视频[^；。]*另计|参考视频实测总秒数|参考视频实测时长|参考视频实测总时长/.test(desc)
    ? { reserveSeconds: refRules.video.totalSeconds || 30 }
    : null;
  const modes = refs.maxImages ? ['text_to_video', 'image_to_video'] : ['text_to_video'];
  return {
    id: idOf(name),
    remote: name,
    name,
    family: familyOf(raw, desc),
    description: '',
    sourceDescription: desc,
    faces: /原生过真人|过真人|支持真人/.test(desc),
    sound: /原生音频|音画同出/.test(desc),
    ...bill,
    durations,
    ratios,
    resolutions,
    modes,
    textToVideo: !imageRequired,
    maxImages: refs.maxImages,
    maxVideos: refs.maxVideos,
    maxAudios: refs.maxAudios,
    refRules,
    audioNeedsImage: Boolean(refRules.audioNeedsImage),
    firstLast: false,
    promptMax,
    defaultDuration: durations.includes(5) ? 5 : durations[0],
    defaultRatio: ratios.includes('16:9') ? '16:9' : ratios[0],
    hints: hintsOf(desc),
    refVideoBilling,
    provider: 'yunhui',
  };
}

/** The request body of a video: what the docs show for every model. */
export function buildPayload(model, { prompt, seconds, ratio, resolution, images, videos, audios }) {
  const res = normRes(resolution) || model.resolutions[0];
  const body = {
    model: model.remote,
    prompt,
    seconds,
    resolution: /K$/.test(res) ? res : res.toLowerCase(),
    aspect_ratio: ratio,
  };
  if (images.length) body.images = images;
  if (videos.length) body.videos = videos;
  if (audios.length) body.audios = audios;
  return body;
}

/** Every usable video model of a price list. */
export function videoModelsOf(pricing, opts) {
  return (pricing?.data || []).map((raw) => parseModel(raw, opts)).filter(Boolean);
}
