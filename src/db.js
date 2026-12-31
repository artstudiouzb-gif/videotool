import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { config } from './config.js';

export const db = new DatabaseSync(process.env.DB_FILE || path.join(config.dataDir, 'videotool.db'));

db.exec(`
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
PRAGMA busy_timeout = 5000;

CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  login         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  is_admin      INTEGER NOT NULL DEFAULT 0,
  blocked       INTEGER NOT NULL DEFAULT 0,
  balance       INTEGER NOT NULL DEFAULT 0,      -- UZS, whole sums
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token      TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount     INTEGER NOT NULL,                   -- signed UZS
  balance_after INTEGER NOT NULL,
  type       TEXT NOT NULL,                      -- topup | charge | refund | adjust | bonus
  job_id     TEXT,
  topup_id   INTEGER,
  note       TEXT NOT NULL DEFAULT '',
  admin_id   INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tx_user ON transactions(user_id, id DESC);

CREATE TABLE IF NOT EXISTS jobs (
  id           TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  model        TEXT NOT NULL,
  prompt       TEXT NOT NULL,
  params       TEXT NOT NULL DEFAULT '{}',       -- JSON: seconds, ratio, resolution, refs
  status       TEXT NOT NULL,                    -- submitting | queued | in_progress | completed | failed | review
  task_id      TEXT,
  progress     INTEGER NOT NULL DEFAULT 0,
  cost_uzs     INTEGER NOT NULL,
  cost_cny     REAL NOT NULL,
  rate         REAL NOT NULL,
  error        TEXT,
  remote_url   TEXT,
  local_file   TEXT,
  refunded     INTEGER NOT NULL DEFAULT 0,
  poll_errors  INTEGER NOT NULL DEFAULT 0,
  next_poll_at INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL,
  completed_at INTEGER
);
CREATE INDEX IF NOT EXISTS jobs_user ON jobs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS jobs_status ON jobs(status, next_poll_at);

CREATE TABLE IF NOT EXISTS topups (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount       INTEGER NOT NULL,
  method       TEXT NOT NULL DEFAULT 'card',
  note         TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'pending',  -- pending | approved | rejected
  admin_note   TEXT NOT NULL DEFAULT '',
  admin_id     INTEGER,
  created_at   INTEGER NOT NULL,
  processed_at INTEGER
);
CREATE INDEX IF NOT EXISTS topups_status ON topups(status, id DESC);

-- Personal mode: Alipay top-ups of the 888API account (what you paid in UZS for how many CNY).
CREATE TABLE IF NOT EXISTS funding (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  cny        REAL NOT NULL,
  uzs        INTEGER NOT NULL,
  note       TEXT NOT NULL DEFAULT ''
);

-- Personal mode: top-ups of the kie.ai account (credits bought and what they cost in UZS).
CREATE TABLE IF NOT EXISTS kie_funding (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  credits    REAL NOT NULL,
  usd        REAL NOT NULL DEFAULT 0,
  uzs        INTEGER NOT NULL,
  note       TEXT NOT NULL DEFAULT ''
);

-- Two-factor login: pending code challenges, one-time backup codes, remembered devices.
CREATE TABLE IF NOT EXISTS login_challenges (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0,
  sends      INTEGER NOT NULL DEFAULT 1,
  sent_at    INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  ip         TEXT NOT NULL DEFAULT '',
  device     TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS backup_codes (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at   INTEGER
);
CREATE TABLE IF NOT EXISTS trusted_devices (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  token_hash   TEXT NOT NULL UNIQUE,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label        TEXT NOT NULL DEFAULT '',
  ip           TEXT NOT NULL DEFAULT '',
  created_at   INTEGER NOT NULL,
  last_used_at INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Canvas: media files (uploads and generated images), boards, saved prompts.
CREATE TABLE IF NOT EXISTS assets (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,                      -- image | video | audio
  mime       TEXT NOT NULL,
  file       TEXT NOT NULL,                      -- name inside DATA_DIR/assets
  size       INTEGER NOT NULL DEFAULT 0,
  name       TEXT NOT NULL DEFAULT '',
  job_id     TEXT,                               -- set when the image was generated
  ref_url    TEXT,                               -- 888API reference link (lives 6 h)
  ref_url_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS assets_user ON assets(user_id, created_at DESC);

-- Folders of the media library. An item (an uploaded or generated file "a:<id>", or a finished
-- video "j:<id>") is in at most one folder; deleting a folder keeps its files.
CREATE TABLE IF NOT EXISTS media_folders (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS media_folders_user ON media_folders(user_id, created_at);
CREATE TABLE IF NOT EXISTS media_folder_items (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ref        TEXT NOT NULL,
  folder_id  TEXT NOT NULL REFERENCES media_folders(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, ref)
);
CREATE INDEX IF NOT EXISTS media_folder_items_folder ON media_folder_items(folder_id);

CREATE TABLE IF NOT EXISTS canvases (
  id         TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  data       TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS canvases_user ON canvases(user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS prompts (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL DEFAULT '',
  text       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

-- Records of the 888API usage log (personal mode), kept here because 888API
-- only returns recent ones: type 2 charge, 5 error (nothing charged), 6 refund.
CREATE TABLE IF NOT EXISTS ledger (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  key        TEXT NOT NULL UNIQUE,
  at         INTEGER NOT NULL,
  type       INTEGER NOT NULL,
  model      TEXT NOT NULL DEFAULT '',
  quota      INTEGER NOT NULL DEFAULT 0,
  cny        REAL NOT NULL DEFAULT 0,
  request_id TEXT,
  task_id    TEXT,
  content    TEXT NOT NULL DEFAULT '',
  job_id     TEXT,
  seen_at    INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS ledger_at ON ledger(at);
CREATE INDEX IF NOT EXISTS ledger_job ON ledger(job_id);

-- Personal mode: top-ups of the Brioi account (CNY that arrived and what they cost in UZS).
CREATE TABLE IF NOT EXISTS brioi_funding (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at INTEGER NOT NULL,
  cny        REAL NOT NULL,
  uzs        INTEGER NOT NULL,
  note       TEXT NOT NULL DEFAULT ''
);

-- Brioi wallet balance, first and last reading of each local day.
CREATE TABLE IF NOT EXISTS brioi_wallet_snapshots (
  day       TEXT PRIMARY KEY,
  first_at  INTEGER NOT NULL,
  first_cny REAL NOT NULL,
  last_at   INTEGER NOT NULL,
  last_cny  REAL NOT NULL
);

-- 888API wallet balance, first and last reading of each local day.
CREATE TABLE IF NOT EXISTS wallet_snapshots (
  day       TEXT PRIMARY KEY,
  first_at  INTEGER NOT NULL,
  first_cny REAL NOT NULL,
  last_at   INTEGER NOT NULL,
  last_cny  REAL NOT NULL
);
`);

// Columns added after the first release.
const userCols = new Set(db.prepare('PRAGMA table_info(users)').all().map((c) => c.name));
for (const [col, def] of [
  ['tg_chat_id', 'TEXT'],
  ['tg_name', "TEXT NOT NULL DEFAULT ''"],
  ['tg_notify', 'INTEGER NOT NULL DEFAULT 1'], // Telegram message when a video is ready or failed
  ['twofa', 'INTEGER NOT NULL DEFAULT 0'],
]) {
  if (!userCols.has(col)) db.exec(`ALTER TABLE users ADD COLUMN ${col} ${def}`);
}
const jobCols = new Set(db.prepare('PRAGMA table_info(jobs)').all().map((c) => c.name));
for (const [col, def] of [
  ['kind', "TEXT NOT NULL DEFAULT 'video'"], // video | image | text
  ['asset_id', 'TEXT'], // generated image
  ['ref_url', 'TEXT'], // 888API reference link of the finished video (lives 6 h)
  ['ref_url_at', 'INTEGER'],
  ['request_id', 'TEXT'], // 888API request number of the create call
  ['review_note', 'TEXT'], // what the 888API usage log says about a task in review
  ['checked_at', 'INTEGER'],
  // What the 888API usage log says about the money (personal mode), in CNY.
  ['money_charged', 'REAL'],
  ['money_refunded', 'REAL'],
  ['money_error', 'INTEGER'], // the call is logged as an error with no charge
  ['money_at', 'INTEGER'], // when the log last told us something
  // One automatic resend after 888API turned the video away as overloaded.
  ['retries', 'INTEGER NOT NULL DEFAULT 0'],
  ['retry_at', 'INTEGER'],
  ['retry_payload', 'TEXT'],
  ['prev_request_id', 'TEXT'],
  ['notified_at', 'INTEGER'], // Telegram message about the result sent
  // Who made it: '888' (888api.xin, priced in CNY) or 'kie' (kie.ai, priced in credits).
  ['provider', "TEXT NOT NULL DEFAULT '888'"],
  ['cost_credits', 'REAL'], // kie.ai estimate, credits (cost_cny stays 0)
  ['money_credits', 'REAL'], // what kie.ai really charged (creditsConsumed)
  ['kie_ref_url', 'TEXT'], // kie.ai upload link of the finished video (lives 24 h)
  ['kie_ref_url_at', 'INTEGER'],
  ['brioi_ref_url', 'TEXT'], // Brioi upload link of the finished video (lives 6 h)
  ['brioi_ref_url_at', 'INTEGER'],
  // Channels of the same model already tried for this video: [{ model, taskId, error, at }].
  ['attempts', 'TEXT'],
  ['service_note', 'TEXT'], // what the service says about a task still waiting (src/stuck.js)
  ['poster', 'TEXT'], // cover picture, a file in DATA_DIR/posters
  ['fingerprint', 'TEXT'], // the request it was made from, to notice an accidental repeat (src/duplicates.js)
]) {
  if (!jobCols.has(col)) db.exec(`ALTER TABLE jobs ADD COLUMN ${col} ${def}`);
}
const assetCols = new Set(db.prepare('PRAGMA table_info(assets)').all().map((c) => c.name));
for (const [col, def] of [
  ['kie_ref_url', 'TEXT'], // kie.ai upload link (lives 24 h)
  ['kie_ref_url_at', 'INTEGER'],
  ['brioi_ref_url', 'TEXT'], // Brioi upload link (lives 6 h)
  ['brioi_ref_url_at', 'INTEGER'],
]) {
  if (!assetCols.has(col)) db.exec(`ALTER TABLE assets ADD COLUMN ${col} ${def}`);
}

// The usage log of each gateway (888API, Brioi) goes into the same ledger.
const ledgerCols = new Set(db.prepare('PRAGMA table_info(ledger)').all().map((c) => c.name));
if (!ledgerCols.has('provider')) db.exec(`ALTER TABLE ledger ADD COLUMN provider TEXT NOT NULL DEFAULT '888'`);

export const now = () => Math.floor(Date.now() / 1000);

/** Run fn inside a transaction; node:sqlite is synchronous so this is atomic in-process. */
export function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Values already read during the current synchronous run: the catalog asks for the same few settings
// for every price it works out (tens of thousands of reads). Forgotten right after, so nothing gets stale.
let settingsRead = null;

export function getSetting(key, fallback) {
  if (!settingsRead) {
    settingsRead = new Map();
    queueMicrotask(() => { settingsRead = null; });
  }
  if (!settingsRead.has(key)) settingsRead.set(key, db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value);
  const value = settingsRead.get(key);
  if (value === undefined) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

export function setSetting(key, value) {
  settingsRead = null;
  db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(
    key,
    JSON.stringify(value),
  );
}

/**
 * Change a user's balance and write a ledger row. Must be called inside tx().
 * With requireFunds, throws {code:'INSUFFICIENT_FUNDS'} instead of going negative.
 */
export function applyBalance(userId, amount, type, { jobId = null, topupId = null, note = '', adminId = null, requireFunds = false } = {}) {
  const res = requireFunds
    ? db.prepare('UPDATE users SET balance = balance + ? WHERE id = ? AND balance + ? >= 0').run(amount, userId, amount)
    : db.prepare('UPDATE users SET balance = balance + ? WHERE id = ?').run(amount, userId);
  if (res.changes !== 1) {
    const err = new Error('Insufficient funds');
    err.code = 'INSUFFICIENT_FUNDS';
    throw err;
  }
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(userId);
  db.prepare(
    `INSERT INTO transactions(user_id, amount, balance_after, type, job_id, topup_id, note, admin_id, created_at)
     VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(userId, amount, balance, type, jobId, topupId, note, adminId, now());
  return balance;
}

/**
 * A key for one record of a gateway's usage log that stays the same however often the log is read.
 * The record's own number is no use: 888API numbers the list anew each time (1 = the newest).
 * `nth`: which of several identical records without a request id this is.
 */
export function ledgerKey(r, nth = 0) {
  const own = r.requestId ? ['r', r.requestId, r.type, r.quota, r.taskId || ''] : ['h', r.at, r.type, r.model, r.quota, r.taskId || '', r.content, nth];
  return `${r.provider}:${crypto.createHash('sha1').update(own.join('|')).digest('hex')}`;
}

/** Once: records stored several times under changing numbers become one, and their videos' sums are corrected. */
export function dedupeLedger() {
  tx(() => {
    const seen = new Map();
    const touched = new Set();
    const rows = db.prepare('SELECT * FROM ledger ORDER BY id').all();
    db.exec("UPDATE ledger SET key = 'old:' || id");
    for (const r of rows) {
      const key = ledgerKey({ provider: r.provider, at: r.at, type: r.type, model: r.model, quota: r.quota, requestId: r.request_id, taskId: r.task_id, content: r.content });
      const first = seen.get(key);
      if (first) {
        db.prepare('DELETE FROM ledger WHERE id = ?').run(r.id);
        if (r.job_id && !first.job_id) db.prepare('UPDATE ledger SET job_id = ? WHERE id = ?').run((first.job_id = r.job_id), first.id);
        if (first.job_id) touched.add(first.job_id);
      } else {
        seen.set(key, r);
        db.prepare('UPDATE ledger SET key = ? WHERE id = ?').run(key, r.id);
      }
    }
    const sum = db.prepare('SELECT COALESCE(SUM(CASE WHEN type = 2 THEN cny END), 0) AS charged, COALESCE(SUM(CASE WHEN type = 6 THEN cny END), 0) AS refunded FROM ledger WHERE job_id = ?');
    for (const id of touched) {
      const s = sum.get(id);
      db.prepare('UPDATE jobs SET money_charged = ?, money_refunded = ? WHERE id = ?').run(s.charged, s.refunded, id);
    }
  });
}
if (!getSetting('ledger_keys_v2', false)) {
  dedupeLedger();
  setSetting('ledger_keys_v2', true);
}
