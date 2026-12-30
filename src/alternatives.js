// A video failed at one service: the same model with the same settings at another one, offered with
// its price. Nothing is sent by itself — only when the user presses the button.
import { db } from './db.js';
import { crossKey, contentRefusal } from './channels.js';
import { enabled, label } from './providers.js';
import { findModel, videoModels, modelRating, modelDown } from './pricing.js';
import { checkReferences } from './specRules.js';
import * as media from './media.js';
import * as jobs from './jobs.js';

const SLOTS = ['images', 'videos', 'audios'];

/** The cheapest working match at every other service: [{ provider, label, model, name, priceUzs }]. */
export function alternatives(user, row) {
  if (row.kind !== 'video' || row.status !== 'failed' || contentRefusal(row.error)) return [];
  const key = crossKey(findModel(row.model) || { id: row.model, provider: row.provider, name: '' });
  if (!key) return [];
  const p = JSON.parse(row.params || '{}');
  if (p.extend) return []; // only the service that made the video can add to it
  // The files must still be in the library: links of one service mean nothing to another.
  if (SLOTS.some((s) => (p[s]?.length || 0) !== (p.refs?.[s]?.length || 0))) return [];
  let files;
  try {
    files = media.describeRefs(user, p.refs);
  } catch {
    return [];
  }
  const best = new Map();
  for (const m of videoModels()) {
    if (m.provider === row.provider || !enabled(m.provider) || crossKey(m) !== key) continue;
    if (modelRating(m, modelDown(m.id)).failing || checkReferences(m.refRules, files, { frames: Boolean(p.frames) })) continue;
    // Settings must be the very same: no silent change of quality or length.
    if (p.resolution && !m.resolutions.includes(p.resolution)) continue;
    let priceUzs;
    try {
      ({ priceUzs } = jobs.quote(requestOf(row, p, m.id)));
    } catch {
      continue; // this model cannot make this video
    }
    if (!(best.get(m.provider)?.priceUzs <= priceUzs)) {
      best.set(m.provider, { provider: m.provider, label: label(m.provider), model: m.id, name: m.name || m.id, priceUzs });
    }
  }
  return [...best.values()].sort((a, b) => a.priceUzs - b.priceUzs);
}

function requestOf(row, p, model) {
  const input = { model, prompt: row.prompt, seconds: p.seconds, ratio: p.ratio, resolution: p.resolution, frames: p.frames, refVideoSeconds: p.refVideoSeconds };
  for (const s of SLOTS) input[s] = p[s];
  return input;
}

const sending = new Set(); // a double click must not pay twice

/** Make it at the chosen service. Refuses when the price has grown since the button was shown. */
export async function createAlternative(user, row, body) {
  if (sending.has(row.id)) throw new jobs.UserError('BUSY', 'Уже отправляется', 409);
  sending.add(row.id);
  try {
    return await send(user, row, body);
  } finally {
    sending.delete(row.id);
  }
}

async function send(user, row, { model, priceUzs, confirmOverBudget }) {
  const alt = alternatives(user, row).find((a) => a.model === String(model));
  if (!alt) throw new jobs.UserError('NO_ALTERNATIVE', 'Этот вариант больше недоступен', 409);
  if (!(Number(priceUzs) >= alt.priceUzs)) throw new jobs.UserError('PRICE_CHANGED', 'Цена изменилась — проверьте её и нажмите ещё раз', 409);
  const p = JSON.parse(row.params || '{}');
  const urls = await media.resolveVideoRefs(user, p.refs, alt.provider);
  const job = await jobs.createJob(user.id, { ...requestOf(row, p, alt.model), ...urls, sourceRefs: p.refs, confirmOverBudget: Boolean(confirmOverBudget) });
  const folder = db.prepare('SELECT folder_id FROM media_folder_items WHERE user_id = ? AND ref = ?').get(user.id, `j:${row.id}`);
  if (folder) media.moveToFolder(user.id, [`j:${job.id}`], folder.folder_id);
  return job;
}
