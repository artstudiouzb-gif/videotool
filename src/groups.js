// One model at every service that sells it: «Kling 4.5» at 888API, kie.ai and Brioi is one entry of the
// model picker, with the services and their prices inside. Only for showing: what is sent is always
// the exact model of one service.
import { LINES, crossKey, lineOf, tagLineOf } from './channels.js';

// Models the services name differently.
const VIDEO = [
  { key: 'happywan-prime', name: 'HappyWan Prime', re: /happy\s*wan.*prime/i },
  { key: 'wan-3-prime', name: 'Wan 3 Prime', re: /wan[\s_.-]?3.*prime/i },
  { key: 'pixverse-7', name: 'PixVerse V7', re: /pixverse[\s_-]?v?7/i },
  { key: 'muse-video-2', name: 'Muse Video 2.0', re: /muse[\s_-]?video[\s_-]?2(?!\.[1-9])/i, best: 10 },
  { key: 'grok-video-1.5', name: 'Grok Imagine Video 1.5', re: /grok[\s_-]?imagine.*1\.5/i },
];

const IMAGE = [
  { key: 'nano-banana-lite', name: 'Nano Banana Lite', re: /nano[\s-]?banana[\s-]?lite/i },
  { key: 'nano-banana-pro', name: 'Nano Banana Pro', re: /nano[\s-]?banana[\s-]?pro/i },
  { key: 'nano-banana-3.1', name: 'Nano Banana 3.1', re: /nano[\s-]?banana[\s-]?3\.1/i },
  { key: 'nano-banana-3', name: 'Nano Banana 3', re: /nano[\s-]?banana[\s-]?3/i },
  { key: 'nano-banana-2.1', name: 'Nano Banana 2.1', re: /nano[\s-]?banana[\s-]?2\.1/i },
  { key: 'nano-banana-2', name: 'Nano Banana 2', re: /nano[\s-]?banana[\s-]?2/i },
  { key: 'seedream-5.5', name: 'Seedream 5.5', re: /seedream[\s-]?5\.5/i },
  { key: 'seedream-5-pro', name: 'Seedream 5.0 Pro', re: /seedream[\s-]?5\.0[\s-]?pro/i },
  ...['2.6', '2.5'].flatMap((v) => [
    { key: `gpt-image-${v}-sunburst`, name: `GPT Image ${v} Sunburst`, re: new RegExp(`image[\\s-]?${v}.*sunburst`, 'i') },
    { key: `gpt-image-${v}-flare`, name: `GPT Image ${v} Flare`, re: new RegExp(`image[\\s-]?${v}.*flare`, 'i') },
    { key: `gpt-image-${v}`, name: `GPT Image ${v}`, re: new RegExp(`(^|gpt[\\s-]?)image[\\s-]?${v}`, 'i') },
  ]),
  { key: 'gpt-image-2', name: 'GPT Image 2', re: /gpt[\s-]?image[\s-]?2(?!\.)/i },
  { key: 'midjourney-8.2', name: 'Midjourney V8.2', re: /midjourney[\s-]?v?8\.2/i },
  { key: 'midjourney-8', name: 'Midjourney V8', re: /midjourney[\s-]?v?8/i },
  { key: 'midjourney', name: 'Midjourney', re: /midjourney/i },
  { key: 'flux-3-klein', name: 'Flux 3 Klein', re: /flux[\s-]?3[\s-]?klein/i },
  { key: 'flux-3', name: 'Flux 3', re: /flux[\s-]?3/i },
  { key: 'grok-image-2', name: 'Grok Imagine 2', re: /grok[\s-]?imagine.*2/i },
  { key: 'muse-image-2', name: 'Muse Image 2.0', re: /muse[\s-]?image[\s-]?2/i },
  { key: 'kling-image-o3', name: 'Kling Image O3', re: /kling[\s-]?image[\s-]?o3/i },
  { key: 'kling-image-4', name: 'Kling Image 4.0', re: /kling([\s-]?image[\s-]?4|[\s-]?4\.0[\s-]?image)/i },
  { key: 'qwen-image', name: 'Qwen Image', re: /qwen[\s-]?image/i },
];

// One name and one badge for a maker the services spell differently (888API partly in Chinese).
const FAMILIES = [
  [/seedance/i, 'Seedance'], [/seedream/i, 'Seedream'], [/nano[\s-]?banana/i, 'Nano Banana'], [/gemini omni/i, 'Gemini Omni'],
  [/gpt|^image\s?2/i, 'GPT Image'], [/midjourney/i, 'Midjourney'], [/flux/i, 'FLUX'], [/grok/i, 'Grok'], [/muse/i, 'Muse'],
  [/kling/i, 'Kling'], [/qwen/i, 'Qwen'], [/happy\s*wan/i, 'HappyWan'], [/happyhorse/i, 'HappyHorse'], [/wan\b|wan[\s-]?\d/i, 'Wan'],
  [/minimax/i, 'MiniMax'], [/magi/i, 'Magi'], [/pixverse/i, 'PixVerse'], [/vidu/i, 'Vidu'], [/ltx/i, 'LTX'], [/ideogram/i, 'Ideogram'],
];

const plain = (name) => String(name || '').replace(/\s*·.*$/, '').replace(/\s+Preview\b/i, '').trim();

/** `{ key, name, family }` of the picker's entry this model belongs to; `best` — seconds up to which its story holds. */
/** The model an id belonged to, when the id itself is in no price list any more. */
export function groupById(id, provider = /^(kie|brioi)\//.exec(id)?.[1] || '888') {
  const { key, name } = groupOf({ id, provider, name: id.replace(/^(kie|brioi)\//, '') });
  return { key, name };
}
export function groupOf(model, kind = 'video') {
  const text = model.provider === '888' || !model.provider ? model.id : model.name || model.id;
  const known = (kind === 'image' ? IMAGE : VIDEO).find((g) => g.re.test(text));
  let g = known && { key: known.key, name: known.name, ...(known.best ? { best: known.best } : {}) };
  if (!g && kind === 'video') {
    // 888API's channels stay in the line they are sold and replaced in.
    const l = model.line || lineOf(model) || tagLineOf(model);
    const key = l?.key || crossKey(model);
    if (key) g = { key, name: LINES.find((x) => x.key === key)?.name || l?.name || plain(model.name || model.id) };
  }
  g ||= { key: plain(text).toLowerCase(), name: plain(text) };
  return { ...g, family: FAMILIES.find(([re]) => re.test(g.name))?.[1] || model.family || g.name };
}
