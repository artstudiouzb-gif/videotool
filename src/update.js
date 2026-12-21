// Installs a new version from its archive, keeping the buyer's settings and work.
// Usage: node src/update.js [path/to/artstudio-x.y.z.zip]   (Update.bat / update.command / update.sh)
// Without a path it takes the newest artstudio-*.zip (or the older videotool-*.zip name) next to the program, one folder up or in Downloads.
// Never touches .env, data/ or backup/; the replaced files go to backup/<old version>-<time>/ first.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { readZip } from './unzip.js';
import { compareVersions } from './version.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Kept from the installed copy: the buyer's settings, videos and backups, and the running node.exe.
const KEEP = new Set(['.env', 'data', 'backup', 'node']);

const fail = (msg) => { console.error(`\nОбновление не выполнено: ${msg}`); process.exit(1); };
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return {}; } };
function findArchive() {
  const arg = process.argv.slice(2).find((a) => !a.startsWith('--'));
  if (arg) return path.resolve(arg);
  const dirs = [root, path.dirname(root), path.join(os.homedir(), 'Downloads'), path.join(os.homedir(), 'Загрузки')];
  const found = dirs.flatMap((d) => {
    try {
      return fs.readdirSync(d).filter((f) => /^(artstudio|videotool)-\d+\.\d+\.\d+.*\.zip$/i.test(f)).map((f) => path.join(d, f));
    } catch { return []; }
  });
  if (!found.length) fail('не найден архив artstudio-….zip. Положите его рядом с папкой программы или перетащите на Update.bat.');
  return found.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
}

/** True while ArtStudio answers on its port: files must not change under a running studio. */
function running(port) {
  return new Promise((resolve) => {
    const s = net.connect({ port, host: '127.0.0.1' }, () => { s.destroy(); resolve(true); });
    s.on('error', () => resolve(false));
    s.setTimeout(1500, () => { s.destroy(); resolve(false); });
  });
}

const file = findArchive();
console.log(`\n=== Обновление ArtStudio ===\nАрхив: ${file}`);
if (!fs.existsSync(file)) fail('файл не найден');

const entries = readZip(file);
const prefix = (entries.find((e) => /^(artstudio|videotool)-[^/]+\/package\.json$/.test(e.name))?.name || '').replace('package.json', '');
if (!prefix) fail('в архиве нет программы ArtStudio');
const pkgEntry = entries.find((e) => e.name === `${prefix}package.json`);
const next = JSON.parse(pkgEntry.read().toString('utf8'));
const current = readJson(path.join(root, 'package.json'));
// The program was called VideoTool before 1.0.0 shipped: accept archives under either name.
if (!['artstudio', 'videotool'].includes(next.name)) fail('это архив другой программы');
console.log(`Установлена версия ${current.version || '?'}, в архиве ${next.version}.`);
const cmp = compareVersions(next.version, current.version || '0.0.0');
if (cmp < 0 && !process.argv.includes('--force')) fail('в архиве более старая версия. Чтобы всё равно поставить её, добавьте --force.');
if (cmp === 0 && !process.argv.includes('--force')) { console.log('Эта версия уже установлена, обновлять нечего.'); process.exit(0); }

const envText = fs.existsSync(path.join(root, '.env')) ? fs.readFileSync(path.join(root, '.env'), 'utf8') : '';
const port = Number(/^PORT=["']?(\d+)/m.exec(envText)?.[1] || 3000);
if (await running(port)) fail(`ArtStudio сейчас запущен (порт ${port}). Закройте его окно и запустите обновление снова.`);

// 1. Back up what will be replaced.
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
const backup = path.join(root, 'backup', `${current.version || 'old'}-${stamp}`);
fs.mkdirSync(backup, { recursive: true });
const hasModules = entries.some((e) => e.name.startsWith(`${prefix}node_modules/`));
const oldLock = fs.existsSync(path.join(root, 'package-lock.json')) ? fs.readFileSync(path.join(root, 'package-lock.json'), 'utf8') : '';
const newLock = entries.find((e) => e.name === `${prefix}package-lock.json`)?.read().toString('utf8') || '';
const oldAbout = readJson(path.join(root, 'about.json'));
for (const name of fs.readdirSync(root)) {
  if (KEEP.has(name)) continue;
  // node_modules stays unless the new archive brings its own or needs other packages.
  if (name === 'node_modules' && !hasModules && oldLock === newLock) continue;
  fs.cpSync(path.join(root, name), path.join(backup, name), { recursive: true });
  // The launcher running this update is still open in cmd/bash: it is overwritten, not deleted.
  if (/^(update\.(sh|command)|Update\.bat)$/.test(name)) continue;
  fs.rmSync(path.join(root, name), { recursive: true, force: true });
}

// 2. Write the new files.
let written = 0;
for (const e of entries) {
  const rel = e.name.slice(prefix.length);
  if (!rel || !e.name.startsWith(prefix)) continue;
  const top = rel.split('/')[0];
  if (KEEP.has(top)) continue;
  const dest = path.join(root, ...rel.split('/'));
  if (!dest.startsWith(root + path.sep)) continue; // no "../" escapes
  if (e.dir) { fs.mkdirSync(dest, { recursive: true }); continue; }
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, e.read());
  if (e.mode & 0o111 && process.platform !== 'win32') fs.chmodSync(dest, e.mode);
  written++;
}

// 3. Whom this copy was sold to stays, even when the new about.json leaves it empty.
const aboutPath = path.join(root, 'about.json');
if (oldAbout.licensee && fs.existsSync(aboutPath)) {
  const about = readJson(aboutPath);
  if (!about.licensee) fs.writeFileSync(aboutPath, `${JSON.stringify({ ...about, licensee: oldAbout.licensee }, null, 2)}\n`);
}

console.log(`\nГотово: ArtStudio обновлён до версии ${next.version} (${written} файлов).`);
console.log(`Настройки (.env) и видео (data) не тронуты. Прежние файлы: ${path.relative(root, backup)}`);
console.log('Запустите ArtStudio как обычно.');
