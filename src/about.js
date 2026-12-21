// Settings → About and update checks. The seller fills in about.json: author, contacts, whom this
// copy is licensed to, and updateUrl — a small public JSON ({ version, released, notes, download })
// that `npm run release` writes as dist/latest.json. ArtStudio reads it twice a day and tells the
// owner when a newer version is out; installing it is Update.bat / update.command (src/update.js).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { compareVersions } from './version.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const VERSION = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const STARTED_AT = Date.now();
const CHECK_EVERY = 12 * 3600 * 1000;

function readAbout() {
  try { return JSON.parse(fs.readFileSync(path.join(root, 'about.json'), 'utf8')); } catch { return {}; }
}
const text = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const httpUrl = (v) => (/^https?:\/\/\S+$/.test(text(v)) ? text(v) : '');

/** What's new: the first section of CHANGELOG.md, as plain lines. */
function changes() {
  try {
    const first = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').split(/^## /m)[1] || '';
    return first.split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2).replace(/\*\*/g, '')).slice(0, 12);
  } catch { return []; }
}

// ---------------------------------------------------------------- update checks

let update = { checkedAt: 0, latest: null, error: '' };

/** Reads updateUrl; keeps the last good answer when the check fails. */
export async function checkUpdates() {
  const url = httpUrl(readAbout().updateUrl);
  if (!url) return update;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'cache-control': 'no-cache' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j = await res.json();
    if (!/^\d+\.\d+\.\d+$/.test(text(j.version))) throw new Error('нет номера версии');
    update = {
      checkedAt: Date.now(),
      error: '',
      latest: {
        version: j.version,
        released: text(j.released, 20),
        notes: (Array.isArray(j.notes) ? j.notes : []).map((n) => text(n, 400)).filter(Boolean).slice(0, 20),
        download: httpUrl(j.download),
      },
    };
  } catch (err) {
    update = { ...update, checkedAt: Date.now(), error: err.name === 'TimeoutError' ? 'нет ответа' : String(err.message || err) };
  }
  return update;
}

/** The newer version, if there is one, for the banner shown to the owner. */
export function availableUpdate() {
  const l = update.latest;
  return l && compareVersions(l.version, VERSION) > 0 ? l : null;
}

export function startUpdateChecks() {
  if (!httpUrl(readAbout().updateUrl)) return;
  setTimeout(() => checkUpdates().catch(() => {}), 20000).unref();
  setInterval(() => checkUpdates().catch(() => {}), CHECK_EVERY).unref();
}

// ---------------------------------------------------------------- about

export function aboutInfo() {
  const a = readAbout();
  return {
    name: 'ArtStudio',
    version: VERSION,
    released: text(a.released, 20),
    author: text(a.author),
    website: httpUrl(a.website),
    telegram: text(a.telegram).replace(/^@|^https?:\/\/t\.me\//, ''),
    channel: httpUrl(a.channel),
    email: text(a.email),
    phone: text(a.phone),
    support: text(a.support),
    licensee: text(a.licensee),
    license: 'Лицензия на одну установку: без перепродажи и публикации. Полный текст — LICENSE.md в папке программы.',
    node: process.versions.node,
    platform: `${process.platform} ${process.arch}`,
    mode: config.personalMode ? 'личный' : 'сервис для клиентов',
    startedAt: STARTED_AT,
    changes: changes(),
    updates: {
      enabled: Boolean(httpUrl(a.updateUrl)),
      checkedAt: update.checkedAt || null,
      error: update.error,
      available: availableUpdate(),
    },
  };
}
