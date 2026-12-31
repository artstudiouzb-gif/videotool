// 888API notices (https://888api.xin/rankings?view=notices): new channels, price changes, maintenance,
// channels taken off sale. Shown to admins only: a resold copy's clients have no business seeing the
// supplier and its prices in yuan. They come in Chinese; the Russian and Uzbek texts are made outside
// the program, by the owner's scheduled Claude task (scripts/noticeTranslations.js), and picked up here
// as a file, so nothing is spent on the 888API balance. Without a translation the original is shown.
import { config } from './config.js';
import { db, now, getSetting, setSetting } from './db.js';
import { KEEP, noticeHash, parseNotices, translationProblem } from './noticeParse.js';

export { KEEP, heldModels, noticeKind, parseNotices } from './noticeParse.js';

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
CREATE TABLE IF NOT EXISTS notice_translations (
  id       TEXT PRIMARY KEY,
  hash     TEXT NOT NULL,
  title_ru TEXT NOT NULL,
  body_ru  TEXT NOT NULL,
  title_uz TEXT NOT NULL,
  body_uz  TEXT NOT NULL
);
`);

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

/** The translations file → the texts that fit a stored notice word for word; returns how many were taken. */
export function storeTranslations(data) {
  const items = data && typeof data === 'object' && data.items && typeof data.items === 'object' ? data.items : {};
  const find = db.prepare('SELECT title, body FROM notices WHERE id = ?');
  const ins = db.prepare(
    `INSERT INTO notice_translations(id, hash, title_ru, body_ru, title_uz, body_uz) VALUES(?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET hash = excluded.hash, title_ru = excluded.title_ru, body_ru = excluded.body_ru,
       title_uz = excluded.title_uz, body_uz = excluded.body_uz`,
  );
  let taken = 0;
  for (const [id, x] of Object.entries(items)) {
    const n = find.get(id);
    if (!n || x?.hash !== noticeHash(n) || translationProblem(n, x.ru) || translationProblem(n, x.uz)) continue;
    ins.run(id, x.hash, x.ru.title, x.ru.body, x.uz.title, x.uz.body);
    taken++;
  }
  return taken;
}

/** Pick up the translations file. Never throws: without it the notices stay in Chinese. */
export async function fetchTranslations() {
  if (!config.noticesTranslationsUrl) return 0;
  try {
    const res = await fetch(config.noticesTranslationsUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return storeTranslations(await res.json());
  } catch (err) {
    console.warn('[notices] no translations:', err.message);
    return 0;
  }
}

const seenKey = (userId) => `notices_seen_${userId}`;
/** Before the first visit only the last three days count as unread, not the whole archive. */
const seenAt = (userId) => Number(getSetting(seenKey(userId), 0)) || now() - 3 * 86400;

/** The newest notices with their translations (null = not translated yet) and how many are unread. */
export function listNotices(userId) {
  const seen = seenAt(userId);
  const rows = db.prepare(
    `SELECT n.*, t.hash, t.title_ru, t.body_ru, t.title_uz, t.body_uz
     FROM notices n LEFT JOIN notice_translations t ON t.id = n.id ORDER BY n.published_at DESC LIMIT ?`,
  ).all(KEEP);
  const translated = (r) => r.hash === noticeHash(r);
  return {
    seenAt: seen,
    unread: rows.filter((r) => r.published_at > seen).length,
    notices: rows.map((r) => ({
      id: r.id,
      publishedAt: r.published_at,
      kind: r.kind,
      title: r.title,
      body: r.body,
      ru: translated(r) ? { title: r.title_ru, body: r.body_ru } : null,
      uz: translated(r) ? { title: r.title_uz, body: r.body_uz } : null,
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
