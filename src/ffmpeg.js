// «Установить ffmpeg»: one press instead of a terminal. The file comes from PyPI (imageio-ffmpeg, whose
// published files never change), is checked against the SHA-256 written here, tried, and put into DATA_DIR/bin.
// ffmpeg itself is a separate GPL program: ArtStudio does not ship it, the owner downloads it.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import zlib from 'node:zlib';
import { readZip } from './unzip.js';

const HOST = 'https://files.pythonhosted.org/packages/';
const file = (dir, tag) => `${HOST}${dir}/imageio_ffmpeg-0.8.2-py3-none-${tag}.whl`;
const BUILDS = {
  'win32-x64': { mb: 39, url: file('d9/07/73b19acba7237928a8199c5526d9370b842bf51db457c4cbe835d7d2b9cd', 'win_amd64'), sha256: 'c5d528e1daa9c17c71d7a600c31e1a0983ca739a20dd014159b2b7431b0b1ea7' },
  'win32-arm64': { mb: 38, url: file('7f/d3/577da0f5ad1f7baec1e7c2052bf6a837de4799b634754a36374348da0184', 'win_arm64'), sha256: 'bfff5584740caa1e84375f53d3e7dc2dd12051d5c56e3bc3611c76c6e2300c76' },
  'darwin-x64': { mb: 27, url: file('9a/ba/3fec33193ac1ac28eb1a096d753955fa1db6cb09affc9eb935f3f6abbb2f', 'macosx_10_13_x86_64'), sha256: 'f9cbd6416cf0238f0e94167d91b3326b22d4588eeae1fd788c2e7cac9fc0c7c5' },
  'darwin-arm64': { mb: 23, url: file('dc/4d/6dd3d55215c69761ffcdd5042ac761cc8b70f2777f363e0e7850336523d0', 'macosx_12_0_arm64'), sha256: '113f7c0b6ea4bbc67005ddb0d8b63ed27a35b01c13c79ea9c459442f627aa4f3' },
  'linux-x64': { mb: 68, url: file('5d/14/3b70aad546d18016d41ab45f41046ea0ab857a9b353fdf12f3f07a7a6f15', 'manylinux_2_28_x86_64'), sha256: '4749aa8d7c46c0c194373e97d0dba0b8cee66cd1c4fcea84a91ac37d46f79dc1' },
  'linux-arm64': { mb: 61, url: file('1f/bb/215ed2738b3bc7ecfd2021d6017fcecfdd596615ff2ee4316e04ddd34868', 'manylinux_2_28_aarch64'), sha256: 'adc2265a001ea60b92b11898c01e47a4d1f3ff8443d7d5992c8e907dbfe8da92' },
};

let build;
/** The build for this computer, or null (Alpine and rare processors install it their own way). */
export function ffmpegBuild() {
  if (build === undefined) {
    const musl = process.platform === 'linux' && !process.report.getReport().header.glibcVersionRuntime;
    build = (!musl && BUILDS[`${process.platform}-${process.arch}`]) || null;
  }
  return build;
}

export const ffmpegFile = (dataDir) => path.join(dataDir, 'bin', process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg');

/** Download, check, unpack, try. `works(bin)` says whether the program runs here. */
export async function installFfmpeg(dataDir, { works, onProgress = () => {}, from = ffmpegBuild() }) {
  if (!from) throw new Error('Для этого компьютера готовой сборки нет — установите ffmpeg по инструкции');
  const target = ffmpegFile(dataDir);
  const dir = path.dirname(target);
  fs.mkdirSync(dir, { recursive: true });
  const zip = path.join(dir, 'download.tmp');
  // Windows starts only files that end with .exe.
  const fresh = path.join(dir, process.platform === 'win32' ? 'new-ffmpeg.exe' : 'new-ffmpeg');
  try {
    let res;
    try {
      res = await fetch(from.url, { signal: AbortSignal.timeout(20 * 60000) });
    } catch {
      throw new Error('Не удалось скачать: нет связи с files.pythonhosted.org');
    }
    if (!res.ok || !res.body) throw new Error(`Не удалось скачать: сервер ответил ${res.status}`);
    const size = Number(res.headers.get('content-length')) || from.mb * 1e6;
    const hash = crypto.createHash('sha256');
    let got = 0;
    await pipeline(Readable.fromWeb(res.body), async function* (chunks) {
      for await (const c of chunks) {
        got += c.length;
        if (got > 200e6) throw new Error('Файл больше ожидаемого');
        hash.update(c);
        onProgress(Math.min(95, Math.round((95 * got) / size)));
        yield c;
      }
    }, fs.createWriteStream(zip)).catch((err) => { throw new Error(`Загрузка прервалась: ${err.code || err.message}`); });
    if (hash.digest('hex') !== from.sha256) throw new Error('Контрольная сумма не совпала — файл не установлен');
    const entry = readZip(zip).find((e) => /\/binaries\/ffmpeg-[^/]+$/.test(e.name));
    if (!entry) throw new Error('В архиве нет ffmpeg');
    // Unpacked as a stream: the program is up to 170 MB, too much to hold on a small server.
    await pipeline(Readable.from([entry.raw()]), ...(entry.method ? [zlib.createInflateRaw()] : []), fs.createWriteStream(fresh, { mode: 0o755 }));
    if (fs.statSync(fresh).size !== entry.size) throw new Error('Архив повреждён');
    onProgress(98);
    if (!(await works(fresh))) throw new Error('Файл скачан, но не запускается на этом компьютере. Возможно, его остановил антивирус или запрещает хостинг');
    fs.renameSync(fresh, target);
    onProgress(100);
    return target;
  } finally {
    fs.rmSync(zip, { force: true });
    fs.rmSync(fresh, { force: true });
  }
}
