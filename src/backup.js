// A daily copy of the database (jobs, expenses, top-ups, settings) and the free space on the disk.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { config } from './config.js';
import { db } from './db.js';

export const KEEP = 7;
const dir = path.join(config.dataDir, 'backups');
const NAME = /^artstudio-(\d{4}-\d{2}-\d{2})\.db$/;
let lastError = null;

const localDay = () => new Date(Date.now() + config.tzOffsetHours * 3600000).toISOString().slice(0, 10);

/** A whole, consistent copy even while the program works (a plain file copy could be torn). */
export function copyDb(file) {
  const part = `${file}.${crypto.randomUUID()}.part`;
  try {
    db.prepare('VACUUM INTO ?').run(part);
    fs.chmodSync(part, 0o600); // the copy holds the keys of the services
    fs.renameSync(part, file);
  } finally {
    fs.rmSync(part, { force: true });
  }
}

export function listBackups() {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse()
    .map((f) => ({ day: NAME.exec(f)[1], size: fs.statSync(path.join(dir, f)).size, at: Math.floor(fs.statSync(path.join(dir, f)).mtimeMs / 1000) }));
}

/** Today's copy, once a day. Older ones go only after the new one is safely there. */
export function backupTick(day = localDay()) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.part')) fs.rmSync(path.join(dir, f), { force: true });
    if (!listBackups().some((b) => b.day === day)) {
      copyDb(path.join(dir, `artstudio-${day}.db`));
      for (const b of listBackups().slice(KEEP)) fs.rmSync(path.join(dir, `artstudio-${b.day}.db`), { force: true });
    }
    lastError = null;
  } catch (err) {
    lastError = err.message;
    console.error('[backup]', err.message);
  }
}

export function startBackups() {
  backupTick();
  setInterval(() => backupTick(), 3600000).unref();
}

/** A fresh copy to download; the caller removes the file. */
export function exportCopy() {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `export-${crypto.randomUUID()}.db`);
  copyDb(file);
  return { file, name: `artstudio-${localDay()}.db` };
}

export function diskFree() {
  try {
    const s = fs.statfsSync(config.dataDir);
    return s.blocks > 0 ? s.bavail * s.bsize : null;
  } catch {
    return null;
  }
}

/** What the owner must know at once: little space, or copies that fail. */
export function storageWarning() {
  const free = diskFree();
  const low = free != null && free < config.lowDiskGb * 1024 ** 3;
  return low || lastError ? { freeBytes: free, low, backupError: lastError || undefined } : undefined;
}

function sizeOf(folder) {
  let total = 0;
  try {
    for (const f of fs.readdirSync(path.join(config.dataDir, folder), { withFileTypes: true })) {
      if (f.isFile()) total += fs.statSync(path.join(config.dataDir, folder, f.name), { throwIfNoEntry: false })?.size || 0;
    }
  } catch {
    /* not there yet */
  }
  return total;
}

export function storageInfo() {
  return { freeBytes: diskFree(), videos: sizeOf('videos'), assets: sizeOf('assets') + sizeOf('posters'), backups: listBackups(), keep: KEEP, backupError: lastError };
}
