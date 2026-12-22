// Smaller answers: JSON is gzipped on the way out, the interface's text files are kept compressed in memory.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

/** 'br' | 'gzip' | '' — what the browser takes. */
function encoding(req, allowBr) {
  const accept = String(req.headers['accept-encoding'] || '').split(',').map((s) => s.trim())
    .filter((s) => !/;\s*q=0(\.0*)?$/.test(s)).map((s) => s.split(';')[0]);
  if (allowBr && accept.includes('br')) return 'br';
  return accept.includes('gzip') ? 'gzip' : '';
}

export function compressJson(req, res, next) {
  const json = res.json.bind(res);
  res.json = (body) => {
    const text = JSON.stringify(body);
    if (text === undefined || text.length < 1400) return json(body);
    res.vary('Accept-Encoding');
    if (!encoding(req, false)) return json(body);
    res.set('Content-Type', 'application/json; charset=utf-8').set('Content-Encoding', 'gzip');
    return res.send(zlib.gzipSync(text, { level: 5 }));
  };
  next();
}

/** Text files of `root`, plus `extra` ({ '/url': file }). Anything else goes on to express.static. */
export function staticText(root, extra = {}) {
  const TYPES = { '.js': 'js', '.css': 'css', '.html': 'html', '.webmanifest': 'application/manifest+json' };
  const cache = new Map();
  return (req, res, next) => {
    if (!['GET', 'HEAD'].includes(req.method)) return next();
    const url = req.path === '/' ? '/index.html' : req.path;
    if (!/^(\/[\w-]+)*\/[\w.-]+$/.test(url) || !TYPES[path.extname(url)]) return next();
    const enc = encoding(req, true);
    const file = extra[url] || path.join(root, url);
    const st = fs.statSync(file, { throwIfNoEntry: false });
    if (!enc || !st?.isFile()) return next();
    const key = `${enc}:${file}`;
    let hit = cache.get(key);
    if (hit?.mtime !== st.mtimeMs || hit.size !== st.size) {
      const raw = fs.readFileSync(file);
      const data = enc === 'br'
        ? zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } })
        : zlib.gzipSync(raw);
      cache.set(key, (hit = { mtime: st.mtimeMs, size: st.size, data }));
    }
    // Checked on every load (cheap, by ETag), so an update reaches open browsers at once.
    res.vary('Accept-Encoding');
    res.type(TYPES[path.extname(url)]).set({ 'Cache-Control': 'no-cache', 'Content-Encoding': enc }).send(hit.data);
  };
}
