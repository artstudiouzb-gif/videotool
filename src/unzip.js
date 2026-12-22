// Reads a .zip with Node alone (no unzip/tar on the buyer's computer): the central directory, then
// each entry stored or deflated. Enough for the release archives; no zip64, encryption or multi-disk.
import fs from 'node:fs';
import zlib from 'node:zlib';

/** Lists the entries of a zip file: [{ name, dir, mode, size, method, raw(), read() → Buffer }]. */
export function readZip(file) {
  const buf = fs.readFileSync(file);
  // End of central directory: the last "PK\5\6" within the final 64 KB (comment may follow it).
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Это не zip-архив или он повреждён');
  const count = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('Архив повреждён');
    const method = buf.readUInt16LE(p + 10);
    // Sizes from the central directory: the local header may hold zeros (data descriptor).
    const compressed = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const attrs = buf.readUInt32LE(p + 38);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
    p += 46 + nameLen + extraLen + commentLen;
    if (compressed === 0xffffffff || size === 0xffffffff || local === 0xffffffff) throw new Error('Архивы больше 4 ГБ не поддерживаются');
    entries.push({
      name,
      dir: name.endsWith('/'),
      // Unix permissions sit in the high 16 bits when the archive was made on Unix (0 otherwise).
      mode: (attrs >>> 16) & 0o777,
      size,
      method,
      /** The bytes as they are in the archive, still compressed when `method` is 8. */
      raw() {
        if (buf.readUInt32LE(local) !== 0x04034b50) throw new Error('Архив повреждён');
        const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
        return buf.subarray(start, start + compressed);
      },
      read() {
        const data = this.raw();
        const out = method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : null;
        if (!out) throw new Error(`Неизвестный способ сжатия в архиве (${method})`);
        if (out.length !== size) throw new Error(`Архив повреждён: ${name}`);
        return out;
      },
    });
  }
  return entries;
}
