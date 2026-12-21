// Builds the archive a buyer gets: dist/videotool-<version>.zip with the program, the install
// guide, the license and an example .env. Taken from the last commit (`git archive`), so files that
// are not committed (.env, data/, node_modules/) and the git history never get into it.
// With --windows it also builds dist/videotool-<version>-windows.zip: the same files plus a portable
// node.exe and the installed node_modules, so on Windows the buyer only unzips and double-clicks
// VideoTool.bat. Needs the zip and unzip commands and access to nodejs.org.
// Also writes dist/latest.json for the update check (see about.json → updateUrl).
// Usage: npm run release            (or: npm run release -- --windows)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

if (git('status', '--porcelain', '--untracked-files=no')) {
  console.error('Есть незакоммиченные изменения: архив собирается из последнего коммита. Закоммитьте их и запустите снова.');
  process.exit(1);
}

// What the buyer needs; tests, mocks and this script stay out.
const FILES = [
  'src', 'public', 'package.json', 'package-lock.json',
  'Dockerfile', '.dockerignore', 'docker-compose.yml', '.env.example',
  'README.md', 'INSTALL.md', 'LICENSE.md', 'CHANGELOG.md',
  'VideoTool.bat', 'VideoTool.command', 'videotool.sh', 'about.json',
  'Update.bat', 'update.command', 'update.sh',
];
for (const f of FILES) {
  if (!fs.existsSync(path.join(root, f))) {
    console.error(`Нет файла ${f}`);
    process.exit(1);
  }
}

// The buyer sees the author and contacts in Settings → About: remind if they are still empty.
const about = JSON.parse(fs.readFileSync(path.join(root, 'about.json'), 'utf8'));
if (!about.author || !(about.telegram || about.email || about.phone || about.website)) {
  console.warn('Внимание: в about.json не заполнены автор или контакты — в «О программе» их не будет.');
}

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const out = path.join(dist, `videotool-${version}.zip`);
fs.rmSync(out, { force: true });
git('archive', '--format=zip', `--prefix=videotool-${version}/`, '-o', out, 'HEAD', '--', ...FILES);
// latest.json: upload it to the address in about.json → updateUrl, and every installed copy
// learns about this version within half a day (Settings → About and a banner).
const notes = (fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').split(/^## /m)[1] || '')
  .split('\n').filter((l) => /^- /.test(l)).map((l) => l.slice(2).replace(/\*\*/g, ''));
fs.writeFileSync(path.join(dist, 'latest.json'), `${JSON.stringify({
  version, released: about.released || new Date().toISOString().slice(0, 10), notes, download: about.channel || about.website || '',
}, null, 2)}\n`);
if (!about.updateUrl) console.warn('Внимание: в about.json нет updateUrl — установленные копии не узнают о новых версиях сами.');
console.log(`Готово: ${path.relative(root, out)} (${Math.round(fs.statSync(out).size / 1024)} КБ, версия ${version}, коммит ${git('rev-parse', '--short', 'HEAD')})`);

if (process.argv.includes('--windows')) {
  // Node 22 LTS for Windows; the version can be pinned with NODE_WIN_VERSION=22.x.y.
  const nodeVersion = process.env.NODE_WIN_VERSION || '22.24.0';
  const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });
  const nodeZip = path.join(dist, 'cache', `node-v${nodeVersion}-win-x64.zip`);
  if (!fs.existsSync(nodeZip)) {
    fs.mkdirSync(path.dirname(nodeZip), { recursive: true });
    const url = `https://nodejs.org/dist/v${nodeVersion}/node-v${nodeVersion}-win-x64.zip`;
    console.log(`Скачиваю ${url}`);
    const res = await fetch(url);
    if (!res.ok) { console.error(`nodejs.org ответил ${res.status}`); process.exit(1); }
    fs.writeFileSync(nodeZip, Buffer.from(await res.arrayBuffer()));
  }
  const work = fs.mkdtempSync(path.join(dist, 'win-'));
  try {
    const name = `videotool-${version}`;
    run('unzip', ['-q', out, '-d', work]);
    const app = path.join(work, name);
    // Express is plain JavaScript, so modules installed here run on Windows as they are.
    run('npm', ['ci', '--omit=dev', '--no-audit', '--no-fund', '--ignore-scripts'], app);
    fs.mkdirSync(path.join(app, 'node'));
    run('unzip', ['-q', '-j', nodeZip, `node-v${nodeVersion}-win-x64/node.exe`, `node-v${nodeVersion}-win-x64/LICENSE`, '-d', path.join(app, 'node')]);
    const winOut = path.join(dist, `${name}-windows.zip`);
    fs.rmSync(winOut, { force: true });
    run('zip', ['-q', '-r', '-X', winOut, name], work);
    console.log(`Готово: ${path.relative(root, winOut)} (${Math.round(fs.statSync(winOut).size / 1024 / 1024)} МБ, Node.js ${nodeVersion} внутри)`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}
