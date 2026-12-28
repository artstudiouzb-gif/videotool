// kie.ai kept up to date by itself: prices from its public price list, new models from the
// OpenAPI schemas in its docs. Pure functions here; src/autoCatalog.js fetches and caches.
//
// A model is offered only when everything that matters is read for certain: the prompt field, every
// required field, the length, and a price for each resolution. Anything else is left out: a wrong
// request or a wrong price costs the owner money.
import { parse as parseYaml } from 'yaml';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const uniq = (list) => [...new Set(list)];
/** «google/gemini-omni-flash-1-2», «Google nano banana pro» → one spelling to compare names by. */
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^google/, '');

// ---------------------------------------------------------------- prices

/** Resolutions named in a price line: «1K / 2K (≤4.5 MP)», «1/2K», «720p». */
function resolutionsIn(text) {
  const t = String(text).replace(/\([^)]*\)/g, ' ').replace(/\b(\d)\s*\/\s*(\d)k\b/gi, '$1K $2K');
  return uniq((t.match(/\b(?:\d{3,4}p|\d(?:\.\d)?k)\b/gi) || []).map((r) => r.toUpperCase()));
}

/** Price list lines → [{ model, names, res, unit: 'second' | 'image' | null, ref, credits }]. */
export function priceRows(records) {
  const out = [];
  for (const r of records || []) {
    const kind = r?.interfaceType;
    const credits = Number(r?.creditPrice);
    if (!['video', 'image'].includes(kind) || !(credits > 0)) continue;
    const parts = String(r.modelDescription || '').split(',').map((s) => s.trim());
    const rest = parts.slice(1).join(', ').replace(/no video input/gi, '');
    const unit = /^per second$/i.test(r.creditUnit) ? 'second' : /^per (image|generation)$/i.test(r.creditUnit) ? 'image' : null;
    // What is added for each reference picture («reference image (each)», «input image»).
    const ref = kind === 'image' && unit === 'image' && /reference image|input image|^input\b/i.test(rest);
        // Prices of something else than the plain result: input video, silent video, HDR add-on, layers…
    if (!ref && /\binput\b|with video|no native audio|hdr|layer|segment|upscale|svg/i.test(rest)) continue;
    let model = null;
    try {
      model = new URL(r.anchor).searchParams.get('model');
    } catch {
      /* no link */
    }
    out.push({ kind, model, names: [norm(parts[0]), norm(parts[0] + (parts[1] || ''))], res: resolutionsIn(rest), unit, ref, credits });
  }
  return out;
}

/** Live price of one kie.ai model: { unit, byRes: {'720P': 9}, any, ref }, or null when not listed plainly. */
export function livePrice(rows, kieModel) {
  const key = norm(kieModel);
  let own = rows.filter((r) => r.model === kieModel);
  if (!own.some((r) => !r.ref)) own = rows.filter((r) => r.model === kieModel || r.names.includes(key));
  const units = uniq(own.filter((r) => !r.ref).map((r) => r.unit));
  if (units.length !== 1 || !units[0]) return null; // per video, per token or mixed: not a plain price
  const byRes = {};
  let any = null;
  // Two different prices for the same thing: take the dearer one, never promise less than is charged.
  for (const r of own) {
    if (r.ref) continue;
    if (!r.res.length) any = Math.max(any ?? 0, r.credits);
    for (const x of r.res) byRes[x] = Math.max(byRes[x] ?? 0, r.credits);
  }
  const ref = Math.max(0, ...own.filter((r) => r.ref).map((r) => r.credits));
  return { unit: units[0], byRes, any, ref };
}

// ---------------------------------------------------------------- docs → spec

/** Pages worth reading in docs.kie.ai/llms.txt. Google Veo is left out on purpose: not used. */
export function docUrls(llms) {
  const urls = [...String(llms || '').matchAll(/^- (?:Image|Video)\s+Models[^\n]*?\((https?:\/\/[^)\s]+\.md)\)/gm)].map((m) => m[1]);
  return uniq(urls).filter((u) => /\/market\//.test(u) && !/\/cn\/|veo|imagen|remix|gemini-omni-video|hailuo|callback|upscale|extend|remove-background|layer-|segment|moderation|avatar|lip-sync|omnihuman|infinitalk|motion-control|animate|transformation|draft|long-image|character|audio|video-to-video|videoedit|video-edit|topaz|transition/i.test(u));
}

/** The request schema inside a docs page, or null. */
function schemaOf(md) {
  const yaml = /```yaml\r?\n([\s\S]*?)\r?\n```/.exec(String(md || ''))?.[1];
  if (!yaml) return null;
  const doc = parseYaml(yaml, { logLevel: 'silent', maxAliasCount: 100 });
  for (const p of Object.values(doc?.paths || {})) {
    const s = p?.post?.requestBody?.content?.['application/json']?.schema;
    if (s?.properties?.input?.properties) return s;
  }
  return null;
}

const IMAGE_LISTS = ['reference_image_urls', 'reference_images', 'image_references', 'image_urls', 'input_urls', 'image_input', 'reference_image', 'images'];
const IMAGE_SINGLE = ['image_url', 'first_frame_url'];
const AUDIO_LISTS = ['reference_audio_urls', 'reference_audios', 'audio_references'];

function numbers(field) {
  if (!field) return null;
  if (Array.isArray(field.enum)) return field.enum.map(Number).filter((n) => n > 0).sort((a, b) => a - b);
  // «Video length in seconds: 6, 8, 10 or 12»: only these.
  const listed = /seconds: ((?:\d+, )+\d+(?: or \d+)?)/.exec(String(field.description || '').replace(/\s+/g, ' '));
  if (listed) return listed[1].split(/, | or /).map(Number);
  let [a, b] = [Number(field.minimum), Number(field.maximum)];
  if (!(a > 0 && b >= a)) {
    // «Without video input, the range is [2, 30]», «an integer from 4 to 30».
    const m = /\[(\d+),\s*(\d+)\]|\bfrom (\d+) to (\d+)/.exec(field.description || '');
    [a, b] = m ? [Number(m[1] || m[3]), Number(m[2] || m[4])] : [NaN, NaN];
  }
  return a > 0 && b >= a && b <= 120 ? range(a, b) : null;
}

/** One docs page → a plain spec that can be kept in a file, or null when it cannot be used safely. */
export function specOf(md, url = '') {
  const s = schemaOf(md);
  const model = s?.properties?.model?.enum?.[0];
  if (!model || s.properties.model.enum.length !== 1) return null;
  const { properties: f, required = [] } = s.properties.input;
  if (!f.prompt) return null;
  const kind = f.duration ? 'video' : 'image';
  const pick = (names) => names.find((n) => f[n]);
  const resolution = pick(['resolution', 'quality', 'size']);
  const ratiosOf = (name) => (f[name]?.enum || []).map(String).filter((r) => /^(\d+:\d+|auto|adaptive)$/.test(r));
  const ratio = ['aspect_ratio', 'ratio', 'image_size'].find((n) => ratiosOf(n).length);
  // A picture field that must be sent wins over an optional list.
  const must = IMAGE_SINGLE.find((n) => f[n] && required.includes(n));
  const list = must ? null : IMAGE_LISTS.find((n) => f[n]?.type === 'array');
  const single = must || (list ? null : pick(IMAGE_SINGLE));
  const audio = kind === 'video' ? pick(AUDIO_LISTS) : null;
  const known = ['prompt', 'duration', resolution, ratio, list, single, audio].filter(Boolean);
  if (required.some((r) => !known.includes(r) && f[r]?.default === undefined)) return null;
  const count = (name) => {
    const x = f[name] || {};
    return Number(x.maxItems) || Number(/up to (\d+)/i.exec(x.description || '')?.[1]) || 1;
  };
  const objectKey = (name) => (f[name]?.items?.type === 'object' ? Object.keys(f[name].items.properties || {}).find((k) => /_url$/.test(k)) || null : null);
  // How the text points at a reference: @image_1, @Image1, Image1; otherwise in words.
  const about = `${f.prompt.description || ''} ${f[list]?.description || ''} ${JSON.stringify(f[list]?.items?.properties?.ref_name || '')}`;
  const tag = /@image_\d|@image_N/i.test(about) ? 'under' : /ref_name|@Image\d/.test(about) ? 'at' : /@image(\d|N)/.test(about) ? 'lower' : /\bImage1\b/.test(about) ? 'plain' : 'words';
  const upper = (v) => String(v).toUpperCase();
  const durations = kind === 'video' ? numbers(f.duration) : null;
  if (kind === 'video' && !durations?.length) return null;
  // A resolution with strings attached («4K is available only for text-to-image», «at 1440p the maximum is 10») is not offered.
  const notes = `${f[resolution]?.description || ''} ${f.duration?.description || ''}`.replace(/\s+/g, ' ').split(/(?<=[.;])\s/);
  const limited = (r) => notes.some((n) => new RegExp(`\\b${r}\\b`, 'i').test(n) && /\bonly\b|maximum|\bmax\b|allow up to|up to \d+ (?:s|seconds)\b/i.test(n));
  const resolutions = resolution ? (f[resolution].enum || []).map(String).filter((r) => /^\d+(\.\d+)?[pk]$/i.test(r) && !limited(r)) : [];
  if (resolution && !resolutions.length && required.includes(resolution)) return null;
  return {
    url, model, kind,
    promptMax: Number(f.prompt.maxLength) || Number(/([\d,]{4,}) characters/.exec(f.prompt.description || '')?.[1]?.replace(/,/g, '')) || 5000,
    durations,
    durationText: f.duration?.type === 'string',
    resolution: resolutions.length ? resolution : null,
    resolutions: Object.fromEntries(resolutions.map((r) => [upper(r), r])),
    ratio: ratio || null,
    ratios: ratio ? ratiosOf(ratio) : [],
    images: list ? { field: list, max: count(list), min: required.includes(list) ? Number(f[list].minItems) || 1 : 0, key: objectKey(list) }
      : single ? { field: single, max: 1, min: required.includes(single) ? 1 : 0, single: true } : null,
    audios: audio ? { field: audio, max: count(audio), key: objectKey(audio) } : null,
    named: Boolean(f[list]?.items?.properties?.ref_name),
    tag,
    png: Boolean(f.output_format?.enum?.includes('png')),
    transparent: Boolean(f.background?.enum?.includes('transparent')),
    sound: kind === 'video' && Object.keys(f).some((k) => /audio/.test(k)) ? true : /\b(native|synchronized) audio|with sound|dialogue/i.test(md),
  };
}

// ---------------------------------------------------------------- specs → models

const MODE = /[-/](?:flash-|)?(text|image|reference|keyframe)-to-(?:video|image)$|[-/](?:image-edit|edit-image|edit)$/;
/** «pixverse-v7/text-to-video» → «pixverse-v7»: the endpoints of one model. */
export const baseOf = (model) => String(model).replace(/(text|image|reference|keyframe)-to-(video|image)$|(image-edit|edit-image|edit)$/, '').replace(/[-/]$/, '');
const modeOf = (model) => (/text-to-(video|image)$/.test(model) ? 'text' : MODE.test(model) ? (/reference-to-/.test(model) ? 'reference' : /keyframe/.test(model) ? 'keyframe' : 'image') : 'all');

/** Model line and version: «wan/3-0-video-prime» → { family: 'wan', version: 3 }. */
export function versionOf(model) {
  const s = baseOf(String(model).toLowerCase()).replace(/^(google|bytedance)\//, '').replace(/\//g, '-').replace(/-(video|image)(?=-|$)/g, '');
  const m = /^([a-z][a-z-]*?)-?[vq]?(\d+(?:[.-]\d(?!\d))?)(?=$|[^\d])/.exec(s);
  return m ? { family: m[1], version: Number(m[2].replace('-', '.')) } : { family: s, version: 0 };
}

const WORDS = { gpt: 'GPT', ltx: 'LTX', magi: 'MAGI', minimax: 'MiniMax', pixverse: 'PixVerse', happywan: 'HappyWan', happyhorse: 'HappyHorse', h3: 'H3' };
const FAMILIES = [[/kling/i, 'Kling'], [/wan/i, 'Alibaba Wan'], [/pixverse/i, 'PixVerse'], [/minimax|hailuo/i, 'MiniMax'], [/\bmagi/i, 'Sand AI MAGI'], [/happyhorse/i, 'HappyHorse'], [/muse/i, 'Meta Muse'],
  [/vidu/i, 'Vidu'], [/ltx/i, 'LTX'], [/grok/i, 'xAI Grok'], [/gpt/i, 'OpenAI'], [/qwen/i, 'Alibaba Qwen'], [/flux/i, 'FLUX'], [/seedream/i, 'ByteDance Seedream'], [/seedance/i, 'ByteDance Seedance'],
  [/banana|imagen/i, 'Google'], [/ideogram/i, 'Ideogram'], [/gemini/i, 'Gemini Omni']];
export const familyOf = (id) => FAMILIES.find(([re]) => re.test(id))?.[1] || 'Другие';

/** «ltx/2-5-pro» → «LTX 2.5 Pro». */
export function niceName(base, kind) {
  const words = String(base).replace(/^(google|bytedance)\//, '').replace(/(\d)-(\d)(?!\d)/g, '$1.$2').replace(/([a-z]{3,})(\d)/g, '$1-$2').split(/[/-]/).filter(Boolean)
    // «Kling 4.0» the picture model needs the word, «HappyWan Video» does not.
    .filter((w) => w !== 'video' || /muse/.test(base));
  if (kind === 'image' && !/image|seedream|banana|imagen|flux|ideogram/.test(base)) words.push('image');
  return words.map((w) => WORDS[w] || w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

const plural = (n, one, few, many) => (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);

/** The user's @image1 / @audio1 the way this model reads them. */
function retag(prompt, tag) {
  const cap = (k) => k.charAt(0).toUpperCase() + k.slice(1).toLowerCase();
  return prompt.replace(/@(image|video|audio)(\d+)(?!\d)/gi, (_, k, n) => ({
    under: `@${k.toLowerCase()}_${n}`, at: `@${cap(k)}${n}`, lower: `@${k.toLowerCase()}${n}`, plain: `${cap(k)}${n}`,
  }[tag] || `reference ${k.toLowerCase()} ${n}`));
}

/** Request `input` for one endpoint. */
export function buildInput(spec, { prompt, seconds, ratio, resolution, images = [], audios = [], transparent }) {
  const input = { prompt: retag(prompt, spec.tag) };
  if (spec.kind === 'video') input.duration = spec.durationText ? String(seconds) : seconds;
  if (spec.resolution) input[spec.resolution] = spec.resolutions[String(resolution).toUpperCase()] || resolution;
  if (spec.ratio && spec.ratios.includes(ratio)) input[spec.ratio] = ratio;
  const items = (list, conf, label) => list.map((u, i) => (conf.key ? { [conf.key]: u, ...(spec.named ? { ref_name: `${label}${i + 1}` } : {}) } : u));
  if (images.length && spec.images) input[spec.images.field] = spec.images.single ? images[0] : items(images, spec.images, 'Image');
  if (audios.length && spec.audios) input[spec.audios.field] = items(audios, spec.audios, 'Audio');
  if (spec.png) input.output_format = 'png';
  if (transparent && spec.transparent) input.background = 'transparent';
  return input;
}

const inter = (lists) => lists.reduce((a, b) => a.filter((x) => b.includes(x)));

/** The endpoints of one model as one studio model, or null when its price or limits do not add up. */
function assemble(base, specs, rows) {
  const kind = specs[0].kind;
  const by = Object.fromEntries(specs.map((s) => [modeOf(s.model), s]));
  const text = by.text || (by.all && !by.all.images?.min ? by.all : null);
  const withRefs = by.reference || by.all || by.image || null;
  const used = uniq([text, withRefs?.images ? withRefs : null].filter(Boolean));
  if (!used.length) return null;
  // Lengths and resolutions every used endpoint takes, with a price in each of them.
  const prices = used.map((s) => livePrice(rows, s.model));
  if (prices.some((p) => !p || p.unit !== (kind === 'video' ? 'second' : 'image'))) return null;
  const table = {};
  const own = used.filter((s) => s.resolution).map((s) => Object.keys(s.resolutions));
  const names = own.length ? inter(own) : uniq(prices.flatMap((p) => Object.keys(p.byRes)));
  const resolutions = names.length ? names : ['auto'];
  if (!own.length && resolutions.length > 1) return null; // priced by a size we cannot choose
  for (const r of resolutions) {
    const each = prices.map((p) => p.byRes[r] ?? p.any);
    if (each.every((x) => x > 0)) table[r] = Math.max(...each);
  }
  const offered = resolutions.filter((r) => table[r]);
  if (!offered.length) return null;
  const withRatio = used.filter((s) => s.ratio).map((s) => s.ratios);
  const ratios = withRatio.length ? inter(withRatio) : ['auto'];
  if (!ratios.length) return null;
  ratios.sort((a, b) => (b === '16:9') - (a === '16:9'));
  const refs = withRefs?.images ? withRefs : null;
  const forInput = ({ images = [], audios = [] } = {}) => (refs && (images.length || audios.length) ? refs : text || refs);
  const name = niceName(base, kind);
  const maxImages = refs?.images.max || 0;
  const common = {
    // «minimax-h3» makes both videos and pictures: two studio models, two ids.
    id: `kie/${base}${kind === 'image' && !/image/.test(base) ? '-image' : ''}`,
    name,
    family: familyOf(base),
    auto: true,
    kieModel: used[0].model,
    kieModelFor: (p) => forInput(p).model,
    resolutions: offered,
    maxImages,
    promptMax: Math.min(...used.map((s) => s.promptMax)),
    build: (p) => buildInput(forInput(p), p),
  };
  const res = offered[0] === 'auto' ? '' : `, ${offered.length > 1 ? `${offered[0]}–${offered.at(-1)}` : offered[0]}`;
  const pics = maxImages ? `; до ${maxImages} ${plural(maxImages, 'картинки', 'картинок', 'картинок')}` : '';
  if (kind === 'image') {
    return {
      ...common,
      description: `${name}${res}${pics}. Добавлена автоматически из kie.ai.`,
      ratios,
      sizes: Object.fromEntries(ratios.map((r) => [r, Object.fromEntries(offered.map((x) => [x, x]))])),
      transparent: used.every((s) => s.transparent),
      refCredits: Math.max(0, ...prices.map((p) => p.ref)),
      credits: (r) => table[r] ?? table[offered[0]],
    };
  }
  const durations = inter(used.map((s) => s.durations));
  if (!durations.length) return null;
  const maxAudios = refs?.audios?.max || 0;
  return {
    ...common,
    description: `${name}: видео ${durations[0]}–${durations.at(-1)} с${res}${pics}${maxAudios ? ` и ${maxAudios} аудио` : ''}. Добавлена автоматически из kie.ai.`,
    tagStyle: 'auto',
    sound: used.every((s) => s.sound),
    faces: false, // the docs do not say
    perSecond: true,
    durations,
    ratios,
    // Reference videos are billed by their own length: not offered for models read automatically.
    maxVideos: 0,
    maxAudios,
    ...(maxAudios ? { refRules: { audioNeedsImage: true } } : {}),
    textToVideo: Boolean(text),
    modes: [...(text ? ['text_to_video'] : []), ...(refs ? [by.reference || by.all === refs ? 'reference_to_video' : 'image_to_video'] : [])],
    credits: (r, seconds) => (table[r] ?? table[offered[0]]) * seconds,
  };
}

/**
 * Studio models from the docs specs: only the newest version of every line, without the ones the
 * hand-written catalog already has. Returns { models, skipped: [names that could not be read] }.
 */
export function assembleAll(specs, rows, handModels) {
  const known = new Set(handModels.flatMap((m) => [m.kieModel, m.kieModelFor?.({ images: ['x'] })]).filter(Boolean).map((x) => baseOf(x).replace(/\/flash$/, '-flash')));
  const newest = new Map();
  const see = (kind, model) => {
    const v = versionOf(model);
    const k = `${kind}:${v.family}`;
    if (v.version > (newest.get(k) ?? -1)) newest.set(k, v.version);
  };
  for (const s of specs) see(s.kind, s.model);
  for (const m of handModels) see(m.durations ? 'video' : 'image', m.kieModel);
  const groups = new Map();
  for (const s of specs) {
    const v = versionOf(s.model);
    if (v.version < newest.get(`${s.kind}:${v.family}`)) continue;
    const base = baseOf(s.model);
    if (known.has(base) || known.has(base.replace(/\/flash$/, '-flash'))) continue;
    const key = `${s.kind}:${base}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(s);
  }
  const models = [];
  const skipped = [];
  for (const [key, list] of groups) {
    const base = key.slice(key.indexOf(':') + 1);
    const m = assemble(base, list, rows);
    if (m) models.push(m);
    else skipped.push(niceName(base, list[0].kind));
  }
  return { models, skipped };
}
