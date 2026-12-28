// 1.5: installing ffmpeg by a button, the text of a voice, captions word by word.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { installFfmpeg, ffmpegFile } from '../src/ffmpeg.js';
import { spokenText, captionFrames, timeCaptions, titleTimes } from '../public/reel.js';

/** A zip with one deflated file, made by hand: Windows has no `zip`. */
function zipOf(name, data) {
  const body = zlib.deflateRawSync(data);
  const n = Buffer.from(name);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(n.length, 26);
  const dir = Buffer.alloc(46);
  dir.writeUInt32LE(0x02014b50, 0);
  dir.writeUInt16LE(8, 10);
  dir.writeUInt32LE(body.length, 20);
  dir.writeUInt32LE(data.length, 24);
  dir.writeUInt16LE(n.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + n.length + body.length, 16);
  return Buffer.concat([local, n, body, dir, n, end]);
}

test('ffmpeg is installed only when the checksum matches and it runs', async () => {
  const program = Buffer.from('program '.repeat(1000));
  const zip = zipOf('imageio_ffmpeg/binaries/ffmpeg-test-v9', program);
  const srv = http.createServer((q, r) => (q.url === '/ok' ? r.end(zip) : r.writeHead(404).end())).listen(0, '127.0.0.1');
  await new Promise((f) => srv.once('listening', f));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vt-ff-'));
  const from = { mb: 1, url: `http://127.0.0.1:${srv.address().port}/ok`, sha256: crypto.createHash('sha256').update(zip).digest('hex') };
  const works = async (f) => fs.readFileSync(f).equals(program);
  try {
    await assert.rejects(installFfmpeg(dir, { works, from: { ...from, sha256: 'other' } }), /Контрольная сумма/);
    await assert.rejects(installFfmpeg(dir, { works: async () => false, from }), /не запускается/);
    await assert.rejects(installFfmpeg(dir, { works, from: { ...from, url: from.url.replace('/ok', '/no') } }), /404/);
    assert.deepEqual(fs.readdirSync(path.join(dir, 'bin')), [], 'nothing is left behind');
    assert.equal(await installFfmpeg(dir, { works, from }), ffmpegFile(dir));
    assert.deepEqual(fs.readdirSync(path.join(dir, 'bin')), [path.basename(ffmpegFile(dir))]);
  } finally {
    srv.close();
    srv.closeAllConnections();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the spoken words are taken out of the request to the voice', () => {
  assert.equal(spokenText('Голосом @audio1 спокойно прочитай: «Привет! Это Самарканд. Едем?»'), 'Привет!\nЭто Самарканд.\nЕдем?');
  assert.equal(spokenText('@audio1 ovozida o‘qi: “Salom, do‘stlar”'), 'Salom, do‘stlar');
  assert.equal(spokenText('Прочитай голосом @audio1: Скидка 3.5% до пятницы'), 'Скидка 3.5% до пятницы');
  assert.equal(spokenText('Просто текст: без кавычек'), 'Просто текст: без кавычек');
  assert.equal(spokenText('Голосом @audio1 спокойно прочитай: «…»'), '');
  assert.equal(spokenText(undefined), '');
});

test('word by word: every word once, in order, filling the caption exactly', () => {
  const caps = timeCaptions('Один длинноеслово\nдва', 6);
  const f = captionFrames(caps, true);
  assert.deepEqual(f.map((x) => x.word), [0, 1, 0]);
  assert.ok(f[1].to - f[1].from > f[0].to - f[0].from);
  f.slice(1).forEach((x, i) => assert.ok(Math.abs(x.from - f[i].to) < 1e-9));
  assert.ok(Math.abs(f.at(-1).to - 6) < 1e-9);
  assert.equal(captionFrames(caps, false), caps);
});

test('titles: only those with a text, inside the reel', () => {
  const t = { head: { text: 'A', sub: '' }, name: { text: 'B', sub: 'C', at: 4 }, end: { text: '', sub: '@x' } };
  assert.deepEqual(titleTimes(t, 10).map((x) => [x.key, x.from, x.to]), [['head', 0, 3], ['name', 4, 8], ['end', 7, 10]]);
  assert.deepEqual(titleTimes(t, 2).map((x) => [x.key, x.from, x.to]), [['head', 0, 2], ['end', 0, 2]]);
  assert.deepEqual(titleTimes(undefined, 5), []);
});
