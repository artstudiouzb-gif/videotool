// Reading 888API's notices page and checking its translations. No database here: the translation job
// (scripts/noticeTranslations.js) uses it outside the program.
import crypto from 'node:crypto';

/** How many of the newest notices are listed and translated; the rest are on 888API's own page. */
export const KEEP = 3;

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

/** Fingerprint of the original: a translation belongs to one wording of the notice. */
export const noticeHash = (n) => crypto.createHash('sha256').update(`${n.title}\n${n.body}`).digest('hex').slice(0, 16);

const HAN = /\p{Script=Han}/gu;
const textOf = (n) => `${n.title}\n${n.body}`;
/** Digit runs, so that 3.50 = 3,50 and 12 月 31 日 = 31.12; 1 万 counts as 10000. */
const numbers = (s) => new Set(s.replace(/(\d+(?:\.\d+)?)\s*万/g, (_, n) => String(Math.round(n * 10000))).match(/\d+/g) || []);
/** Model names and the like: Latin words with a digit, a hyphen, an underscore or a capital inside. */
const names = (s) => [...new Set((s.match(/[A-Za-z][\w.-]*/g) || []).map((w) => w.replace(/[.-]+$/, '')))]
  .filter((w) => /\d|[-_]|[a-z][A-Z]/.test(w));

/** What is wrong with a translation {title, body} of the notice, or null when it can be shown. */
export function translationProblem(source, tr) {
  if (!tr || typeof tr.title !== 'string' || typeof tr.body !== 'string') return 'no title or body';
  if (tr.title.length > 600 || tr.body.length > 9000) return 'too long';
  if (Boolean(source.title.trim()) !== Boolean(tr.title.trim()) || Boolean(source.body.trim()) !== Boolean(tr.body.trim())) return 'title or body is missing';
  const [a, b] = [textOf(source), textOf(tr)];
  const lostNames = names(a).filter((w) => !b.includes(w));
  if (lostNames.length) return `names lost: ${lostNames.join(', ')}`;
  const [na, nb] = [numbers(a), numbers(b)];
  const lost = [...na].filter((x) => !nb.has(x));
  const added = [...nb].filter((x) => !na.has(x));
  if (lost.length || added.length) return `numbers differ: lost ${lost.join(', ') || '-'}; added ${added.join(', ') || '-'}`;
  if ((b.match(HAN)?.length || 0) > b.length * 0.1) return 'still in Chinese';
  return null;
}
