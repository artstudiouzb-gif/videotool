// First run on the user's own computer: asks for the 888API key, a login and a password in the
// console and writes .env (from .env.example), so the launchers (VideoTool.bat / .command / .sh) need
// no editing by hand. Does nothing when .env already exists.
// Usage: node src/setup.js
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { stdin, stdout } from 'node:process';

const root = process.cwd();
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

if (fs.existsSync(envPath)) process.exit(0);
if (!fs.existsSync(examplePath)) {
  console.error('Нет файла .env.example: запустите из папки программы.');
  process.exit(1);
}

// A queue of typed lines: readline/promises' question() drops lines that arrive before it is asked.
const rl = readline.createInterface({ input: stdin, output: stdout });
const lines = [];
const waiting = [];
rl.on('line', (l) => (waiting.length ? waiting.shift()(l) : lines.push(l)));
rl.on('close', () => { console.log('\nНастройка прервана, .env не создан.'); process.exit(1); });
const ask = async (q, def = '') => {
  stdout.write(def ? `${q} [${def}]: ` : `${q}: `);
  const line = lines.length ? lines.shift() : await new Promise((r) => waiting.push(r));
  return line.trim() || def;
};

console.log('\n=== VideoTool: первая настройка ===\n');
console.log('Ответы сохранятся в файл .env в папке программы. Потом их можно поменять там или в «Настройках».\n');

let apiKey = '';
while (!/^sk-\S{8,}$/.test(apiKey)) {
  apiKey = await ask('Ключ 888API (888api.xin → Токены, начинается с sk-)');
  if (!/^sk-\S{8,}$/.test(apiKey)) console.log('  Ключ должен начинаться с sk- — скопируйте его целиком.');
}
const login = await ask('Логин для входа в VideoTool', 'admin');
let password = '';
for (;;) {
  password = await ask('Пароль (не короче 8 символов)');
  if (password.length < 8) { console.log('  Слишком короткий.'); continue; }
  if ((await ask('Повторите пароль')) === password) break;
  console.log('  Пароли не совпали, ещё раз.');
}
console.log('\nНеобязательно — нажмите Enter, чтобы пропустить (ключи можно добавить потом в «Настройки → API-ключи»):');
const brioiKey = await ask('Ключ Brioi');
const kieKey = await ask('Ключ kie.ai');
rl.removeAllListeners('close');
rl.close();

// Always quoted: the loader strips one pair of quotes, so any character is safe inside.
const q = (v) => `"${v}"`;
const values = {
  API_KEY: q(apiKey),
  ADMIN_LOGIN: q(login),
  ADMIN_PASSWORD: q(password),
  // Only this computer can open it, and the browser opens by itself on start.
  HOST: '127.0.0.1',
  OPEN_BROWSER: 'true',
  ...(brioiKey ? { BRIOI_API_KEY: q(brioiKey) } : {}),
  ...(kieKey ? { KIE_API_KEY: q(kieKey) } : {}),
};
const done = new Set();
const envLines = fs.readFileSync(examplePath, 'utf8').split(/\r?\n/).map((line) => {
  const m = /^#?\s*([A-Z_][A-Z0-9_]*)=/.exec(line);
  if (!m || !(m[1] in values) || done.has(m[1])) return line;
  done.add(m[1]);
  return `${m[1]}=${values[m[1]]}`;
});
for (const [k, v] of Object.entries(values)) if (!done.has(k)) envLines.push(`${k}=${v}`);
fs.writeFileSync(envPath, envLines.join('\n'), { mode: 0o600 });
console.log('\nГотово: настройки сохранены в .env. Запускаю VideoTool…\n');
