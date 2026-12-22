// Covers of finished videos: one frame, taken by the browser that first shows the video
// (no ffmpeg needed) and kept in DATA_DIR/posters.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { db } from './db.js';
import { sniffImage } from './media.js';
import { UserError } from './jobs.js';

const EXT = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' };
const dir = path.join(config.dataDir, 'posters');
fs.mkdirSync(dir, { recursive: true });

export const posterPath = (row) => (row.poster ? path.join(dir, path.basename(row.poster)) : null);

export function savePoster(row, buffer) {
  if (row.kind !== 'video' || row.status !== 'completed') throw new UserError('NOT_READY', 'Видео ещё не готово', 409);
  const ext = Buffer.isBuffer(buffer) && EXT[sniffImage(buffer)];
  if (!ext) throw new UserError('BAD_TYPE', 'Файл не похож на изображение', 415);
  if (row.poster) return; // another tab was first
  const file = `${row.id}.${ext}`;
  fs.writeFileSync(path.join(dir, file), buffer);
  db.prepare('UPDATE jobs SET poster = ? WHERE id = ?').run(file, row.id);
}

export function removePoster(row) {
  const file = posterPath(row);
  if (file) fs.rmSync(file, { force: true });
}
