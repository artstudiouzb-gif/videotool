// Launcher for a copy installed on a computer (install-windows.bat / install.sh).
// Keeps data in the user's profile, listens on this computer only, opens the browser,
// and when VideoTool is already running just opens the browser again.
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

function defaultHome() {
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'VideoTool');
  }
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library', 'Application Support', 'VideoTool');
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local', 'share'), 'videotool');
}

const home = path.resolve(process.env.VIDEOTOOL_HOME || defaultHome());
const dataDir = path.resolve(process.env.DATA_DIR || path.join(home, 'data'));
fs.mkdirSync(home, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });
// config.js reads .env from the working directory: an optional <home>/.env for advanced settings.
process.chdir(home);
process.env.DATA_DIR = dataDir;
process.env.HOST ||= '127.0.0.1';
process.title = 'VideoTool';

const stateFile = path.join(dataDir, 'desktop.json');
const readState = () => {
  try {
    return JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  } catch {
    return {};
  }
};

function openBrowser(url) {
  if (/^(1|true|yes)$/i.test(process.env.VIDEOTOOL_NO_BROWSER || '')) return;
  const [cmd, args] =
    process.platform === 'win32'
      ? ['rundll32', ['url.dll,FileProtocolHandler', url]]
      : process.platform === 'darwin'
        ? ['open', [url]]
        : ['xdg-open', [url]];
  try {
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => console.log(`Откройте в браузере: ${url}`));
    child.unref();
  } catch {
    console.log(`Откройте в браузере: ${url}`);
  }
}

async function isVideoTool(port) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) });
    return (await res.json())?.app === 'videotool';
  } catch {
    return false;
  }
}

const portFree = (port) =>
  new Promise((resolve) => {
    const srv = net.createServer();
    srv.once('error', () => resolve(false));
    srv.listen(port, process.env.HOST, () => srv.close(() => resolve(true)));
  });

// The browser keeps the sign-in per address, so stay on the same port between launches.
const preferred = Number(process.env.PORT) || Number(readState().port) || 3000;
const urlFor = (port) => `http://${process.env.HOST === '127.0.0.1' || process.env.HOST === '0.0.0.0' ? '127.0.0.1' : process.env.HOST}:${port}/`;

if (await isVideoTool(preferred)) {
  console.log(`VideoTool уже запущен: ${urlFor(preferred)}`);
  openBrowser(urlFor(preferred));
  process.exit(0);
}

let port = preferred;
while (!(await portFree(port))) {
  if (port - preferred >= 50) {
    console.error(`Не нашёлся свободный порт с ${preferred} по ${port}. Закройте программу, которая их заняла.`);
    process.exit(1);
  }
  port += 1;
}
process.env.PORT = String(port);

const { start } = await import('./server.js');
// Open the browser as soon as the server listens: price and status refreshes can take a while.
await start({
  onListening(server) {
    port = server.address().port;
    fs.writeFileSync(stateFile, JSON.stringify({ port }, null, 2));
    const url = urlFor(port);
    console.log('');
    console.log(`  VideoTool запущен: ${url}`);
    console.log(`  Данные (база, видео, файлы): ${dataDir}`);
    console.log('  Это окно можно свернуть. Закройте его, чтобы остановить VideoTool.');
    console.log('');
    openBrowser(url);
  },
});
