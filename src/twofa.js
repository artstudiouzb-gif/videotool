// Two-factor login: a 6-digit code sent by the owner's Telegram bot,
// one-time backup codes, and "remember this device" for 30 days.
import crypto from 'node:crypto';
import { config } from './config.js';
import { db, now, tx } from './db.js';
import { UserError } from './jobs.js';
import * as tg from './telegram.js';
import { readCookie } from './auth.js';

const CODE_TTL = 5 * 60;
const RESEND_AFTER = 30;
const MAX_SENDS = 5;
const MAX_ATTEMPTS = 5;
const DEVICE_DAYS = 30;
const DEVICE_COOKIE = 'vt_device';
const BACKUP_COUNT = 8;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const sameHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const newCode = () => String(crypto.randomInt(0, 1e6)).padStart(6, '0');
const cleanCode = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** "Chrome · Windows" from a User-Agent; good enough to recognise your own devices. */
export function deviceLabel(ua = '') {
  const s = String(ua);
  const browser = /Edg\//.test(s) ? 'Edge' : /OPR\//.test(s) ? 'Opera' : /YaBrowser/.test(s) ? 'Яндекс Браузер'
    : /Firefox\//.test(s) ? 'Firefox' : /Chrome\//.test(s) ? 'Chrome' : /Safari\//.test(s) ? 'Safari' : 'Браузер';
  const os = /iPhone|iPad/.test(s) ? 'iOS' : /Android/.test(s) ? 'Android' : /Windows/.test(s) ? 'Windows'
    : /Mac OS X/.test(s) ? 'macOS' : /Linux/.test(s) ? 'Linux' : '';
  return os ? `${browser} · ${os}` : browser;
}

const reqInfo = (req) => ({ ip: String(req.ip || '').replace(/^::ffff:/, ''), device: deviceLabel(req.headers['user-agent']) });

/** Two-factor is on for this user and not switched off in .env. */
export function required(user) {
  return Boolean(user.twofa && user.tg_chat_id) && !config.twoFactorOff;
}

function codeMessage(code, { ip, device }) {
  return [
    `🔐 Код входа в VideoTool: <b>${code}</b>`,
    'Действует 5 минут. Никому его не сообщайте.',
    '',
    `Устройство: ${tg.escapeHtml(device)}`,
    `IP: ${tg.escapeHtml(ip)}`,
    '',
    'Если это не вы — кто-то знает ваш пароль. Смените ADMIN_PASSWORD в .env и перезапустите сервис.',
  ].join('\n');
}

async function deliver(user, challengeId, info) {
  const code = newCode();
  db.prepare('UPDATE login_challenges SET code_hash = ? WHERE id = ?').run(sha(`${challengeId}:${code}`), challengeId);
  try {
    await tg.sendMessage(user.tg_chat_id, codeMessage(code, info));
    return { sent: true };
  } catch (err) {
    console.warn('[telegram] code not sent:', err.message);
    return { sent: false, sendError: err.message };
  }
}

/** Password was right: send a code and return the challenge the browser must answer. */
export async function startChallenge(user, req) {
  db.prepare('DELETE FROM login_challenges WHERE expires_at < ? OR user_id = ?').run(now(), user.id);
  const id = crypto.randomBytes(24).toString('base64url');
  const info = reqInfo(req);
  db.prepare(
    `INSERT INTO login_challenges(id, user_id, code_hash, sent_at, expires_at, ip, device) VALUES(?, ?, '', ?, ?, ?, ?)`,
  ).run(id, user.id, now(), now() + CODE_TTL, info.ip, info.device);
  const r = await deliver(user, id, info);
  return { challenge: id, via: 'telegram', to: user.tg_name || '', resendIn: RESEND_AFTER, ...r };
}

function liveChallenge(id) {
  const ch = db.prepare('SELECT * FROM login_challenges WHERE id = ?').get(String(id || ''));
  if (!ch || ch.expires_at < now()) throw new UserError('CODE_EXPIRED', 'Код устарел — войдите заново', 410);
  return ch;
}

export async function resend(id) {
  const ch = liveChallenge(id);
  const wait = ch.sent_at + RESEND_AFTER - now();
  if (wait > 0) throw new UserError('RESEND_WAIT', `Отправить ещё раз можно через ${wait} с`, 429);
  if (ch.sends >= MAX_SENDS) throw new UserError('RESEND_LIMIT', 'Слишком много отправок — войдите заново', 429);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(ch.user_id);
  db.prepare('UPDATE login_challenges SET sends = sends + 1, sent_at = ?, expires_at = ? WHERE id = ?').run(now(), now() + CODE_TTL, ch.id);
  const r = await deliver(user, ch.id, { ip: ch.ip, device: ch.device });
  return { resendIn: RESEND_AFTER, ...r };
}

/** Check a Telegram code or a backup code. Returns the user on success. */
export function verify(id, code) {
  const ch = liveChallenge(id);
  const input = cleanCode(code);
  let ok = false;
  let usedBackup = false;
  if (/^\d{6}$/.test(input)) {
    ok = ch.code_hash !== '' && sameHash(sha(`${ch.id}:${input}`), ch.code_hash);
  } else if (input.length === 10) {
    const row = db.prepare('SELECT id FROM backup_codes WHERE user_id = ? AND code_hash = ? AND used_at IS NULL').get(ch.user_id, sha(input));
    if (row) {
      db.prepare('UPDATE backup_codes SET used_at = ? WHERE id = ?').run(now(), row.id);
      ok = usedBackup = true;
    }
  }
  if (!ok) {
    const attempts = ch.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) {
      db.prepare('DELETE FROM login_challenges WHERE id = ?').run(ch.id);
      throw new UserError('CODE_EXPIRED', 'Слишком много неверных попыток — войдите заново', 410);
    }
    db.prepare('UPDATE login_challenges SET attempts = ? WHERE id = ?').run(attempts, ch.id);
    throw new UserError('BAD_CODE', `Неверный код. Осталось попыток: ${MAX_ATTEMPTS - attempts}`, 401);
  }
  db.prepare('DELETE FROM login_challenges WHERE id = ?').run(ch.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(ch.user_id);
  return { user, usedBackup, info: { ip: ch.ip, device: ch.device } };
}

/** Tell the owner about a successful login (best effort). */
export function notifyLogin(user, info, how) {
  if (!user.tg_chat_id || !tg.botToken()) return;
  const left = db.prepare('SELECT COUNT(*) AS c FROM backup_codes WHERE user_id = ? AND used_at IS NULL').get(user.id).c;
  const lines = [`✅ Вход в VideoTool (${how})`, `Устройство: ${tg.escapeHtml(info.device)}`, `IP: ${tg.escapeHtml(info.ip)}`];
  if (how === 'резервный код') lines.push(`Осталось резервных кодов: ${left}`);
  tg.sendMessage(user.tg_chat_id, lines.join('\n')).catch(() => {});
}

// ---------------------------------------------------------------- remembered devices

export function trustedDevice(req, userId) {
  const token = readCookie(req, DEVICE_COOKIE);
  if (!token) return null;
  const row = db.prepare('SELECT * FROM trusted_devices WHERE token_hash = ? AND user_id = ? AND expires_at > ?').get(sha(token), userId, now());
  if (row) db.prepare('UPDATE trusted_devices SET last_used_at = ?, ip = ? WHERE id = ?').run(now(), reqInfo(req).ip, row.id);
  return row || null;
}

export function rememberDevice(req, res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const info = reqInfo(req);
  db.prepare(
    'INSERT INTO trusted_devices(token_hash, user_id, label, ip, created_at, last_used_at, expires_at) VALUES(?, ?, ?, ?, ?, ?, ?)',
  ).run(sha(token), userId, info.device, info.ip, now(), now(), now() + DEVICE_DAYS * 86400);
  res.cookie(DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: DEVICE_DAYS * 86400 * 1000,
    path: '/',
  });
}

export function forgetDevices(userId, id) {
  if (id) db.prepare('DELETE FROM trusted_devices WHERE user_id = ? AND id = ?').run(userId, Number(id));
  else db.prepare('DELETE FROM trusted_devices WHERE user_id = ?').run(userId);
}

// ---------------------------------------------------------------- backup codes

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
function backupCode() {
  let s = '';
  for (let i = 0; i < 10; i++) s += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return s;
}

export function newBackupCodes(userId) {
  const codes = Array.from({ length: BACKUP_COUNT }, backupCode);
  tx(() => {
    db.prepare('DELETE FROM backup_codes WHERE user_id = ?').run(userId);
    const ins = db.prepare('INSERT INTO backup_codes(user_id, code_hash) VALUES(?, ?)');
    for (const c of codes) ins.run(userId, sha(c));
  });
  return codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`);
}

// ---------------------------------------------------------------- linking the bot

// nonce → { userId, expires, chatId, name, codeHash }
const links = new Map();
const LINK_TTL = 15 * 60;

export async function startLink(userId) {
  if (!tg.botToken()) throw new UserError('TG_NOT_CONFIGURED', 'Сначала добавьте токен бота');
  const bot = await tg.getMe();
  for (const [k, v] of links) if (v.userId === userId || v.expires < now()) links.delete(k);
  const nonce = crypto.randomBytes(12).toString('base64url');
  links.set(nonce, { userId, expires: now() + LINK_TTL });
  return { nonce, botUsername: bot.username, link: `https://t.me/${bot.username}?start=${nonce}` };
}

function liveLink(nonce, userId) {
  const l = links.get(String(nonce || ''));
  if (!l || l.userId !== userId || l.expires < now()) throw new UserError('LINK_EXPIRED', 'Ссылка устарела — начните заново', 410);
  return l;
}

/** Look for "/start <nonce>" sent to the bot; when found, send a confirmation code there. */
export async function checkLink(nonce, userId) {
  const l = liveLink(nonce, userId);
  if (!l.chatId) {
    const msgs = await tg.fetchMessages();
    const hit = msgs.find((m) => m.text === `/start ${nonce}`);
    if (!hit) return { found: false };
    l.chatId = hit.chatId;
    l.name = hit.username ? `@${hit.username}` : hit.name;
    const code = newCode();
    l.codeHash = sha(`${nonce}:${code}`);
    await tg.sendMessage(l.chatId, `Код для подключения входа через Telegram: <b>${code}</b>\nВведите его в VideoTool.`);
  }
  return { found: true, name: l.name };
}

export function enable(userId, nonce, code) {
  const l = liveLink(nonce, userId);
  if (!l.chatId || !l.codeHash || !sameHash(sha(`${nonce}:${cleanCode(code)}`), l.codeHash)) {
    l.tries = (l.tries || 0) + 1;
    if (l.tries >= MAX_ATTEMPTS) links.delete(nonce);
    throw new UserError('BAD_CODE', 'Неверный код', 400);
  }
  links.delete(nonce);
  db.prepare('UPDATE users SET tg_chat_id = ?, tg_name = ?, twofa = 1 WHERE id = ?').run(l.chatId, l.name || '', userId);
  tg.sendMessage(l.chatId, '✅ Готово: при входе в VideoTool код будет приходить сюда.').catch(() => {});
  return newBackupCodes(userId);
}

export function disable(userId) {
  tx(() => {
    db.prepare(`UPDATE users SET twofa = 0, tg_chat_id = NULL, tg_name = '' WHERE id = ?`).run(userId);
    db.prepare('DELETE FROM backup_codes WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM trusted_devices WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM login_challenges WHERE user_id = ?').run(userId);
  });
}

export function anyEnabled() {
  return Boolean(db.prepare('SELECT 1 FROM users WHERE twofa = 1 LIMIT 1').get());
}

export async function security(req, user) {
  let bot = null;
  let botError = null;
  if (tg.botToken()) {
    try {
      bot = await tg.getMe();
    } catch (err) {
      botError = err.message;
    }
  }
  const current = trustedDevice(req, user.id);
  return {
    telegram: { configured: Boolean(tg.botToken()), fromEnv: tg.tokenFromEnv(), bot, botError },
    enabled: Boolean(user.twofa && user.tg_chat_id),
    switchedOff: config.twoFactorOff,
    chatName: user.tg_name || '',
    notify: Boolean(user.tg_notify),
    backupLeft: db.prepare('SELECT COUNT(*) AS c FROM backup_codes WHERE user_id = ? AND used_at IS NULL').get(user.id).c,
    devices: db
      .prepare('SELECT id, label, ip, created_at, last_used_at, expires_at FROM trusted_devices WHERE user_id = ? AND expires_at > ? ORDER BY last_used_at DESC')
      .all(user.id, now())
      .map((d) => ({ ...d, current: current?.id === d.id })),
    sessions: db.prepare('SELECT COUNT(*) AS c FROM sessions WHERE user_id = ? AND expires_at > ?').get(user.id, now()).c,
  };
}

export function prune() {
  db.prepare('DELETE FROM login_challenges WHERE expires_at < ?').run(now());
  db.prepare('DELETE FROM trusted_devices WHERE expires_at < ?').run(now());
}
