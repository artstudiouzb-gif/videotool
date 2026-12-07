// Entry point. Always starts the server, even when a host (e.g. Hostinger)
// launches it through its own wrapper, so process.argv[1] isn't this file.
import { start } from './server.js';

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
