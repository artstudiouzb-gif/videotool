// 888API sells one model through many channels (C3-happywan4-720p-sec, C8-HappyWan-720p, AZ-Happywan…),
// at prices that differ two to four times. A "line" is one model across all its 888API channels: the
// studio can let the app pick the channel ("auto"), and a task that failed on one channel can be sent
// once more to another channel of the same line.

import { UNCONFIRMED } from './stuck.js';

/** Lines by the model name. `not` keeps out other models whose names look alike (Flash, Fast, Mini). */
// A version («Magi 2») never takes in the next one («Magi 2.5»): they are different models.
export const LINES = [
  { key: 'happywan', name: 'HappyWan', re: /happy\s*wan/i, not: /prime/i },
  { key: 'seedance-2.6-flash', name: 'Seedance 2.6 Flash', re: /(seedance|sd)[\s_-]?2\.?6[\s_-]?flash/i },
  { key: 'seedance-2.6', name: 'Seedance 2.6', re: /(seedance|sd)[\s_-]?2\.?6/i, not: /flash|fast|mini|draft/i },
  { key: 'seedance-2.5-flash', name: 'Seedance 2.5 Flash', re: /(seedance|sd)[\s_-]?2\.?5[\s_-]?flash/i },
  { key: 'seedance-2.5', name: 'Seedance 2.5', re: /(seedance|sd)[\s_-]?2\.?5/i, not: /flash|fast|mini|draft/i },
  { key: 'seedance-2.0-fast', name: 'Seedance 2.0 Fast', re: /(seedance|sd)[\s_-]?2\.0.*fast/i, not: /mini/i },
  { key: 'seedance-2.0-mini', name: 'Seedance 2.0 Mini', re: /(seedance|sd)[\s_-]?2\.0.*mini/i },
  { key: 'seedance-2.0', name: 'Seedance 2.0', re: /(seedance|sd)[\s_-]?2\.0/i, not: /fast|mini/i },
  { key: 'wan-3', name: 'Wan 3', re: /(^|[^a-z])wan[\s_.-]?3(?!\.[1-9])|^w3-/i, not: /happy/i },
  { key: 'kling-4.5', name: 'Kling 4.5', re: /kling[\s_-]?4\.5/i },
  { key: 'muse-video-2', name: 'Muse Video 2.0', re: /muse[\s_-]?video[\s_-]?2(?!\.[1-9])/i },
  { key: 'magi-2.5', name: 'Magi 2.5', re: /magi[\s_-]?2\.5/i },
  { key: 'magi-2', name: 'Magi 2', re: /magi[\s_-]?2(?!\.[1-9])/i },
  { key: 'minimax-h3', name: 'MiniMax H3', re: /minimax[\s_-]?h3|h3video|^mx-h3$|minimax-h3/i },
];

/** The line of an 888API model, or null. */
export function lineOf(model) {
  if (!model || (model.provider || '888') !== '888') return null;
  const id = String(model.id || '');
  for (const l of LINES) if (l.re.test(id) && !(l.not && l.not.test(id))) return l;
  return null;
}

// Tags that say how a channel is sold, not which model it is.
const TAG_NOISE = /^(video|\d{3,4}p|[248]k|per-?second|persecond|per-?call|recommended|new-listed|special-offer|face|full|fullparam|stable|multimodal|vertical|\d+s|\d{3}|omni|special|deal|sec|call)$/;
// Kinds of a model that are a different model (Seedance 2.5 vs Seedance 2.5 Flash).
const TAG_KIND = /^(flash|fast|mini|pro|lite|turbo|prime|plus|max|ultra)$/;

/** «pixverse» → «Pixverse», «seedance3.0flash» → «Seedance 3.0 Flash». */
function tagName(s) {
  return s
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)([a-z])/g, '$1 $2')
    .replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/**
 * A line read from 888API's own tags ("video,pixverse,720p"), for models no LINES entry knows:
 * a model 888API adds later gets its auto choice without a new release. Null when the tags say nothing.
 */
export function tagLineOf(model) {
  if (!model || (model.provider || '888') !== '888') return null;
  const tags = String(model.tags || '').toLowerCase().split(/[,，\s]+/).filter(Boolean);
  const words = tags.filter((t) => !TAG_NOISE.test(t));
  const baseTag = words.find((t) => !TAG_KIND.test(t) && /[a-z]/.test(t));
  if (!baseTag) return null;
  const base = baseTag.replace(/(\d)\.0\b/g, '$1');
  const kinds = words.filter((t) => TAG_KIND.test(t));
  // «seedance2.6flash»: the kind is already in the tag.
  const kind = kinds.find((k) => !base.endsWith(k)) || '';
  const id = String(model.id || '').toLowerCase();
  // A kind the name says but the tags leave out still makes another model (Prime, Flash…).
  const named = !kind && (id.match(/(flash|fast|mini|prime|turbo|lite)/) || [])[1];
  const k = kind || (named && !base.endsWith(named) ? named : '');
  const key = `tag-${base}${k ? `-${k}` : ''}`;
  // A known model's spelling (HappyWan); a seller prefix (kk-muse) is not part of the name.
  const known = LINES.find((l) => l.re.test(baseTag));
  const name = `${known ? known.name : tagName(baseTag.replace(/^[a-z]{1,3}-(?=[a-z])/, ''))}${k ? ` ${tagName(k)}` : ''}`;
  return { key, name };
}

/**
 * Mark every 888API model that shares its line with another one: `line: { key, name }`.
 * Known lines come first (LINES, by the model name); the rest are grouped by 888API's tags.
 */
export function linkLines(models) {
  const byLine = new Map();
  for (const m of models) {
    let l = lineOf(m);
    if (l) m.lineName = l.name; // a readable name even for a model sold through one channel only
    else l = tagLineOf(m);
    if (!l) continue;
    if (!byLine.has(l.key)) byLine.set(l.key, { name: l.name, list: [] });
    byLine.get(l.key).list.push(m);
  }
  for (const [key, { name, list }] of byLine) {
    if (list.length < 2) continue;
    for (const m of list) {
      m.line = { key, name };
      if (!m.lineName) m.lineName = name;
    }
  }
}

// Kinds of a model that make it another model. The word must stand alone: "minimax" is not a "max".
const KIND_WORDS = /(?<![a-z])(flash|fast|mini|pro|lite|turbo|prime|plus|max|ultra|multi|master)(?![a-z])/g;

/**
 * One key for the same model at different services ("Kling 4.0" at kie.ai and Brioi, "Seedance 2.5"
 * at 888API and Brioi), or null when the name does not say the version for sure.
 */
export function crossKey(model) {
  if (!model) return null;
  const on888 = (model.provider || '888') === '888';
  const text = String((on888 ? model.id : model.name) || '').toLowerCase();
  const line = LINES.find((l) => l.re.test(text) && !(l.not && l.not.test(text)));
  const kinds = [...new Set(text.match(KIND_WORDS) || [])].filter((k) => !line?.key.endsWith(k)).sort();
  if (line) return [line.key, ...kinds].join('+');
  // 888API's own names say little outside the known lines; the other catalogs are written by hand.
  return on888 || !text ? null : text.replace(/\bpreview\b/, '').replace(/[\s_-]+/g, ' ').trim();
}

/** The text or a file was refused: another service is not a way around moderation. */
export function contentRefusal(message) {
  return NOT_RETRYABLE.some((re) => re !== NO_MONEY && re.test(String(message || '')));
}

const NO_MONEY = /token quota is not enough|余额不足|额度不足|insufficient (balance|quota)/i;
/** Errors that another channel will not cure: the text or a file was refused, or there is no money. */
const NOT_RETRYABLE = [
  /审核|敏感|违规|违禁|内容安全|不合规|moderation|content policy|safety|sensitive/i,
  /真人|人脸|\bface\b|real person/i,
  /reference_missing|REFERENCE_(ACCESS_DENIED|UNREADABLE)|素材无法读取|video_reference_unavailable/i,
  NO_MONEY,
  /copyright|版权|celebrit|名人/i,
  UNCONFIRMED, // it may still be made: a second one would be paid twice
];

/** True when sending the same request to another channel may well succeed. */
export function retryableError(message) {
  const s = String(message || '');
  return !NOT_RETRYABLE.some((re) => re.test(s));
}
