// For the GitHub checks: the real download of the «Установить» button; the reel tests then use that ffmpeg.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { installFfmpeg } from '../src/ffmpeg.js';

const bin = await installFfmpeg(path.join(os.tmpdir(), 'artstudio-ffmpeg'), { works: async (f) => /libx264/.test(spawnSync(f, ['-hide_banner', '-encoders']).stdout) });
console.log(bin);
if (process.env.GITHUB_ENV) fs.appendFileSync(process.env.GITHUB_ENV, `FFMPEG_PATH=${bin}\n`);
