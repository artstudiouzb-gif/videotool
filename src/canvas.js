// HTTP API of the canvas: boards, media library, saved prompts, picture generation, prompt help.
import crypto from 'node:crypto';
import express from 'express';
import { config } from './config.js';
import { db, now } from './db.js';
import * as auth from './auth.js';
import * as pricing from './pricing.js';
import * as textAi from './textAi.js';
import { enabled as providerOn } from './providers.js';
import { once } from './duplicates.js';
import * as images from './images.js';
import * as media from './media.js';

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const MAX_CANVAS_BYTES = 1_500_000;

export const router = express.Router();
router.use(['/image-models', '/images', '/prompt', '/assets', '/canvases', '/prompts', '/media-folders'], auth.requireUser);

// ---------------------------------------------------------------- catalog & generation

router.get('/image-models', (_req, res) => {
  res.json({ models: pricing.publicImageCatalog(), textModel: textAi.current()?.model || null });
});

router.post('/images/quote', (req, res) => res.json(images.quoteImage(req.user, req.body)));

router.post('/images', wrap(async (req, res) => {
  // Each provider's pictures need only that provider's key.
  const provider = pricing.findImageModel(req.body?.model)?.provider || '888';
  if (!providerOn(provider)) return res.status(503).json({ error: 'NOT_CONFIGURED', message: 'Сервис ещё не настроен' });
  if (!auth.rateLimit(`img:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  const job = await once(req.user.id, 'image', req.body, () => images.createImageJob(req.user, req.body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
}));

router.post('/prompt/enhance', wrap(async (req, res) => {
  if (!textAi.current() && !config.apiKey) return res.status(503).json({ error: 'NOT_CONFIGURED', message: 'Сервис ещё не настроен' });
  if (!auth.rateLimit(`enh:${req.user.id}`, 40, 3600000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, попробуйте позже' });
  res.json(await images.enhancePrompt(req.user, req.body));
}));

// ---------------------------------------------------------------- media library

router.get('/assets', (req, res) => {
  const kind = ['image', 'video', 'audio'].includes(req.query.kind) ? req.query.kind : '';
  res.json({ assets: media.listMedia(req.user.id, kind) });
});

router.post('/assets', express.raw({ type: () => true, limit: '30mb' }), (req, res) => {
  const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
  if (!media.UPLOAD_TYPES[type]) {
    return res.status(415).json({ error: 'BAD_TYPE', message: 'Поддерживаются PNG, JPEG, WebP, MP4, MOV, MP3, WAV, M4A' });
  }
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'EMPTY', message: 'Пустой файл' });
  if (!auth.rateLimit(`asset:${req.user.id}`, 120, 3600000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком много загрузок' });
  // Trust the bytes over the declared type for pictures.
  const mime = media.UPLOAD_TYPES[type] === 'image' ? media.sniffImage(req.body) : type;
  if (!mime) return res.status(415).json({ error: 'BAD_TYPE', message: 'Файл не похож на изображение' });
  let name = '';
  try {
    name = decodeURIComponent(String(req.headers['x-file-name'] || ''));
  } catch {
    /* keep empty */
  }
  const asset = media.publicAsset(media.saveAsset(req.user.id, req.body, mime, { name }));
  // Uploaded while a folder is open: the file goes into it.
  const folder = String(req.headers['x-folder-id'] || '');
  if (folder) {
    try {
      media.moveToFolder(req.user.id, [asset.ref], folder);
      asset.folder = folder;
    } catch {
      asset.folder = null; // the folder is gone: keep the file anyway
    }
  }
  res.json({ asset });
});

router.get('/assets/:id/file', (req, res) => {
  const row = media.ownAsset(req.user, req.params.id);
  if (req.query.download) res.attachment(`${row.kind}-${row.id.slice(0, 8)}${row.file.slice(row.file.lastIndexOf('.'))}`);
  res.sendFile(media.assetPath(row), { headers: { 'Content-Type': row.mime, 'Cache-Control': 'private, max-age=86400' } });
});

router.delete('/assets', (req, res) => {
  const kind = ['image', 'video', 'audio'].includes(req.query.kind) ? req.query.kind : '';
  const folder = req.query.folder === 'none' ? 'none' : req.query.folder ? media.ownFolder(req.user.id, req.query.folder).id : '';
  res.json({ ok: true, deleted: media.deleteAllAssets(req.user.id, kind, folder) });
});

// ---------------------------------------------------------------- media folders

router.get('/media-folders', (req, res) => res.json({ folders: media.listFolders(req.user.id) }));

router.post('/media-folders', (req, res) => {
  res.json({ folder: media.createFolder(req.user.id, req.body?.name) });
});

router.patch('/media-folders/:id', (req, res) => {
  media.renameFolder(req.user.id, req.params.id, req.body?.name);
  res.json({ ok: true });
});

router.delete('/media-folders/:id', (req, res) => {
  media.deleteFolder(req.user.id, req.params.id);
  res.json({ ok: true });
});

/** Move library items: { refs: ["a:…", "j:…"], folderId: "…" | null }. */
router.put('/media-folders/items', (req, res) => {
  const folderId = req.body?.folderId ? String(req.body.folderId) : null;
  res.json({ ok: true, moved: media.moveToFolder(req.user.id, req.body?.refs, folderId) });
});

router.delete('/assets/:id', (req, res) => {
  media.deleteAsset(media.ownAsset(req.user, req.params.id));
  res.json({ ok: true });
});

// ---------------------------------------------------------------- boards

function ownCanvas(req) {
  const row = db.prepare('SELECT * FROM canvases WHERE id = ?').get(String(req.params.id));
  if (!row || row.user_id !== req.user.id) {
    const err = new Error('Холст не найден');
    err.status = 404;
    throw err;
  }
  return row;
}

const cleanTitle = (v, fallback) => String(v ?? '').trim().slice(0, 80) || fallback;

router.get('/canvases', (req, res) => {
  const rows = db
    .prepare('SELECT id, title, created_at, updated_at FROM canvases WHERE user_id = ? ORDER BY updated_at DESC LIMIT 200')
    .all(req.user.id);
  res.json({ canvases: rows.map((r) => ({ id: r.id, title: r.title, createdAt: r.created_at, updatedAt: r.updated_at })) });
});

router.post('/canvases', (req, res) => {
  const count = db.prepare('SELECT COUNT(*) AS c FROM canvases WHERE user_id = ?').get(req.user.id).c;
  if (count >= 200) return res.status(400).json({ message: 'Слишком много холстов, удалите ненужные' });
  const id = crypto.randomUUID();
  const t = now();
  const title = cleanTitle(req.body.title, `Холст ${count + 1}`);
  db.prepare('INSERT INTO canvases(id, user_id, title, data, created_at, updated_at) VALUES(?, ?, ?, ?, ?, ?)').run(
    id, req.user.id, title, '{}', t, t,
  );
  res.json({ canvas: { id, title, data: {}, updatedAt: t } });
});

router.get('/canvases/:id', (req, res) => {
  const row = ownCanvas(req);
  let data = {};
  try {
    data = JSON.parse(row.data);
  } catch {
    /* broken board: start empty */
  }
  res.json({ canvas: { id: row.id, title: row.title, data, updatedAt: row.updated_at } });
});

router.put('/canvases/:id', (req, res) => {
  const row = ownCanvas(req);
  const title = req.body.title !== undefined ? cleanTitle(req.body.title, row.title) : row.title;
  let data = row.data;
  if (req.body.data !== undefined) {
    if (!req.body.data || typeof req.body.data !== 'object' || Array.isArray(req.body.data)) {
      return res.status(400).json({ message: 'Неверные данные холста' });
    }
    data = JSON.stringify(req.body.data);
    if (data.length > MAX_CANVAS_BYTES) return res.status(413).json({ error: 'TOO_LARGE', message: 'Холст слишком большой — разделите его на несколько' });
  }
  const t = now();
  db.prepare('UPDATE canvases SET title = ?, data = ?, updated_at = ? WHERE id = ?').run(title, data, t, row.id);
  res.json({ ok: true, title, updatedAt: t });
});

router.delete('/canvases/:id', (req, res) => {
  const row = ownCanvas(req);
  db.prepare('DELETE FROM canvases WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- prompt library

router.get('/prompts', (req, res) => {
  res.json({ prompts: db.prepare('SELECT id, title, text, created_at FROM prompts WHERE user_id = ? ORDER BY id DESC LIMIT 500').all(req.user.id) });
});

router.post('/prompts', (req, res) => {
  const text = String(req.body.text || '').trim().slice(0, 5000);
  if (!text) return res.status(400).json({ message: 'Пустой промпт' });
  const title = String(req.body.title || '').trim().slice(0, 80) || text.slice(0, 40);
  const r = db.prepare('INSERT INTO prompts(user_id, title, text, created_at) VALUES(?, ?, ?, ?)').run(req.user.id, title, text, now());
  res.json({ prompt: { id: Number(r.lastInsertRowid), title, text } });
});

router.delete('/prompts/:id', (req, res) => {
  db.prepare('DELETE FROM prompts WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  res.json({ ok: true });
});

/** Errors with a plain HTTP status (e.g. a missing board). */
// eslint-disable-next-line no-unused-vars
router.use((err, _req, res, next) => {
  if (err.status && !err.code && err.status < 500) return res.status(err.status).json({ message: err.message });
  next(err);
});
