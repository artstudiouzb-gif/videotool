// «Ролик из идеи»: the text AI writes the scenes, the page makes a frame and a video for each of them
// through the usual /api/images and /api/jobs. Here: the script, the saved films, and the heroes —
// people, products and places kept once and used in any request.
import crypto from 'node:crypto';
import express from 'express';
import { db, now } from './db.js';
import * as auth from './auth.js';
import * as textAi from './textAi.js';
import { recordText } from './images.js';
import { UserError } from './jobs.js';
import { resolveRef } from './media.js';

db.exec(`
CREATE TABLE IF NOT EXISTS heroes (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  kind       TEXT NOT NULL,              -- person | product | place
  note       TEXT NOT NULL DEFAULT '',
  refs       TEXT NOT NULL DEFAULT '[]', -- JSON: ["a:<asset>"]
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS films (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  data       TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);`);

export const HERO_KINDS = ['person', 'product', 'place'];
export const HERO_PHOTOS = 4;
const MAX_ROWS = 200;
const MAX_FILM = 60000;
export const MAX_SCENES = 10;
const LANGS = { ru: 'Russian', uz: 'Uzbek (Latin script)', en: 'English' };

const line = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const count = (table, userId) => db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE user_id = ?`).get(userId).c;

function own(table, req) {
  const row = db.prepare(`SELECT * FROM ${table} WHERE id = ? AND user_id = ?`).get(String(req.params.id), req.user.id);
  if (!row) throw new UserError('NOT_FOUND', 'Не найдено', 404);
  return row;
}

// ---------------------------------------------------------------- heroes

/** Photos deleted from the media library are left out. */
function publicHero(row) {
  const alive = db.prepare('SELECT 1 FROM assets WHERE id = ?');
  const refs = JSON.parse(row.refs).filter((r) => alive.get(r.slice(2)));
  return { id: row.id, name: row.name, kind: row.kind, note: row.note, refs };
}
export const heroesOf = (userId) => db.prepare('SELECT * FROM heroes WHERE user_id = ? ORDER BY created_at DESC, rowid DESC').all(userId).map(publicHero);

function cleanHero(user, body) {
  const name = line(body?.name, 60).replace(/["«»@]/g, '').trim();
  if (!name) throw new UserError('NAME_REQUIRED', 'Напишите имя или название');
  if (!HERO_KINDS.includes(body.kind)) throw new UserError('BAD_KIND', 'Выберите: человек, товар или место');
  const refs = [...new Set(Array.isArray(body.refs) ? body.refs.map(String) : [])];
  if (!refs.length || refs.length > HERO_PHOTOS) throw new UserError('BAD_REFS', `Нужно от 1 до ${HERO_PHOTOS} фото`);
  for (const ref of refs) {
    const r = resolveRef(user, ref);
    if (r.type !== 'asset' || r.kind !== 'image') throw new UserError('BAD_REFS', 'Нужны фото из медиатеки');
  }
  return { name, kind: body.kind, note: line(body.note, 300), refs: JSON.stringify(refs) };
}

// ---------------------------------------------------------------- the script

/** What the text model is asked for. */
export function scriptPrompt({ seconds, scenes, ratio, lang, voice, heroes }) {
  return [
    'You are a director of short social media videos. Turn the idea into a shooting script for AI models: each scene is first a still picture, then that picture is brought to life.',
    'Answer with one JSON object only, no markdown and no explanations:',
    '{"title": string, "look": string, "scenes": [{"title": string, "seconds": number, "who": [string], "image": string, "motion": string, "line": string}]}',
    '',
    `Exactly ${scenes} scenes. "seconds": a whole number from 3 to 10; together about ${seconds}.`,
    `The frame is ${ratio}${['9:16', '4:5', '3:4'].includes(ratio) ? ' (vertical: the subject large, close and centred)' : ''}. Do not write the ratio.`,
    'The first scene catches the eye at once, the last one ends the story. The scenes must differ in framing and place of the camera.',
    `"title" (the film and each scene) and "line" are in ${LANGS[lang]}. Everything else is in English.`,
    '"look": one phrase for all the scenes: light, palette, lens, style. No people or objects in it.',
    '"image": 25-60 words, the still first frame: who or what, where, pose, framing, light. Each scene is made separately and knows nothing of the others: repeat the key features of people, clothes and things every time. No words or signs in the picture unless the idea gives their exact text.',
    '"motion": 15-40 words: what moves from this frame on, one camera movement, the sounds of the place. One clear action that fits the seconds. No speech.',
    voice
      ? '"line": what the narrator says over this scene, at most 2 words per second of it. Natural spoken language, no hashtags or emoji.'
      : '"line": an empty string.',
    heroes.length
      ? `Known heroes (their photos will be attached): ${heroes.map((h) => `${h.name} (${h.kind}${h.note ? `: ${h.note}` : ''})`).join('; ')}. In "who" list the exact names of those seen in the scene, in "image" and "motion" call them by the same names. Do not invent their looks: the photos show them. Use each at least once.`
      : '"who": always an empty list.',
    'Facts, prices, names and phone numbers: only those the idea gives.',
  ].join('\n');
}

/** The answer of the text model → clean scenes, or null when it is not a script. */
export function readScript(answer, { heroes = [], voice = true } = {}) {
  const s = String(answer || '');
  let raw;
  try {
    raw = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
  const names = new Map(heroes.map((h) => [h.name.toLowerCase(), h.id]));
  const scenes = (Array.isArray(raw?.scenes) ? raw.scenes : []).filter((x) => line(x?.image, 10)).slice(0, MAX_SCENES).map((x) => ({
    title: line(x.title, 120),
    seconds: Math.min(10, Math.max(3, Math.round(Number(x.seconds)) || 5)),
    who: [...new Set((Array.isArray(x.who) ? x.who : []).map((n) => names.get(line(n, 60).toLowerCase())).filter(Boolean))],
    image: line(x.image, 2000),
    motion: line(x.motion, 1500),
    line: voice ? line(x.line, 500) : '',
  }));
  return scenes.length ? { title: line(raw.title, 120), look: line(raw.look, 400), scenes } : null;
}

export async function writeScript(user, body) {
  const idea = String(body?.idea || '').trim();
  if (!idea) throw new UserError('PROMPT_REQUIRED', 'Сначала напишите идею');
  if (idea.length > 5000) throw new UserError('PROMPT_TOO_LONG', 'Идея слишком длинная (макс. 5000 символов)');
  const seconds = Math.min(60, Math.max(6, Math.round(Number(body.seconds)) || 30));
  const ratio = /^\d{1,2}:\d{1,2}$/.test(body.ratio) ? body.ratio : '9:16';
  const lang = Object.hasOwn(LANGS, String(body.lang)) ? body.lang : 'ru';
  const voice = body.voice !== false;
  const asked = new Set(Array.isArray(body.heroes) ? body.heroes.map(String) : []);
  const heroes = asked.size ? heroesOf(user.id).filter((h) => asked.has(h.id) && h.refs.length) : [];
  const ai = textAi.current();
  if (!ai) throw new UserError('NO_TEXT_MODEL', 'Для вашего ключа 888API нет текстовой модели. Выберите другой ИИ: «Настройки» → «API-ключи» → «ИИ для „Улучшить“»', 503);

  const scenes = Math.min(MAX_SCENES, Math.max(2, Math.round(seconds / 6)));
  const system = scriptPrompt({ seconds, scenes, ratio, lang, voice, heroes });
  const usage = { prompt_tokens: 0, completion_tokens: 0 };
  let requestId = null;
  let script = null;
  try {
    // A second try only when the first answer cannot be read.
    for (let i = 0; i < 2 && !script; i++) {
      const r = await textAi.chat(ai, { system, messages: [{ role: 'user', content: idea }], temperature: 0.7 });
      usage.prompt_tokens += Number(r.usage.prompt_tokens || 0);
      usage.completion_tokens += Number(r.usage.completion_tokens || 0);
      requestId = r.requestId || requestId;
      script = readScript(r.text, { heroes, voice });
    }
  } catch (err) {
    if (!usage.prompt_tokens) throw err instanceof textAi.TextAiError ? new UserError('TEXT_AI', err.message, 502) : err;
  }
  const costCny = recordText(user, ai, { prompt: idea, mode: 'script', usage, requestId });
  if (!script) throw new UserError('EMPTY_ANSWER', 'ИИ вернул сценарий, который не читается. Попробуйте ещё раз или выберите другой ИИ в «Настройках»', 502);
  return { ...script, model: ai.model, costCny };
}

// ---------------------------------------------------------------- routes

export const router = express.Router();
router.use(['/heroes', '/films', '/film'], auth.requireUser);

router.get('/heroes', (req, res) => res.json({ heroes: heroesOf(req.user.id) }));
router.post('/heroes', (req, res) => {
  if (count('heroes', req.user.id) >= MAX_ROWS) throw new UserError('TOO_MANY', 'Слишком много героев, удалите ненужных');
  const h = cleanHero(req.user, req.body);
  db.prepare('INSERT INTO heroes(id, user_id, name, kind, note, refs, created_at) VALUES(?, ?, ?, ?, ?, ?, ?)')
    .run(crypto.randomUUID(), req.user.id, h.name, h.kind, h.note, h.refs, now());
  res.json({ heroes: heroesOf(req.user.id) });
});
router.put('/heroes/:id', (req, res) => {
  const row = own('heroes', req);
  const h = cleanHero(req.user, req.body);
  db.prepare('UPDATE heroes SET name = ?, kind = ?, note = ?, refs = ? WHERE id = ?').run(h.name, h.kind, h.note, h.refs, row.id);
  res.json({ heroes: heroesOf(req.user.id) });
});
router.delete('/heroes/:id', (req, res) => {
  db.prepare('DELETE FROM heroes WHERE id = ?').run(own('heroes', req).id);
  res.json({ heroes: heroesOf(req.user.id) });
});

router.post('/film/script', wrap(async (req, res) => {
  if (!auth.rateLimit(`enh:${req.user.id}`, 40, 3600000)) throw new UserError('RATE_LIMIT', 'Слишком часто, попробуйте позже', 429);
  res.json(await writeScript(req.user, req.body));
}));

const filmData = (body) => {
  if (!body?.data || typeof body.data !== 'object' || Array.isArray(body.data)) throw new UserError('BAD_DATA', 'Неверные данные ролика');
  const data = JSON.stringify(body.data);
  if (data.length > MAX_FILM) throw new UserError('TOO_LARGE', 'Ролик слишком большой', 413);
  return { title: line(body.title, 120) || 'Без названия', data };
};
router.get('/films', (req, res) => res.json({
  films: db.prepare('SELECT id, title, updated_at AS updatedAt FROM films WHERE user_id = ? ORDER BY updated_at DESC').all(req.user.id),
}));
router.post('/films', (req, res) => {
  if (count('films', req.user.id) >= MAX_ROWS) throw new UserError('TOO_MANY', 'Слишком много роликов, удалите ненужные');
  const f = filmData(req.body);
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO films(id, user_id, title, data, created_at, updated_at) VALUES(?, ?, ?, ?, ?, ?)').run(id, req.user.id, f.title, f.data, now(), now());
  res.json({ id });
});
router.get('/films/:id', (req, res) => {
  const row = own('films', req);
  res.json({ id: row.id, title: row.title, data: JSON.parse(row.data) });
});
router.put('/films/:id', (req, res) => {
  const row = own('films', req);
  const f = filmData(req.body);
  db.prepare('UPDATE films SET title = ?, data = ?, updated_at = ? WHERE id = ?').run(f.title, f.data, now(), row.id);
  res.json({ ok: true });
});
router.delete('/films/:id', (req, res) => {
  db.prepare('DELETE FROM films WHERE id = ?').run(own('films', req).id);
  res.json({ ok: true });
});
