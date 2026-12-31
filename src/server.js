import path from 'node:path';
import fs from 'node:fs';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import express from 'express';
import { config } from './config.js';
import * as about from './about.js';
import { db, now, tx, applyBalance, setSetting } from './db.js';
import * as auth from './auth.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import * as keys from './keys.js';
import * as textAi from './textAi.js';
import { enabled as providerOn, label, openRemote, directLink, PROVIDERS } from './providers.js';
import * as tools from './tools.js';
import { groupById } from './groups.js';
import * as pricing from './pricing.js';
import { once } from './duplicates.js';
import { refreshKieAuto } from './autoCatalog.js';
import * as jobs from './jobs.js';
import * as expenses from './expenses.js';
import * as twofa from './twofa.js';
import * as notify from './notify.js';
import * as tg from './telegram.js';
import * as media from './media.js';
import * as images from './images.js';
import * as audio from './audio.js';
import { router as canvasRouter } from './canvas.js';
import { router as filmRouter } from './film.js';
import { extendOptions, createExtend } from './extend.js';
import { checkReferences } from './specRules.js';
import * as notices from './notices.js';
import { listJobs } from './archive.js';
import * as reel from './reel.js';
import * as posters from './posters.js';
import * as backup from './backup.js';
import { alternatives, createAlternative } from './alternatives.js';
import { compressJson, staticText } from './compress.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Keys saved in Settings win over .env.
keys.applyKeys();
const app = express();
app.disable('x-powered-by');
if (config.trustProxy) app.set('trust proxy', 1);

// Canvas boards are bigger than ordinary API calls.
const jsonSmall = express.json({ limit: '200kb' });
const jsonBoard = express.json({ limit: '2mb' });
// «Улучшить» brings small copies of the references.
const jsonEnhance = express.json({ limit: '5mb' });
// A reel comes with its captions drawn as pictures.
const jsonReel = express.json({ limit: '60mb' });
app.use((req, res, next) => {
  if (req.path === '/api/reels' || req.path === '/api/photo-tools') return next(); // read after the sign-in check
  if (req.path === '/api/prompt/enhance') return jsonEnhance(req, res, next);
  return (req.path.startsWith('/api/canvases/') ? jsonBoard : jsonSmall)(req, res, next);
});
app.use('/api', compressJson);
app.use(auth.sessionMiddleware);

// Basic CSRF guard: state-changing API calls must come from our own origin.
app.use('/api', (req, res, next) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const origin = req.headers.origin;
  let sameHost = true;
  if (origin) {
    try {
      sameHost = new URL(origin).host === req.headers.host;
    } catch {
      sameHost = false;
    }
  }
  if (!sameHost) {
    return res.status(403).json({ error: 'BAD_ORIGIN', message: 'Forbidden' });
  }
  next();
});

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function publicUser(u) {
  return u && { id: u.id, login: u.login, name: u.name, balance: u.balance, isAdmin: Boolean(u.is_admin) };
}

// ---------------------------------------------------------------- public

app.get('/api/about', auth.requireUser, auth.requireAdmin, (_req, res) => res.json(about.aboutInfo()));
app.post('/api/about/check', auth.requireUser, auth.requireAdmin, wrap(async (_req, res) => {
  await about.checkUpdates();
  res.json(about.aboutInfo());
}));

app.get('/api/config', wrap(async (req, res) => {
  const s = pricing.moneySettings();
  const owner = config.personalMode && req.user;
  // Each provider has its own balance: 888API and Brioi in CNY, kie.ai in credits.
  const wallets = owner ? await pricing.wallets() : undefined;
  res.json({
    personalMode: config.personalMode,
    version: about.VERSION,
    // A newer release, for the owner's banner.
    update: (config.personalMode ? req.user : req.user?.is_admin) ? about.availableUpdate() || undefined : undefined,
    storage: req.user?.is_admin ? backup.storageWarning() : undefined,
    wallet: owner ? wallets['888'] : undefined,
    wallets,
    kieRate: owner && kie.enabled() ? pricing.kieRateInfo() : undefined,
    brioiRate: owner && brioi.enabled() ? pricing.brioiRateInfo() : undefined,
    providers: Object.fromEntries(PROVIDERS.map((p) => [p, providerOn(p)])),
    monthlyBudget: config.personalMode && req.user ? s.monthlyBudget : undefined,
    monthSpent: config.personalMode && req.user ? expenses.spentSince(expenses.periodStart('month')) : undefined,
    rate: config.personalMode && req.user ? pricing.rateInfo() : undefined,
    user: publicUser(req.user),
    minTopup: s.minTopup,
    paymentInstructions: s.paymentInstructions,
    catalogReady: pricing.catalogLoaded(),
    apiConfigured: PROVIDERS.some(providerOn),
  });
}));

// In personal mode the catalog shows real costs, so it is only for the signed-in owner.
app.get('/api/models', (req, res, next) => (config.personalMode ? auth.requireUser(req, res, next) : next()), (req, res) => {
  // `was`: what model an id that may be sold no more belonged to, to offer the same one elsewhere.
  const was = typeof req.query.was === 'string' && req.query.was ? groupById(req.query.was.slice(0, 200)) : undefined;
  res.json({ models: pricing.publicCatalog(), hiddenNames: pricing.hiddenNames(), was });
});

app.post('/api/auth/register', wrap(async (req, res) => {
  if (config.personalMode) return res.status(403).json({ error: 'REGISTRATION_CLOSED', message: 'Регистрация отключена' });
  if (!auth.rateLimit(`reg:${req.ip}`, 10, 3600000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком много попыток' });
  const login = auth.normalizeLogin(req.body.login);
  const password = String(req.body.password || '');
  const name = String(req.body.name || '').trim().slice(0, 60);
  if (!auth.validLogin(login)) return res.status(400).json({ error: 'BAD_LOGIN', message: 'Укажите телефон (+998…) или e-mail' });
  if (password.length < 6) return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'Пароль — минимум 6 символов' });
  if (db.prepare('SELECT 1 FROM users WHERE login = ?').get(login)) {
    return res.status(409).json({ error: 'LOGIN_TAKEN', message: 'Такой пользователь уже есть' });
  }
  const { welcomeBonus } = pricing.moneySettings();
  const userId = tx(() => {
    const r = db
      .prepare('INSERT INTO users(login, name, password_hash, created_at) VALUES(?, ?, ?, ?)')
      .run(login, name, auth.hashPassword(password), now());
    const id = Number(r.lastInsertRowid);
    if (welcomeBonus > 0) applyBalance(id, welcomeBonus, 'bonus', { note: 'Бонус за регистрацию' });
    return id;
  });
  auth.createSession(res, userId);
  res.json({ user: publicUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId)) });
}));

app.post('/api/auth/login', wrap(async (req, res) => {
  const login = auth.normalizeLogin(req.body.login);
  if (!auth.rateLimit(`login:${req.ip}`, 30, 900000) || !auth.rateLimit(`login:${login}`, 10, 900000)) {
    return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком много попыток, попробуйте позже' });
  }
  const user = db.prepare('SELECT * FROM users WHERE login = ?').get(login);
  if (!user || !auth.verifyPassword(String(req.body.password || ''), user.password_hash)) {
    return res.status(401).json({ error: 'BAD_CREDENTIALS', message: 'Неверный логин или пароль' });
  }
  if (user.blocked) return res.status(403).json({ error: 'BLOCKED', message: 'Аккаунт заблокирован' });
  if (twofa.required(user)) {
    const device = twofa.trustedDevice(req, user.id);
    if (!device) return res.json({ twoFactor: await twofa.startChallenge(user, req) });
    twofa.notifyLogin(user, { ip: String(req.ip).replace(/^::ffff:/, ''), device: device.label }, 'запомненное устройство');
  }
  auth.createSession(res, user.id);
  res.json({ user: publicUser(user) });
}));

// Second step: the code from Telegram (or a backup code).
app.post('/api/auth/2fa', (req, res) => {
  if (!auth.rateLimit(`2fa:${req.ip}`, 20, 900000)) {
    return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком много попыток, попробуйте позже' });
  }
  const { user, usedBackup, info } = twofa.verify(req.body.challenge, req.body.code);
  if (user.blocked) return res.status(403).json({ error: 'BLOCKED', message: 'Аккаунт заблокирован' });
  if (req.body.remember) twofa.rememberDevice(req, res, user.id);
  auth.createSession(res, user.id);
  twofa.notifyLogin(user, info, usedBackup ? 'резервный код' : 'код из Telegram');
  res.json({ user: publicUser(user), usedBackup });
});

app.post('/api/auth/2fa/resend', wrap(async (req, res) => {
  if (!auth.rateLimit(`2fa-send:${req.ip}`, 10, 900000)) {
    return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком много попыток, попробуйте позже' });
  }
  res.json(await twofa.resend(req.body.challenge));
}));

app.post('/api/auth/logout', (req, res) => {
  auth.destroySession(req, res);
  res.json({ ok: true });
});

// ---------------------------------------------------------------- user

app.get('/api/me', auth.requireUser, wrap(async (req, res) => {
  const wallets = config.personalMode ? await pricing.wallets() : undefined;
  res.json({
    user: publicUser(req.user),
    wallet: wallets?.['888'],
    wallets,
    monthSpent: config.personalMode ? expenses.spentSince(expenses.periodStart('month')) : undefined,
  });
}));

// 888API notices and their ready-made translations (admins only): the bell in the top bar and its page.
pricing.onNotice((html) => {
  notices.sync(html);
  return notices.fetchTranslations();
});
app.get('/api/notices', auth.requireUser, auth.requireAdmin, (req, res) => res.json(notices.listNotices(req.user.id)));
app.get('/api/notices/unread', auth.requireUser, auth.requireAdmin, (req, res) => res.json({ unread: notices.unreadCount(req.user.id) }));
app.post('/api/notices/seen', auth.requireUser, auth.requireAdmin, (req, res) => res.json({ seenAt: notices.markSeen(req.user.id) }));
app.post('/api/notices/refresh', auth.requireUser, auth.requireAdmin, wrap(async (req, res) => {
  if (!auth.rateLimit(`notices:${req.user.id}`, 6, 600000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, попробуйте позже' });
  const data = await api.getNotice();
  notices.sync(data?.data);
  await notices.fetchTranslations();
  res.json(notices.listNotices(req.user.id));
}));

app.post('/api/quote', auth.requireUser, (req, res) => res.json(jobs.quote(req.body)));

// Voice (888API SeedAudio): dub or voice a video, read a text in a sample voice.
app.get('/api/voice', auth.requireUser, (_req, res) => {
  res.json({ models: providerOn('888') ? pricing.publicAudioCatalog() : [], languages: audio.LANGUAGES, dials: audio.DIALS });
});
app.post('/api/voice/quote', auth.requireUser, (req, res) => res.json(audio.quoteAudio(req.user, req.body)));
app.post('/api/voice', auth.requireUser, wrap(async (req, res) => {
  if (!providerOn('888')) return res.status(503).json({ error: 'NOT_CONFIGURED', message: 'Нужен ключ 888API' });
  if (!auth.rateLimit(`voice:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  notify.rememberOrigin(req.get('origin'));
  const job = await once(req.user.id, 'voice', req.body, () => audio.createAudioJob(req.user, req.body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
}));

// Music for «Монтаж»: a track from a description (kie.ai ACE Music or 888API SeedAudio).
app.get('/api/music', auth.requireUser, (_req, res) => res.json({ models: pricing.publicMusicCatalog(), ...tools.reelTools() }));
app.post('/api/music', auth.requireUser, wrap(async (req, res) => {
  if (!auth.rateLimit(`voice:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  const job = await once(req.user.id, 'music', req.body, () => audio.createMusicJob(req.user, req.body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
}));

// Small helpers of kie.ai: sound effects and captions from speech for «Монтаж», background and size for «Фото».
const toolRoute = (kind, make) => wrap(async (req, res) => {
  if (!auth.rateLimit(`voice:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  const body = req.body || {};
  const job = await once(req.user.id, kind, body, () => make(req.user, body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
});
app.post('/api/sounds', auth.requireUser, toolRoute('sound', tools.createSound));
app.post('/api/transcripts', auth.requireUser, toolRoute('transcript', tools.createTranscript));
app.get('/api/photo-tools', auth.requireUser, wrap(async (req, res) => res.json(tools.photoTools(req.user, String(req.query.ref || '')))));
app.post('/api/photo-tools', auth.requireUser, express.json({ limit: '8mb' }), toolRoute('phototool', tools.createPhotoTool));

app.post('/api/jobs', auth.requireUser, wrap(async (req, res) => {
  if (!PROVIDERS.some(providerOn)) return res.status(503).json({ error: 'NOT_CONFIGURED', message: 'Сервис ещё не настроен' });
  if (!auth.rateLimit(`job:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  notify.rememberOrigin(req.get('origin'));
  const job = await once(req.user.id, 'video', req.body, () => createVideo(req.user, req.body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
}));

/** The studio's request → a video job: library files get links the provider can read. */
async function createVideo(user, body) {
  const input = { ...body };
  // The studio's project: the finished video goes into this media folder.
  const folderId = input.folderId ? String(input.folderId) : '';
  delete input.folderId;
  // References are uploaded to the provider of the chosen model.
  const provider = pricing.findModel(String(input.model || ''))?.provider || '888';
  // References kept on this server: files of the media library ("a:<id>") or finished
  // videos ("j:<id>"). They get a fresh 888API link when needed (those live 6 hours),
  // and the job keeps the refs so "repeat" works later.
  if (input.refs && typeof input.refs === 'object') {
    // Sizes and picture types are known here: refuse before anything is uploaded or paid.
    const rules = pricing.findModel(String(input.model || ''))?.refRules;
    const problem = rules && checkReferences(rules, media.describeRefs(user, input.refs), { frames: Boolean(input.frames) });
    if (problem) throw new jobs.UserError('REF_RULES', problem);
    const urls = await media.resolveVideoRefs(user, input.refs, provider);
    input.sourceRefs = {};
    for (const slot of ['images', 'videos', 'audios']) {
      if (!urls[slot]) continue;
      if (Array.isArray(input[slot]) && input[slot].length) throw new jobs.UserError('BAD_REFS', 'Смешаны ссылки и файлы медиатеки');
      input[slot] = urls[slot];
      input.sourceRefs[slot] = input.refs[slot].map(String);
    }
    delete input.refs;
  }
  const job = await jobs.createJob(user.id, input);
  if (folderId && job.kind !== 'image' && job.kind !== 'audio') {
    try {
      media.moveToFolder(user.id, [`j:${job.id}`], folderId); // shown in the folder once it is ready
    } catch {
      /* the folder is gone: the video is made all the same */
    }
  }
  return job;
}

app.get('/api/jobs', auth.requireUser, (req, res) => {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  // Canvas asks for the jobs of its nodes by id, any kind.
  if (req.query.ids) {
    const ids = String(req.query.ids).split(',').map((x) => x.trim()).filter(Boolean).slice(0, 100);
    const rows = ids.length
      ? db.prepare(`SELECT * FROM jobs WHERE user_id = ? AND id IN (${ids.map(() => '?').join(',')})`).all(req.user.id, ...ids)
      : [];
    return res.json({ jobs: rows.map(jobs.publicJob) });
  }
  const kind = ['video', 'image', 'text', 'audio'].includes(req.query.kind) ? req.query.kind : 'video';
  const { filter, q, cursor, active } = req.query;
  res.json(listJobs(req.user.id, { kind, filter, q, cursor, limit, active: active === '1' }));
});

// «Продлить»: more seconds at the end of a finished video.
app.get('/api/jobs/:id/extend', auth.requireUser, (req, res) => {
  const row = ownJob(req, res);
  if (row) res.json(extendOptions(row));
});
app.post('/api/jobs/:id/extend', auth.requireUser, wrap(async (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  if (!auth.rateLimit(`job:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  notify.rememberOrigin(req.get('origin'));
  const job = await once(req.user.id, 'extend', { ...req.body, from: row.id }, () => createExtend(req.user, row, req.body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
}));

function ownJob(req, res) {
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(String(req.params.id));
  if (!row || (row.user_id !== req.user.id && !req.user.is_admin)) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Не найдено' });
    return null;
  }
  return row;
}

app.get('/api/jobs/:id', auth.requireUser, (req, res) => {
  const row = ownJob(req, res);
  if (row) res.json({ job: jobs.publicJob(row) });
});

// The same model at another service, for a video that failed: what it costs there, and making it.
app.get('/api/jobs/:id/alternatives', auth.requireUser, (req, res) => {
  const row = ownJob(req, res);
  if (row) res.json({ alternatives: row.user_id === req.user.id ? alternatives(req.user, row) : [] });
});
app.post('/api/jobs/:id/alternative', auth.requireUser, wrap(async (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  if (row.user_id !== req.user.id) return res.status(403).json({ error: 'FORBIDDEN', message: 'Это видео другого пользователя' });
  if (!auth.rateLimit(`job:${req.user.id}`, 20, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто' });
  notify.rememberOrigin(req.get('origin'));
  const job = await once(req.user.id, 'alternative', { ...req.body, priceUzs: undefined, of: row.id }, () => createAlternative(req.user, row, req.body));
  const { balance } = db.prepare('SELECT balance FROM users WHERE id = ?').get(req.user.id);
  res.json({ job, balance });
}));

app.get('/api/jobs/:id/poster', auth.requireUser, (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  const file = posters.posterPath(row);
  if (!file || !fs.existsSync(file)) return res.status(404).json({ error: 'NOT_FOUND', message: 'Не найдено' });
  res.sendFile(file, { headers: { 'Cache-Control': 'private, max-age=2592000' } });
});
app.put('/api/jobs/:id/poster', auth.requireUser, express.raw({ type: () => true, limit: '1mb' }), (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  posters.savePoster(row, req.body);
  res.json({ ok: true });
});

// «Монтаж»: clips → one video, made on this machine.
app.get('/api/reels', auth.requireUser, wrap(async (req, res) => {
  const again = Boolean(req.query.again) && auth.rateLimit(`ffmpeg:${req.user.id}`, 10, 60000);
  res.json({ ready: Boolean(await reel.findFfmpeg(again)), platform: process.platform, maxClips: reel.MAX_CLIPS, install: reel.installState() });
}));
app.post('/api/reels', auth.requireUser, jsonReel, wrap(async (req, res) => {
  notify.rememberOrigin(req.get('origin'));
  res.json({ job: await reel.createReel(req.user, req.body || {}) });
}));

/** A video whose create response was lost: look it up in the 888API usage log now. */
app.post('/api/jobs/:id/check', auth.requireUser, wrap(async (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  // kie.ai has no usage log to search: a task without a number is found by hand («Указать номер»);
  // one with a number (made, but the file did not download) is simply asked again.
  if (row.provider === 'kie') {
    if (row.status === 'review' && row.task_id) {
      if (!auth.rateLimit(`check:${req.user.id}`, 6, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, подождите минуту' });
      await jobs.attachTask(row.id, row.task_id, row.review_note);
    }
    return res.json({ job: jobs.getJob(row.id) });
  }
  if (row.kind === 'image' && row.status === 'review' && row.remote_url) {
    if (!auth.rateLimit(`check:${req.user.id}`, 6, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, подождите минуту' });
    try {
      await images.retrySave(row);
    } catch (err) {
      return res.status(502).json({ error: 'DOWNLOAD_FAILED', message: `Картинку пока не скачать: ${err.message}` });
    }
    return res.json({ job: jobs.getJob(row.id) });
  }
  if (row.kind === 'audio') {
    if (!auth.rateLimit(`check:${req.user.id}`, 6, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, подождите минуту' });
    await jobs.recheckAudio(row);
    return res.json({ job: jobs.getJob(row.id) });
  }
  if (row.kind !== 'video') return res.json({ job: jobs.publicJob(row) });
  if (!auth.rateLimit(`check:${req.user.id}`, 6, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, подождите минуту' });
  try {
    await jobs.checkReview({ jobId: row.id });
    await jobs.syncMoney({ force: true, jobId: row.id });
  } catch (err) {
    return res.status(502).json({ error: 'LOG_UNAVAILABLE', message: `Журнал ${label(row.provider)} недоступен: ${err.message}` });
  }
  res.json({ job: jobs.getJob(row.id) });
}));

app.delete('/api/jobs/:id', auth.requireUser, (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  if (!['video', 'audio', 'image'].includes(row.kind)) return res.status(400).json({ error: 'NOT_VIDEO', message: 'Это не видео и не фото' });
  if (!['completed', 'failed'].includes(row.status)) {
    return res.status(409).json({ error: 'IN_PROGRESS', message: 'Нельзя удалить незавершённую задачу' });
  }
  const file = jobs.localVideoPath(row);
  if (file) fs.rmSync(file, { force: true });
  posters.removePoster(row);
  db.prepare('DELETE FROM jobs WHERE id = ?').run(row.id);
  res.json({ ok: true });
});

app.get('/api/jobs/:id/video', auth.requireUser, wrap(async (req, res) => {
  const row = ownJob(req, res);
  if (!row) return;
  if (row.kind !== 'video') return res.status(404).json({ error: 'NOT_FOUND', message: 'Не найдено' });
  if (row.status !== 'completed') return res.status(409).json({ error: 'NOT_READY', message: 'Видео ещё не готово' });
  const filename = `video-${row.id.slice(0, 8)}.mp4`;
  // Straight from the provider's storage: much faster than through this server — but only when the
  // storage itself serves it as a download. An expired, key-only or inline link falls back to the copy here.
  if (req.query.download && config.directDownloads && row.remote_url) {
    const link = await directLink(row.provider, row.remote_url, { attachment: true }).catch(() => null);
    if (link) return res.redirect(302, link);
  }
  if (req.query.download) res.attachment(filename);
  const local = jobs.localVideoPath(row);
  if (local) return res.sendFile(local, { headers: { 'Content-Type': 'video/mp4' } });
  if (!row.remote_url) return res.status(404).json({ error: 'NO_FILE', message: 'Файл недоступен' });
  const upstream = await openRemote(row.provider, row.remote_url, { range: req.headers.range });
  res.status(upstream.status);
  for (const h of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
    const v = upstream.headers.get(h);
    if (v) res.setHeader(h, v);
  }
  if (!res.getHeader('content-type')) res.setHeader('content-type', 'video/mp4');
  Readable.fromWeb(upstream.body).pipe(res);
}));

const UPLOAD_TYPES = media.UPLOAD_TYPES;

app.post(
  '/api/uploads',
  auth.requireUser,
  express.raw({ type: () => true, limit: '30mb' }),
  wrap(async (req, res) => {
    const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const kind = UPLOAD_TYPES[type];
    if (!kind) return res.status(415).json({ error: 'BAD_TYPE', message: 'Поддерживаются PNG, JPEG, WebP, MP4, MOV, MP3, WAV, M4A' });
    if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ error: 'EMPTY', message: 'Пустой файл' });
    if (!auth.rateLimit(`upload:${req.user.id}`, 60, 3600000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком много загрузок' });
    // Keep the file here (888API reference links live only 6 hours); trust the bytes for pictures.
    const mime = kind === 'image' ? media.sniffImage(req.body) : type;
    if (!mime) return res.status(415).json({ error: 'BAD_TYPE', message: 'Файл не похож на изображение' });
    let name = '';
    try {
      name = decodeURIComponent(String(req.headers['x-file-name'] || ''));
    } catch {
      /* keep empty */
    }
    const row = media.saveAsset(req.user.id, req.body, mime, { name });
    // Uploaded while a project is chosen in the studio: the file goes into its folder.
    if (req.headers['x-folder-id']) {
      try {
        media.moveToFolder(req.user.id, [`a:${row.id}`], String(req.headers['x-folder-id']));
      } catch {
        /* the folder is gone: keep the file anyway */
      }
    }
    // Get the 888API link now so that "create" is quick (it is renewed when it expires).
    // `url` also keeps pages opened before an update working.
    let url = null;
    if (config.apiKey) {
      try {
        url = await media.referenceUrl({ type: 'asset', row, kind: row.kind });
      } catch (e) {
        console.warn('[ref]', e.message); // made again when the video is created
      }
    }
    res.json({ ref: `a:${row.id}`, kind: row.kind, url, asset: media.publicAsset(row) });
  }),
);

app.get('/api/wallet', auth.requireUser, (req, res) => {
  const transactions = db
    .prepare('SELECT id, amount, balance_after, type, job_id, note, created_at FROM transactions WHERE user_id = ? ORDER BY id DESC LIMIT 100')
    .all(req.user.id);
  const topups = db
    .prepare('SELECT id, amount, method, note, status, admin_note, created_at, processed_at FROM topups WHERE user_id = ? ORDER BY id DESC LIMIT 30')
    .all(req.user.id);
  const spent = db
    .prepare(`SELECT COALESCE(-SUM(amount),0) AS s FROM transactions WHERE user_id = ? AND type IN ('charge','refund')`)
    .get(req.user.id).s;
  res.json({ balance: req.user.balance, spent, transactions, topups });
});

app.post('/api/topups', auth.requireUser, (req, res) => {
  const { minTopup } = pricing.moneySettings();
  const amount = Math.round(Number(req.body.amount));
  if (!(amount >= minTopup) || amount > 100_000_000) {
    return res.status(400).json({ error: 'BAD_AMOUNT', message: `Минимальная сумма — ${minTopup} сум` });
  }
  const pending = db.prepare(`SELECT COUNT(*) AS c FROM topups WHERE user_id = ? AND status = 'pending'`).get(req.user.id).c;
  if (pending >= 3) return res.status(429).json({ error: 'TOO_MANY', message: 'Дождитесь обработки предыдущих заявок' });
  const method = ['card', 'click', 'payme', 'cash', 'other'].includes(req.body.method) ? req.body.method : 'card';
  const note = String(req.body.note || '').slice(0, 300);
  const r = db
    .prepare('INSERT INTO topups(user_id, amount, method, note, created_at) VALUES(?, ?, ?, ?, ?)')
    .run(req.user.id, amount, method, note, now());
  res.json({ id: Number(r.lastInsertRowid) });
});

// ---------------------------------------------------------------- admin

// ---------------------------------------------------------------- account security

const account = express.Router();
account.use(auth.requireUser);

function checkPassword(req) {
  if (!auth.verifyPassword(String(req.body.password || ''), req.user.password_hash)) {
    throw new jobs.UserError('BAD_PASSWORD', 'Неверный пароль', 400);
  }
}

account.get('/security', wrap(async (req, res) => res.json(await twofa.security(req, req.user))));

// Telegram message when a video is ready or failed (to the chat linked for login codes).
account.put('/notify', (req, res) => {
  db.prepare('UPDATE users SET tg_notify = ? WHERE id = ?').run(req.body.telegram ? 1 : 0, req.user.id);
  res.json({ notify: Boolean(req.body.telegram) });
});
account.post('/2fa/link', wrap(async (req, res) => res.json(await twofa.startLink(req.user.id))));
account.post('/2fa/link/check', wrap(async (req, res) => res.json(await twofa.checkLink(req.body.nonce, req.user.id))));
account.post('/2fa/enable', (req, res) => {
  res.json({ backupCodes: twofa.enable(req.user.id, req.body.nonce, req.body.code) });
});
account.post('/2fa/disable', (req, res) => {
  checkPassword(req);
  twofa.disable(req.user.id);
  res.json({ ok: true });
});
account.post('/2fa/backup-codes', (req, res) => {
  checkPassword(req);
  if (!req.user.twofa) return res.status(400).json({ message: 'Сначала включите вход через Telegram' });
  res.json({ backupCodes: twofa.newBackupCodes(req.user.id) });
});
account.post('/2fa/test', wrap(async (req, res) => {
  if (!req.user.tg_chat_id) return res.status(400).json({ message: 'Telegram не подключён' });
  await tg.sendMessage(req.user.tg_chat_id, '👋 Проверка связи: ArtStudio может писать вам в Telegram.');
  res.json({ ok: true });
}));
account.delete('/devices/:id', (req, res) => {
  twofa.forgetDevices(req.user.id, req.params.id);
  res.json({ ok: true });
});
account.delete('/devices', (req, res) => {
  twofa.forgetDevices(req.user.id);
  res.json({ ok: true });
});
account.post('/logout-others', (req, res) => res.json({ closed: auth.logoutOthers(req, req.user.id) }));

app.use('/api/account', account);

const admin = express.Router();
admin.use(auth.requireUser, auth.requireAdmin);
/** «Установить» on the «Монтаж» page: downloads ffmpeg into the data folder. */
admin.post('/ffmpeg', wrap(async (_req, res) => {
  reel.startInstall();
  res.json({ install: reel.installState() });
}));

admin.get('/overview', wrap(async (_req, res) => {
  const day = now() - 86400;
  const stat = (sql, ...a) => db.prepare(sql).get(...a);
  let wallet = null;
  if (config.apiKey) {
    try {
      wallet = (await api.getWalletBalance()).data;
    } catch (err) {
      wallet = { error: err.message };
    }
  }
  res.json({
    users: stat('SELECT COUNT(*) AS c FROM users').c,
    balancesTotal: stat('SELECT COALESCE(SUM(balance),0) AS s FROM users').s,
    pendingTopups: stat(`SELECT COUNT(*) AS c FROM topups WHERE status = 'pending'`).c,
    reviewJobs: stat(`SELECT COUNT(*) AS c FROM jobs WHERE status = 'review'`).c,
    activeJobs: stat(`SELECT COUNT(*) AS c FROM jobs WHERE status IN ('queued','in_progress','submitting')`).c,
    jobs24h: stat('SELECT COUNT(*) AS c FROM jobs WHERE created_at > ?', day).c,
    revenue24h: stat(`SELECT COALESCE(SUM(cost_uzs),0) AS s FROM jobs WHERE status = 'completed' AND created_at > ?`, day).s,
    cost24hCny: stat(`SELECT COALESCE(SUM(cost_cny),0) AS s FROM jobs WHERE status = 'completed' AND created_at > ?`, day).s,
    revenueTotal: stat(`SELECT COALESCE(SUM(cost_uzs),0) AS s FROM jobs WHERE status = 'completed'`).s,
    costTotalCny: stat(`SELECT COALESCE(SUM(cost_cny),0) AS s FROM jobs WHERE status = 'completed'`).s,
    topupsTotal: stat(`SELECT COALESCE(SUM(amount),0) AS s FROM topups WHERE status = 'approved'`).s,
    wallet,
    kieWallet: kie.enabled() ? (await pricing.getKieWallet(true), pricing.kieWalletSummary()) : null,
    brioiWallet: brioi.enabled() ? (await pricing.getBrioiWallet(true), pricing.brioiWalletSummary()) : null,
    rate: pricing.rateInfo(),
    kieRate: kie.enabled() ? pricing.kieRateInfo() : null,
    apiConfigured: Boolean(config.apiKey),
  });
}));

const settingsReply = () => ({
  settings: pricing.moneySettings(),
  rate: pricing.rateInfo(),
  kieRate: kie.enabled() ? pricing.kieRateInfo() : null,
  kieEnabled: kie.enabled(),
  brioiRate: brioi.enabled() ? pricing.brioiRateInfo() : null,
  brioiEnabled: brioi.enabled(),
});

admin.get('/settings', (_req, res) => res.json(settingsReply()));

admin.put('/settings', wrap(async (req, res) => {
  const b = req.body || {};
  const numIn = (v, min, max) => Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max;
  if (b.markupPercent !== undefined) {
    if (!numIn(b.markupPercent, -50, 1000)) return res.status(400).json({ message: 'Наценка: от -50 до 1000%' });
    setSetting('markup_percent', Number(b.markupPercent));
  }
  if (b.rateSource !== undefined) setSetting('rate_source', ['manual', 'cbu', 'funding'].includes(b.rateSource) ? b.rateSource : 'cbu');
  if (b.monthlyBudget !== undefined) {
    if (!numIn(b.monthlyBudget, 0, 1e12)) return res.status(400).json({ message: 'Неверный бюджет' });
    setSetting('monthly_budget', Math.round(Number(b.monthlyBudget)));
  }
  if (b.lowBalanceCny !== undefined) {
    if (!numIn(b.lowBalanceCny, 0, 1e7)) return res.status(400).json({ message: 'Неверный порог' });
    setSetting('low_balance_cny', Number(b.lowBalanceCny));
  }
  if (b.lowBalanceKie !== undefined) {
    if (!numIn(b.lowBalanceKie, 0, 1e9)) return res.status(400).json({ message: 'Неверный порог kie.ai' });
    setSetting('low_balance_kie', Number(b.lowBalanceKie));
  }
  if (b.lowBalanceBrioi !== undefined) {
    if (!numIn(b.lowBalanceBrioi, 0, 1e7)) return res.status(400).json({ message: 'Неверный порог Brioi' });
    setSetting('low_balance_brioi', Number(b.lowBalanceBrioi));
  }
  if (b.autoFailover !== undefined) setSetting('auto_failover', b.autoFailover === true || b.autoFailover === 'true' || b.autoFailover === 'on');
  if (b.kieRateSource !== undefined) setSetting('kie_rate_source', ['manual', 'cbu', 'funding'].includes(b.kieRateSource) ? b.kieRateSource : 'cbu');
  if (b.manualUsdRate !== undefined) {
    if (!numIn(b.manualUsdRate, 1, 1e7)) return res.status(400).json({ message: 'Неверный курс доллара' });
    setSetting('manual_usd_rate', Number(b.manualUsdRate));
  }
  if (b.manualRate !== undefined) {
    if (!numIn(b.manualRate, 1, 1e6)) return res.status(400).json({ message: 'Неверный курс' });
    setSetting('manual_rate', Number(b.manualRate));
  }
  if (b.roundTo !== undefined) {
    if (!numIn(b.roundTo, 1, 100000)) return res.status(400).json({ message: 'Неверное округление' });
    setSetting('price_round_to', Math.round(Number(b.roundTo)));
  }
  if (b.minTopup !== undefined) {
    if (!numIn(b.minTopup, 0, 1e9)) return res.status(400).json({ message: 'Неверная сумма' });
    setSetting('min_topup', Math.round(Number(b.minTopup)));
  }
  if (b.welcomeBonus !== undefined) {
    if (!numIn(b.welcomeBonus, 0, 1e9)) return res.status(400).json({ message: 'Неверный бонус' });
    setSetting('welcome_bonus', Math.round(Number(b.welcomeBonus)));
  }
  if (b.paymentInstructions !== undefined) setSetting('payment_instructions', String(b.paymentInstructions).slice(0, 2000));
  if (Array.isArray(b.hiddenModels)) setSetting('hidden_models', b.hiddenModels.map(String));
  // One switch at a time, so two open pages do not undo each other: { id: 'video:seedance-2.0-mini', on: false }.
  for (const g of Array.isArray(b.modelGroups) ? b.modelGroups.slice(0, 500) : []) {
    if (!/^(video|image):.{1,100}$/.test(String(g?.id))) continue;
    const off = new Set(pricing.moneySettings().hiddenGroups);
    if (g.on) off.delete(g.id);
    else off.add(g.id);
    setSetting('hidden_groups', [...off]);
  }
  if (Array.isArray(b.featuredModels)) setSetting('featured_models', b.featuredModels.map(String));
  if (b.modelDescription && typeof b.modelDescription.id === 'string') {
    const all = { ...pricing.moneySettings().modelDescriptions };
    const text = String(b.modelDescription.text || '').trim().slice(0, 300);
    if (text) all[b.modelDescription.id] = text;
    else delete all[b.modelDescription.id];
    setSetting('model_descriptions', all);
  }
  if (b.refreshRate) await pricing.refreshCbuRate(true);
  res.json(settingsReply());
}));

admin.get('/models', wrap(async (req, res) => {
  if (req.query.refresh) {
    await Promise.allSettled([
      pricing.refreshPricing(true), pricing.refreshStatus(true), refreshKieAuto(true),
      brioi.enabled() ? pricing.refreshBrioiPricing(true) : null,
    ]);
  }
  const models = pricing.videoModels({ includeHidden: true }).map((m) => {
    const d = m.durations.includes(5) ? 5 : m.durations[0];
    return {
      ...m,
      credits: undefined,
      build: undefined,
      sampleSeconds: d,
      sampleCostCny: Math.round(pricing.costCny(m, d, m.provider === 'brioi' ? (m.resolutions.includes('720P') ? '720P' : m.resolutions[0]) : null) * 100) / 100,
      sampleCostCredits: m.provider === 'kie' ? pricing.costCredits(m, d) : undefined,
      samplePriceUzs: pricing.priceUzs(m, d),
    };
  });
  res.json({
    models,
    rate: pricing.rateInfo(),
    kieRate: kie.enabled() ? pricing.kieRateInfo() : null,
    brioiRate: brioi.enabled() ? pricing.brioiRateInfo() : null,
    groups: pricing.modelGroups(), auto: pricing.autoInfo(),
  });
}));

admin.get('/users', (req, res) => {
  const q = `%${String(req.query.q || '').trim()}%`;
  const users = db
    .prepare(
      `SELECT u.id, u.login, u.name, u.balance, u.is_admin, u.blocked, u.created_at,
              (SELECT COUNT(*) FROM jobs j WHERE j.user_id = u.id) AS jobs
       FROM users u WHERE u.login LIKE ? OR u.name LIKE ? ORDER BY u.id DESC LIMIT 200`,
    )
    .all(q, q);
  res.json({ users });
});

admin.post('/users/:id/balance', (req, res) => {
  const amount = Math.round(Number(req.body.amount));
  if (!Number.isFinite(amount) || amount === 0) return res.status(400).json({ message: 'Укажите сумму' });
  const userId = Number(req.params.id);
  try {
    const balance = tx(() =>
      applyBalance(userId, amount, amount > 0 ? 'topup' : 'adjust', {
        note: String(req.body.note || (amount > 0 ? 'Пополнение администратором' : 'Списание администратором')).slice(0, 300),
        adminId: req.user.id,
        requireFunds: amount < 0,
      }),
    );
    res.json({ balance });
  } catch (err) {
    res.status(400).json({ message: err.code === 'INSUFFICIENT_FUNDS' ? 'Недостаточно средств или пользователь не найден' : err.message });
  }
});

admin.post('/users/:id/block', (req, res) => {
  const userId = Number(req.params.id);
  if (userId === req.user.id) return res.status(400).json({ message: 'Нельзя заблокировать себя' });
  db.prepare('UPDATE users SET blocked = ? WHERE id = ?').run(req.body.blocked ? 1 : 0, userId);
  if (req.body.blocked) db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
  res.json({ ok: true });
});

admin.get('/topups', (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const topups = db
    .prepare(
      `SELECT t.*, u.login, u.name FROM topups t JOIN users u ON u.id = t.user_id
       ${status ? 'WHERE t.status = ?' : ''} ORDER BY t.id DESC LIMIT 200`,
    )
    .all(...(status ? [status] : []));
  res.json({ topups });
});

admin.post('/topups/:id/:action(approve|reject)', (req, res) => {
  const id = Number(req.params.id);
  const approve = req.params.action === 'approve';
  try {
    tx(() => {
      const t = db.prepare('SELECT * FROM topups WHERE id = ?').get(id);
      if (!t) throw new Error('Заявка не найдена');
      if (t.status !== 'pending') throw new Error('Заявка уже обработана');
      const amount = approve ? Math.round(Number(req.body.amount) || t.amount) : t.amount;
      if (!(amount > 0)) throw new Error('Сумма должна быть больше нуля');
      db.prepare('UPDATE topups SET status = ?, amount = ?, admin_note = ?, admin_id = ?, processed_at = ? WHERE id = ?').run(
        approve ? 'approved' : 'rejected',
        amount,
        String(req.body.note || '').slice(0, 300),
        req.user.id,
        now(),
        id,
      );
      if (approve) applyBalance(t.user_id, amount, 'topup', { topupId: id, note: `Заявка №${id}`, adminId: req.user.id });
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

admin.get('/jobs', (req, res) => {
  const status = String(req.query.status || '');
  const rows = db
    .prepare(
      `SELECT j.*, u.login FROM jobs j JOIN users u ON u.id = j.user_id
       ${status ? 'WHERE j.status = ?' : ''} ORDER BY j.created_at DESC LIMIT 200`,
    )
    .all(...(status ? [status] : []));
  res.json({
    jobs: rows.map((r) => ({ ...jobs.publicJob(r), login: r.login, taskId: r.task_id, costCny: r.cost_cny, error: r.error })),
  });
});

admin.post('/jobs/:id/refund', (req, res) => {
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(String(req.params.id));
  if (!row) return res.status(404).json({ message: 'Не найдено' });
  if (row.refunded) return res.status(400).json({ message: 'Уже возвращено' });
  jobs.failAndRefund(row.id, String(req.body.note || 'Возврат администратором'), req.user.id);
  res.json({ ok: true });
});

/** For jobs in "review": attach the task id found in the 888api console and resume polling. */
admin.post('/jobs/:id/resume', wrap(async (req, res) => {
  const row = db.prepare('SELECT * FROM jobs WHERE id = ?').get(String(req.params.id));
  if (!row) return res.status(404).json({ message: 'Не найдено' });
  if (row.status !== 'review') return res.status(400).json({ message: 'Задача не на проверке' });
  const name = label(row.provider);
  if (row.kind !== 'video') return res.status(400).json({ message: 'У картинок нет номера задачи: проверьте расход в консоли сервиса' });
  const taskId = String(req.body.taskId || row.task_id || '').trim().slice(0, 200);
  if (!taskId) return res.status(400).json({ message: `Укажите номер задачи ${name}` });
  const other = db.prepare('SELECT id FROM jobs WHERE task_id = ? AND id != ?').get(taskId, row.id);
  if (other) return res.status(400).json({ message: 'Этот номер уже привязан к другому видео' });
  if (!(await jobs.attachTask(row.id, taskId, 'Номер задачи указан вручную'))) {
    return res.status(400).json({
      message: `В ${name} нет задачи с таким номером — проверьте, что скопировали его целиком`,
    });
  }
  res.json({ ok: true, job: jobs.getJob(row.id) });
}));

// ---- personal mode: spending and Alipay top-ups of the 888API account
admin.get('/expenses', wrap(async (req, res) => {
  const force = Boolean(req.query.refresh);
  await Promise.all([pricing.getWallet(force), pricing.getKieWallet(force), pricing.getBrioiWallet(force)]);
  // Read new records of the 888API log into the ledger (every 5 min, or now on «Обновить»).
  await jobs.syncMoney({ force: Boolean(req.query.refresh) }).catch((e) => console.warn('[money]', e.message));
  res.json(expenses.report({ period: String(req.query.period || 'month') }));
}));

admin.post('/funding', (req, res) => {
  const cny = Number(req.body.cny);
  const uzs = Math.round(Number(req.body.uzs));
  if (!(cny > 0) || cny > 1e7) return res.status(400).json({ message: 'Укажите, сколько юаней пришло' });
  if (!(uzs >= 0) || uzs > 1e12) return res.status(400).json({ message: 'Укажите, сколько сумов потрачено' });
  let at = now();
  if (req.body.date) {
    const d = Date.parse(String(req.body.date));
    if (Number.isFinite(d)) at = Math.floor(d / 1000);
  }
  const r = db
    .prepare('INSERT INTO funding(created_at, cny, uzs, note) VALUES(?, ?, ?, ?)')
    .run(at, cny, uzs, String(req.body.note || '').slice(0, 200));
  res.json({ id: Number(r.lastInsertRowid), rate: pricing.rateInfo() });
});

admin.delete('/funding/:id', (req, res) => {
  db.prepare('DELETE FROM funding WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---- personal mode: top-ups of the kie.ai account (credits, and what they cost in UZS)
admin.post('/kie-funding', (req, res) => {
  const credits = Number(req.body.credits);
  const usd = Number(req.body.usd || 0);
  const uzs = Math.round(Number(req.body.uzs));
  if (!(credits > 0) || credits > 1e9) return res.status(400).json({ message: 'Укажите, сколько кредитов пришло' });
  if (!(usd >= 0) || usd > 1e7) return res.status(400).json({ message: 'Неверная сумма в долларах' });
  if (!(uzs >= 0) || uzs > 1e12) return res.status(400).json({ message: 'Укажите, сколько сумов потрачено' });
  let at = now();
  if (req.body.date) {
    const d = Date.parse(String(req.body.date));
    if (Number.isFinite(d)) at = Math.floor(d / 1000);
  }
  const r = db
    .prepare('INSERT INTO kie_funding(created_at, credits, usd, uzs, note) VALUES(?, ?, ?, ?, ?)')
    .run(at, credits, usd, uzs, String(req.body.note || '').slice(0, 200));
  res.json({ id: Number(r.lastInsertRowid), kieRate: pricing.kieRateInfo() });
});

admin.delete('/kie-funding/:id', (req, res) => {
  db.prepare('DELETE FROM kie_funding WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---- personal mode: top-ups of the Brioi account (yuan, and what they cost in UZS)
admin.post('/brioi-funding', (req, res) => {
  const cny = Number(req.body.cny);
  const uzs = Math.round(Number(req.body.uzs));
  if (!(cny > 0) || cny > 1e7) return res.status(400).json({ message: 'Укажите, сколько юаней пришло на Brioi' });
  if (!(uzs >= 0) || uzs > 1e12) return res.status(400).json({ message: 'Укажите, сколько сумов потрачено' });
  let at = now();
  if (req.body.date) {
    const d = Date.parse(String(req.body.date));
    if (Number.isFinite(d)) at = Math.floor(d / 1000);
  }
  const r = db
    .prepare('INSERT INTO brioi_funding(created_at, cny, uzs, note) VALUES(?, ?, ?, ?)')
    .run(at, cny, uzs, String(req.body.note || '').slice(0, 200));
  res.json({ id: Number(r.lastInsertRowid), brioiRate: pricing.brioiRateInfo() });
});

admin.delete('/brioi-funding/:id', (req, res) => {
  db.prepare('DELETE FROM brioi_funding WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

// ---- API keys of the providers (Settings): add, replace, remove, check
admin.get('/keys', (_req, res) => res.json({ keys: keys.list() }));

admin.post('/keys/:provider/check', wrap(async (req, res) => {
  const p = req.params.provider;
  if (!keys.isProvider(p)) return res.status(404).json({ message: 'Нет такого сервиса' });
  if (!auth.rateLimit(`keycheck:${req.user.id}`, 30, 60000)) return res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, подождите минуту' });
  const key = req.body?.key != null && String(req.body.key).trim() ? String(req.body.key).trim() : undefined;
  if (key !== undefined && !keys.validKey(key)) return res.status(400).json({ message: 'Ключ выглядит неверно: одна строка без пробелов' });
  res.json({ status: await keys.checkKey(p, key) });
}));

admin.put('/keys/:provider', wrap(async (req, res) => {
  const p = req.params.provider;
  if (!keys.isProvider(p)) return res.status(404).json({ message: 'Нет такого сервиса' });
  const key = String(req.body?.key || '').trim();
  if (!keys.validKey(key)) return res.status(400).json({ message: 'Ключ выглядит неверно: одна строка без пробелов' });
  const status = await keys.checkKey(p, key);
  // A key the service itself turned down is not saved; a network hiccup does not stop saving.
  if (!status.ok && status.rejected) return res.status(400).json({ message: status.message, status });
  keys.saveKey(p, key);
  await afterKeyChange();
  res.json({ keys: keys.list(), status });
}));

admin.delete('/keys/:provider', wrap(async (req, res) => {
  const p = req.params.provider;
  if (!keys.isProvider(p)) return res.status(404).json({ message: 'Нет такого сервиса' });
  keys.saveKey(p, '');
  await afterKeyChange();
  res.json({ keys: keys.list() });
}));

// The AI behind «Улучшить»: a model of 888API, or the owner's own OpenAI / Anthropic / Google key.
const ownAi = (req, res) => {
  if (!textAi.isOwn(req.params.provider)) res.status(404).json({ message: 'Нет такого сервиса' });
  else if (!auth.rateLimit(`keycheck:${req.user.id}`, 30, 60000)) res.status(429).json({ error: 'RATE_LIMIT', message: 'Слишком часто, подождите минуту' });
  else return req.params.provider;
  return null;
};

admin.get('/text-ai', (_req, res) => res.json(textAi.publicState()));

admin.get('/text-ai/:provider/models', wrap(async (req, res) => {
  const p = ownAi(req, res);
  if (!p) return;
  if (!textAi.hasKey(p)) return res.status(400).json({ message: 'Ключ не задан' });
  try {
    res.json({ models: await textAi.ownModels(p) });
  } catch (err) {
    if (!(err instanceof textAi.TextAiError)) throw err;
    res.status(502).json({ message: err.message });
  }
}));

admin.put('/text-ai', (req, res) => {
  const provider = String(req.body?.provider || '');
  const model = String(req.body?.model || '');
  if (provider !== '888' && !textAi.isOwn(provider)) return res.status(400).json({ message: 'Нет такого сервиса' });
  if (provider !== '888' && !textAi.hasKey(provider)) return res.status(400).json({ message: 'Сначала сохраните ключ' });
  if (!/^[\w.:/@-]{0,120}$/.test(model) || (provider !== '888' && !model)) return res.status(400).json({ message: 'Выберите модель' });
  textAi.choose(provider, model);
  res.json(textAi.publicState());
});

admin.put('/text-ai/:provider/key', wrap(async (req, res) => {
  const p = ownAi(req, res);
  if (!p) return;
  const key = String(req.body?.key || '').trim();
  if (!keys.validKey(key)) return res.status(400).json({ message: 'Ключ выглядит неверно: одна строка без пробелов' });
  let models = null;
  let problem;
  try {
    models = await textAi.ownModels(p, key);
  } catch (err) {
    if (!(err instanceof textAi.TextAiError)) throw err;
    if (err.rejected) return res.status(400).json({ message: err.message });
    problem = err.message; // no connection right now: the key is kept
  }
  textAi.saveKey(p, key);
  res.json({ ...textAi.publicState(), models, problem });
}));

admin.delete('/text-ai/:provider/key', (req, res) => {
  const p = ownAi(req, res);
  if (!p) return;
  textAi.saveKey(p, '');
  res.json(textAi.publicState());
});

/** Keys changed: forget old balances, load the catalogs of services that just got a key. */
async function afterKeyChange() {
  pricing.resetWallets();
  await Promise.allSettled([pricing.refreshPricing(true), brioi.enabled() ? pricing.refreshBrioiPricing(true) : null, pricing.refreshStatus(true)]);
  refreshKieAuto().catch(() => {}); // new kie.ai key: its prices and new models, in the background
}

// Telegram bot for login codes. Changing it would cut off codes, so 2FA must be off first.
admin.put('/telegram', wrap(async (req, res) => {
  if (tg.tokenFromEnv()) return res.status(400).json({ message: 'Токен задан в .env (TELEGRAM_BOT_TOKEN) — меняйте его там' });
  if (twofa.anyEnabled()) {
    return res.status(409).json({ error: 'TWOFA_ON', message: 'Сначала отключите вход через Telegram, затем меняйте бота' });
  }
  const token = String(req.body.token || '').trim();
  if (token && !tg.validToken(token)) return res.status(400).json({ message: 'Это не похоже на токен бота от @BotFather' });
  let bot = null;
  if (token) {
    try {
      bot = await tg.getMe(token, true);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }
  }
  setSetting('tg_bot_token', token);
  tg.resetCache();
  res.json({ bot });
}));

// ---- storage: free space, daily copies of the database, a copy to keep elsewhere
admin.get('/storage', (_req, res) => res.json(backup.storageInfo()));
admin.get('/backup', (_req, res, next) => {
  let copy;
  try {
    copy = backup.exportCopy();
  } catch (err) {
    return res.status(507).json({ error: 'BACKUP_FAILED', message: `Копия не создана: ${err.message}` });
  }
  res.set('Cache-Control', 'no-store').download(copy.file, copy.name, (err) => {
    fs.rmSync(copy.file, { force: true });
    if (err && !res.headersSent) next(err);
  });
});

app.use('/api/admin', admin);

app.use('/api', canvasRouter);
app.use('/api', filmRouter);

// ---------------------------------------------------------------- static + errors

app.use(staticText(path.join(__dirname, '..', 'public'), { '/specRules.js': path.join(__dirname, 'specRules.js') }));
// Limits of the models' references, checked the same way in the browser.
app.get('/specRules.js', (_req, res) => {
  res.type('js').set('Cache-Control', 'no-cache').sendFile(path.join(__dirname, 'specRules.js'));
});

app.use(
  express.static(path.join(__dirname, '..', 'public'), {
    extensions: ['html'],
    maxAge: '1h',
    // Code and pages are checked on every load (cheap, by ETag), so a deploy reaches
    // open browsers at once instead of an hour-old app.js talking to a newer server.
    setHeaders: (res, file) => {
      if (/\.(html|js|css)$/.test(file)) res.setHeader('Cache-Control', 'no-cache');
    },
  }),
);
app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

app.use('/api', (_req, res) => res.status(404).json({ error: 'NOT_FOUND', message: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof tg.TelegramError) return res.status(502).json({ error: 'TELEGRAM', message: err.message });
  if (err instanceof jobs.UserError) return res.status(err.status).json({ error: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) });
  if (err instanceof api.ApiError) {
    console.warn('[888api]', err.status, err.message);
    return res.status(502).json({ error: 'UPSTREAM', message: `Ошибка сервиса генерации: ${err.message}` });
  }
  if (err instanceof kie.KieError) {
    console.warn('[kie]', err.code, err.message);
    return res.status(502).json({ error: 'UPSTREAM', message: `Ошибка kie.ai: ${err.message}` });
  }
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'TOO_LARGE', message: 'Файл слишком большой (макс. 30 МБ)' });
  console.error(err);
  res.status(500).json({ error: 'INTERNAL', message: 'Внутренняя ошибка' });
});

// ---------------------------------------------------------------- start

// Opens a URL in the default browser of this computer; failures only cost the convenience.
function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try {
    spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  } catch { /* no browser: the address is in the log */ }
  console.log(`Откройте в браузере: ${url}`);
}

export async function start() {
  auth.ensureAdmin();
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
  twofa.prune();
  if (config.twoFactorOff) console.warn('TWO_FACTOR_OFF=true: login with the password only.');
  // Jobs interrupted mid-submit by a restart: their accepted state is unknown.
  db.prepare(`UPDATE jobs SET status = 'review', error = 'Сервер перезапущен во время отправки' WHERE status = 'submitting'`).run();
  images.recoverInterrupted();
  audio.recoverInterrupted();
  reel.recoverInterrupted();

  // Listen first: managed hosts (Hostinger) kill the app if listen() isn't called
  // within a few seconds, and the upstream refreshes below can be slow.
  const server = await new Promise((resolve) => {
    const s = app.listen(config.port, config.host, () => {
      console.log(`ArtStudio ${about.VERSION} listening on http://${config.host}:${s.address().port}`);
      if (!config.apiKey) console.warn('API_KEY is not set: 888API models are off.');
      if (!kie.enabled()) console.warn('KIE_API_KEY is not set: kie.ai models are off.');
      if (!brioi.enabled()) console.warn('BRIOI_API_KEY is not set: Brioi models are off.');
      if (config.openBrowser) openBrowser(`http://localhost:${s.address().port}`);
      about.startUpdateChecks();
      resolve(s);
    });
    s.on('error', (err) => {
      if (err.code !== 'EADDRINUSE') throw err;
      // Usually ArtStudio is already running (a second double-click): show that one instead.
      console.error(`Порт ${config.port} уже занят — возможно, ArtStudio уже запущен. Закройте другое окно или поменяйте PORT в .env.`);
      if (config.openBrowser) openBrowser(`http://localhost:${config.port}`);
      process.exit(1);
    });
  });

  backup.startBackups();
  await Promise.allSettled([
    pricing.refreshPricing(true),
    brioi.enabled() ? pricing.refreshBrioiPricing(true) : null,
    pricing.refreshCbuRate(true),
    pricing.refreshStatus(true),
  ]);
  refreshKieAuto().catch(() => {});
  setInterval(() => pricing.refreshPricing().catch(() => {}), 60000).unref();
  setInterval(() => refreshKieAuto().catch(() => {}), 60000).unref();
  setInterval(() => pricing.refreshStatus().catch(() => {}), 60000).unref();
  setInterval(() => pricing.refreshCbuRate().catch(() => {}), 600000).unref();
  jobs.startPoller();

  return server;
}

export { app };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start();
}
