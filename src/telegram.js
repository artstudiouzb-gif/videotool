// Minimal Telegram Bot API client: the owner's own bot delivers login codes.
import fs from 'node:fs';
import { config } from './config.js';
import { getSetting } from './db.js';

export class TelegramError extends Error {
  constructor(message, code = 0) {
    super(message);
    this.code = code;
  }
}

/** Token from .env wins; otherwise the one saved in Settings. */
export function botToken() {
  return config.telegramBotToken || getSetting('tg_bot_token', '');
}

export const tokenFromEnv = () => Boolean(config.telegramBotToken);

export function validToken(token) {
  return /^\d{5,15}:[A-Za-z0-9_-]{30,60}$/.test(String(token || ''));
}

async function call(method, params = {}, token = botToken()) {
  if (!token) throw new TelegramError('Бот Telegram не настроен');
  let res;
  try {
    // The token is part of the URL: never log it or put it in an error message.
    res = await fetch(`${config.telegramApiBase}/bot${token}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(method === 'getUpdates' ? 15000 : 10000),
    });
  } catch {
    throw new TelegramError('Telegram недоступен');
  }
  const data = await res.json().catch(() => null);
  if (!data?.ok) {
    const code = data?.error_code || res.status;
    if (code === 401 || code === 404) throw new TelegramError('Неверный токен бота', code);
    if (code === 403) throw new TelegramError('Бот заблокирован в Telegram — откройте бота и нажмите «Старт»', code);
    if (code === 409) throw new TelegramError('У бота настроен webhook — удалите его (deleteWebhook) или создайте отдельного бота', code);
    throw new TelegramError(`Telegram: ${String(data?.description || `HTTP ${res.status}`).slice(0, 200)}`, code);
  }
  return data.result;
}

let me = { token: '', info: null };
/** Bot username for t.me links; cached per token. */
export async function getMe(token = botToken(), force = false) {
  if (!force && me.token === token && me.info) return me.info;
  const r = await call('getMe', {}, token);
  me = { token, info: { id: r.id, username: r.username, name: r.first_name } };
  return me.info;
}

export const escapeHtml = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function sendMessage(chatId, html) {
  return call('sendMessage', { chat_id: chatId, text: html, parse_mode: 'HTML', disable_web_page_preview: true });
}

/** A finished video, playable right in the chat. */
export async function sendVideo(chatId, file, caption) {
  const token = botToken();
  if (!token) throw new TelegramError('Бот Telegram не настроен');
  const form = new FormData();
  form.set('chat_id', String(chatId));
  form.set('caption', caption.slice(0, 1024));
  form.set('parse_mode', 'HTML');
  form.set('supports_streaming', 'true');
  form.set('video', await fs.openAsBlob(file, { type: 'video/mp4' }), 'video.mp4');
  let res;
  try {
    res = await fetch(`${config.telegramApiBase}/bot${token}/sendVideo`, { method: 'POST', body: form, signal: AbortSignal.timeout(120000) });
  } catch {
    throw new TelegramError('Telegram недоступен');
  }
  const data = await res.json().catch(() => null);
  if (!data?.ok) throw new TelegramError(`Telegram: ${String(data?.description || `HTTP ${res.status}`).slice(0, 200)}`, data?.error_code || res.status);
  return data.result;
}

let offset = 0;
/** New private messages since the last call (confirmed, so each update is seen once). */
export async function fetchMessages() {
  const updates = await call('getUpdates', { offset, timeout: 0, allowed_updates: ['message'] });
  const out = [];
  for (const u of updates) {
    offset = Math.max(offset, u.update_id + 1);
    const m = u.message;
    if (!m || m.chat?.type !== 'private' || typeof m.text !== 'string') continue;
    out.push({
      chatId: String(m.chat.id),
      text: m.text.trim(),
      name: [m.from?.first_name, m.from?.last_name].filter(Boolean).join(' ') || m.from?.username || '',
      username: m.from?.username || '',
    });
  }
  return out;
}

export function resetCache() {
  me = { token: '', info: null };
  offset = 0;
}
