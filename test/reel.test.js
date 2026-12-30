// «Монтаж»: clips become one MP4 (needs ffmpeg on the machine that runs the tests).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const FF = process.env.FFMPEG_PATH || 'ffmpeg';
const has = spawnSync(FF, ['-version']).status === 0;
const opt = { skip: has ? false : 'no ffmpeg here' };
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-reel-'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-src-'));
let base, server, db, reel, cookie = '';
const ff = (...args) => execFileSync(FF, ['-v', 'error', '-y', ...args]);

before(async () => {
  Object.assign(process.env, {
    PERSONAL_MODE: 'true', API_KEY: '', API_BASE: 'http://127.0.0.1:9', DATA_DIR: dataDir, PORT: '0', HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com', ADMIN_PASSWORD: 'mypassword', CBU_URL: 'http://127.0.0.1:9', POLL_INTERVAL_MS: '3600000', LOW_DISK_GB: '0',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  reel = await import('../src/reel.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
  await call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
});
after(() => { server?.close(); fs.rmSync(tmp, { recursive: true, force: true }); });

async function call(method, url, body, type) {
  const raw = Buffer.isBuffer(body);
  const res = await fetch(base + url, { method, headers: { Cookie: cookie, ...(body ? { 'Content-Type': type || 'application/json' } : {}) }, body: raw ? body : body && JSON.stringify(body) });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return { status: res.status, data: await res.json() };
}
const up = async (file, type) => (await call('POST', '/api/uploads', fs.readFileSync(path.join(tmp, file)), type)).data.ref;
async function done(id) {
  for (let i = 0; i < 300; i++) {
    const { job } = (await call('GET', `/api/jobs/${id}`)).data;
    if (['completed', 'failed'].includes(job.status)) return job;
    await new Promise((f) => setTimeout(f, 100));
  }
  throw new Error('timeout');
}
/** What ffmpeg says about the finished file. */
const probe = (id) => {
  const text = String(spawnSync(FF, ['-hide_banner', '-i', path.join(dataDir, 'videos', `${id}.mp4`)]).stderr);
  const [, h, m, sec] = /Duration: (\d+):(\d+):([\d.]+)/.exec(text);
  return { text, seconds: h * 3600 + m * 60 + Number(sec) };
};
/** Average colour of the frame at a second. */
const colour = (id, at, crop = 'null') => [...execFileSync(FF, ['-v', 'error', '-ss', String(at), '-i', path.join(dataDir, 'videos', `${id}.mp4`), '-frames:v', '1', '-vf', `${crop},scale=1:1:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])];
const near = (got, want) => assert.ok(got.every((x, i) => Math.abs(x - want[i]) < 45), `${got} is not ${want}`);

let red, blue, green, voice;
test('sources', opt, async () => {
  ff('-f', 'lavfi', '-i', 'color=red:s=320x240:r=24:d=2', '-f', 'lavfi', '-i', 'sine=440:d=2', '-pix_fmt', 'yuv420p', path.join(tmp, 'red.mp4'));
  ff('-f', 'lavfi', '-i', 'color=blue:s=240x320:r=25:d=3', '-pix_fmt', 'yuv420p', path.join(tmp, 'blue.mp4')); // no sound
  ff('-f', 'lavfi', '-i', 'color=green:s=300x300', '-frames:v', '1', path.join(tmp, 'green.png'));
  ff('-f', 'lavfi', '-i', 'sine=880:d=1', path.join(tmp, 'voice.wav'));
  red = await up('red.mp4', 'video/mp4');
  blue = await up('blue.mp4', 'video/mp4');
  green = await up('green.png', 'image/png');
  voice = await up('voice.wav', 'audio/wav');
  assert.equal((await call('GET', '/api/reels')).data.ready, true);
});

test('clips in order, trimmed, with a caption, a voice and music', opt, async () => {
  ff('-f', 'lavfi', '-i', 'color=white:s=720x1280,format=rgba', '-frames:v', '1', path.join(tmp, 'cap.png'));
  const png = `data:image/png;base64,${fs.readFileSync(path.join(tmp, 'cap.png')).toString('base64')}`;
  const r = await call('POST', '/api/reels', {
    title: 'Мой ролик', ratio: '9:16', quality: '720P', transition: 'none',
    clips: [{ ref: red, from: 0.5 }, { ref: blue, from: 0, to: 2 }, { ref: green, to: 1.5 }],
    voice: { ref: voice, volume: 100 }, music: { ref: voice, volume: 20 }, captions: [{ from: 2, to: 3, png }], captionText: 'привет',
  });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const job = await done(r.data.job.id);
  assert.equal(job.status, 'completed', job.error);
  assert.equal(job.costUzs, 0);
  assert.equal(job.hasPoster, true);
  assert.equal(job.params.reel.captionText, 'привет');
  const p = probe(job.id);
  assert.match(p.text, /Video: h264.*yuv420p.*720x1280/);
  assert.match(p.text, /Audio: aac/);
  assert.ok(Math.abs(p.seconds - 5) < 0.1, p.text);
  near(colour(job.id, 1), [255, 0, 0]);
  near(colour(job.id, 1.7), [0, 0, 255]);
  near(colour(job.id, 2.5), [255, 255, 255]);
  near(colour(job.id, 3.2), [0, 0, 255]);
  near(colour(job.id, 4.5), [0, 128, 0]);
  assert.ok(!fs.existsSync(path.join(dataDir, 'reels', job.id)), 'working files are gone');
  const e = (await call('GET', '/api/admin/expenses?period=month')).data;
  assert.equal(e.byModel.length, 0, 'free: not among the expenses');
});

test('transitions shorten the reel; the whole picture fits with «contain»', opt, async () => {
  const r = await call('POST', '/api/reels', { ratio: '1:1', quality: '720P', transition: 'fade', fit: 'contain', clips: [{ ref: red }, { ref: blue, to: 2 }, { ref: green, to: 2 }] });
  const job = await done(r.data.job.id);
  assert.equal(job.status, 'completed', job.error);
  assert.ok(Math.abs(probe(job.id).seconds - 5) < 0.1);
  near(colour(job.id, 0.5), [255, 0, 0]);
  near(colour(job.id, 4.5), [0, 128, 0]);
});

test('requests that make no sense are refused before any work', opt, async () => {
  const send = async (b) => (await call('POST', '/api/reels', b)).status;
  assert.equal(await send({ clips: [] }), 400);
  assert.equal(await send({ clips: [{ ref: voice }] }), 400);
  assert.equal(await send({ clips: [{ ref: 'a:nope' }] }), 404);
  assert.equal(await send({ clips: [{ ref: red, from: 1, to: 1.2 }] }), 400);
  assert.equal(await send({ clips: [{ ref: red, from: 'x;y' }] }), 400);
  assert.equal(await send({ clips: [{ ref: red }], transition: 'constructor' }), 400);
  assert.equal(await send({ clips: [{ ref: red }], captions: [{ from: 0, to: 1, png: 'zzz' }] }), 400);
  assert.equal(await send({ clips: Array(31).fill({ ref: red }) }), 400);
  const mine = cookie;
  cookie = '';
  assert.equal(await send({ clips: [{ ref: red }] }), 401);
  cookie = mine;
});

test('loudness is brought to -14 LUFS, silence is left alone', opt, async () => {
  ff('-f', 'lavfi', '-i', 'sine=300:d=2', '-af', 'volume=8dB', path.join(tmp, 'say.wav'));
  ff('-f', 'lavfi', '-i', 'sine=5000:d=3', path.join(tmp, 'tune.wav'));
  const say = await up('say.wav', 'audio/wav');
  const tune = await up('tune.wav', 'audio/wav');
  const build = async (o) => {
    const job = await done((await call('POST', '/api/reels', { quality: '720P', clips: [{ ref: blue }, { ref: blue }], voice: { ref: say, volume: 100 }, music: { ref: tune, volume: 60 }, ...o })).data.job.id);
    assert.equal(job.status, 'completed', job.error);
    return job.id;
  };
  const made = await build({ level: true, cleanVoice: true, cleanClips: true });
  const lufs = Number(/I:\s+(-[\d.]+) LUFS/.exec(String(spawnSync(FF, ['-i', path.join(dataDir, 'videos', `${made}.mp4`), '-af', 'ebur128', '-f', 'null', '-']).stderr).split('Summary:')[1])[1]);
  assert.ok(Math.abs(lufs + 14) < 2, `${lufs} LUFS`);
  // Nothing but silence: there is nothing to make louder.
  const quiet = await done((await call('POST', '/api/reels', { quality: '720P', level: true, clips: [{ ref: blue, to: 1 }] })).data.job.id);
  assert.equal(quiet.status, 'completed', quiet.error);
});

test('titles come and go at their times', opt, async () => {
  ff('-f', 'lavfi', '-i', 'color=white:s=720x1280,format=rgba', '-frames:v', '1', path.join(tmp, 'cap.png'));
  const png = `data:image/png;base64,${fs.readFileSync(path.join(tmp, 'cap.png')).toString('base64')}`;
  const send = (titleFrames) => call('POST', '/api/reels', { quality: '720P', clips: [{ ref: blue }, { ref: blue }], titles: { head: { text: 'Привет' }, name: { text: 'Имя', at: 2 } }, titleFrames });
  const job = await done((await send([{ from: 1, to: 2.5, move: 'up', png }, { from: 4, to: 6, move: 'left', png }])).data.job.id);
  assert.equal(job.status, 'completed', job.error);
  assert.equal(job.params.reel.titles.name.at, 2);
  near(colour(job.id, 0.5), [0, 0, 255]);
  near(colour(job.id, 1.8), [255, 255, 255]);
  near(colour(job.id, 3), [0, 0, 255]);
  near(colour(job.id, 5.8), [255, 255, 255]);
  assert.equal((await send([{ from: 1, to: 1.2, png }])).status, 400);
  assert.equal((await send([{ from: 1, to: 3, png: 'zzz' }])).status, 400);
  assert.equal((await send(Array(4).fill({ from: 1, to: 3, png }))).status, 400);
});

test('a playlist dressed as a video cannot make ffmpeg open other files', opt, async () => {
  fs.writeFileSync(path.join(tmp, 'evil.mp4'), `#EXTM3U\n#EXT-X-TARGETDURATION:2\n#EXTINF:2,\nfile://${path.join(tmp, 'red.mp4')}\n#EXT-X-ENDLIST\n`);
  const ref = await up('evil.mp4', 'video/mp4');
  const job = await done((await call('POST', '/api/reels', { clips: [{ ref }] })).data.job.id);
  assert.equal(job.status, 'failed');
  assert.match(job.error, /Клип 1/);
});

test('a restart ends what was being made', opt, () => {
  db.prepare(`INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, provider, created_at, updated_at) VALUES('x', 1, 'reel', 'r', '{}', 'in_progress', 0, 0, 0, 'local', 1, 1)`).run();
  reel.recoverInterrupted();
  assert.equal(db.prepare(`SELECT status FROM jobs WHERE id = 'x'`).get().status, 'failed');
});

test('a sound effect plays at its own second and only as long as asked', opt, async () => {
  const job = await done((await call('POST', '/api/reels', { quality: '720P', clips: [{ ref: blue }], level: false, sounds: [{ ref: voice, at: 1, len: 0.5, volume: 100 }, { ref: voice, at: 50 }] })).data.job.id);
  assert.equal(job.status, 'completed', job.error);
  assert.ok(Math.abs(probe(job.id).seconds - 3) < 0.1);
  const loud = (from) => Number(/mean_volume: (-?[\d.]+|-inf)/.exec(String(spawnSync(FF, ['-hide_banner', '-ss', String(from), '-t', '0.3', '-i', path.join(dataDir, 'videos', `${job.id}.mp4`), '-af', 'volumedetect', '-f', 'null', '-']).stderr))[1].replace('-inf', '-99'));
  assert.ok(loud(1.05) > -40, String(loud(1.05)));
  assert.ok(loud(0.4) < -60 && loud(1.8) < -60, `${loud(0.4)} ${loud(1.8)}`);
  assert.equal(job.params.reel.sounds.length, 2);
});
