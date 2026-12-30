// «Монтаж»: clips and pictures → one MP4 with a voice, music and captions. Made here with ffmpeg, free.
// Each clip is first brought to the same size and rate, then all are joined: two steps keep the memory
// small enough for a 1 GB server. One reel at a time.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { config } from './config.js';
import { db, now } from './db.js';
import { UserError, getJob, localVideoPath, storeVideo } from './jobs.js';
import { resolveRef, assetPath, sniffImage, ownFolder, moveToFolder } from './media.js';
import { savePoster } from './posters.js';
import { diskFree } from './backup.js';
import { notifyJob } from './notify.js';
import { ffmpegBuild, ffmpegFile, installFfmpeg } from './ffmpeg.js';

export const MAX_CLIPS = 30;
const MAX_SOUNDS = 10;
const MAX_TOTAL = 600; // seconds
const MAX_CAPTIONS = 1500; // with word-by-word highlighting every word is one
const FPS = 30;
const JOIN = 0.5; // seconds of a transition
const SIZES = {
  '720P': { '9:16': [720, 1280], '16:9': [1280, 720], '1:1': [720, 720], '4:5': [720, 900] },
  '1080P': { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] },
};
export const TRANSITIONS = { none: null, fade: 'fade', black: 'fadeblack' };

// ---------------------------------------------------------------- ffmpeg

/** Run ffmpeg; `onTime` gets the seconds written so far. Resolves with its messages. */
function run(bin, args, { onTime, timeout = 30 * 60000, okCodes = [0] } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ['-hide_banner', '-nostdin', ...args], { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true });
    try {
      os.setPriority(p.pid, 10); // the studio itself must stay quick
    } catch {
      /* not allowed here */
    }
    let out = '';
    let err = '';
    const timer = setTimeout(() => p.kill('SIGKILL'), timeout);
    p.stdout.on('data', (d) => {
      out = (out + d).slice(-20000);
      const m = [...String(d).matchAll(/out_time_us=(\d+)/g)].at(-1);
      if (m) onTime?.(Number(m[1]) / 1e6);
    });
    p.stderr.on('data', (d) => { err = (err + d).slice(-20000); });
    p.on('error', (e) => { clearTimeout(timer); reject(e); });
    p.on('close', (code) => {
      clearTimeout(timer);
      if (!okCodes || okCodes.includes(code)) resolve({ out, err });
      else reject(new Error(err.trim().split('\n').slice(-3).join(' ') || `ffmpeg: ${code}`));
    });
  });
}

/** Can this ffmpeg do the work: H.264 and transitions? */
async function works(bin) {
  try {
    const [enc, fil] = await Promise.all([run(bin, ['-encoders'], { timeout: 30000 }), run(bin, ['-filters'], { timeout: 30000 })]);
    return /libx264/.test(enc.out) && /xfade/.test(fil.out + fil.err);
  } catch {
    return false;
  }
}

let found = { at: 0, bin: null };
let looking = null;
/** The ffmpeg that can do the work (H.264 and transitions), or null. Looked for again after a minute without one. */
export function findFfmpeg(again = false) {
  if (looking) return looking; // asked twice at once: both wait for the same check
  if (found.bin || (!again && Date.now() - found.at < 60000)) return Promise.resolve(found.bin);
  looking = (async () => {
    let bin = null;
    for (const x of [process.env.FFMPEG_PATH, ffmpegFile(config.dataDir), 'ffmpeg'].filter(Boolean)) {
      if (await works(x)) {
        bin = x;
        break;
      }
    }
    if (bin || !found.bin) found = { at: Date.now(), bin }; // the button may have installed one meanwhile
    return found.bin;
  })().finally(() => { looking = null; });
  return looking;
}

let install = null; // { percent, error }
/** What the page needs to offer «Установить»: the size of the download and how far it is. */
export const installState = () => ({ mb: ffmpegBuild()?.mb || null, busy: Boolean(install && !install.error && install.percent < 100), percent: install?.percent || 0, error: install?.error || null });

/** Start the download (asked by the administrator); the page follows it with installState(). */
export function startInstall() {
  if (installState().busy) return;
  if (!ffmpegBuild()) throw new UserError('NO_BUILD', 'Для этого компьютера готовой сборки нет — установите ffmpeg по инструкции');
  const free = diskFree();
  if (free != null && free < 600 * 1024 ** 2) throw new UserError('DISK_FULL', 'Нужно 600 МБ свободного места на диске', 507);
  const mine = install = { percent: 0, error: null };
  installFfmpeg(config.dataDir, { works, onProgress: (p) => { if (p < 100) mine.percent = p; } })
    .then((bin) => { found = { at: Date.now(), bin }; mine.percent = 100; })
    .catch((err) => { console.warn('[ffmpeg]', err.message); mine.error = err.message; });
}

// Files come from uploads: only local files of known kinds, so a crafted "video" cannot make ffmpeg open links.
const FORMATS = 'mov,mp3,wav,aac,matroska,image2,png_pipe,jpeg_pipe,webp_pipe';
const input = (file, extra = '') => ['-protocol_whitelist', 'file', '-format_whitelist', FORMATS + extra, '-i', file];

async function probe(bin, file) {
  const { err } = await run(bin, input(file), { timeout: 30000, okCodes: null }); // no output asked: always ends as an error
  const d = /Duration: (\d+):(\d+):([\d.]+)/.exec(err);
  return { seconds: d ? d[1] * 3600 + d[2] * 60 + Number(d[3]) : 0, video: /Stream #.*Video:/.test(err), audio: /Stream #.*Audio:/.test(err) };
}

// ---------------------------------------------------------------- the request

const bad = (message) => new UserError('BAD_REEL', message);
const number = (v, min, max, dflt) => {
  if (v == null || v === '') return dflt;
  const x = Number(v);
  if (!Number.isFinite(x)) throw bad('Неверное число в настройках ролика');
  return Math.min(max, Math.max(min, x));
};
const toFrame = (s) => Math.round(s * FPS) / FPS;

function parse(user, body) {
  const ratio = String(body.ratio || '9:16');
  const quality = String(body.quality || '1080P');
  const size = SIZES[quality]?.[ratio];
  if (!size) throw bad('Недопустимый формат ролика');
  const transition = String(body.transition || 'none');
  if (!Object.hasOwn(TRANSITIONS, transition)) throw bad('Недопустимый переход');
  if (!Array.isArray(body.clips) || !body.clips.length) throw bad('Добавьте хотя бы один клип');
  if (body.clips.length > MAX_CLIPS) throw bad(`Не больше ${MAX_CLIPS} клипов`);
  const clips = body.clips.map((c, i) => {
    const r = resolveRef(user, c?.ref);
    if (!['video', 'image'].includes(r.kind)) throw bad(`Клип ${i + 1}: нужно видео или картинка`);
    const from = r.kind === 'image' ? 0 : number(c.from, 0, 36000, 0);
    const to = number(c.to, 0, 36000, null);
    if (to != null && to - from < 0.5) throw bad(`Клип ${i + 1}: нужно хотя бы 0,5 секунды`);
    return { ref: String(c.ref), kind: r.kind, from, to: r.kind === 'image' ? Math.min(60, to ?? 3) : to, mute: Boolean(c.mute) };
  });
  const track = (t, name) => {
    if (!t?.ref) return null;
    if (resolveRef(user, t.ref).kind !== 'audio') throw bad(`${name}: нужен аудиофайл`);
    return { ref: String(t.ref), volume: number(t.volume, 0, 200, 100) };
  };
  return {
    ratio, quality, transition, fit: body.fit === 'contain' ? 'contain' : 'cover', clips,
    clipVolume: number(body.clipVolume, 0, 200, 100),
    level: Boolean(body.level), cleanVoice: Boolean(body.cleanVoice), cleanClips: Boolean(body.cleanClips),
    voice: track(body.voice, 'Озвучка'), music: track(body.music, 'Музыка'),
    // Sound effects: each at its own second, cut to `len` seconds when given.
    sounds: (Array.isArray(body.sounds) ? body.sounds : []).slice(0, MAX_SOUNDS).map((s, i) => ({
      ...track(s, `Звук ${i + 1}`), at: number(s?.at, 0, MAX_TOTAL, 0), len: number(s?.len, 0.2, MAX_TOTAL, null),
    })).filter((s) => s.ref),
    titles: Object.fromEntries(['head', 'name', 'end'].map((k) => [k, {
      text: String(body.titles?.[k]?.text || '').slice(0, 120), sub: String(body.titles?.[k]?.sub || '').slice(0, 120), at: number(body.titles?.[k]?.at, 0, MAX_TOTAL, 0),
    }])),
    // The page's own text of the captions, so that «Изменить» brings the project back.
    captionText: String(body.captionText || '').slice(0, 20000), captionPos: String(body.captionPos || 'bottom').slice(0, 20),
    captionStyle: {
      look: String(body.captionStyle?.look || 'outline').slice(0, 20), color: String(body.captionStyle?.color || '').slice(0, 20),
      size: String(body.captionStyle?.size || 'm').slice(0, 5), words: Boolean(body.captionStyle?.words),
    },
  };
}

/** A whole transparent frame drawn by the page. */
function framePng(data, [w, h], what) {
  const png = Buffer.from(String(data || '').replace(/^data:image\/png;base64,/, ''), 'base64');
  if (sniffImage(png) !== 'image/png' || png.length < 33 || png.readUInt32BE(16) !== w || png.readUInt32BE(20) !== h) throw bad(`${what} не читается`);
  return png;
}

/** Titles: the heading, the name, the call at the end. Each slides in from below or from the left. */
function parseTitles(list, size) {
  if (list == null) return [];
  if (!Array.isArray(list) || list.length > 3) throw bad('Не больше трёх титров');
  return list.map((c) => {
    const from = number(c?.from, 0, MAX_TOTAL, 0);
    const to = number(c?.to, 0, MAX_TOTAL, 0);
    if (to - from < 0.5) throw bad('Титр должен держаться хотя бы 0,5 секунды');
    return { from, to, move: c.move === 'left' ? 'left' : 'up', png: framePng(c.png, size, 'Титр') };
  });
}

/** Captions drawn by the page: whole-frame transparent PNGs with their times. */
function parseCaptions(list, size) {
  if (list == null) return [];
  if (!Array.isArray(list) || list.length > MAX_CAPTIONS) throw bad(`Не больше ${MAX_CAPTIONS} субтитров`);
  let last = 0;
  return list.map((c) => {
    const png = framePng(c?.png, size, 'Субтитр');
    const from = number(c.from, 0, MAX_TOTAL, 0);
    const to = number(c.to, 0, MAX_TOTAL, 0);
    if (!(to > from) || from < last - 0.001) throw bad('Субтитры должны идти по порядку и не накладываться');
    last = to;
    return { from, to, png };
  });
}

// ---------------------------------------------------------------- making

const queue = [];
let working = false;

export async function createReel(user, body) {
  if (!(await findFfmpeg())) throw new UserError('NO_FFMPEG', 'На этом компьютере нет ffmpeg — он нужен для сборки ролика', 503);
  const spec = parse(user, body);
  const captions = parseCaptions(body.captions, SIZES[spec.quality][spec.ratio]);
  const titles = parseTitles(body.titleFrames, SIZES[spec.quality][spec.ratio]);
  if (db.prepare(`SELECT COUNT(*) AS c FROM jobs WHERE user_id = ? AND provider = 'local' AND status IN ('queued','in_progress')`).get(user.id).c >= 5) {
    throw new UserError('TOO_MANY', 'Уже собирается 5 роликов — дождитесь их', 429);
  }
  const free = diskFree();
  if (free != null && free < 500 * 1024 ** 2) throw new UserError('DISK_FULL', 'На диске меньше 500 МБ — освободите место', 507);
  const folder = body.folderId ? ownFolder(user.id, body.folderId).id : null;
  const id = crypto.randomUUID();
  const title = String(body.title || '').trim().slice(0, 200) || 'Ролик';
  db.prepare(
    `INSERT INTO jobs(id, user_id, kind, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, created_at, updated_at)
     VALUES(?, ?, 'video', 'reel', ?, ?, 'queued', 0, 0, 0, 'local', ?, ?)`,
  ).run(id, user.id, title, JSON.stringify({ ratio: spec.ratio, resolution: spec.quality, reel: spec }), now(), now());
  if (folder) moveToFolder(user.id, [`j:${id}`], folder);
  queue.push({ id, user, spec, captions, titles });
  next();
  return getJob(id);
}

async function next() {
  if (working || !queue.length) return;
  working = true;
  const task = queue.shift();
  const dir = path.join(config.dataDir, 'reels', task.id);
  try {
    fs.mkdirSync(dir, { recursive: true });
    await make(task, dir);
  } catch (err) {
    console.warn('[reel]', task.id, err.message);
    const text = err instanceof UserError ? err.message : `Ролик не собрался: ${String(err.message).replaceAll(config.dataDir, '').slice(0, 400)}`;
    db.prepare(`UPDATE jobs SET status = 'failed', error = ?, refunded = 1, updated_at = ?, completed_at = ? WHERE id = ?`).run(text, now(), now(), task.id);
    notifyJob(task.id);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    working = false;
    next();
  }
}

/** The file behind a clip or a track; a video kept only at its service is downloaded first. */
async function sourceFile(user, ref) {
  const r = resolveRef(user, ref);
  if (r.type === 'asset') return assetPath(r.row);
  if (!localVideoPath(r.row)) await storeVideo(r.row.id);
  const file = localVideoPath(db.prepare('SELECT * FROM jobs WHERE id = ?').get(r.row.id));
  if (!file) throw new UserError('NO_FILE', 'Файл одного из видео недоступен');
  return file;
}

// A voice recorded at home: rumble and hiss out, quiet and loud words closer together.
const CLEAN = 'highpass=f=70,afftdn=nr=12:nf=-45,acompressor=threshold=-24dB:ratio=3:attack=5:release=80:makeup=2';
const LOUD = 'loudnorm=I=-14:TP=-1.5:LRA=11'; // what Instagram, TikTok and YouTube bring sound to

/** Loudness is measured first, so that the whole mix is moved evenly. Null: silence or only noise, leave it. */
async function measure(bin, args, filters) {
  const { err } = await run(bin, [...args, '-filter_complex', `${filters.join(';')};[mix]${LOUD}:print_format=json[m]`, '-map', '[m]', '-f', 'null', '-']);
  const m = JSON.parse(/\{[^{}]*"input_i"[^{}]*\}/.exec(err)?.[0] || '{}');
  if (!(Number(m.input_i) > -45)) return null;
  return `${LOUD}:measured_I=${Number(m.input_i)}:measured_TP=${Number(m.input_tp)}:measured_LRA=${Number(m.input_lra)}:measured_thresh=${Number(m.input_thresh)}:offset=${Number(m.target_offset)}:linear=true`;
}

async function make({ id, user, spec, captions, titles }, dir) {
  const bin = await findFfmpeg();
  const [w, h] = SIZES[spec.quality][spec.ratio];
  const setProgress = (p) => db.prepare(`UPDATE jobs SET status = 'in_progress', progress = ?, updated_at = ? WHERE id = ?`).run(Math.max(1, Math.min(99, Math.round(p))), now(), id);
  setProgress(1);

  // What is really in the files, and how long the reel will be.
  const clips = [];
  for (const [i, c] of spec.clips.entries()) {
    const file = await sourceFile(user, c.ref);
    const info = c.kind === 'image' ? { seconds: c.to, video: true, audio: false } : await probe(bin, file);
    if (!info.video || !(info.seconds > 0)) throw new UserError('BAD_CLIP', `Клип ${i + 1} не читается как видео`);
    const seconds = toFrame(Math.min(c.to ?? Infinity, info.seconds) - c.from);
    if (seconds < 0.4) throw new UserError('BAD_CLIP', `Клип ${i + 1}: начало обрезки дальше конца видео`);
    clips.push({ ...c, file, seconds, audio: info.audio && !c.mute });
  }
  const effect = TRANSITIONS[spec.transition];
  // Short clips get a shorter transition: a clip must not be all transition.
  const join = effect && clips.length > 1 ? toFrame(Math.min(JOIN, Math.min(...clips.map((c) => c.seconds)) / 2.5)) : 0;
  const total = toFrame(clips.reduce((s, c) => s + c.seconds, 0) - join * (clips.length - 1));
  if (total > MAX_TOTAL) throw new UserError('TOO_LONG', `Ролик длиннее ${MAX_TOTAL / 60} минут`);

  // 1. Every clip: the same size, 30 frames a second, sound or silence of the very same length.
  const all = clips.reduce((s, c) => s + c.seconds, 0) + total;
  let done = 0;
  const cover = `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`;
  for (const [i, c] of clips.entries()) {
    const fit = spec.fit === 'cover'
      ? `[0:v]${cover}[f]`
      : `[0:v]split[a][b];[a]${cover},boxblur=24:2[bg];[b]scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2[f]`;
    const frames = Math.round(c.seconds * FPS);
    await run(bin, [
      ...(c.kind === 'image' ? ['-loop', '1', '-framerate', String(FPS), '-t', String(c.seconds)] : ['-ss', String(c.from)]), ...input(c.file),
      ...(c.audio ? [] : ['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo']),
      '-filter_complex',
      `${fit};[f]setsar=1,fps=${FPS},setpts=PTS-STARTPTS,tpad=stop_mode=clone:stop_duration=${c.seconds},format=yuv420p[v];` +
      `[${c.audio ? '0' : '1'}:a]aresample=48000:async=1:first_pts=0,aformat=sample_fmts=s16:channel_layouts=stereo,apad,atrim=0:${c.seconds}[s]`,
      '-map', '[v]', '-map', '[s]', '-frames:v', String(frames), '-t', String(c.seconds),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-c:a', 'pcm_s16le', '-progress', 'pipe:1', '-y', path.join(dir, `${i}.mkv`),
    ], { onTime: (t) => setProgress((100 * (done + Math.min(t, c.seconds))) / all) });
    done += c.seconds;
  }

  // 2. Join, captions on top, sound mixed.
  const args = clips.flatMap((_, i) => input(path.join(dir, `${i}.mkv`)));
  let n = clips.length;
  const f = []; // picture
  const fa = []; // sound
  let v = '0:v';
  let a = '0:a';
  if (clips.length > 1 && join) {
    let at = 0;
    for (let i = 1; i < clips.length; i++) {
      at += clips[i - 1].seconds - join;
      f.push(`[${v}][${i}:v]xfade=transition=${effect}:duration=${join}:offset=${at.toFixed(4)}[v${i}]`);
      fa.push(`[${a}][${i}:a]acrossfade=d=${join}[a${i}]`);
      v = `v${i}`;
      a = `a${i}`;
    }
  } else if (clips.length > 1) {
    f.push(`${clips.map((_, i) => `[${i}:v]`).join('')}concat=n=${clips.length}:v=1:a=0[vj]`);
    fa.push(`${clips.map((_, i) => `[${i}:a]`).join('')}concat=n=${clips.length}:v=0:a=1[aj]`);
    v = 'vj';
    a = 'aj';
  }
  const shown = captions.filter((c) => c.from < total);
  if (shown.length) {
    await run(bin, ['-f', 'lavfi', '-i', `color=c=black@0:s=${w}x${h},format=rgba`, '-frames:v', '1', '-y', path.join(dir, 'blank.png')]);
    // One "slide show" of the captions with empty frames in between.
    const lines = ['ffconcat version 1.0'];
    const slide = (file, sec) => { if (sec > 0.001) lines.push(`file ${file}`, `duration ${sec.toFixed(4)}`); };
    let t = 0;
    shown.forEach((c, i) => {
      fs.writeFileSync(path.join(dir, `c${i}.png`), c.png);
      slide('blank.png', c.from - t);
      slide(`c${i}.png`, c.to - c.from);
      t = c.to;
    });
    slide('blank.png', Math.max(1, total - t + 1));
    lines.push('file blank.png');
    fs.writeFileSync(path.join(dir, 'captions.txt'), lines.join('\n'));
    args.push(...input(path.join(dir, 'captions.txt'), ',concat')); // our own list, never an upload
    f.push(`[${n}:v]fps=${FPS},format=rgba[cap]`, `[${v}][cap]overlay=0:0:eof_action=pass[vc]`);
    v = 'vc';
    n++;
  }
  for (const [i, c] of titles.filter((x) => x.from < total - 0.2).entries()) {
    const png = path.join(dir, `t${i}.png`);
    fs.writeFileSync(png, c.png);
    const last = c.to >= total - 0.05; // the last one stays until the end
    const len = Math.min(c.to, total + 0.5) - c.from;
    args.push('-loop', '1', '-framerate', String(FPS), '-t', len.toFixed(3), ...input(png));
    const slide = `${Math.round(h * 0.03)}*pow(1-min(max(t-${c.from.toFixed(3)},0)/0.45,1),3)`;
    f.push(`[${n}:v]format=rgba,fade=t=in:st=0:d=0.35:alpha=1${last ? '' : `,fade=t=out:st=${(len - 0.3).toFixed(3)}:d=0.3:alpha=1`},setpts=PTS+${c.from.toFixed(3)}/TB[t${i}]`,
      `[${v}][t${i}]overlay=x='${c.move === 'left' ? `-${slide}` : '0'}':y='${c.move === 'left' ? '0' : slide}':eof_action=pass:enable='gte(t,${c.from.toFixed(3)})'[vt${i}]`);
    v = `vt${i}`;
    n++;
  }
  const sound = [];
  fa.push(`[${a}]${spec.cleanClips ? `${CLEAN},` : ''}volume=${spec.clipVolume / 100}[s0]`);
  sound.push('[s0]');
  for (const [name, track] of [['voice', spec.voice], ['music', spec.music]]) {
    if (!track) continue;
    const file = await sourceFile(user, track.ref);
    if (!(await probe(bin, file)).audio) throw new UserError('BAD_AUDIO', `${name === 'voice' ? 'Озвучка' : 'Музыка'}: в файле нет звука`);
    if (name === 'music') args.push('-stream_loop', '-1');
    args.push(...input(file));
    const fade = Math.min(1.5, total / 4);
    fa.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,${name === 'voice' && spec.cleanVoice ? `${CLEAN},aresample=48000,` : ''}volume=${track.volume / 100},apad,atrim=0:${total}${name === 'music' ? `,afade=t=out:st=${(total - fade).toFixed(3)}:d=${fade.toFixed(3)}` : ''}[${name}]`);
    sound.push(`[${name}]`);
    n++;
  }
  for (const [i, s] of (spec.sounds || []).filter((x) => x.at < total - 0.05).entries()) {
    const file = await sourceFile(user, s.ref);
    const info = await probe(bin, file);
    if (!info.audio) throw new UserError('BAD_AUDIO', `Звук ${i + 1}: в файле нет звука`);
    const len = Math.min(s.len || info.seconds, info.seconds || Infinity, total - s.at);
    const fade = Math.min(0.3, len / 4);
    args.push(...input(file));
    fa.push(`[${n}:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${len.toFixed(3)},afade=t=out:st=${(len - fade).toFixed(3)}:d=${fade.toFixed(3)},volume=${s.volume / 100},adelay=${Math.round(s.at * 1000)}:all=1,apad,atrim=0:${total}[fx${i}]`);
    sound.push(`[fx${i}]`);
    n++;
  }
  fa.push(`${sound.join('')}${sound.length > 1 ? `amix=inputs=${sound.length}:duration=first:normalize=0` : 'anull'}[mix]`);
  const loud = spec.level ? await measure(bin, args, fa) : null;
  fa.push(`[mix]${loud ? `${loud},aresample=48000,` : ''}alimiter=limit=${loud ? 0.85 : 0.95}:level=0[aout]`);
  f.push(...fa, `[${v}]format=yuv420p[vout]`);
  const out = path.join(dir, 'out.mp4');
  await run(bin, [...args, '-filter_complex', f.join(';'), '-map', '[vout]', '-map', '[aout]', '-t', String(total), '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-progress', 'pipe:1', '-y', out],
  { onTime: (t) => setProgress((100 * (done + t)) / all) });

  const cover1 = path.join(dir, 'cover.jpg');
  await run(bin, ['-ss', String(Math.min(0.5, total / 2)), '-i', out, '-frames:v', '1', '-vf', 'scale=640:640:force_original_aspect_ratio=decrease', '-y', cover1]).catch(() => {});
  const file = `${id}.mp4`;
  fs.renameSync(out, path.join(config.dataDir, 'videos', file));
  const params = JSON.parse(db.prepare('SELECT params FROM jobs WHERE id = ?').get(id).params);
  db.prepare(`UPDATE jobs SET status = 'completed', progress = 100, local_file = ?, params = ?, updated_at = ?, completed_at = ? WHERE id = ?`)
    .run(file, JSON.stringify({ ...params, seconds: Math.round(total * 10) / 10 }), now(), now(), id);
  if (fs.existsSync(cover1)) savePoster(db.prepare('SELECT * FROM jobs WHERE id = ?').get(id), fs.readFileSync(cover1));
  notifyJob(id);
}

/**
 * The speech of a reel as one small file, every part at its own second: `parts` = [{ ref, from, to, at }].
 * Returns { file, seconds, done } — call done() when the file is not needed any more.
 */
export async function reelSpeech(user, parts) {
  const bin = await findFfmpeg();
  if (!bin) throw new UserError('NO_FFMPEG', 'На этом компьютере нет ffmpeg — он нужен, чтобы взять звук из клипов', 503);
  if (!Array.isArray(parts) || !parts.length || parts.length > MAX_CLIPS) throw bad('Добавьте озвучку или клип с речью');
  const args = [];
  const f = [];
  let seconds = 0;
  for (const p of parts) {
    if (!['video', 'audio'].includes(resolveRef(user, p?.ref).kind)) throw bad('Речь есть только в видео и аудио');
    const file = await sourceFile(user, p.ref);
    const info = await probe(bin, file);
    const from = number(p.from, 0, 36000, 0);
    const at = number(p.at, 0, MAX_TOTAL, 0);
    const len = Math.min(number(p.to, 0, 36000, Infinity), info.seconds, from + MAX_TOTAL - at) - from;
    if (!info.audio || !(len > 0.1)) continue;
    const i = f.length;
    args.push('-ss', String(from), '-t', len.toFixed(3), ...input(file));
    f.push(`[${i}:a]aresample=16000,aformat=channel_layouts=mono,adelay=${Math.round(at * 1000)}:all=1[p${i}]`);
    seconds = Math.max(seconds, at + len);
  }
  if (!f.length) throw bad('В выбранных файлах нет звука');
  const dir = path.join(config.dataDir, 'reels', `speech-${crypto.randomUUID()}`);
  const done = () => fs.rmSync(dir, { recursive: true, force: true });
  try {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'speech.flac');
    await run(bin, [...args, '-filter_complex', `${f.join(';')};${f.map((_, i) => `[p${i}]`).join('')}amix=inputs=${f.length}:normalize=0[a]`, '-map', '[a]', '-c:a', 'flac', '-y', file]);
    return { file, seconds, done };
  } catch (err) {
    done();
    throw err;
  }
}

/** After a restart: nothing is being made any more. */
export function recoverInterrupted() {
  fs.rmSync(path.join(config.dataDir, 'reels'), { recursive: true, force: true });
  db.prepare(`UPDATE jobs SET status = 'failed', refunded = 1, error = 'Программа перезапущена во время сборки. Нажмите «Изменить» и соберите ещё раз', updated_at = ?, completed_at = ?
              WHERE provider = 'local' AND status IN ('queued','in_progress')`).run(now(), now());
}
