// Builds the archive a buyer gets: dist/videotool-<version>.zip with the program, the install
// guide, the license and an example .env. Taken from the last commit (`git archive`), so files that
// are not committed (.env, data/, node_modules/) and the git history never get into it.
// Usage: npm run release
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
];
for (const f of FILES) {
  if (!fs.existsSync(path.join(root, f))) {
    console.error(`Нет файла ${f}`);
    process.exit(1);
  }
}

const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const out = path.join(dist, `videotool-${version}.zip`);
fs.rmSync(out, { force: true });
git('archive', '--format=zip', `--prefix=videotool-${version}/`, '-o', out, 'HEAD', '--', ...FILES);
console.log(`Готово: ${path.relative(root, out)} (${Math.round(fs.statSync(out).size / 1024)} КБ, версия ${version}, коммит ${git('rev-parse', '--short', 'HEAD')})`);
