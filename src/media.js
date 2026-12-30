// Canvas media: files kept in DATA_DIR/assets, and the 888API reference links
// (they live 6 hours) that generation requests need.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { db, now } from './db.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import { openRemote } from './providers.js';
import { UserError, localVideoPath } from './jobs.js';

export const UPLOAD_TYPES = {
  'image/png': 'image', 'image/jpeg': 'image', 'image/webp': 'image',
  'video/mp4': 'video', 'video/quicktime': 'video',
  'audio/mpeg': 'audio', 'audio/mp3': 'audio', 'audio/wav': 'audio', 'audio/x-wav': 'audio',
  'audio/wave': 'audio', 'audio/mp4': 'audio', 'audio/x-m4a': 'audio', 'audio/m4a': 'audio',
};

const EXT = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif',
  'video/mp4': 'mp4', 'video/quicktime': 'mov',
  'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav',
  'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/m4a': 'm4a',
};

// Reuse an 888API reference link while it has at least an hour left.
const REF_TTL = 5 * 3600;
// kie.ai deletes uploads after 24 hours: reuse a link for 20.
const KIE_REF_TTL = 20 * 3600;
// Brioi keeps uploads 20 h (docs.brioi.com, 2026-12); reuse them for 18 h.
const BRIOI_REF_TTL = 18 * 3600;

const dir = () => path.join(config.dataDir, 'assets');

/** Real image type from the first bytes (generated pictures may come without a usable content-type). */
export function sniffImage(buf) {
  if (buf.length > 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length > 6 && buf.toString('ascii', 0, 3) === 'GIF') return 'image/gif';
  return null;
}

/** Audio type from the first bytes (WAV, MP3, M4A), or null. */
export function sniffAudio(buf) {
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') return 'audio/wav';
  if (buf.length > 3 && buf.toString('ascii', 0, 3) === 'ID3') return 'audio/mpeg';
  if (buf.length > 2 && buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'audio/mpeg';
  if (buf.length > 12 && buf.toString('ascii', 4, 8) === 'ftyp') return 'audio/mp4';
  return null;
}

export function saveAsset(userId, buffer, mime, { name = '', jobId = null, kind } = {}) {
  const id = crypto.randomUUID();
  const file = `${id}.${EXT[mime] || 'bin'}`;
  fs.writeFileSync(path.join(dir(), file), buffer);
  const k = kind || UPLOAD_TYPES[mime] || (mime.startsWith('image/') ? 'image' : 'video');
  db.prepare(
    `INSERT INTO assets(id, user_id, kind, mime, file, size, name, job_id, created_at) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, userId, k, mime, file, buffer.length, String(name).slice(0, 120), jobId, now());
  return getAsset(id);
}

export function getAsset(id) {
  return db.prepare('SELECT * FROM assets WHERE id = ?').get(String(id)) || null;
}

export function ownAsset(user, id) {
  const row = getAsset(id);
  if (!row || (row.user_id !== user.id && !user.is_admin)) throw new UserError('NOT_FOUND', 'Файл не найден', 404);
  return row;
}

export function assetPath(row) {
  return path.join(dir(), path.basename(row.file));
}

export function publicAsset(row) {
  return {
    ref: `a:${row.id}`,
    id: row.id,
    kind: row.kind,
    mime: row.mime,
    name: row.name,
    size: row.size,
    generated: Boolean(row.job_id),
    url: `/api/assets/${row.id}/file`,
    createdAt: row.created_at,
  };
}

/** Finished videos are media too: they can feed another video as a reference. */
export function publicVideoJob(row) {
  return {
    ref: `j:${row.id}`,
    id: row.id,
    kind: 'video',
    mime: 'video/mp4',
    name: row.prompt.slice(0, 80),
    generated: true,
    url: `/api/jobs/${row.id}/video`,
    poster: row.poster ? `/api/jobs/${row.id}/poster` : null,
    createdAt: row.completed_at || row.created_at,
  };
}

// ---------------------------------------------------------------- folders

const MAX_FOLDERS = 100;

export function listFolders(userId) {
  // Count only what the library shows: files that exist and videos that are ready (a video goes into
  // its folder when it is ordered, and may still be in work or have failed).
  const counts = new Map(db.prepare(
    `SELECT folder_id, COUNT(*) AS n FROM media_folder_items i WHERE user_id = ? AND (
       (ref LIKE 'a:%' AND EXISTS (SELECT 1 FROM assets a WHERE a.id = substr(i.ref, 3)))
       OR (ref LIKE 'j:%' AND EXISTS (SELECT 1 FROM jobs j WHERE j.id = substr(i.ref, 3) AND j.kind = 'video' AND j.status = 'completed')))
     GROUP BY folder_id`,
  ).all(userId).map((r) => [r.folder_id, r.n]));
  return db.prepare('SELECT * FROM media_folders WHERE user_id = ? ORDER BY name COLLATE NOCASE').all(userId)
    .map((f) => ({ id: f.id, name: f.name, count: counts.get(f.id) || 0 }));
}

function cleanName(name) {
  const n = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!n) throw new UserError('NAME_REQUIRED', 'Введите название папки');
  return n;
}

export function ownFolder(userId, id) {
  const row = db.prepare('SELECT * FROM media_folders WHERE id = ? AND user_id = ?').get(String(id), userId);
  if (!row) throw new UserError('NOT_FOUND', 'Папка не найдена', 404);
  return row;
}

export function createFolder(userId, name) {
  const n = cleanName(name);
  if (db.prepare('SELECT COUNT(*) AS n FROM media_folders WHERE user_id = ?').get(userId).n >= MAX_FOLDERS) {
    throw new UserError('TOO_MANY', `Не больше ${MAX_FOLDERS} папок`);
  }
  const id = crypto.randomUUID();
  db.prepare('INSERT INTO media_folders(id, user_id, name, created_at) VALUES(?, ?, ?, ?)').run(id, userId, n, now());
  return { id, name: n, count: 0 };
}

export function renameFolder(userId, id, name) {
  const row = ownFolder(userId, id);
  db.prepare('UPDATE media_folders SET name = ? WHERE id = ?').run(cleanName(name), row.id);
}

/** The folder goes; its files stay in the library, without a folder. */
export function deleteFolder(userId, id) {
  const row = ownFolder(userId, id);
  db.prepare('DELETE FROM media_folder_items WHERE folder_id = ?').run(row.id);
  db.prepare('DELETE FROM media_folders WHERE id = ?').run(row.id);
}

/** Is this library item the user's? "a:<asset id>" or "j:<finished video job id>". */
function ownsRef(userId, ref) {
  const m = /^([aj]):([\w-]{1,64})$/.exec(String(ref));
  if (!m) return false;
  const row = m[1] === 'a'
    ? db.prepare('SELECT user_id FROM assets WHERE id = ?').get(m[2])
    : db.prepare(`SELECT user_id FROM jobs WHERE id = ? AND kind = 'video'`).get(m[2]);
  return row?.user_id === userId;
}

/** Put items into a folder (null — take them out of any). Unknown or foreign items are skipped. */
export function moveToFolder(userId, refs, folderId) {
  if (folderId) ownFolder(userId, folderId);
  const list = [...new Set((Array.isArray(refs) ? refs : []).map(String))].slice(0, 500).filter((r) => ownsRef(userId, r));
  const del = db.prepare('DELETE FROM media_folder_items WHERE user_id = ? AND ref = ?');
  const ins = db.prepare('INSERT INTO media_folder_items(user_id, ref, folder_id) VALUES(?, ?, ?)');
  for (const ref of list) {
    del.run(userId, ref);
    if (folderId) ins.run(userId, ref, String(folderId));
  }
  return list.length;
}

export function listMedia(userId, kind = '') {
  const rows = kind
    ? db.prepare('SELECT * FROM assets WHERE user_id = ? AND kind = ? ORDER BY created_at DESC LIMIT 300').all(userId, kind)
    : db.prepare('SELECT * FROM assets WHERE user_id = ? ORDER BY created_at DESC LIMIT 300').all(userId);
  const out = rows.map(publicAsset);
  // A voice made here from a text: «Монтаж» offers that text as captions. A translation has no text of its own.
  const said = new Map(db.prepare(`SELECT id, prompt, params FROM jobs WHERE user_id = ? AND kind = 'audio'`).all(userId)
    .filter((j) => !['voice_translation', 'music', 'sound'].includes(JSON.parse(j.params || '{}').mode)).map((j) => [j.id, j.prompt]));
  rows.forEach((r, i) => { if (r.kind === 'audio' && said.has(r.job_id)) out[i].said = said.get(r.job_id); });
  if (!kind || kind === 'video') {
    const videos = db
      .prepare(`SELECT * FROM jobs WHERE user_id = ? AND kind = 'video' AND status = 'completed' ORDER BY completed_at DESC LIMIT 300`)
      .all(userId);
    out.push(...videos.map(publicVideoJob));
  }
  const folderOf = new Map(db.prepare('SELECT ref, folder_id FROM media_folder_items WHERE user_id = ?').all(userId).map((r) => [r.ref, r.folder_id]));
  for (const item of out) item.folder = folderOf.get(item.ref) || null;
  return out.sort((a, b) => b.createdAt - a.createdAt);
}

export function deleteAsset(row) {
  fs.rmSync(assetPath(row), { force: true });
  db.prepare('DELETE FROM media_folder_items WHERE ref = ?').run(`a:${row.id}`);
  db.prepare('DELETE FROM assets WHERE id = ?').run(row.id);
}

/**
 * Every library file of the user (or only one kind), with no 300-row cap.
 * Finished videos stay: they belong to «Мои видео» and the expenses.
 */
export function deleteAllAssets(userId, kind = '', folderId = '') {
  let rows = kind
    ? db.prepare('SELECT * FROM assets WHERE user_id = ? AND kind = ?').all(userId, kind)
    : db.prepare('SELECT * FROM assets WHERE user_id = ?').all(userId);
  // Only the files of one folder ("none" — those in no folder).
  if (folderId) {
    const inFolder = new Map(db.prepare('SELECT ref, folder_id FROM media_folder_items WHERE user_id = ?').all(userId).map((r) => [r.ref, r.folder_id]));
    rows = rows.filter((r) => (folderId === 'none' ? !inFolder.has(`a:${r.id}`) : inFolder.get(`a:${r.id}`) === folderId));
  }
  for (const row of rows) deleteAsset(row);
  return rows.length;
}

// ---------------------------------------------------------------- references

/** Resolve "a:<asset>" / "j:<video job>" into {kind, row} after an ownership check. */
export function resolveRef(user, ref) {
  const m = /^([aj]):([\w-]{1,64})$/.exec(String(ref || ''));
  if (!m) throw new UserError('BAD_REF', 'Неверная ссылка на файл');
  if (m[1] === 'a') {
    const row = getAsset(m[2]);
    if (!row || (row.user_id !== user.id && !user.is_admin)) {
      throw new UserError('NOT_FOUND', 'Файл референса не найден в медиатеке — возможно, его удалили. Загрузите его заново', 404);
    }
    return { type: 'asset', kind: row.kind, row };
  }
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(m[2]);
  if (!row || (row.user_id !== user.id && !user.is_admin) || row.kind !== 'video' || row.status !== 'completed') {
    throw new UserError('NOT_FOUND', 'Видео не найдено или ещё не готово', 404);
  }
  return { type: 'job', kind: 'video', row };
}

/** Bytes of a resolved reference (for multipart image edits). */
export function readRef(r) {
  if (r.type !== 'asset') throw new UserError('BAD_REF', 'Ожидается изображение');
  return { buffer: fs.readFileSync(assetPath(r.row)), mime: r.row.mime, name: r.row.file };
}

const uploading = new Map();

/**
 * A public HTTPS link the provider accepts as a reference, uploading the file when needed:
 * 888API's reference upload (lives 6 h), kie.ai's file upload (24 h) or Brioi's media upload (6 h).
 */
export async function referenceUrl(r, provider = '888') {
  const table = r.type === 'asset' ? 'assets' : 'jobs';
  const { row } = r;
  const col = { kie: 'kie_ref_url', brioi: 'brioi_ref_url' }[provider] || 'ref_url';
  const ttl = { kie: KIE_REF_TTL, brioi: BRIOI_REF_TTL }[provider] || REF_TTL;
  if (row[col] && now() - (row[`${col}_at`] || 0) < ttl) return row[col];
  const key = `${provider}:${table}:${row.id}`;
  if (uploading.has(key)) return uploading.get(key);
  const p = (async () => {
    let buffer;
    let mime;
    if (r.type === 'asset') {
      buffer = fs.readFileSync(assetPath(row));
      mime = row.mime;
    } else {
      const local = localVideoPath(row);
      if (local) buffer = fs.readFileSync(local);
      else if (row.remote_url) {
        const res = await openRemote(row.provider, row.remote_url);
        buffer = Buffer.from(await res.arrayBuffer());
      }
      else throw new UserError('NO_FILE', 'Файл видео недоступен', 409);
      mime = 'video/mp4';
    }
    const name = `${row.id}.${EXT[mime] || 'bin'}`;
    const url = provider === 'kie'
      ? await kie.uploadFile(buffer, mime, name)
      : provider === 'brioi'
        ? await brioi.uploadMedia(buffer, mime, name)
        : await api.uploadReference(buffer, mime);
    db.prepare(`UPDATE ${table} SET ${col} = ?, ${col}_at = ? WHERE id = ?`).run(url, now(), row.id);
    return url;
  })();
  uploading.set(key, p);
  try {
    return await p;
  } finally {
    uploading.delete(key);
  }
}

/** Canvas refs {images, videos, audios} → provider links for the video request. */
/** Kind, size and type of each library reference, to check a model's limits before uploading anything. */
export function describeRefs(user, refs = {}) {
  const out = [];
  for (const slot of ['images', 'videos', 'audios']) {
    const list = refs[slot];
    if (!Array.isArray(list)) continue;
    for (const ref of list.slice(0, 50)) {
      const r = resolveRef(user, ref);
      out.push(r.type === 'asset' ? { kind: r.kind, size: r.row.size || 0, mime: r.row.mime } : { kind: r.kind });
    }
  }
  return out;
}

export async function resolveVideoRefs(user, refs = {}, provider = '888') {
  const out = {};
  const want = { images: 'image', videos: 'video', audios: 'audio' };
  for (const [slot, kind] of Object.entries(want)) {
    const list = refs[slot];
    if (list == null) continue;
    if (!Array.isArray(list) || list.length > 50) throw new UserError('BAD_REFS', 'Неверный список референсов');
    const resolved = list.map((ref) => resolveRef(user, ref));
    for (const r of resolved) if (r.kind !== kind) throw new UserError('BAD_REFS', 'Тип файла не подходит для этого входа');
    out[slot] = await Promise.all(resolved.map((r) => referenceUrl(r, provider)));
  }
  return out;
}
