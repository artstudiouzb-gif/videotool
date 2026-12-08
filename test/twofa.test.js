// Two-factor login with a code from the owner's Telegram bot.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createMock, MOCK_KEY, MOCK_BOT_TOKEN } from './mock888.js';

const mock = createMock();
const tgm = mock.telegram;
let base;
let server;
let db;
let auth;

before(async () => {
  const mockPort = await mock.listen();
  Object.assign(process.env, {
    PERSONAL_MODE: 'true',
    API_BASE: `http://127.0.0.1:${mockPort}`,
    TELEGRAM_API_BASE: `http://127.0.0.1:${mockPort}`,
    API_KEY: MOCK_KEY,
    DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'videotool-2fa-')),
    PORT: '0',
    HOST: '127.0.0.1',
    ADMIN_LOGIN: 'me@example.com',
    ADMIN_PASSWORD: 'mypassword',
    POLL_INTERVAL_MS: '3600000',
  });
  const srv = await import('../src/server.js');
  ({ db } = await import('../src/db.js'));
  auth = await import('../src/auth.js');
  server = await srv.start();
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  server?.close();
  await mock.close();
});

/** A tiny cookie jar per "browser". */
function browser() {
  const jar = new Map();
  return async function call(method, url, body) {
    const res = await fetch(base + url, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0',
        Cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie()) {
      const [kv] = c.split(';');
      const [k, v] = kv.split('=');
      if (v) jar.set(k, v);
      else jar.delete(k);
    }
    return { status: res.status, data: await res.json().catch(() => null) };
  };
}

/** Login notices are sent in the background: wait for the bot's last message to match. */
async function lastSent(re) {
  for (let i = 0; i < 50 && !re.test(tgm.sent.at(-1)?.text || ''); i++) await new Promise((r) => setTimeout(r, 10));
  return tgm.sent.at(-1).text;
}

const login = (call) => call('POST', '/api/auth/login', { login: 'me@example.com', password: 'mypassword' });
let backupCodes;

test('links the bot and turns two-factor on', async () => {
  const me = browser();
  assert.ok((await login(me)).data.user);

  assert.equal((await me('PUT', '/api/admin/telegram', { token: '1:short' })).status, 400);
  const bad = await me('PUT', '/api/admin/telegram', { token: '999999999:AAEwrongwrongwrongwrongwrongwrong' });
  assert.equal(bad.status, 400);
  assert.match(bad.data.message, /Неверный токен/);
  const set = await me('PUT', '/api/admin/telegram', { token: MOCK_BOT_TOKEN });
  assert.equal(set.data.bot.username, 'my_videotool_bot');

  const link = (await me('POST', '/api/account/2fa/link')).data;
  assert.equal(link.link, `https://t.me/my_videotool_bot?start=${link.nonce}`);
  assert.equal((await me('POST', '/api/account/2fa/link/check', { nonce: link.nonce })).data.found, false);

  tgm.userSays('/start somethingelse', 777); // a stranger: ignored
  tgm.userSays(`/start ${link.nonce}`);
  const found = (await me('POST', '/api/account/2fa/link/check', { nonce: link.nonce })).data;
  assert.deepEqual(found, { found: true, name: '@owner' });
  const code = tgm.lastCode();
  assert.equal(tgm.sent.at(-1).chatId, '555001');

  assert.equal((await me('POST', '/api/account/2fa/enable', { nonce: link.nonce, code: '000000' === code ? '111111' : '000000' })).status, 400);
  const en = await me('POST', '/api/account/2fa/enable', { nonce: link.nonce, code });
  assert.equal(en.status, 200);
  backupCodes = en.data.backupCodes;
  assert.equal(backupCodes.length, 8);
  assert.match(backupCodes[0], /^[a-z2-9]{5}-[a-z2-9]{5}$/);

  const sec = (await me('GET', '/api/account/security')).data;
  assert.equal(sec.enabled, true);
  assert.equal(sec.chatName, '@owner');
  assert.equal(sec.backupLeft, 8);

  // The bot can't be swapped while codes depend on it.
  assert.equal((await me('PUT', '/api/admin/telegram', { token: '' })).status, 409);
});

test('video results go to the same Telegram chat, once, and can be switched off', async () => {
  const { notifyJob } = await import('../src/notify.js');
  const b = browser();
  const ch = (await login(b)).data.twoFactor;
  assert.equal((await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code: tgm.lastCode() })).status, 200);
  assert.equal((await b('GET', '/api/account/security')).data.notify, true, 'on by default');

  const t = Math.floor(Date.now() / 1000);
  const add = (id, status, ago, extra = {}) =>
    db.prepare(
      `INSERT INTO jobs(id, user_id, model, prompt, params, status, cost_uzs, cost_cny, rate, created_at, updated_at, completed_at, error, local_file)
       SELECT ?, id, 'seedance2.0-903-fast', ?, '{"seconds":5}', ?, 0, 1, 1700, ?, ?, ?, ?, ? FROM users LIMIT 1`,
    ).run(id, extra.prompt || 'cat <b>on</b> a roof\n\nReferences: @image1.', status, t - ago, t, t, extra.error || null, extra.file || null);
  fs.mkdirSync(path.join(process.env.DATA_DIR, 'videos'), { recursive: true });
  fs.writeFileSync(path.join(process.env.DATA_DIR, 'videos', 'n1.mp4'), Buffer.alloc(2048, 1));

  const before = tgm.sent.length;
  add('n1', 'completed', 300, { file: 'n1.mp4' });
  await notifyJob('n1');
  await notifyJob('n1');
  assert.equal(tgm.sent.length, before + 1, 'once per video');
  const v = tgm.sent.at(-1);
  assert.equal(v.chatId, '555001');
  assert.ok(v.video > 2048, 'the video itself is attached');
  assert.match(v.text, /Видео готово/);
  assert.match(v.text, /cat &lt;b&gt;on&lt;\/b&gt; a roof/);
  assert.doesNotMatch(v.text, /References/);

  add('n2', 'failed', 600, { error: 'content policy' });
  await notifyJob('n2');
  assert.match(tgm.sent.at(-1).text, /Видео не получилось[\s\S]*content policy/);
  add('n3', 'failed', 5); // turned away at once: the page shows it already
  await notifyJob('n3');
  assert.equal(tgm.sent.length, before + 2);

  assert.deepEqual((await b('PUT', '/api/account/notify', { telegram: false })).data, { notify: false });
  add('n4', 'completed', 300);
  await notifyJob('n4');
  assert.equal(tgm.sent.length, before + 2, 'switched off');
  await b('PUT', '/api/account/notify', { telegram: true });
});

test('login needs the Telegram code; wrong codes are limited', async () => {
  const b = browser();
  const r = await login(b);
  assert.equal(r.status, 200);
  assert.equal(r.data.user, undefined);
  const ch = r.data.twoFactor;
  assert.equal(ch.sent, true);
  assert.equal(ch.to, '@owner');
  assert.equal((await b('GET', '/api/me')).status, 401, 'no session before the code');

  const code = tgm.lastCode();
  assert.match(tgm.sent.at(-1).text, /Chrome · Windows/);
  const wrong = await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code: code === '123456' ? '654321' : '123456' });
  assert.equal(wrong.status, 401);
  assert.match(wrong.data.message, /Осталось попыток: 4/);

  const ok = await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code: ` ${code.slice(0, 3)} ${code.slice(3)} ` });
  assert.equal(ok.status, 200);
  assert.equal(ok.data.user.login, 'me@example.com');
  assert.equal((await b('GET', '/api/me')).status, 200);
  assert.match(await lastSent(/код из Telegram/), /Вход в VideoTool \(код из Telegram\)/);

  // The challenge is single-use.
  assert.equal((await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code })).status, 410);

  // Five wrong codes burn the challenge.
  const c2 = (await login(browser())).data.twoFactor;
  const good = tgm.lastCode();
  const bad = good === '000001' ? '000002' : '000001';
  let last;
  for (let i = 0; i < 5; i++) last = await b('POST', '/api/auth/2fa', { challenge: c2.challenge, code: bad });
  assert.equal(last.status, 410);
  assert.equal((await b('POST', '/api/auth/2fa', { challenge: c2.challenge, code: good })).status, 410);
});

test('resend has a cooldown; backup codes work once', async () => {
  const b = browser();
  const ch = (await login(b)).data.twoFactor;
  const r = await b('POST', '/api/auth/2fa/resend', { challenge: ch.challenge });
  assert.equal(r.status, 429);
  assert.equal(r.data.error, 'RESEND_WAIT');
  db.prepare('UPDATE login_challenges SET sent_at = sent_at - 60').run();
  const first = tgm.lastCode();
  const again = await b('POST', '/api/auth/2fa/resend', { challenge: ch.challenge });
  assert.equal(again.data.sent, true);
  const second = tgm.lastCode();
  if (first !== second) assert.equal((await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code: first })).status, 401);

  const used = await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code: backupCodes[0].toUpperCase() });
  assert.equal(used.status, 200);
  assert.equal(used.data.usedBackup, true);

  const b2 = browser();
  const ch2 = (await login(b2)).data.twoFactor;
  assert.equal((await b2('POST', '/api/auth/2fa', { challenge: ch2.challenge, code: backupCodes[0] })).status, 401);
  assert.equal((await b2('GET', '/api/account/security')).status, 401);
});

test('a remembered device skips the code; Telegram down still allows backup codes', async () => {
  const b = browser();
  const ch = (await login(b)).data.twoFactor;
  await b('POST', '/api/auth/2fa', { challenge: ch.challenge, code: tgm.lastCode(), remember: true });
  await b('POST', '/api/auth/logout');
  const again = await login(b);
  assert.ok(again.data.user, 'no code on a remembered device');
  assert.match(await lastSent(/запомненное устройство/), /запомненное устройство/);

  const sec = (await b('GET', '/api/account/security')).data;
  assert.equal(sec.devices.length, 1);
  assert.equal(sec.devices[0].current, true);
  assert.equal(sec.devices[0].label, 'Chrome · Windows');

  tgm.down = true;
  const other = browser();
  const ch2 = (await login(other)).data.twoFactor;
  assert.equal(ch2.sent, false);
  assert.match(ch2.sendError, /Telegram/);
  assert.equal((await other('POST', '/api/auth/2fa', { challenge: ch2.challenge, code: backupCodes[1] })).status, 200);
  tgm.down = false;

  // Forget the device: the code is needed again.
  await b('DELETE', '/api/account/devices');
  await b('POST', '/api/auth/logout');
  assert.ok((await login(b)).data.twoFactor);
});

test('sign out elsewhere, then disabling needs the password', async () => {
  auth.resetRateLimits(); // earlier tests used up the 10 logins per 15 minutes
  const a = browser();
  const b = browser();
  for (const x of [a, b]) {
    const ch = (await login(x)).data.twoFactor;
    await x('POST', '/api/auth/2fa', { challenge: ch.challenge, code: tgm.lastCode() });
  }
  const closed = (await a('POST', '/api/account/logout-others')).data.closed;
  assert.ok(closed >= 1);
  assert.equal((await b('GET', '/api/me')).status, 401);
  assert.equal((await a('GET', '/api/me')).status, 200);

  assert.equal((await a('POST', '/api/account/2fa/disable', { password: 'nope' })).status, 400);
  assert.equal((await a('POST', '/api/account/2fa/disable', { password: 'mypassword' })).status, 200);
  assert.ok((await login(browser())).data.user, 'password alone works again');
  assert.equal(db.prepare('SELECT COUNT(*) AS c FROM backup_codes').get().c, 0);
});
