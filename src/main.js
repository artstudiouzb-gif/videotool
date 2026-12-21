// Entry point. Always starts the server, even when a host (e.g. Hostinger)
// launches it through its own wrapper, so process.argv[1] isn't this file.

// node:sqlite needs Node.js 22.13+: say so plainly instead of a failed import.
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`Нужен Node.js 22.13 или новее, а установлен ${process.versions.node}. Скачайте LTS-версию с https://nodejs.org и запустите снова.`);
  process.exit(1);
}

// No top-level await here: Hostinger's wrapper loads this file with require(),
// which refuses ES modules that use it (ERR_REQUIRE_ASYNC_MODULE → 503).
import('./server.js')
  .then(({ start }) => start())
  .catch((err) => {
    // A setting to fix: the message alone, without a stack trace.
    console.error(err.code === 'CONFIG' ? `Ошибка настройки: ${err.message}` : err);
    process.exit(1);
  });
