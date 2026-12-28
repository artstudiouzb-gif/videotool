// 888API notices (https://888api.xin/rankings?view=notices): new channels, price changes, maintenance,
// channels taken off sale. Kept as 888API writes them (in Chinese): translating them would cost money
// on the 888API balance. Shown to admins only: a resold copy's clients have no business seeing the
// supplier and its prices in yuan.
import { db, now, getSetting, setSetting } from './db.js';

db.exec(`
CREATE TABLE IF NOT EXISTS notices (
  id            TEXT PRIMARY KEY,
  published_at  INTEGER NOT NULL,
  kind          TEXT NOT NULL DEFAULT 'info',
  title         TEXT NOT NULL DEFAULT '',
  body          TEXT NOT NULL DEFAULT '',
  created_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS notices_published ON notices(published_at DESC);
`);

/** How many of the newest notices are listed. */
export const KEEP = 40;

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

const HOLD = /暂缓(?:提交|下单|使用|调用)/;
const BACK = /恢复|已修复|重新上线|重新开放/;
const HOLD_DAYS = 14;

/**
 * Models 888API asks to hold off («MF-B-MuseVideo2 近期提交异常，请暂缓提交») though they stay on sale:
 * Map id → when it asked. A later notice that the model is back lifts it; so do two weeks.
 */
export function heldModels(list, t = Math.floor(Date.now() / 1000)) {
  const out = new Map();
  for (const n of [...list].sort((a, b) => a.publishedAt - b.publishedAt)) {
    for (const s of `${n.title}\n${n.body}`.split(/[。；;\n]/)) {
      const hold = HOLD.test(s);
      if (!hold && !BACK.test(s)) continue;
      // A restored model may be named in the title or the list below it: the whole notice counts then.
      for (const [id] of (hold ? s : `${n.title}\n${n.body}`).matchAll(/[A-Za-z][\w.-]*\d[\w.-]*/g)) {
        if (hold) out.set(id.toLowerCase(), n.publishedAt);
        else if (!HOLD.test(n.body)) out.delete(id.toLowerCase());
      }
    }
  }
  for (const [id, at] of out) if (t - at > HOLD_DAYS * 86400) out.delete(id);
  return out;
}

/** Store the notices we have not seen yet; returns how many were new. */
export function storeNotices(list) {
  const ins = db.prepare(
    `INSERT INTO notices(id, published_at, kind, title, body, created_at) VALUES(?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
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

/** New notices page from 888API: store it. Called with each fetch of the notices (every 30 min). */
export function sync(html) {
  const list = parseNotices(html);
  if (!list.length) return 0;
  return storeNotices(list);
}

const seenKey = (userId) => `notices_seen_${userId}`;
/** Before the first visit only the last three days count as unread, not the whole archive. */
const seenAt = (userId) => Number(getSetting(seenKey(userId), 0)) || now() - 3 * 86400;

/** The newest notices and how many are unread. */
export function listNotices(userId) {
  const seen = seenAt(userId);
  const rows = db.prepare('SELECT * FROM notices ORDER BY published_at DESC LIMIT ?').all(KEEP);
  return {
    seenAt: seen,
    unread: rows.filter((r) => r.published_at > seen).length,
    notices: rows.map((r) => ({
      id: r.id,
      publishedAt: r.published_at,
      kind: r.kind,
      title: r.title,
      body: r.body,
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
