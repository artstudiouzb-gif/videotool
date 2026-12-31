// Translating the 888API notices: the two steps around the translator (the owner's scheduled Claude task).
//   node scripts/noticeTranslations.js pending translations.json            → JSON list of what to translate
//   node scripts/noticeTranslations.js merge translations.json answer.json  → checks the answer, adds it to the file
// answer.json: [{ "id", "hash", "ru": { "title", "body" }, "uz": { "title", "body" } }]
// The program downloads translations.json (src/notices.js → fetchTranslations).
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { KEEP, noticeHash, parseNotices, translationProblem } from '../src/noticeParse.js';

const newest = (list, n) => [...list].sort((a, b) => b.publishedAt - a.publishedAt).slice(0, n);

/** The newest notices without a translation of their present wording. */
export function pending(list, file) {
  return newest(list, KEEP)
    .map((n) => ({ id: n.id, hash: noticeHash(n), title: n.title, body: n.body }))
    .filter((n) => file.items[n.id]?.hash !== n.hash);
}

/** Adds the good translations, drops those of old notices. Returns { file, added, problems }. */
export function merge(list, file, answer) {
  const byId = new Map(list.map((n) => [n.id, n]));
  const recent = new Set(newest(list, KEEP * 2).map((n) => n.id));
  const items = Object.fromEntries(Object.entries(file.items).filter(([id]) => recent.has(id)));
  const problems = [];
  let added = 0;
  for (const a of Array.isArray(answer) ? answer : []) {
    const n = byId.get(a?.id);
    const bad = !n ? 'no such notice' : a.hash !== noticeHash(n) ? 'the original has changed'
      : ['ru', 'uz'].map((l) => { const p = translationProblem(n, a[l]); return p && `${l}: ${p}`; }).filter(Boolean).join('; ');
    if (bad) { problems.push({ id: a?.id, problem: bad }); continue; }
    const text = (x) => ({ title: x.title.trim(), body: x.body.trim() });
    items[n.id] = { hash: a.hash, ru: text(a.ru), uz: text(a.uz) };
    added++;
  }
  return { file: { items }, added, problems };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [cmd, path, answerPath] = process.argv.slice(2);
  if (!path || !['pending', 'merge'].includes(cmd) || (cmd === 'merge' && !answerPath)) {
    console.error('Usage: noticeTranslations.js pending <translations.json> | merge <translations.json> <answer.json>');
    process.exit(2);
  }
  const file = fs.existsSync(path) ? JSON.parse(fs.readFileSync(path, 'utf8')) : { items: {} };
  const res = await fetch('https://888api.xin/api/notice', { signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error(`888api.xin: HTTP ${res.status}`);
  const list = parseNotices((await res.json())?.data);
  if (!list.length) throw new Error('No notices found: has the page changed?');
  if (cmd === 'pending') console.log(JSON.stringify(pending(list, file), null, 1));
  else {
    const r = merge(list, file, JSON.parse(fs.readFileSync(answerPath, 'utf8')));
    fs.writeFileSync(path, `${JSON.stringify(r.file, null, 1)}\n`);
    console.log(JSON.stringify({ added: r.added, problems: r.problems }, null, 1));
    if (r.problems.length) process.exitCode = 1;
  }
}
