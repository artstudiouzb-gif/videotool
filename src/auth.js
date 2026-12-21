import crypto from 'node:crypto';
import { config } from './config.js';
import { db, now } from './db.js';

const SESSION_DAYS = 30;
const COOKIE = 'vt_session';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = crypto.scryptSync(password, Buffer.from(salt, 'base64'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

/** Normalise logins: phone numbers to +998XXXXXXXXX, emails lower-cased. */
export function normalizeLogin(login) {
  const s = String(login || '').trim();
  if (s.includes('@')) return s.toLowerCase();
  const digits = s.replace(/[^\d]/g, '');
  if (digits.length === 9) return `+998${digits}`;
  if (digits.length === 12 && digits.startsWith('998')) return `+${digits}`;
  return s.toLowerCase();
}

export function validLogin(login) {
  return /^\+998\d{9}$/.test(login) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(login);
}

export function createSession(res, userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const t = now();
  db.prepare('INSERT INTO sessions(token, user_id, created_at, expires_at) VALUES(?, ?, ?, ?)').run(
    token,
    userId,
    t,
    t + SESSION_DAYS * 86400,
  );
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    maxAge: SESSION_DAYS * 86400 * 1000,
    path: '/',
  });
}

export function destroySession(req, res) {
  const token = readCookie(req, COOKIE);
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.clearCookie(COOKIE, { path: '/' });
}

/** Sign out every other browser of this user (keeps the current session). */
export function logoutOthers(req, userId) {
  const token = readCookie(req, COOKIE) || '';
  return Number(db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(userId, token).changes);
}

export function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

/** Attach req.user if a valid session cookie is present. */
export function sessionMiddleware(req, _res, next) {
  const token = readCookie(req, COOKIE);
  if (token) {
    const row = db
      .prepare(
        `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > ? AND u.blocked = 0`,
      )
      .get(token, now());
    if (row) req.user = row;
  }
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'AUTH_REQUIRED', message: 'Войдите в аккаунт' });
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user?.is_admin) return res.status(403).json({ error: 'FORBIDDEN', message: 'Только для администратора' });
  next();
}

/** Very small in-memory limiter for login/register brute force. */
const hits = new Map();
export function rateLimit(key, max, windowMs) {
  const t = Date.now();
  const entry = hits.get(key);
  if (!entry || t - entry.start > windowMs) {
    hits.set(key, { start: t, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}
/** Tests only: forget all counters. */
export function resetRateLimits() {
  hits.clear();
}
setInterval(() => {
  const t = Date.now();
  for (const [k, v] of hits) if (t - v.start > 3600000) hits.delete(k);
}, 600000).unref();

/** The example password from .env.example, never to be used for real. */
const EXAMPLE_PASSWORD = 'смените-этот-пароль';

export function ensureAdmin() {
  if (!config.adminLogin || !config.adminPassword) return;
  if (config.adminPassword === EXAMPLE_PASSWORD || config.adminPassword.length < 8) {
    throw Object.assign(new Error('ADMIN_PASSWORD в .env — пароль из примера или короче 8 символов. Задайте свой пароль и запустите снова.'), { code: 'CONFIG' });
  }
  const login = normalizeLogin(config.adminLogin);
  const existing = db.prepare('SELECT id FROM users WHERE login = ?').get(login);
  if (existing) {
    db.prepare('UPDATE users SET is_admin = 1, password_hash = ? WHERE id = ?').run(hashPassword(config.adminPassword), existing.id);
  } else {
    db.prepare(
      'INSERT INTO users(login, name, password_hash, is_admin, created_at) VALUES(?, ?, ?, 1, ?)',
    ).run(login, 'Admin', hashPassword(config.adminPassword), now());
  }
}
