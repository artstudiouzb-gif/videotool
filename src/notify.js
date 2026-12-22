// Tell the owner in Telegram when a video is ready or did not work out — through the
// same bot that sends the login codes, to the chat linked for them. Best effort:
// a failed message never touches the job.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { db, now, getSetting, setSetting } from './db.js';
import * as tg from './telegram.js';

/** The address people open the site at, learnt from the browser (Origin header). */
export function rememberOrigin(origin) {
  const o = String(origin || '');
  if (/^https?:\/\/[\w.-]+(:\d{1,5})?$/.test(o) && o !== getSetting('site_origin', '')) setSetting('site_origin', o);
}

const TG_VIDEO_MAX = 49 * 1024 * 1024; // bots may upload up to 50 MB
const WATCHED_AFTER = 60; // a refusal within the first minute is seen on the page already

export async function notifyJob(id) {
  const job = db.prepare('SELECT * FROM jobs WHERE id = ?').get(id);
  if (!job || (job.kind || 'video') !== 'video' || !['completed', 'failed'].includes(job.status)) return;
  if (job.status === 'failed' && (job.completed_at || now()) - job.created_at < WATCHED_AFTER) return;
  const user = db.prepare('SELECT tg_chat_id, tg_notify FROM users WHERE id = ?').get(job.user_id);
  if (!user?.tg_chat_id || !user.tg_notify || !tg.botToken()) return;
  // Once per job, even when two paths end it at the same time.
  if (!db.prepare('UPDATE jobs SET notified_at = ? WHERE id = ? AND notified_at IS NULL').run(now(), id).changes) return;

  const p = JSON.parse(job.params || '{}');
  const local = job.provider === 'local'; // a reel made here, free
  const what = `${tg.escapeHtml(local ? 'Монтаж' : job.model)} · ${p.seconds || '?'} с`;
  const prompt = String(job.prompt).replace(/\n\nReferences: [^\n]*$/, '');
  const short = tg.escapeHtml(prompt.length > 300 ? `${prompt.slice(0, 300)}…` : prompt);
  const origin = getSetting('site_origin', '');
  const link = origin ? `\n<a href="${tg.escapeHtml(origin)}/#/videos">Открыть «Мои видео»</a>` : '';
  try {
    if (job.status === 'completed') {
      const text = `✅ <b>Видео готово</b> · ${what}\n«${short}»${link}`;
      const file = job.local_file ? path.join(config.dataDir, 'videos', path.basename(job.local_file)) : null;
      if (file && fs.existsSync(file) && fs.statSync(file).size <= TG_VIDEO_MAX) {
        try {
          await tg.sendVideo(user.tg_chat_id, file, text);
          return;
        } catch (err) {
          console.warn('[notify] video not sent, sending text:', err.message);
        }
      }
      await tg.sendMessage(user.tg_chat_id, text);
    } else {
      const reason = job.error ? `\n${tg.escapeHtml(String(job.error).slice(0, 300))}` : '';
      const money = local ? '' : config.personalMode ? '\n888API за неудавшиеся задачи деньги не берёт или возвращает.' : '\nДеньги возвращены на баланс.';
      await tg.sendMessage(user.tg_chat_id, `⚠️ <b>Видео не получилось</b> · ${what}\n«${short}»${reason}${money}${link}`);
    }
  } catch (err) {
    console.warn('[notify]', err.message);
  }
}
