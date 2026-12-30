// Small paid helpers of kie.ai: background removal and enlarging for «Фото», sound effects and
// speech-to-text for «Монтаж». Each is one task, paid at a price from kie.ai's own list.
import fs from 'node:fs';
import * as kie from './kie.js';
import { kieToolPrice } from './autoCatalog.js';
import { kieRate, moneySettings } from './pricing.js';
import { UserError, checkSpend, getJob, submitKie } from './jobs.js';
import { insertJob } from './audio.js';
import { resolveRef, assetPath, referenceUrl, sniffImage } from './media.js';
import { reelSpeech } from './reel.js';
import { config } from './config.js';

const MB = 1024 ** 2;
export const TOOLS = {
  bg: { id: 'kie/remove-background', remote: 'recraft/remove-background', maxBytes: 5 * MB, maxSide: 4096, maxPixels: 16e6, minSide: 256 },
  upscale: { id: 'kie/image-upscale', remote: 'kie/image-upscale', maxBytes: 20 * MB, maxSide: 16384, maxPixels: 67.1e6 },
  sound: { id: 'kie/sounds', remote: 'ai-music-api/sounds', promptMax: 500 },
  speech: { id: 'kie/speech-to-text', remote: 'nvidia/nemotron-3-5-transcribe' },
};

const priceOf = (credits) => {
  const s = moneySettings();
  return Math.ceil((credits * kieRate() * (1 + s.markupPercent / 100)) / s.roundTo) * s.roundTo;
};
export const quote = (credits) => (credits == null ? null : { priceUzs: priceOf(credits), ...(config.personalMode ? { credits } : {}) });
const off = () => new UserError('MODEL_UNAVAILABLE', 'Для этого нужен ключ kie.ai, а услуга должна быть в его прайсе');
const price = (key) => (kie.enabled() ? kieToolPrice(key) : null);

/** What «Монтаж» needs to show its buttons. */
export const reelTools = () => ({ sound: quote(price('sound')), speechPerMinute: perMinute(price('speech')) });
/** Speech is paid by the second: the exact price of a minute, and how the sum is rounded. */
const perMinute = (credits) => (credits == null ? null : { raw: credits * kieRate() * (1 + moneySettings().markupPercent / 100), roundTo: moneySettings().roundTo });

/** Width and height from the head of a PNG, JPEG or WebP file. */
export function imageSize(b) {
  const type = sniffImage(b);
  if (type === 'image/png') return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (type === 'image/jpeg') {
    for (let i = 2; i + 9 < b.length;) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      if (m === 0xff) i++;
      else i += m === 0x01 || (m >= 0xd0 && m <= 0xd8) ? 2 : 2 + b.readUInt16BE(i + 2);
    }
  }
  if (type === 'image/webp') {
    const kind = b.toString('latin1', 12, 16);
    if (kind === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
    if (kind === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (kind === 'VP8L') { const v = b.readUInt32LE(21); return { w: (v & 0x3fff) + 1, h: ((v >> 14) & 0x3fff) + 1 }; }
  }
  return null;
}

/** kie.ai bills enlarging by the pixels of the result. */
export const upscaleTier = (pixels) => (pixels <= 2048 ** 2 ? '2K' : pixels <= 4096 ** 2 ? '4K' : '8K');

function picture(user, ref) {
  const r = resolveRef(user, ref);
  if (r.type !== 'asset' || r.kind !== 'image') throw new UserError('BAD_REFS', 'Нужно фото из медиатеки');
  const buffer = fs.readFileSync(assetPath(r.row));
  const size = imageSize(buffer);
  if (!size?.w || !size.h) throw new UserError('BAD_REFS', 'Размер этого фото не читается. Сохраните его как PNG или JPG');
  return { r, bytes: buffer.length, ...size };
}

const fitsBg = ({ w, h, bytes }) => bytes <= TOOLS.bg.maxBytes && Math.max(w, h) <= TOOLS.bg.maxSide && w * h <= TOOLS.bg.maxPixels;

/** What can be done with a picture, and for how much. */
export function photoTools(user, ref) {
  const p = picture(user, ref);
  const bg = quote(price('bg'));
  const upscale = [];
  for (const factor of p.bytes <= TOOLS.upscale.maxBytes ? [2, 4] : []) {
    const [w, h] = [p.w * factor, p.h * factor];
    const cost = quote(price(`upscale:${upscaleTier(w * h)}`));
    if (cost && w * h <= TOOLS.upscale.maxPixels && Math.max(w, h) <= TOOLS.upscale.maxSide) upscale.push({ factor, w, h, ...cost });
  }
  return {
    w: p.w, h: p.h,
    // Too heavy for the service: the page sends a smaller copy along.
    bg: bg && Math.min(p.w, p.h) >= TOOLS.bg.minSide ? { ...bg, shrink: !fitsBg(p) } : null,
    upscale,
  };
}

export async function createPhotoTool(user, { ref, tool, factor, image, confirmOverBudget }) {
  const options = photoTools(user, ref);
  const p = picture(user, ref);
  const t = Object.hasOwn(TOOLS, tool) && ['bg', 'upscale'].includes(tool) ? TOOLS[tool] : null;
  if (!t) throw new UserError('BAD_TOOL', 'Неизвестная обработка');
  const pick = tool === 'bg' ? options.bg : options.upscale.find((x) => x.factor === Number(factor));
  if (!pick) throw price(tool === 'bg' ? 'bg' : 'upscale:4K') == null ? off() : new UserError('BAD_SIZE', `Фото ${p.w}×${p.h} для этой обработки не подходит по размеру`);
  let copy = null;
  if (tool === 'bg' && options.bg.shrink) {
    copy = Buffer.from(String(image || '').replace(/^data:[^,]+,/, ''), 'base64');
    const size = imageSize(copy);
    if (!size || !fitsBg({ ...size, bytes: copy.length })) throw new UserError('REF_TOO_BIG', 'Фото слишком большое для удаления фона (до 5 МБ и 4096 точек)');
  }
  const credits = price(tool === 'bg' ? 'bg' : `upscale:${upscaleTier(pick.w * pick.h)}`);
  await checkSpend(credits, pick.priceUzs, confirmOverBudget, 'kie');
  const url = copy ? await kie.uploadFile(copy, sniffImage(copy), `${p.r.row.id}-small.${sniffImage(copy).split('/')[1]}`) : await referenceUrl(p.r, 'kie');
  const id = insertJob(user, {
    kind: 'image', model: { id: t.id, provider: 'kie' }, prompt: tool === 'bg' ? 'Удаление фона' : `Увеличение ×${pick.factor}: ${pick.w}×${pick.h}`,
    params: { tool, images: [ref], ...(tool === 'bg' ? { transparent: true, ratio: `${p.w}:${p.h}` } : { factor: pick.factor, ratio: `${p.w}:${p.h}`, resolution: `${pick.w}×${pick.h}` }) },
    price: pick.priceUzs, cny: 0, credits, rate: kieRate(),
  });
  await submitKie(id, { id: t.id }, { model: t.remote, input: tool === 'bg' ? { image: url } : { image_url: url, upscale_factor: String(pick.factor) } });
  return getJob(id);
}

/** A sound effect from a description. */
export async function createSound(user, input) {
  const credits = price('sound');
  if (credits == null) throw off();
  const prompt = String(input.prompt || '').trim();
  if (!prompt) throw new UserError('PROMPT_REQUIRED', 'Опишите звук');
  if (prompt.length > TOOLS.sound.promptMax) throw new UserError('PROMPT_TOO_LONG', `Описание звука слишком длинное (макс. ${TOOLS.sound.promptMax} символов)`);
  await checkSpend(credits, priceOf(credits), input.confirmOverBudget, 'kie');
  const id = insertJob(user, { model: { id: TOOLS.sound.id, provider: 'kie' }, prompt, params: { mode: 'sound' }, price: priceOf(credits), cny: 0, credits, rate: kieRate() });
  await submitKie(id, TOOLS.sound, { model: TOOLS.sound.remote, input: { prompt, model: 'V6_1' } });
  return getJob(id);
}

/** Speech of the reel → words with their times in the reel (kept in the job's params). */
export async function createTranscript(user, input) {
  const perMinute = price('speech');
  if (perMinute == null) throw off();
  const { file, seconds, done } = await reelSpeech(user, input.parts);
  try {
    const credits = Math.round(((seconds * perMinute) / 60) * 100) / 100;
    await checkSpend(credits, priceOf(credits), input.confirmOverBudget, 'kie');
    const url = await kie.uploadFile(fs.readFileSync(file), 'audio/flac', `speech-${Date.now()}.flac`);
    const id = insertJob(user, {
      kind: 'text', model: { id: TOOLS.speech.id, provider: 'kie' }, prompt: 'Субтитры из речи', params: { mode: 'transcript', seconds: Math.round(seconds) },
      price: priceOf(credits), cny: 0, credits, rate: kieRate(),
    });
    await submitKie(id, TOOLS.speech, { model: TOOLS.speech.remote, input: { audio_url: url, timestamps: true } });
    return getJob(id);
  } finally {
    done();
  }
}
