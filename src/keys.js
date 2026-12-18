// API keys of the providers. A key saved in Settings wins over the one in .env, so the
// owner can add or change keys without editing files; removing it falls back to .env.
// Keys stay on this server: the page only ever sees the first and last characters.
import { config } from './config.js';
import { getSetting, setSetting } from './db.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import * as yunhui from './yunhui.js';
import { PROVIDERS, label } from './providers.js';

const FIELD = { '888': 'apiKey', kie: 'kieApiKey', brioi: 'brioiApiKey', yunhui: 'yunhuiApiKey' };
export const ENV_NAME = { '888': 'API_KEY', kie: 'KIE_API_KEY', brioi: 'BRIOI_API_KEY', yunhui: 'YUNHUI_API_KEY' };
const SITE = { '888': 'https://888api.xin', kie: 'https://kie.ai/api-key', brioi: 'https://vip.brioi.com', yunhui: 'https://ai.yunhuiart.cn' };
const fromEnv = Object.fromEntries(PROVIDERS.map((p) => [p, config[FIELD[p]] || '']));

const saved = (p) => String(getSetting(`key_${p}`, '') || '');

/** Put the keys in effect: Settings first, then .env. */
export function applyKeys() {
  for (const p of PROVIDERS) config[FIELD[p]] = saved(p) || fromEnv[p];
}

export const isProvider = (p) => PROVIDERS.includes(p);

export function mask(key) {
  if (!key) return '';
  return key.length > 12 ? `${key.slice(0, 5)}…${key.slice(-4)}` : '•'.repeat(6);
}

/** What the Settings page shows about each key (never the key itself). */
export function list() {
  return PROVIDERS.map((p) => {
    const key = config[FIELD[p]];
    return {
      id: p,
      name: label(p),
      set: Boolean(key),
      source: saved(p) ? 'settings' : key ? 'env' : '',
      masked: mask(key),
      envName: ENV_NAME[p],
      envSet: Boolean(fromEnv[p]),
      site: SITE[p],
    };
  });
}

/** A plausible key: one line of printable characters, no spaces. */
export function validKey(key) {
  return typeof key === 'string' && /^[\x21-\x7e]{6,300}$/.test(key);
}

/**
 * Ask the provider whether the key works and what is left on its balance.
 * `rejected` is true only when the provider itself turned the key down.
 */
export async function checkKey(p, key = config[FIELD[p]]) {
  if (!key) return { ok: false, message: 'Ключ не задан' };
  const at = Math.floor(Date.now() / 1000);
  try {
    if (p === 'kie') {
      const credits = await kie.getCredits(key);
      return { ok: true, at, balance: { credits: Math.round(credits * 100) / 100 } };
    }
    if (p === 'brioi' || p === 'yunhui') {
      const b = await (p === 'brioi' ? brioi : yunhui).getBalance(key);
      return { ok: true, at, balance: { cny: Math.round(b.cny * 100) / 100 }, keyName: b.keyName || undefined };
    }
    const r = await api.getWalletBalance(key);
    const cny = Number(r?.data?.available_balance ?? r?.data?.wallet_balance);
    return { ok: true, at, balance: Number.isFinite(cny) ? { cny: Math.round(cny * 100) / 100 } : null };
  } catch (err) {
    const code = err.code || err.status || 0;
    const rejected = !err.network && [401, 403].includes(Number(code));
    const message = err.network
      ? `Нет связи с ${label(p)}: ${String(err.message).replace(/^Network error:\s*/, '')}`
      : rejected
        ? `${label(p)} не принял ключ (${err.message})`
        : `${label(p)}: ${err.message}`;
    return { ok: false, at, rejected, message: message.slice(0, 300) };
  }
}

/** Save a key in Settings ('' removes it, the .env one is used again). */
export function saveKey(p, key) {
  setSetting(`key_${p}`, key || '');
  applyKeys();
}
