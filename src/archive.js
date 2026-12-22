// «Мои видео»: the whole history, page by page, with filters and search done here.
import { db } from './db.js';
import { publicJob } from './jobs.js';

// SQLite's own lower() knows only Latin letters.
db.function('ulower', { deterministic: true }, (s) => String(s ?? '').toLowerCase());

const FILTERS = {
  all: '1',
  done: `status = 'completed'`,
  active: `status IN ('submitting','queued','in_progress','review')`,
  failed: `status = 'failed'`,
};

/**
 * A page of the user's jobs, newest first. The cursor carries the time and the id: several jobs may
 * be made in the same second. The first page comes with counts per filter for the same search.
 * `active` adds unfinished jobs older than the page, so the studio keeps following them.
 */
export function listJobs(userId, { kind = 'video', filter = 'all', q = '', cursor = '', limit = 30, active = false } = {}) {
  const where = ['user_id = ?', 'kind = ?'];
  const args = [userId, kind];
  const search = String(q).trim().toLowerCase().slice(0, 200);
  if (search) {
    where.push(`instr(ulower(prompt || ' ' || model), ?) > 0`);
    args.push(search);
  }
  const base = where.join(' AND ');
  const cond = FILTERS[filter] || FILTERS.all;
  const at = /^(\d{1,12})_([\w-]{1,64})$/.exec(String(cursor));
  const rows = db
    .prepare(`SELECT * FROM jobs WHERE ${base} AND ${cond} ${at ? 'AND (created_at < ? OR (created_at = ? AND id < ?))' : ''}
              ORDER BY created_at DESC, id DESC LIMIT ?`)
    .all(...args, ...(at ? [Number(at[1]), Number(at[1]), at[2]] : []), limit + 1);
  const more = rows.length > limit;
  if (more) rows.pop();
  const last = rows.at(-1);
  const out = { nextCursor: more ? `${last.created_at}_${last.id}` : null };
  if (!at) {
    out.counts = db
      .prepare(`SELECT COUNT(*) AS "all", ${Object.keys(FILTERS).filter((k) => k !== 'all').map((k) => `COALESCE(SUM(${FILTERS[k]}), 0) AS ${k}`).join(', ')} FROM jobs WHERE ${base}`)
      .get(...args);
  }
  if (active && more) {
    const have = new Set(rows.map((r) => r.id));
    rows.push(...db.prepare(`SELECT * FROM jobs WHERE ${base} AND ${FILTERS.active} ORDER BY created_at DESC, id DESC LIMIT 100`).all(...args).filter((r) => !have.has(r.id)));
  }
  out.jobs = rows.map(publicJob);
  return out;
}
