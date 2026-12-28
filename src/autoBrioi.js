// Brioi read automatically: its price list says what a second costs at each resolution (sometimes only
// inside a billing formula), its docs have one table of parameters per model. Pure functions; the
// fetching is in src/autoCatalog.js. As with kie.ai, a model that is not read for certain is not offered.
import { familyOf, niceName } from './autoKie.js';

const near = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 0.01;
const resName = (s) => String(s).toUpperCase();

/**
 * Coefficients of a billing formula by resolution:
 *   tier("480p", u("seconds") * 0.066)                                    → { out: 0.066, in: 0 }
 *   tier("720p", (u("output_seconds") + u("input_seconds")) * 0.09)       → { out: 0.09, in: 0.09 }
 *   tier("720p", u("output_seconds") * 0.15 + u("input_seconds") * 0.09)  → { out: 0.15, in: 0.09 }
 */
function secondTiers(expr) {
  const out = {};
  for (const m of String(expr || '').matchAll(/tier\("(\d{3,4}p|\dk)",\s*([^:?]*?\*\s*[\d.]+)\)/gi)) {
    const both = /^\(u\("output_seconds"\)\s*\+\s*u\("input_seconds"\)\)\s*\*\s*([\d.]+)$/.exec(m[2]);
    const o = /^u\("(?:output_)?seconds"\)\s*\*\s*([\d.]+)(?:\s*\+\s*u\("input_seconds"\)\s*\*\s*([\d.]+))?$/.exec(m[2]);
    if (both) out[resName(m[1])] = { out: Number(both[1]), in: Number(both[1]) };
    else if (o) out[resName(m[1])] = { out: Number(o[1]), in: Number(o[2]) || 0 };
  }
  return Object.keys(out).length ? out : null;
}

/** The formula the listed price belongs to: a model can have several routes with formulas in other units. */
function formulaOf(raw) {
  const price = Number(raw?.model_price) || 0;
  const all = [raw?.billing_expr, ...(raw?.billing_plugin_variants || []).map((v) => v?.billing_expr)].map(secondTiers).filter(Boolean);
  return all.find((t) => near(Math.min(...Object.values(t).map((x) => x.out)), price)) || null;
}

/**
 * How the price of a Brioi video depends on the request, from its price list line, or null when the line
 * does not say (then the catalog's own numbers are used):
 *   byRes: multiplier of the listed price for each resolution; video: multiplier with a reference video;
 *   refSecond: how much of a second's price a second of reference video costs (0 — they are free).
 */
export function brioiRates(raw) {
  if (!raw) return null;
  const d = String(raw.description || '');
  const price = Number(raw.model_price) || 0;
  const values = raw.per_call_field_ratio?.fields?.resolution?.values;
  const formula = price > 0 ? formulaOf(raw) : null;
  let byRes = null;
  if (values) byRes = Object.fromEntries(Object.entries(values).map(([k, v]) => [resName(k), Number(v?.ratio) || 1]));
  else if (formula) byRes = Object.fromEntries(Object.entries(formula).map(([k, v]) => [k, v.out / price]));
  const video = Number(/[带含](?:有)?参考视频[^；;。，,]{0,12}按\s*([\d.]+)\s*倍/.exec(d)?.[1]) || 1;
  let refSecond = 0;
  if (formula) refSecond = Math.max(...Object.values(formula).map((x) => x.in / x.out));
  if (!refSecond && /输入\s*\+\s*输出/.test(d)) refSecond = 1;
  return { byRes, video, refSecond, perSecond: Boolean(raw.per_call_field_ratio?.fields?.duration) };
}

/** Picture prices by resolution from a formula: { '2K': { image: 0.36, ref: 0.018 } }, or null. */
export function brioiImageTiers(raw) {
  const out = {};
  for (const m of String(raw?.billing_expr || '').matchAll(/tier\("(\d+k)",\s*u\("image_count"\)\s*\*\s*([\d.]+)(?:\s*\+\s*u\("ref_image_count"\)\s*\*\s*([\d.]+))?\)/gi)) {
    out[resName(m[1])] = { image: Number(m[2]), ref: Number(m[3]) || 0 };
  }
  return Object.keys(out).length ? out : null;
}

// ---------------------------------------------------------------- docs

/** Pages about pictures and videos in docs.brioi.com/llms.txt. */
export const brioiDocUrls = (llms) => [...String(llms || '').matchAll(/（(?:Images|Videos)）[^\n]*?\((https?:\/\/[^)\s]+\.md)\)/g)].map((m) => m[1]);

const ticks = (s) => [...String(s || '').matchAll(/`([^`]+)`/g)].map((m) => m[1].trim());

/** Rows of the parameter table: { duration: 'integer | 否 | `5` | 支持 `4–30` 秒' }. The first mention wins. */
function parameters(md) {
  const out = {};
  for (const m of String(md).matchAll(/^\|\s*`([a-z_]+)`\s*\|(.*)\|\s*$/gm)) out[m[1]] ??= m[2].replace(/\\\|/g, '/');
  return out;
}

/** The part of a row about this model, when one page describes several («A 支持 …；B 支持 …»). */
function about(row, remote, others) {
  const at = String(row || '').indexOf(`\`${remote}\``);
  if (at < 0) return others.some((o) => String(row).includes(`\`${o}\``)) ? null : row;
  const rest = row.slice(at + remote.length + 2);
  const next = Math.min(...others.map((o) => rest.indexOf(`\`${o}\``)).filter((i) => i >= 0), rest.length);
  return rest.slice(0, next);
}

const last = (row) => String(row || '').split('|').at(-1);

/** One docs page + a price list line → a plain spec of the model, or null. */
export function brioiSpec(md, raw) {
  const remote = raw.model_name;
  const p = parameters(md);
  const names = ticks(last(p.model));
  if (!names.includes(remote) || !p.prompt) return null;
  const others = names.filter((n) => n !== remote);
  const row = (name) => (p[name] ? about(last(p[name]), remote, others) : null);
  const d = String(raw.description || '');
  const ratioField = p.aspect_ratio ? 'aspect_ratio' : p.ratio ? 'ratio' : null;
  const ratios = ratioField ? [...new Set(ticks(row(ratioField)).filter((r) => /^\d+:\d+$/.test(r)))].sort((a, b) => (b === '16:9') - (a === '16:9')) : [];
  // «仅 `Kling | Official` 分组支持 `4k`»: the resolution of another key group is not offered.
  const otherGroup = [...String(row('resolution') || '').matchAll(/仅[^；。）]*分组[^；。）]*/g)].flatMap((m) => ticks(m[0])).map(resName);
  const resolutions = ticks(row('resolution')).filter((r) => /^(\d{3,4}p|\d+k)$/i.test(r) && !otherGroup.includes(resName(r)));
  if (!ratios.length || !resolutions.length) return null;
  const promptText = `${last(p.prompt)}`;
  const promptMax = Number(/([\d,]{4,})\s*\**`?\s*(?:中文\S{0,6})?(?:字符|字)/.exec(promptText)?.[1]?.replace(/,/g, '')) || 5000;
  const base = { remote, ratioField, ratios, resolutions: Object.fromEntries(resolutions.map((r) => [resName(r), r])), promptMax };

  if ((raw.supported_endpoint_types || []).includes('openai-video')) {
    if (!/\/v1\/videos/.test(md)) return null;
    // Request parts nobody here knows how to send: not guessed.
    const required = Object.entries(p).filter(([k, v]) => /^\s*\S+\s*\|\s*是\s*\|/.test(v) && !['model', 'prompt', 'duration', 'resolution', 'ref', 'type', 'url', ratioField].includes(k));
    if (required.length || !p.duration) return null;
    const span = /(\d+)\s*[–~-]\s*(\d+)/.exec(row('duration') || '');
    if (!span || Number(span[2]) > 120 || Number(span[1]) < 1) return null;
    const ref = p.ref ? last(p.ref) : '';
    const count = (re, kind) => (p.ref && (Number(re.exec(d)?.[1]) || Number(new RegExp(`${kind}最多\\s*(\\d+)`).exec(ref)?.[1]) || Number(re.exec(ref)?.[1])
      || Number(new RegExp(`^\\|\\s*(?:参考)?${kind}[^|]*\\|[^|\\d]*?(?:0–)?(\\d+)\\s*[^\\d|]*\\|`, 'm').exec(md)?.[1]))) || 0;
    const images = count(/(?:最多|至多)\s*(\d+)\s*张?(?:参考)?图/, '图片');
    return {
      ...base,
      kind: 'video',
      durations: [Number(span[1]), Number(span[2])],
      images,
      videos: count(/(?<![\d.])(\d+)\s*段?(?:参考)?视频(?!生成|模型)/, '视频'),
      audios: count(/(\d+)\s*段?(?:参考)?音频/, '音频'),
      audioNeedsImage: /不(?:可|能|支持)单独传音频|不能作为唯一参考|须搭配/.test(md),
      tags: /<Picture 1>/.test(md) ? 'minimax' : /@图片/.test(md) ? 'cn' : 'none',
    };
  }
  if (!/\/v1\/images\/async\/generations/.test(md)) return null;
  const images = p.images ? Number(/(\d+)\**\s*张/.exec(last(p.images))?.[1]) || 0 : 0;
  return { ...base, kind: 'image', images };
}

const TAGS = {
  cn: (k, n) => `@${{ image: '图片', video: '视频', audio: '音频' }[k]}${n}`,
  minimax: (k, n) => `<${{ image: 'Picture', video: 'Video', audio: 'Audio' }[k]} ${n}>`,
  none: (k, n) => `reference ${k} ${n}`,
};
const retag = (prompt, style) => prompt.replace(/@(image|video|audio)(\d+)(?!\d)/gi, (_, k, n) => (TAGS[style] || TAGS.none)(k.toLowerCase(), n));

const steps = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((n) => b - a <= 12 || n === a || n === b || [5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60].includes(n));

/** A spec with its price list line → a studio model, or null when a price is missing. */
export function brioiModel(spec, raw) {
  const name = niceName(spec.remote, spec.kind);
  const common = { id: `brioi/${spec.remote}`, remote: spec.remote, name, family: familyOf(spec.remote), auto: true, promptMax: spec.promptMax, ratios: spec.ratios, maxImages: spec.images };
  const upTo = (n, word) => (n ? `, до ${n} ${word}` : '');
  if (spec.kind === 'image') {
    const tiers = brioiImageTiers(raw);
    const offered = Object.keys(spec.resolutions).filter((r) => (tiers ? tiers[r] : raw.model_price > 0 && !raw.billing_expr));
    if (!offered.length) return null;
    return {
      ...common,
      description: `${name}: ${offered.join(', ')}${upTo(spec.images, 'картинок-референсов')}. Добавлена автоматически из Brioi.`,
      resolutions: offered,
      sizes: Object.fromEntries(spec.ratios.map((r) => [r, Object.fromEntries(offered.map((x) => [x, x]))])),
      cny: Object.fromEntries(offered.map((r) => [r, tiers ? tiers[r].image : Number(raw.model_price)])),
      build: ({ prompt, ratio, resolution, images }) => ({
        prompt, [spec.ratioField]: ratio, resolution: spec.resolutions[resolution], ...(images.length ? { images } : {}),
      }),
    };
  }
  const rates = brioiRates(raw);
  if (!rates?.perSecond || !(raw.model_price > 0)) return null;
  // One resolution needs no table; several are offered only with a price for each.
  const all = Object.keys(spec.resolutions);
  const offered = all.length === 1 && !rates.byRes ? all : all.filter((r) => rates.byRes?.[r]);
  if (!offered.length) return null;
  const [a, b] = spec.durations;
  return {
    ...common,
    description: `${name}: видео ${a}–${b} с, ${offered.join(', ')}${upTo(spec.images, 'картинок')}${upTo(spec.videos, 'видео')}${upTo(spec.audios, 'аудио')}. Добавлена автоматически из Brioi.`,
    tagStyle: spec.tags,
    sound: /有声|音频/.test(raw.description || ''),
    faces: false, // the docs do not say
    perSecond: true,
    durations: steps(a, b),
    resolutions: offered,
    maxVideos: spec.videos,
    maxAudios: spec.audios,
    textToVideo: true,
    modes: ['text_to_video', ...(spec.images ? ['reference_to_video'] : [])],
    ...(spec.audioNeedsImage && spec.audios ? { refRules: { audioNeedsImage: true } } : {}),
    build: ({ prompt, seconds, ratio, resolution, images, videos, audios }) => {
      const body = { prompt: retag(prompt, spec.tags), duration: seconds, [spec.ratioField]: ratio, resolution: spec.resolutions[resolution] };
      const ref = [['image', images], ['video', videos], ['audio', audios]].flatMap(([type, list]) => list.map((url) => ({ type, url })));
      if (ref.length) body.ref = ref;
      return body;
    },
  };
}

/** Lines of the price list the studio could generate with, without the ones already known. */
export const unknownBrioi = (data, known) => (data || []).filter((r) => {
  const types = r.supported_endpoint_types || [];
  return (types.includes('openai-video') || types.includes('image-generation')) && !known.has(r.model_name);
});
