// Protection from paying twice for one press of the button: a double click, a second tab, a request
// repeated after a lost connection. Three layers:
//   requestKey  — the browser's own number of the press: the same number gets the same answer, no new job;
//   in flight   — an identical request while the first one is still being sent is refused;
//   just made   — an identical request soon after is refused until the user says «yes, once more».
import crypto from 'node:crypto';
import { db, now } from './db.js';
import { UserError } from './jobs.js';
import { findModel } from './pricing.js';

/** An identical video or picture younger than this (or still being made) is asked about first. */
export const RECENT_SECONDS = 5 * 60;
const RUNNING_SECONDS = 2 * 3600;
const KEY_TTL = 10 * 60 * 1000;

const inFlight = new Set();
const answers = new Map(); // user:requestKey → { at, promise }

/** What does not change the result: confirmations, the folder, the measured length of the files. */
const IGNORED = new Set(['confirmOverBudget', 'confirmDuplicate', 'requestKey', 'folderId', 'refVideoSeconds']);

function plain(value) {
  if (Array.isArray(value)) return value.map(plain);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((k) => [k, plain(value[k])]).filter(([, v]) => v !== undefined && v !== null && v !== false && v !== '' && !(Array.isArray(v) && !v.length) && !(v.constructor === Object && !Object.keys(v).length)));
  }
  return typeof value === 'string' ? value.trim() : value;
}

/** One line for «the same request»: same kind, model, text, settings and files. */
export function fingerprint(kind, input = {}) {
  const body = Object.fromEntries(Object.entries(input).filter(([k]) => !IGNORED.has(k)));
  // With the auto channel the model id moves between channels of one model: compare the model itself.
  if (body.autoChannel) body.model = findModel(String(body.model || ''))?.line?.key || body.model;
  return crypto.createHash('sha1').update(`${kind}:${JSON.stringify(plain(body))}`).digest('hex');
}

function recentTwin(userId, print) {
  const t = now();
  return db.prepare(
    `SELECT id, created_at, status FROM jobs
      WHERE user_id = ? AND fingerprint = ? AND status != 'failed'
        AND (created_at > ? OR (created_at > ? AND status IN ('submitting', 'queued', 'in_progress')))
      ORDER BY created_at DESC LIMIT 1`,
  ).get(userId, print, t - RECENT_SECONDS, t - RUNNING_SECONDS);
}

function duplicate(twin) {
  const err = new UserError('DUPLICATE', 'Такой же запрос уже запущен. Чтобы не заплатить дважды, второй не отправлен', 409);
  err.details = twin ? { jobId: twin.id, secondsAgo: Math.max(0, now() - twin.created_at), running: twin.status !== 'completed' } : { running: true, sending: true };
  return err;
}

/**
 * Run `make` (creates and returns a job) once for this request. Throws UserError DUPLICATE for a twin,
 * unless the user confirmed it (`confirmDuplicate`; the over-budget question comes after this one, so
 * its «yes» counts too).
 */
export function once(userId, kind, input, make) {
  const key = typeof input?.requestKey === 'string' && /^[\w-]{8,64}$/.test(input.requestKey) ? `${userId}:${input.requestKey}` : null;
  const old = key && answers.get(key);
  if (old) return old.promise;
  const promise = (async () => {
    const print = fingerprint(kind, input);
    const slot = `${userId}:${print}`;
    if (inFlight.has(slot)) throw duplicate(null);
    const twin = input?.confirmDuplicate || input?.confirmOverBudget ? null : recentTwin(userId, print);
    if (twin) throw duplicate(twin);
    inFlight.add(slot);
    try {
      const job = await make();
      if (job?.id) db.prepare('UPDATE jobs SET fingerprint = ? WHERE id = ?').run(print, job.id);
      return job;
    } finally {
      inFlight.delete(slot);
    }
  })();
  if (key) {
    const t = Date.now();
    for (const [k, v] of answers) if (t - v.at > KEY_TTL) answers.delete(k);
    answers.set(key, { at: t, promise });
    // A refusal is not an answer to keep: the same press may be sent again after «yes».
    promise.catch(() => answers.delete(key));
  }
  return promise;
}
