// 888API notices (https://888api.xin/rankings?view=notices): new channels, price changes, maintenance,
// channels taken off sale. They come in Chinese; each one is translated once into Russian and Uzbek by
// the cheapest 888API text model (the one prompt help uses) and kept here. Shown to admins only: a
// resold copy's clients have no business seeing the supplier and its prices in yuan.
import crypto from 'node:crypto';
import { config } from './config.js';
import { db, now, getSetting, setSetting } from './db.js';
import * as api from './api888.js';
import { textModel, textCostCny, currentRate } from './pricing.js';

db.exec(`
CREATE TABLE IF NOT EXISTS notices (
  id            TEXT PRIMARY KEY,
  published_at  INTEGER NOT NULL,
  kind          TEXT NOT NULL DEFAULT 'info',
  title         TEXT NOT NULL DEFAULT '',
  body          TEXT NOT NULL DEFAULT '',
  title_ru      TEXT,
  body_ru       TEXT,
  title_uz      TEXT,
  body_uz       TEXT,
  translated_at INTEGER,
  fails         INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notices_published ON notices(published_at DESC);
`);

/** How many of the newest notices are translated and listed; older ones stay out (no paying for the archive). */
export const KEEP = 40;
const BATCH = 4;
const MAX_FAILS = 3;

const decode = (s) =>
  s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, '&');

/** «发布于 2026-12-21 19:27» is Beijing time (UTC+8). */
function beijingTime(text) {
  const m = /(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})/.exec(text);
  if (!m) return null;
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4] - 8, +m[5]) / 1000);
}

/** What kind of news it is, from the Chinese wording: removed, maintenance, back, price, new. */
export function noticeKind(text) {
  if (/下架|停售|下线|退役/.test(text)) return 'delisted';
  if (/恢复|已修复|重新上线|重新开放/.test(text)) return 'restored';
  if (/维护|暂停|故障|异常/.test(text)) return 'maintenance';
  if (/调价|涨价|降价|价格调整|改价|售价调整|计费调整/.test(text)) return 'price';
  if (/新增|上线|上架|上新|发布|推出/.test(text)) return 'new';
  return 'info';
}

/** The notices page HTML → [{id, publishedAt, title, body, kind}], newest first as 888API lists them. */
export function parseNotices(html) {
  if (typeof html !== 'string') return [];
  const out = [];
  const parts = html.split(/(?=<div data-notice=")/);
  for (const part of parts) {
    const idm = /^<div data-notice="([^"]+)"/.exec(part);
    if (!idm) continue;
    const id = idm[1].slice(0, 120);
    // The «stable models» list is long and already used for the studio's ratings: not a news item.
    if (/recommendation/i.test(id)) continue;
    const titleHtml = /<strong>([\s\S]*?)<\/strong>/.exec(part)?.[1] || '';
    const title = decode(titleHtml.replace(/<[^>]+>/g, '')).replace(/^【|】$/g, '').trim();
    let text = part
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(p|div|li)>/gi, '\n')
      .replace(/<strong>[\s\S]*?<\/strong>\s*[:：]?/, '')
      .replace(/<[^>]+>/g, '');
    text = decode(text);
    const publishedAt = beijingTime(text);
    const body = text
      .replace(/发布于\s*\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}/, '')
      .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n')
      .slice(0, 3000);
    if (!publishedAt || (!title && !body)) continue;
    const kind = noticeKind(title);
    out.push({ id, publishedAt, title: title.slice(0, 300), body, kind: kind !== 'info' ? kind : noticeKind(body) });
  }
  return out;
}

/** Store the notices we have not seen yet; returns how many were new. */
export function storeNotices(list) {
  const ins = db.prepare(
    `INSERT INTO notices(id, published_at, kind, title, body, created_at) VALUES(?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title_ru = CASE WHEN notices.title = excluded.title AND notices.body = excluded.body THEN notices.title_ru END,
       body_ru = CASE WHEN notices.title = excluded.title AND notices.body = excluded.body THEN notices.body_ru END,
       title_uz = CASE WHEN notices.title = excluded.title AND notices.body = excluded.body THEN notices.title_uz END,
       body_uz = CASE WHEN notices.title = excluded.title AND notices.body = excluded.body THEN notices.body_uz END,
       translated_at = CASE WHEN notices.title = excluded.title AND notices.body = excluded.body THEN notices.translated_at END,
       title = excluded.title, body = excluded.body, kind = excluded.kind, published_at = excluded.published_at`,
  );
  const known = new Set(db.prepare('SELECT id FROM notices').all().map((r) => r.id));
  let fresh = 0;
  const t = now();
  for (const n of list) {
    if (!known.has(n.id)) fresh++;
    ins.run(n.id, n.publishedAt, n.kind, n.title, n.body, t);
  }
  return fresh;
}

const SYSTEM =
  'You translate service notices of 888API, a Chinese gateway to AI video and image models, for its users in Uzbekistan. ' +
  'Input: a JSON array of {id, title, body} in Chinese. Output: only a JSON array of ' +
  '{"id": same id, "ru": {"title": ..., "body": ...}, "uz": {"title": ..., "body": ...}}, no other text. ' +
  'ru is Russian, uz is Uzbek in the Latin alphabet. Keep model names, call IDs, channel names, numbers, seconds and resolutions exactly as written. ' +
  'Write prices in yuan as «¥4.50» (元/条 is per video: «за ролик» / «har bir rolik uchun»; 元/秒 is per second: «за секунду» / «soniyasiga»). ' +
  'Times in the text are Beijing time. Keep line breaks. Be short and plain, like a status message.';

function parseAnswer(text) {
  const s = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const start = s.indexOf('[');
  const end = s.lastIndexOf(']');
  if (start < 0 || end <= start) return null;
  try {
    const arr = JSON.parse(s.slice(start, end + 1));
    return Array.isArray(arr) ? arr : null;
  } catch {
    return null;
  }
}

const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** The owner who pays for the translations in «Расходы»: the first admin. */
const ownerId = () => db.prepare('SELECT id FROM users WHERE is_admin = 1 ORDER BY id LIMIT 1').get()?.id ?? null;

async function translateBatch(model, batch) {
  const { data: res, requestId } = await api.chatCompletion({
    model: model.id,
    messages: [
      { role: 'system', content: SYSTEM },
      { role: 'user', content: JSON.stringify(batch.map((n) => ({ id: n.id, title: n.title, body: n.body }))) },
    ],
    max_tokens: 4000,
    temperature: 0.1,
  });
  const answer = parseAnswer(res?.choices?.[0]?.message?.content);
  const byId = new Map((answer || []).filter((a) => a && typeof a.id === 'string').map((a) => [a.id, a]));
  const t = now();
  const save = db.prepare('UPDATE notices SET title_ru = ?, body_ru = ?, title_uz = ?, body_uz = ?, translated_at = ? WHERE id = ?');
  const fail = db.prepare('UPDATE notices SET fails = fails + 1 WHERE id = ?');
  let done = 0;
  for (const n of batch) {
    const a = byId.get(n.id);
    const ru = { title: str(a?.ru?.title, 300), body: str(a?.ru?.body, 4000) };
    const uz = { title: str(a?.uz?.title, 300), body: str(a?.uz?.body, 4000) };
    if ((ru.title || ru.body) && (uz.title || uz.body)) {
      save.run(ru.title, ru.body, uz.title, uz.body, t, n.id);
      done++;
    } else fail.run(n.id);
  }
  // Every yuan shows in «Расходы», like prompt help.
  const cny = textCostCny(model, res?.usage);
  const owner = ownerId();
  if (owner != null && cny > 0) {
    const rate = currentRate();
    db.prepare(
      `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, progress, created_at, updated_at, completed_at, request_id)
       VALUES(?, ?, 'text', ?, ?, ?, 'completed', ?, ?, ?, 100, ?, ?, ?, ?)`,
    ).run(
      crypto.randomUUID(), owner, model.id, `Перевод уведомлений 888API (${batch.length})`,
      JSON.stringify({ mode: 'notices', usage: res?.usage || null }),
      config.personalMode ? Math.round(cny * rate) : 0, cny, rate, t, t, t,
      requestId ? String(requestId).slice(0, 200) : null,
    );
  }
  return done;
}

let running = null;

/** Translate the newest untranslated notices. One run at a time; a notice that keeps failing is left in Chinese. */
export function translatePending() {
  if (running) return running;
  running = (async () => {
    const model = config.apiKey ? textModel() : null;
    if (!model) return 0;
    const pending = db.prepare(
      `SELECT id, title, body FROM (SELECT * FROM notices ORDER BY published_at DESC LIMIT ?)
       WHERE translated_at IS NULL AND fails < ? ORDER BY published_at DESC`,
    ).all(KEEP, MAX_FAILS);
    let done = 0;
    for (let i = 0; i < pending.length; i += BATCH) {
      try {
        done += await translateBatch(model, pending.slice(i, i + BATCH));
      } catch (err) {
        console.warn('[notices] translation failed:', err.message);
        const fail = db.prepare('UPDATE notices SET fails = fails + 1 WHERE id = ?');
        for (const n of pending.slice(i, i + BATCH)) fail.run(n.id);
      }
    }
    return done;
  })().finally(() => {
    running = null;
  });
  return running;
}

/**
 * New notices page from 888API: store it. Called with each fetch of the notices (every 30 min).
 * Translation waits until an admin opens the list, so nothing is paid for notices nobody reads.
 */
export function sync(html) {
  const list = parseNotices(html);
  if (!list.length) return 0;
  return storeNotices(list);
}

const seenKey = (userId) => `notices_seen_${userId}`;
/** Before the first visit only the last three days count as unread, not the whole archive. */
const seenAt = (userId) => Number(getSetting(seenKey(userId), 0)) || now() - 3 * 86400;

/** The newest notices in the reader's language (Chinese until translated) and how many are unread. */
export function listNotices(userId, lang = 'ru') {
  const l = lang === 'uz' ? 'uz' : 'ru';
  const seen = seenAt(userId);
  const rows = db.prepare('SELECT * FROM notices ORDER BY published_at DESC LIMIT ?').all(KEEP);
  return {
    seenAt: seen,
    unread: rows.filter((r) => r.published_at > seen).length,
    pending: rows.filter((r) => !r.translated_at && r.fails < MAX_FAILS).length,
    notices: rows.map((r) => ({
      id: r.id,
      publishedAt: r.published_at,
      kind: r.kind,
      translated: Boolean(r.translated_at),
      title: (r.translated_at && r[`title_${l}`]) || r.title,
      body: (r.translated_at && r[`body_${l}`]) || r.body,
      original: { title: r.title, body: r.body },
      unread: r.published_at > seen,
    })),
  };
}

export function unreadCount(userId) {
  const seen = seenAt(userId);
  return db.prepare('SELECT COUNT(*) AS c FROM (SELECT published_at FROM notices ORDER BY published_at DESC LIMIT ?) WHERE published_at > ?').get(KEEP, seen).c;
}

export function markSeen(userId) {
  const top = Math.max(db.prepare('SELECT MAX(published_at) AS t FROM notices').get()?.t || 0, seenAt(userId));
  setSetting(seenKey(userId), top);
  return top;
}
