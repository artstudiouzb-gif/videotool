// Entry point. Always starts the server, even when a host (e.g. Hostinger)
// launches it through its own wrapper, so process.argv[1] isn't this file.
import { start } from './server.js';

start().catch((err) => {
  // A setting to fix: the message alone, without a stack trace.
  console.error(err.code === 'CONFIG' ? `Ошибка настройки: ${err.message}` : err);
  process.exit(1);
});
