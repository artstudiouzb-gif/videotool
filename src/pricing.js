// Model catalog + conversion of 888api prices (CNY) into UZS for end users.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { db, getSetting } from './db.js';
import { linkLines } from './channels.js';
import { groupOf } from './groups.js';
import * as api from './api888.js';
import * as kie from './kie.js';
import { USD_PER_CREDIT } from './kieCatalog.js';
import { brioiAutoModels, kieAutoInfo, kieFirstSeen, kieImageModels, kieMusicPrice, kieVideoModels, refreshBrioiAuto } from './autoCatalog.js';
import { brioiImageTiers, brioiRates } from './autoBrioi.js';
import * as brioi from './brioi.js';
import { BRIOI_VIDEO_MODELS, BRIOI_IMAGE_MODELS } from './brioiCatalog.js';
import * as rules from './specRules.js';
import { heldModels, parseNotices } from './notices.js';

/** 888API marks a model it stopped taking tasks for in its description: maintenance, paused, removed. */
const OFF_SALE = /维护|暂停提供|暂停接收|下架/;
/** Tools that change a finished video (upscaling), not generators: they need a video and no prompt. */
const NOT_GENERATOR = /upscale|超分/i;

const CACHE_FILE = path.join(config.dataDir, 'pricing-cache.json');
const BRIOI_CACHE_FILE = path.join(config.dataDir, 'brioi-pricing-cache.json');
const PRICING_TTL = 10 * 60 * 1000;
const STATUS_TTL = 5 * 60 * 1000;
// The pricing page of 888API re-reads its picks every 5 minutes: so do we.
const NOTICE_TTL = 5 * 60 * 1000;
const RATE_TTL = 6 * 60 * 60 * 1000;

const state = {
  pricing: null, // raw /api/pricing response
  pricingAt: 0,
  status: new Map(), // model_name -> {on_sale, status, success_rate, avg_duration_ms}
  statusAt: 0,
  recommended: null, // { names: Set, picks: Map name → pick, publishedAt } from 888API's "stable models" notice
  noticeAt: 0,
  cbuRate: null,
  cbuRateDate: null,
  cbuRateAt: 0,
  cbuUsd: null, // UZS per 1 USD (for kie.ai, priced in dollars)
  cbuUsdDate: null,
  wallet: null, // last /v1/wallet/balance data
  walletAt: 0,
  walletError: null,
  kieCredits: null, // last kie.ai credit balance
  kieAt: 0,
  kieError: null,
  brioiPricing: null, // raw Brioi /api/pricing
  brioiPricingAt: 0,
  brioiWallet: null, // { cny, used, keyName }
  brioiAt: 0,
  brioiError: null,
};

// Seed from disk so the catalog works right after a restart even if 888api is slow.
try {
  state.pricing = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
} catch {
  /* no cache yet */
}
try {
  state.brioiPricing = JSON.parse(fs.readFileSync(BRIOI_CACHE_FILE, 'utf8'));
} catch {
  /* no cache yet */
}

// ---------------------------------------------------------------- settings

export function moneySettings() {
  return {
    markupPercent: config.personalMode ? 0 : Number(getSetting('markup_percent', config.markupPercent)),
    rateSource: getSetting('rate_source', config.rateSource),
    manualRate: Number(getSetting('manual_rate', config.cnyUzsRate)),
    roundTo: Math.max(1, Number(getSetting('price_round_to', config.priceRoundTo))),
    minTopup: Number(getSetting('min_topup', config.minTopup)),
    welcomeBonus: Number(getSetting('welcome_bonus', config.welcomeBonus)),
    paymentInstructions: getSetting('payment_instructions', config.paymentInstructions),
    hiddenModels: getSetting('hidden_models', []),
    // Whole models switched off by the owner at every service: «video:seedance-2.0-mini».
    hiddenGroups: getSetting('hidden_groups', []),
    featuredModels: getSetting('featured_models', []),
    modelDescriptions: getSetting('model_descriptions', {}),
    monthlyBudget: Number(getSetting('monthly_budget', config.monthlyBudget)),
    // A failed 888API task is sent once or twice more to another channel of the same model.
    autoFailover: getSetting('auto_failover', true) !== false,
    lowBalanceCny: Number(getSetting('low_balance_cny', config.lowBalanceCny)),
    // kie.ai: warn below this many credits; dollar rate when there are no top-ups and no CBU rate.
    lowBalanceKie: Number(getSetting('low_balance_kie', config.lowBalanceKie)),
    kieRateSource: getSetting('kie_rate_source', config.personalMode ? 'funding' : 'cbu'), // funding | cbu | manual
    manualUsdRate: Number(getSetting('manual_usd_rate', config.usdUzsRate)),
    // Brioi: warn below this many yuan.
    lowBalanceBrioi: Number(getSetting('low_balance_brioi', config.lowBalanceBrioi)),
  };
}

/** Weighted average UZS per CNY over all recorded Alipay top-ups, or null. */
export function fundingRate() {
  const row = db.prepare('SELECT SUM(uzs) AS uzs, SUM(cny) AS cny FROM funding WHERE cny > 0 AND uzs > 0').get();
  return row?.cny > 0 ? row.uzs / row.cny : null;
}

/** UZS per 1 CNY currently used for pricing. */
function resolveRate() {
  const s = moneySettings();
  // Preferred source first, then fall back: own top-ups → CBU → manual.
  if (s.rateSource === 'funding') {
    const f = fundingRate();
    if (f) return { rate: f, source: 'funding' };
  }
  if ((s.rateSource === 'cbu' || s.rateSource === 'funding') && state.cbuRate) return { rate: state.cbuRate, source: 'cbu' };
  return { rate: s.manualRate, source: 'manual' };
}

export function currentRate() {
  return resolveRate().rate;
}

export function rateInfo() {
  const s = moneySettings();
  const r = resolveRate();
  return {
    rate: r.rate,
    source: r.source,
    preferred: s.rateSource,
    fundingRate: fundingRate(),
    cbuRate: state.cbuRate,
    cbuRateDate: state.cbuRateDate,
    markupPercent: s.markupPercent,
  };
}

/** Central Bank of Uzbekistan official CNY rate. */
export async function refreshCbuRate(force = false) {
  if (!force && Date.now() - state.cbuRateAt < RATE_TTL) return state.cbuRate;
  state.cbuRateAt = Date.now();
  try {
    const res = await fetch(`${config.cbuUrl}/CNY/`, { signal: AbortSignal.timeout(15000) });
    const data = await res.json();
    const row = Array.isArray(data) ? data.find((r) => r.Ccy === 'CNY') : null;
    const rate = row ? Number(String(row.Rate).replace(',', '.')) / Number(row.Nominal || 1) : NaN;
    if (rate > 0) {
      state.cbuRate = rate;
      state.cbuRateDate = row.Date || null;
    }
  } catch (err) {
    console.warn('[rate] CBU rate fetch failed:', err.message);
  }
  if (kie.enabled()) {
    try {
      const res = await fetch(`${config.cbuUrl}/USD/`, { signal: AbortSignal.timeout(15000) });
      const data = await res.json();
      const row = Array.isArray(data) ? data.find((r) => r.Ccy === 'USD') : null;
      const usd = row ? Number(String(row.Rate).replace(',', '.')) / Number(row.Nominal || 1) : NaN;
      if (usd > 0) {
        state.cbuUsd = usd;
        state.cbuUsdDate = row.Date || null;
      }
    } catch (err) {
      console.warn('[rate] CBU USD rate fetch failed:', err.message);
    }
  }
  return state.cbuRate;
}

// ---------------------------------------------------------------- kie.ai money

/** Weighted average UZS per credit over all recorded kie.ai top-ups, or null. */
export function kieFundingRate() {
  const row = db.prepare('SELECT SUM(uzs) AS uzs, SUM(credits) AS credits FROM kie_funding WHERE credits > 0 AND uzs > 0').get();
  return row?.credits > 0 ? row.uzs / row.credits : null;
}

/** UZS per 1 kie.ai credit: own top-ups → CBU dollar rate → manual dollar rate. */
function resolveKieRate() {
  const s = moneySettings();
  if (s.kieRateSource === 'funding') {
    const f = kieFundingRate();
    if (f) return { rate: f, source: 'funding' };
  }
  if ((s.kieRateSource === 'cbu' || s.kieRateSource === 'funding') && state.cbuUsd) return { rate: state.cbuUsd * USD_PER_CREDIT, source: 'cbu' };
  return { rate: s.manualUsdRate * USD_PER_CREDIT, source: 'manual' };
}

export function kieRate() {
  return resolveKieRate().rate;
}

export function kieRateInfo() {
  const s = moneySettings();
  const r = resolveKieRate();
  return {
    rate: r.rate, // UZS per credit
    usdRate: r.rate / USD_PER_CREDIT, // UZS per dollar
    source: r.source,
    preferred: s.kieRateSource,
    fundingRate: kieFundingRate(),
    cbuUsd: state.cbuUsd,
    cbuUsdDate: state.cbuUsdDate,
    usdPerCredit: USD_PER_CREDIT,
  };
}

/** kie.ai credit balance, cached for 30 s. */
export async function getKieWallet(force = false) {
  if (!kie.enabled()) return null;
  if (!force && state.kieCredits != null && Date.now() - state.kieAt < 30000) return state.kieCredits;
  try {
    state.kieCredits = await kie.getCredits();
    state.kieError = null;
  } catch (err) {
    state.kieError = err.message;
  }
  state.kieAt = Date.now();
  return state.kieCredits;
}

export function kieWalletSummary() {
  if (!kie.enabled()) return null;
  const credits = state.kieCredits;
  if (credits == null) return state.kieError ? { error: state.kieError } : null;
  return {
    credits: Math.round(credits * 100) / 100,
    usd: Math.round(credits * USD_PER_CREDIT * 100) / 100,
    uzs: Math.round(credits * kieRate()),
    low: credits < moneySettings().lowBalanceKie,
    stale: Boolean(state.kieError),
  };
}

/** Every provider's balance, for the header: each has its own. */
export async function wallets() {
  await Promise.all([getWallet(), getKieWallet(), getBrioiWallet()]);
  return { '888': config.apiKey ? walletSummary() : null, kie: kieWalletSummary(), brioi: brioiWalletSummary() };
}

// ---------------------------------------------------------------- Brioi money

/** Weighted average UZS per CNY over the recorded Brioi top-ups, or null. */
export function brioiFundingRate() {
  const row = db.prepare('SELECT SUM(uzs) AS uzs, SUM(cny) AS cny FROM brioi_funding WHERE cny > 0 AND uzs > 0').get();
  return row?.cny > 0 ? row.uzs / row.cny : null;
}

/** UZS per 1 Brioi yuan: own Brioi top-ups, else the 888API yuan rate. */
export function brioiRate() {
  return brioiFundingRate() || currentRate();
}

export function brioiRateInfo() {
  const f = brioiFundingRate();
  return { rate: brioiRate(), source: f ? 'funding' : 'yuan', fundingRate: f };
}

/** Brioi balance (CNY), cached for 30 s. */
export async function getBrioiWallet(force = false) {
  if (!brioi.enabled()) return null;
  if (!force && state.brioiWallet && Date.now() - state.brioiAt < 30000) return state.brioiWallet;
  try {
    state.brioiWallet = await brioi.getBalance();
    state.brioiError = null;
    recordSnapshot(state.brioiWallet.cny, 'brioi_wallet_snapshots');
  } catch (err) {
    state.brioiError = err.message;
  }
  state.brioiAt = Date.now();
  return state.brioiWallet;
}

export function brioiWalletSummary() {
  if (!brioi.enabled()) return null;
  const w = state.brioiWallet;
  if (!w) return state.brioiError ? { error: state.brioiError } : null;
  const cny = Math.round(w.cny * 100) / 100;
  return { cny, uzs: Math.round(cny * brioiRate()), low: cny < moneySettings().lowBalanceBrioi, stale: Boolean(state.brioiError) };
}

/** Provider keys changed: forget cached balances. */
export function resetWallets() {
  Object.assign(state, { wallet: null, walletAt: 0, walletError: null, kieCredits: null, kieAt: 0, kieError: null, brioiWallet: null, brioiAt: 0, brioiError: null, statusAt: 0 });
}

export async function refreshBrioiPricing(force = false) {
  if (!force && state.brioiPricing && Date.now() - state.brioiPricingAt < PRICING_TTL) return state.brioiPricing;
  if (!brioi.enabled() && state.brioiPricing) return state.brioiPricing;
  try {
    const [data] = await Promise.all([brioi.getPricing(), brioi.quotaPerUnit().catch(() => {})]);
    if (Array.isArray(data?.data)) {
      state.brioiPricing = data;
      state.brioiPricingAt = Date.now();
      fs.writeFileSync(BRIOI_CACHE_FILE, JSON.stringify(data));
      refreshBrioiAuto(data.data, force);
    }
  } catch (err) {
    console.warn('[pricing] Brioi refresh failed:', err.message);
    state.brioiPricingAt = Date.now() - PRICING_TTL + 60000;
  }
  return state.brioiPricing;
}

const brioiRaw = (remote) => state.brioiPricing?.data?.find((r) => r.model_name === remote) || null;

/**
 * Brioi's price multiplier for a model: the key's group ratio. An 'auto' key uses the
 * first group of the site's auto list that offers the model.
 */
function brioiGroupRatio(raw) {
  const p = state.brioiPricing || {};
  const groups = Array.isArray(raw?.enable_groups) ? raw.enable_groups : [];
  let g = config.brioiGroup;
  if (g === 'auto' || !groups.includes(g)) g = (p.auto_groups || []).find((x) => groups.includes(x)) || (groups.includes('default') ? 'default' : groups[0]);
  return Number(p.group_ratio?.[g] ?? 1) || 1;
}

/**
 * Estimated Brioi cost of a video in CNY (the usage log has the real one). Today's price list comes first;
 * the catalog's own numbers serve when the list does not say how the price grows with the resolution.
 */
export function brioiCost(model, seconds, res, { withVideo = false, refSeconds = 0 } = {}) {
  res = res || model.resolutions[0];
  const raw = brioiRaw(model.remote);
  const rates = brioiRates(raw);
  const known = rates?.byRes?.[res]
    // A resolution the list does not price: the catalog's ratio, else the dearest one listed — never less than is charged.
    ?? (rates?.byRes ? model.resRatio?.[res] ?? Math.max(...Object.values(rates.byRes)) : model.perSecTable ? null : model.resRatio?.[res] ?? 1);
  // Reference videos: some models bill their seconds on top, some multiply the price.
  const billed = model.flat ? 1 : seconds + (rates?.refSecond || (model.refVideoBilling ? 1 : 0)) * Math.max(0, Number(refSeconds) || 0);
  if (!raw || known == null) return model.perSecTable ? (model.perSecTable[res] ?? model.perSecTable[model.resolutions[0]]) * billed : 0;
  // model_price is in dollars (Brioi's usd_exchange_rate turns it into yuan).
  const base = Number(raw.model_price || 0) * brioi.yuanPerPriceUnit() * brioiGroupRatio(raw);
  if (model.flat) return base;
  return base * known * (withVideo ? rates.video : 1) * (rates.perSecond ? billed : 1);
}

/** How reference videos change the price of a Brioi model, for the catalog. */
function brioiVideoTerms(b, raw) {
  const rates = brioiRates(raw);
  if (!b.maxVideos || b.flat || !rates || b.refVideoBilling === null) return {};
  const total = b.refRules?.video?.totalSeconds || b.refVideoBilling?.reserveSeconds || 30;
  return {
    refVideoBilling: rates.refSecond ? { reserveSeconds: total, ...(rates.refSecond < 1 ? { share: Math.round(rates.refSecond * 100) / 100 } : {}) } : b.refVideoBilling,
    videoRatio: rates.video > 1 ? rates.video : undefined,
  };
}

/**
 * Price tiers of a Brioi picture from its billing expression:
 * param("image_size") == "4K" ? tier("4K", fixed(0.38)) : … tier("1K（默认）", fixed(0.22)) → { '4K': 0.38, …, '1K': 0.22 }.
 */
export function brioiTiers(raw) {
  const expr = String(raw?.billing_expr || '');
  const out = {};
  for (const m of expr.matchAll(/==\s*"(\d+(?:\.\d+)?K)"\s*\)\s*\?\s*tier\("[^"]*",\s*fixed\(([\d.]+)\)\)/gi)) out[m[1].toUpperCase()] ??= Number(m[2]);
  const def = /tier\("(\d+(?:\.\d+)?K)[^"]*",\s*fixed\(([\d.]+)\)\)\)*\s*$/i.exec(expr);
  if (def) out[def[1].toUpperCase()] ??= Number(def[2]);
  return out;
}

/**
 * Seedream on Brioi: a dear tier (the biggest 2K sizes), a cheap one (all other sizes) and, since December,
 * a fixed step for each reference picture ("1K·1图", "2K·3图"... up to 10). Read from the price list;
 * null when its expression has another shape.
 */
export function seedreamTiers(raw) {
  const tiers = [...String(raw?.billing_expr || '').matchAll(/tier\("([^"]*)",\s*fixed\(([\d.]+)\)\)/g)].map((m) => [m[1], Number(m[2])]);
  const plain = (re) => tiers.find(([label]) => re.test(label) && !/图/.test(label))?.[1];
  const dear = plain(/2K|高像素/i);
  const cheap = plain(/1K|低像素/i);
  if (!(dear > 0) || !(cheap > 0)) return null;
  const oneRef = tiers.find(([label]) => /^(1K|低像素)[^图]*1图$/i.test(label))?.[1];
  return { dear, cheap, perRef: oneRef > cheap ? Math.round((oneRef - cheap) * 1000) / 1000 : 0 };
}

/** Brioi picture price in CNY: the tier from the price list, else the catalog's own table. */
function brioiImageCost(model, res, ratio = null, refs = 0) {
  const raw = brioiRaw(model.remote);
  const r = res || model.resolutions[0];
  const tiers = brioiTiers(raw);
  const size = ratio && model.sizes[ratio]?.[r];
  let base;
  const sd = model.cnyBySize && seedreamTiers(raw);
  const byUnit = brioiImageTiers(raw)?.[r];
  if (byUnit) {
    base = byUnit.image + byUnit.ref * refs;
  } else if (sd) {
    const dear = size ? model.isDearSize(size) : r === '2K';
    base = (dear ? sd.dear : sd.cheap) + sd.perRef * Math.min(10, refs);
  } else {
    base = model.cnyBySize && size ? model.cnyBySize(size) : tiers[r] ?? model.cny[r] ?? model.cny[model.resolutions[0]];
  }
  // Group ratios assume dollars since 2026-12 (default 0.15 = 1 / 6.67): usd_exchange_rate brings yuan back.
  return base * (raw ? brioiGroupRatio(raw) * brioi.yuanPerPriceUnit() : 1);
}

// ---------------------------------------------------------------- catalog

/** 888API account balance (CNY), cached for 30 s. */
export async function getWallet(force = false) {
  if (!config.apiKey) return null;
  if (!force && state.wallet && Date.now() - state.walletAt < 30000) return state.wallet;
  try {
    const res = await api.getWalletBalance();
    state.wallet = res?.data || null;
    state.walletError = null;
    recordSnapshot(Number(state.wallet?.available_balance ?? state.wallet?.wallet_balance));
  } catch (err) {
    state.walletError = err.message;
  }
  state.walletAt = Date.now();
  return state.wallet;
}

/** Keep the first and last wallet reading of each local day (start-of-period balances). */
function recordSnapshot(cny, table = 'wallet_snapshots') {
  if (!Number.isFinite(cny)) return;
  const t = Math.floor(Date.now() / 1000);
  const day = new Date((t + config.tzOffsetHours * 3600) * 1000).toISOString().slice(0, 10);
  db.prepare(
    `INSERT INTO ${table}(day, first_at, first_cny, last_at, last_cny) VALUES(?, ?, ?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET last_at = excluded.last_at, last_cny = excluded.last_cny`,
  ).run(day, t, cny, t, cny);
}

export function walletSummary() {
  const w = state.wallet;
  if (!w) return state.walletError ? { error: state.walletError } : null;
  const cny = Number(w.available_balance ?? w.wallet_balance ?? 0);
  const rate = currentRate();
  return { cny, uzs: Math.round(cny * rate), low: cny < moneySettings().lowBalanceCny, checkedAt: w.checked_at || null, stale: Boolean(state.walletError) };
}

export async function refreshPricing(force = false) {
  if (brioi.enabled()) refreshBrioiPricing(force).catch(() => {});
  if (!force && state.pricing && Date.now() - state.pricingAt < PRICING_TTL) return state.pricing;
  try {
    const data = await api.getPricing();
    if (Array.isArray(data?.data)) {
      state.pricing = data;
      state.pricingAt = Date.now();
      fs.writeFileSync(CACHE_FILE, JSON.stringify(data));
    }
  } catch (err) {
    console.warn('[pricing] refresh failed:', err.message);
    state.pricingAt = Date.now() - PRICING_TTL + 60000; // retry in a minute
  }
  return state.pricing;
}

const noticeListeners = [];
/** Called with the notices page HTML each time it is fetched (src/notices.js stores and translates it). */
export const onNotice = (fn) => noticeListeners.push(fn);

/** 888API publishes a list of stable models (24 h success rate) in its notices; picked up every 30 min. */
export async function refreshRecommendations(force = false) {
  if (!force && Date.now() - state.noticeAt < NOTICE_TTL) return state.recommended;
  state.noticeAt = Date.now();
  try {
    const data = await api.getNotice();
    for (const fn of noticeListeners) Promise.resolve().then(() => fn(data?.data)).catch((err) => console.warn('[notice] listener failed:', err.message));
    const news = parseNotices(data?.data);
    if (news.length) state.held = heldModels(news);
    const r = rules.parseRecommendations(data?.data);
    if (r) state.recommended = { names: new Set(r.names), picks: new Map(r.picks.map((p) => [p.name, p])), publishedAt: r.publishedAt };
  } catch (err) {
    console.warn('[notice] failed:', err.message);
  }
  return state.recommended;
}

export const isRecommended = (id) => Boolean(state.recommended?.names.has(id));
/** 888API's pick for the model: {tag: steady | recent | value | '', rate, hours, time}, or null. */
export function pickInfo(id) {
  const p = state.recommended?.picks?.get(id);
  return p ? { tag: p.tag, rate: p.rate, hours: p.hours, time: p.time } : null;
}
export const recommendationsInfo = () => (state.recommended ? { count: state.recommended.names.size, publishedAt: state.recommended.publishedAt } : null);

export async function refreshStatus(force = false) {
  refreshRecommendations(force).catch(() => {});
  if (!config.apiKey) return state.status;
  if (!force && Date.now() - state.statusAt < STATUS_TTL) return state.status;
  state.statusAt = Date.now();
  try {
    const data = await api.getModelStatus();
    const map = new Map();
    for (const m of data?.data?.models || []) map.set(m.model_name, m);
    if (map.size) state.status = map;
  } catch (err) {
    console.warn('[status] model-status failed:', err.message);
  }
  return state.status;
}

/** True when the model is billed per generated second rather than per video. */
export function isPerSecond(raw) {
  // 888api docs: quota_type alone is not reliable. specs.billing says it outright when present;
  // otherwise the billing expression and the description ("元/秒") tell.
  const billing = raw.specs?.billing;
  if (billing === 'per_second') return true;
  if (billing === 'per_call') return false;
  if (raw.quota_type === 2) return true;
  if (/u\("seconds"\)/.test(raw.billing_expr || '')) return true;
  return /元\s*\/\s*秒/.test(raw.description || '');
}

// When 888API lists no vendor for a model, its name usually says the series.
const SERIES = [[/happy-?wan/i, 'HappyWan'], [/muse/i, 'Muse'], [/kling/i, 'Kling'], [/minimax|hailuo/i, 'MiniMax'], [/magi/i, 'Magi'],
  [/pixverse/i, 'PixVerse'], [/vidu/i, 'Vidu'], [/veo/i, 'Veo'], [/seedance/i, 'Seedance'], [/(^|[^a-z])wan/i, 'Wan']];

function vendorName(pricing, id, modelName = '') {
  return pricing?.vendors?.find((v) => v.id === id)?.name || SERIES.find(([re]) => re.test(modelName))?.[1] || 'Другие';
}

const RES_ORDER = { '360P': 0.5, '480P': 1, '540P': 1.5, '720P': 2, '768P': 3, '1080P': 4, '1440P': 4.5, '2K': 5, '4K': 6 };

// A resolution inside an 888API model name: seedance2.5-720p-jm, HappyWan-1080p, ME-MiniMax-H3-2K, sd-2.5-f2-480.
const RES_IN_NAME = /(?<![0-9a-z])(480p?|720p?|768p|1080p?|2k|4k)(?![0-9a-z])/i;

/** The model's name with its resolution taken out, or null when the name has none. */
export function familyKey(id) {
  if (!RES_IN_NAME.test(id)) return null;
  return id.replace(RES_IN_NAME, '#').toLowerCase();
}

/**
 * 888API sells one model per resolution (C3-seedance2.0-480p / -720p / -1080p). Models that differ only
 * by the resolution in the name get `variants` (lowest first) and a common `familyName`, so the studio
 * can show them as one model with a choice of resolution.
 */
function linkResolutionVariants(models) {
  const groups = new Map();
  for (const m of models) {
    if (m.provider !== '888' || m.resolutions.length !== 1) continue;
    const key = familyKey(m.id);
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const list of groups.values()) {
    const byRes = new Map();
    for (const m of list) if (!byRes.has(m.resolutions[0])) byRes.set(m.resolutions[0], m);
    if (byRes.size < 2) continue;
    const variants = [...byRes.values()]
      .sort((a, b) => (RES_ORDER[a.resolutions[0]] || 9) - (RES_ORDER[b.resolutions[0]] || 9))
      .map((m) => ({ id: m.id, resolution: m.resolutions[0] }));
    const familyName = list[0].id.replace(RES_IN_NAME, '').replace(/--+/g, '-').replace(/^-|-$/g, '');
    for (const m of list) Object.assign(m, { variants, familyName });
  }
}

/** Normalised list of video models available to our API group. */
/**
 * The model's specs. A few 888API video models come without them (kk-muse-10s…): their description
 * says it in words ("720P，时长固定 10 秒；最多 4 张参考图…支持 16:9 / 9:16"), so read it from there.
 */
export function specsOf(raw) {
  if (raw.specs) return raw.specs;
  const tags = String(raw.tags || '').toLowerCase().split(/[,，\s]+/);
  if (!tags.includes('video') || !(raw.supported_endpoint_types || []).includes('video-create')) return {};
  const d = String(raw.description || '');
  const fixed = /时长固定\s*(\d+)\s*秒/.exec(d);
  const range = /(\d+)\s*[–~-]\s*(\d+)\s*秒/.exec(d);
  const durations = fixed
    ? [Number(fixed[1])]
    : range && Number(range[2]) >= Number(range[1])
      ? Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, i) => Number(range[1]) + i)
      : [];
  const resolutions = [...new Set((d.match(/\b(?:360|480|720|768|1080)p\b|\b[24]k\b/gi) || []).map((r) => r.toUpperCase()))];
  const ratios = [...new Set(d.match(/\b(?:16:9|9:16|1:1|4:3|3:4|21:9|3:2|2:3)\b/g) || [])];
  const images = Number(/最多\s*(\d+)\s*张(?:参考)?图/.exec(d)?.[1] || 0);
  return {
    type: 'video',
    durations,
    resolutions,
    ...(ratios.length ? { ratios } : {}),
    max_images: images,
    generation_modes: images ? ['text_to_video', 'image_to_video', 'multi_image'] : ['text_to_video'],
  };
}

export function videoModels({ includeHidden = false } = {}) {
  const pricing = state.pricing;
  if (!pricing?.data) return [];
  const s = moneySettings();
  const out = [];
  for (const raw of pricing.data) {
    const specs = specsOf(raw);
    if (specs.type !== 'video') continue;
    if (Array.isArray(raw.enable_groups) && !raw.enable_groups.includes(config.apiGroup)) continue;
    if (!(raw.model_price > 0)) continue;
    const st = state.status.get(raw.model_name);
    if (st && st.on_sale === false) continue;
    if (OFF_SALE.test(raw.description || '')) continue;
    if (NOT_GENERATOR.test(`${raw.model_name} ${raw.description || ''}`)) continue;
    const hidden = s.hiddenModels.includes(raw.model_name);
    if (hidden && !includeHidden) continue;

    const durations = (specs.durations || []).map(Number).filter((n) => n > 0).sort((a, b) => a - b);
    if (!durations.length) continue;
    // Lowest first (888api lists them in any order, '720p' / '1080P' / '4k').
    const resolutions = [...new Set((specs.resolutions || []).map((r) => String(r).toUpperCase()))]
      .sort((a, b) => (RES_ORDER[a] || 9) - (RES_ORDER[b] || 9));
    // Some models cost more at a higher resolution: specs.prices_by_resolution (¥ per second or per video).
    const byRes = specs.prices_by_resolution && typeof specs.prices_by_resolution === 'object'
      ? Object.fromEntries(Object.entries(specs.prices_by_resolution).map(([r, v]) => [String(r).toUpperCase(), Number(v)]).filter(([, v]) => v > 0))
      : null;
    const desc = raw.description || '';
    const byVideo = specs.prices_with_reference_video && typeof specs.prices_with_reference_video === 'object'
      ? Object.fromEntries(Object.entries(specs.prices_with_reference_video).map(([r, v]) => [String(r).toUpperCase(), Number(v)]).filter(([, v]) => v > 0))
      : null;
    out.push({
      id: raw.model_name,
      // Models without specs sit under the vendor «Other»: their own name says the family (kk-muse → Muse).
      family: !raw.specs && /muse/i.test(raw.model_name) ? 'Muse' : vendorName(pricing, raw.vendor_id, raw.model_name),
      // 888api descriptions are Chinese; users see the admin's own text (if any) plus feature tags.
      description: s.modelDescriptions[raw.model_name] || '',
      sourceDescription: desc,
      // Realistic people / faces allowed, and native sound in the output video.
      faces: specs.face_support !== 'unsupported' && !/不支持真人/.test(specs.face_note || '') &&
        (specs.face_support === 'native' || specs.face_note === '支持' || /原生人脸|真人写实|不卡脸|支持真人|内置过人脸/.test(desc)) && !/不支持人脸/.test(desc),
      sound: specs.native_audio === true || /原生音频/.test(desc),
      perSecond: isPerSecond(raw),
      priceCny: raw.model_price,
      cnyByRes: byRes && Object.keys(byRes).length ? byRes : null,
      cnyWithVideo: byVideo && Object.keys(byVideo).length ? byVideo : null,
      durations,
      ratios: specs.ratios?.length ? specs.ratios : ['16:9', '9:16', '1:1'],
      resolutions,
      resRank: Math.max(0, ...resolutions.map((r) => RES_ORDER[r] || 0)),
      modes: specs.generation_modes || ['text_to_video'],
      // Newer specs give the limit only in image_reference.max_count.
      maxImages: Number(specs.max_images ?? specs.image_reference?.max_count ?? 0) || 0,
      maxVideos: Number(specs.video_reference?.max_count || 0),
      maxAudios: Number(specs.audio_reference?.max_count || 0),
      refRules: rules.referenceRules(specs),
      audioNeedsImage: rules.referenceRules(specs).audioNeedsImage,
      firstLast: rules.firstLastFrames(specs),
      promptMax: rules.promptLimit(specs),
      ...rules.defaults(specs, { durations, ratios: specs.ratios?.length ? specs.ratios : ['16:9', '9:16', '1:1'] }),
      hints: rules.noteHints(specs, desc),
      // Reference videos add their own seconds to the bill (null when they do not).
      refVideoBilling: rules.refVideoBilling(specs, desc),
      recommended: isRecommended(raw.model_name),
      pick: pickInfo(raw.model_name),
      textToVideo: (specs.generation_modes || ['text_to_video']).includes('text_to_video'),
      featured: s.featuredModels.includes(raw.model_name),
      hidden,
      stats: st
        ? { status: st.status, successRate: st.success_rate, avgDurationMs: st.avg_duration_ms }
        : null,
      provider: '888',
      // 888API's own tags («video,pixverse,720p»): new models are grouped by them (channels.tagLineOf).
      tags: String(raw.tags || ''),
    });
  }
  linkResolutionVariants(out);
  linkLines(out);
  if (kie.enabled()) {
    for (const k of kieVideoModels()) {
      const hidden = s.hiddenModels.includes(k.id);
      if (hidden && !includeHidden) continue;
      out.push({
        ...k,
        description: s.modelDescriptions[k.id] || k.description,
        resRank: Math.max(0, ...k.resolutions.map((r) => RES_ORDER[r] || 0)),
        audioNeedsImage: Boolean(k.refRules?.audioNeedsImage),
        firstSeen: kieFirstSeen(k.id) || undefined,
        featured: s.featuredModels.includes(k.id),
        hidden,
        stats: null,
        provider: 'kie',
      });
    }
  }
  if (brioi.enabled() && state.brioiPricing?.data) {
    for (const b of [...BRIOI_VIDEO_MODELS, ...brioiAutoModels(state.brioiPricing.data).video]) {
      const raw = brioiRaw(b.remote);
      // Not on Brioi's list any more, or not for our group: leave it out.
      if (!raw && !b.perSecTable) continue;
      if (OFF_SALE.test(raw?.description || '')) continue;
      const hidden = s.hiddenModels.includes(b.id);
      if (hidden && !includeHidden) continue;
      out.push({
        ...b,
        ...brioiVideoTerms(b, raw),
        description: s.modelDescriptions[b.id] || b.description,
        resRank: Math.max(0, ...b.resolutions.map((r) => RES_ORDER[r] || 0)),
        audioNeedsImage: Boolean(b.refRules?.audioNeedsImage),
        featured: s.featuredModels.includes(b.id),
        hidden,
        stats: null,
        provider: 'brioi',
      });
    }
  }
  return out;
}

export function findModel(id) {
  return videoModels().find((m) => m.id === id) || null;
}

/** Cost in CNY that 888API or Brioi will charge us (0 for kie.ai models: they are priced in credits). */
export function costCny(model, seconds, resolution = null, { withVideo = false, refSeconds = 0 } = {}) {
  if (model.provider === 'kie') return 0;
  if (model.provider === 'brioi') {
    // PixVerse V7 bills the reference videos' seconds on top of the result.
    return brioiCost(model, seconds, resolution, { withVideo, refSeconds });
  }
  const res = String(resolution || model.resolutions[0] || '').toUpperCase();
  // Some 888API models cost more once a reference video is attached (specs.prices_with_reference_video).
  const unit = (withVideo && model.cnyWithVideo?.[res]) || (resolution && model.cnyByRes?.[res]) || model.priceCny;
  // Others bill the reference videos' seconds on top of the result (HappyWan-480p…).
  const billed = model.perSecond && model.refVideoBilling ? seconds + Math.max(0, Number(refSeconds) || 0) : seconds;
  return model.perSecond ? unit * billed : unit;
}

/** kie.ai estimate in credits (the price depends on the resolution too). */
export function costCredits(model, seconds, resolution) {
  if (model.provider !== 'kie') return 0;
  return Math.round(model.credits(resolution || model.resolutions[0], seconds) * 100) / 100;
}

/** UZS per unit of the model's own currency: CNY for 888API and Brioi, credits for kie.ai. */
export function rateFor(model) {
  if (model.provider === 'kie') return kieRate();
  if (model.provider === 'brioi') return brioiRate();
  return currentRate();
}

/** Price shown to and charged from the user, in whole UZS. */
export function priceUzs(model, seconds, rate = rateFor(model), resolution = null, opts = {}) {
  const s = moneySettings();
  const base = model.provider === 'kie' ? costCredits(model, seconds, resolution) : costCny(model, seconds, resolution, opts);
  const raw = base * rate * (1 + s.markupPercent / 100);
  return Math.ceil(raw / s.roundTo) * s.roundTo;
}

/** Catalog for the frontend: every model with its UZS price for each allowed duration. */
// Models 888API recently refused for lack of a working channel: model id → {at, message}.
const DOWN_FOR = 30 * 60 * 1000;
const downModels = new Map();

export function markModelDown(id, message) {
  downModels.set(id, { at: Date.now(), message: String(message || '').slice(0, 300) });
}
export function markModelUp(id) {
  downModels.delete(id);
}
/** {since, message} while 888API's refusal is recent, else null. */
export function modelDown(id) {
  const d = downModels.get(id);
  if (!d) return null;
  if (Date.now() - d.at > DOWN_FOR) {
    downModels.delete(id);
    return null;
  }
  return { since: Math.floor(d.at / 1000), message: d.message };
}

// ---------------------------------------------------------------- model rating
//
// How likely a model is to deliver a video right now, 0–100: 888API's success rate
// over 24 hours blended with the videos made here over 30 days (a task that ran and
// ended, or a "no channel" refusal). A model 888API reports as failing, or that just
// refused for lack of a channel, is put at the bottom.

let ownCache = { at: 0, map: new Map() };
/** A video ended: recount on the next catalog read. */
export function invalidateRatings() {
  ownCache.at = 0;
}
function ownStats() {
  if (Date.now() - ownCache.at < 60000) return ownCache.map;
  const rows = db
    .prepare(
      `SELECT model,
              SUM(status = 'completed') AS ok,
              SUM(status = 'failed' AND (task_id IS NOT NULL OR error LIKE 'Модель сейчас недоступна%')) AS failed
         FROM jobs WHERE kind = 'video' AND created_at > ? GROUP BY model`,
    )
    .all(Math.floor(Date.now() / 1000) - 30 * 86400);
  ownCache = { at: Date.now(), map: new Map(rows.map((r) => [r.model, { ok: Number(r.ok) || 0, failed: Number(r.failed) || 0 }])) };
  return ownCache.map;
}

/** When 888API asked to hold off this model, or null; a good success rate since then says it works again. */
function heldSince(m) {
  const at = (m.provider || '888') === '888' && state.held?.get(String(m.id).toLowerCase());
  if (!at) return null;
  return m.stats?.successRate >= 80 && m.stats.status !== 'unknown' ? null : at;
}
const HELD_SCORE = 40; // below what «auto» takes, above a model that is down

export function modelRating(m, down = modelDown(m.id)) {
  const own = ownStats().get(m.id) || { ok: 0, failed: 0 };
  const st = m.stats;
  const rate888 = st && st.successRate != null && st.status !== 'unknown' ? Number(st.successRate) : null;
  const wApi = rate888 != null ? 10 : 0;
  const ownRuns = own.ok + own.failed;
  const wOwn = Math.min(20, ownRuns);
  let score = wApi + wOwn ? (rate888 * wApi + (ownRuns ? (own.ok / ownRuns) * 100 : 0) * wOwn) / (wApi + wOwn) : null;
  if (down || st?.status === 'unavailable') score = Math.min(score ?? 0, 5);
  const held = heldSince(m);
  if (held) score = Math.min(score ?? HELD_SCORE, HELD_SCORE);
  return { score: score == null ? null : Math.round(score), rate888, own, held, failing: Boolean(down || st?.status === 'unavailable') };
}

/** Prices and costs of a model that charges more once a reference video is attached. */
function videoTables(m, rate) {
  const table = (cell) => Object.fromEntries(m.resolutions.map((r) => [r, Object.fromEntries(m.durations.map((d) => [d, cell(d, r)]))]));
  return {
    pricesWithVideo: table((d, r) => priceUzs(m, d, rate, r, { withVideo: true })),
    costsWithVideo: table((d, r) => Math.round(costCny(m, d, r, { withVideo: true }) * 100) / 100),
  };
}

/** The models the owner uses: without those switched off in «Настройки → Модели» (all, if none would be left). */
function wanted(list, kind) {
  const off = moneySettings().hiddenGroups;
  if (!off.length) return list;
  const on = list.filter((m) => !off.includes(`${kind}:${m.group.key}`));
  return on.length ? on : list;
}

/** Every model as the owner knows it, for the switches: one entry whoever sells it. */
export function modelGroups() {
  const off = new Set(moneySettings().hiddenGroups);
  const out = new Map();
  const add = (kind, m, price) => {
    const id = `${kind}:${m.group.key}`;
    if (!out.has(id)) out.set(id, { id, kind, name: m.group.name, family: m.group.family, providers: [], count: 0, from: Infinity, on: !off.has(id) });
    const g = out.get(id);
    if (!g.providers.includes(m.provider)) g.providers.push(m.provider);
    g.count++;
    if (price > 0) g.from = Math.min(g.from, price);
  };
  for (const m of catalog(true)) {
    const r = m.resolutions.find((x) => (RES_ORDER[x] || 0) >= RES_ORDER['720P']) || m.resolutions[0];
    const d = m.durations.includes(5) ? 5 : m.durations[0];
    add('video', m, (m.pricesByRes?.[r] || m.prices)[d] / d);
  }
  for (const m of imageCatalog(true)) add('image', m, m.priceUzs);
  return [...out.values()].map((g) => ({ ...g, from: Number.isFinite(g.from) ? Math.ceil(g.from) : null }))
    .sort((a, b) => a.family.localeCompare(b.family) || a.name.localeCompare(b.name));
}

/** Names of the switched-off models, for videos made with them before. */
export function hiddenNames() {
  const off = moneySettings().hiddenGroups;
  if (!off.length) return {};
  return Object.fromEntries(videoModels().map((m) => [m.id, groupOf(m)]).filter(([, g]) => off.includes(`video:${g.key}`)).map(([id, g]) => [id, g.name]));
}

export const publicCatalog = () => catalog(false);
export const publicImageCatalog = () => imageCatalog(false);

function catalog(all) {
  const rate = currentRate();
  const rateKie = kieRate();
  const rateBrioi = brioiRate();
  const list = videoModels().map((m) => ({ ...m, group: groupOf(m) }));
  return (all ? list : wanted(list, 'video')).map((m) => {
    const down = modelDown(m.id);
    m = { ...m, rating: modelRating(m, down) };
    const prices = {};
    const costs = {};
    if (m.provider === 'kie') {
      // Price depends on the resolution: prices/costs are for the lowest one, byRes for each.
      const pricesByRes = {};
      const costsByRes = {};
      for (const r of m.resolutions) {
        pricesByRes[r] = {};
        costsByRes[r] = {};
        for (const d of m.durations) {
          pricesByRes[r][d] = priceUzs(m, d, rateKie, r);
          costsByRes[r][d] = costCredits(m, d, r);
        }
      }
      const low = m.resolutions[0];
      const out = { ...m, credits: undefined, build: undefined, kieModel: undefined, kieModelFor: undefined, tagStyle: undefined, prices: pricesByRes[low], pricesByRes, down };
      // The owner sees the real cost in credits; resold catalogs keep it private.
      if (config.personalMode) return { ...out, costs: costsByRes[low], costsByRes, costUnit: 'credits' };
      return out;
    }
    if (m.provider === 'brioi') {
      // Price depends on the resolution, like kie.ai's, but in yuan.
      const pricesByRes = {};
      const costsByRes = {};
      for (const r of m.resolutions) {
        pricesByRes[r] = {};
        costsByRes[r] = {};
        for (const d of m.durations) {
          pricesByRes[r][d] = priceUzs(m, d, rateBrioi, r);
          costsByRes[r][d] = Math.round(brioiCost(m, d, r) * 100) / 100;
        }
      }
      const { pricesWithVideo, costsWithVideo } = m.videoRatio ? videoTables(m, rateBrioi) : {};
      const low = m.resolutions[0];
      const out = { ...m, build: undefined, remote: undefined, perSecTable: undefined, resRatio: undefined, tagStyle: undefined, prices: pricesByRes[low], pricesByRes, pricesWithVideo, down };
      if (config.personalMode) return { ...out, costs: costsByRes[low], costsByRes, costsWithVideo, costUnit: 'cny' };
      return out;
    }
    if (m.cnyByRes) {
      // 888api model priced per resolution: tables per resolution, like kie.ai and Brioi.
      const pricesByRes = {};
      const costsByRes = {};
      for (const r of m.resolutions) {
        pricesByRes[r] = {};
        costsByRes[r] = {};
        for (const d of m.durations) {
          pricesByRes[r][d] = priceUzs(m, d, rate, r);
          costsByRes[r][d] = Math.round(costCny(m, d, r) * 100) / 100;
        }
      }
      // With a reference video attached, when the model charges more for it.
      const { pricesWithVideo, costsWithVideo } = m.cnyWithVideo ? videoTables(m, rate) : {};
      const low = m.resolutions[0];
      const out = { ...m, cnyByRes: undefined, cnyWithVideo: undefined, sourceDescription: undefined, prices: pricesByRes[low], pricesByRes, pricesWithVideo, down };
      if (config.personalMode) return { ...out, costs: costsByRes[low], costsByRes, costsWithVideo, costUnit: 'cny' };
      return { ...out, priceCny: undefined };
    }
    for (const d of m.durations) {
      prices[d] = priceUzs(m, d, rate);
      costs[d] = Math.round(costCny(m, d) * 100) / 100;
    }
    // The owner sees the real CNY cost; resold catalogs keep wholesale prices private.
    if (config.personalMode) return { ...m, sourceDescription: undefined, prices, costs, down };
    return { ...m, priceCny: undefined, sourceDescription: undefined, prices, down };
  });
}

// ---------------------------------------------------------------- images & text

const IMG_RES_ORDER = { auto: 0, '1K': 1, '1.5K': 1.5, '2K': 2, '3K': 2.5, '4K': 3, '8K': 4 };
// seedream-5.5-pixel: a «large» picture is 2K in a squarish ratio; everything else is «small» (888api docs).
const WIDE = ['16:9', '9:16', '21:9', '9:21'];

function sellable(raw, s) {
  if (Array.isArray(raw.enable_groups) && !raw.enable_groups.includes(config.apiGroup)) return false;
  const st = state.status.get(raw.model_name);
  if (st && st.on_sale === false) return false;
  if (OFF_SALE.test(raw.description || '')) return false;
  return !s.hiddenModels.includes(raw.model_name);
}

/** Image models of our group: ratio × resolution → exact size, reference limit, price per picture. */
export function imageModels() {
  const pricing = state.pricing;
  if (!pricing?.data) return [];
  const s = moneySettings();
  const out = [];
  for (const raw of pricing.data) {
    const specs = raw.specs || {};
    if (specs.type !== 'image' || !(raw.model_price > 0) || !sellable(raw, s)) continue;
    let sizes = specs.sizes && typeof specs.sizes === 'object' ? specs.sizes : null;
    // Newer models (Seedream 5.x, Image 2.x, Midjourney) have no size table: `size` is the ratio itself
    // and `resolution` the tier; Midjourney has no tiers at all (quality is automatic).
    const ratioSize = !sizes && Array.isArray(specs.ratios) && specs.ratios.length > 0;
    if (ratioSize) {
      const tiers = Array.isArray(specs.resolutions) && specs.resolutions.length ? specs.resolutions.map(String) : ['auto'];
      sizes = Object.fromEntries(specs.ratios.map((r) => [r, Object.fromEntries(tiers.map((t) => [t, r]))]));
    }
    if (!sizes) continue;
    const ratios = (specs.ratios || Object.keys(sizes)).filter((r) => sizes[r] && Object.keys(sizes[r]).length);
    if (!ratios.length) continue;
    const resolutions = [...new Set(ratios.flatMap((r) => Object.keys(sizes[r])))].sort((a, b) => (IMG_RES_ORDER[a] ?? 9) - (IMG_RES_ORDER[b] ?? 9));
    const prices = specs.prices && typeof specs.prices === 'object' ? specs.prices : {};
    const cnyByRes = Object.fromEntries(resolutions.filter((r) => Number(prices[r]) > 0).map((r) => [r, Number(prices[r])]));
    out.push({
      id: raw.model_name,
      family: vendorName(pricing, raw.vendor_id, raw.model_name),
      description: s.modelDescriptions[raw.model_name] || (specs.output_layout === 'grid_2x2' ? 'Четыре варианта в одной картинке (сетка 2×2).' : ''),
      priceCny: raw.model_price,
      ratios,
      resolutions,
      sizes: Object.fromEntries(ratios.map((r) => [r, sizes[r]])),
      maxImages: Number(specs.max_images || specs.max_reference_images || specs.image_reference?.max_count || 0),
      // Largest reference picture, when 888API says (MF-NanoBanana: 20 MB, Midjourney 6 MB, Nano Banana 3.1: 30 MB).
      refMaxBytes: Number(specs.max_reference_bytes_each || specs.max_reference_image_bytes || specs.image_reference?.max_bytes_each || 0) || null,
      defaultResolution: specs.default_resolution ? String(specs.default_resolution) : null,
      promptMax: rules.promptLimit(specs),
      featured: s.featuredModels.includes(raw.model_name),
      // Gemini image models also take aspect_ratio / image_size fields (docs).
      geminiFields: /^gemini/i.test(raw.model_name),
      ratioSize,
      cnyByRes: Object.keys(cnyByRes).length ? cnyByRes : null,
      // seedream-5.5-pixel: ¥ for a small / large picture.
      pixelPrices: Number(prices.small) > 0 && Number(prices.large) > 0 ? { small: Number(prices.small), large: Number(prices.large) } : null,
      refPriceCny: Number(specs.reference_price) > 0 ? Number(specs.reference_price) : 0,
      grid: specs.output_layout === 'grid_2x2',
      transparent: specs.supports_transparent_background === true,
      recommended: isRecommended(raw.model_name),
      pick: pickInfo(raw.model_name),
      provider: '888',
    });
  }
  if (kie.enabled()) {
    for (const k of kieImageModels()) {
      if (s.hiddenModels.includes(k.id)) continue;
      out.push({ ...k, description: s.modelDescriptions[k.id] || k.description, featured: s.featuredModels.includes(k.id), provider: 'kie' });
    }
  }
  if (brioi.enabled() && state.brioiPricing?.data) {
    for (const b of [...BRIOI_IMAGE_MODELS, ...brioiAutoModels(state.brioiPricing.data).image]) {
      if (s.hiddenModels.includes(b.id) || !brioiRaw(b.remote)) continue;
      out.push({ ...b, description: s.modelDescriptions[b.id] || b.description, featured: s.featuredModels.includes(b.id), provider: 'brioi' });
    }
  }
  return out;
}

// ---------------------------------------------------------------- voice (SeedAudio)

// 888API sells voice as one model per mode, paid per call; the result is an audio file only.
export const VOICE_MODES = ['voice_translation', 'voice_video', 'voice_text'];

export function audioModels({ includeHidden = false, modes = VOICE_MODES } = {}) {
  const pricing = state.pricing;
  if (!pricing?.data) return [];
  const s = moneySettings();
  const out = [];
  for (const raw of pricing.data) {
    const specs = raw.specs || {};
    if (specs.type !== 'audio' || !modes.includes(specs.mode)) continue;
    if (Array.isArray(raw.enable_groups) && !raw.enable_groups.includes(config.apiGroup)) continue;
    if (!(raw.model_price > 0)) continue;
    const st = state.status.get(raw.model_name);
    if (st && st.on_sale === false) continue;
    if (OFF_SALE.test(raw.description || '')) continue;
    if (s.hiddenModels.includes(raw.model_name) && !includeHidden) continue;
    out.push({
      id: raw.model_name,
      mode: specs.mode,
      priceCny: Number(raw.model_price),
      maxVideos: Number(specs.max_videos || 0),
      maxAudios: Number(specs.max_audios || 0),
      promptMax: rules.promptLimit(specs),
      hints: rules.noteHints(specs, raw.description || ''),
      recommended: isRecommended(raw.model_name),
      pick: pickInfo(raw.model_name),
      stats: st ? { status: st.status, successRate: st.success_rate, avgDurationMs: st.avg_duration_ms } : null,
      provider: '888',
    });
  }
  return out.sort((a, b) => VOICE_MODES.indexOf(a.mode) - VOICE_MODES.indexOf(b.mode));
}

/**
 * Music for «Монтаж»: a track from a description, paid per track. `seconds`: the lengths a service takes.
 * Cheapest first.
 */
export function musicModels() {
  const s = moneySettings();
  const out = [];
  const credits = kie.enabled() ? kieMusicPrice() : null;
  if (credits && !s.hiddenModels.includes('kie/ace-music')) {
    out.push({ id: 'kie/ace-music', name: 'ACE Music', provider: 'kie', credits, seconds: [30, 360], promptMax: 4000 });
  }
  if (config.apiKey) for (const m of audioModels({ modes: ['music'] })) out.push({ ...m, name: 'SeedAudio', seconds: [10, 180] });
  return out.map((m) => ({ ...m, priceUzs: musicPriceUzs(m) })).sort((a, b) => a.priceUzs - b.priceUzs);
}
export const musicRate = (m) => (m.provider === 'kie' ? kieRate() : currentRate());
function musicPriceUzs(m) {
  const s = moneySettings();
  return Math.ceil(((m.credits ?? m.priceCny) * musicRate(m) * (1 + s.markupPercent / 100)) / s.roundTo) * s.roundTo;
}
export const publicMusicCatalog = () => musicModels().map(({ id, name, provider, seconds, promptMax, priceUzs, credits, priceCny }) => ({
  id, name, provider, seconds, promptMax, priceUzs, ...(config.personalMode ? { credits, priceCny } : {}),
}));

export function findAudioModel(id) {
  return audioModels().find((m) => m.id === id) || null;
}

/** Price of one voice call in UZS (with the markup and rounding of the videos). */
export function audioPriceUzs(model, rate = currentRate()) {
  const s = moneySettings();
  return Math.ceil((model.priceCny * rate * (1 + s.markupPercent / 100)) / s.roundTo) * s.roundTo;
}

export function publicAudioCatalog() {
  return audioModels().map((m) => ({
    ...m,
    priceUzs: audioPriceUzs(m),
    priceCny: config.personalMode ? m.priceCny : undefined,
  }));
}

export function findImageModel(id) {
  return imageModels().find((m) => m.id === id) || null;
}

/** Cost of one picture in the model's own currency: CNY (888API, Brioi) or credits (kie.ai). */
/**
 * Cost of one picture in the provider's money. `ratio` and `refs` matter only for 888api models priced
 * by picture size or per reference; without a ratio the dearer size is assumed.
 */
export function imageCost(model, resolution, { ratio = null, refs = 0 } = {}) {
  if (model.provider === 'kie') return Math.round((model.credits(resolution || model.resolutions[0]) + (model.refCredits || 0) * refs) * 100) / 100;
  if (model.provider === 'brioi') return brioiImageCost(model, resolution || model.resolutions[0], ratio, refs);
  const res = resolution || model.resolutions[0];
  let cny = model.cnyByRes?.[res] ?? model.priceCny;
  if (model.pixelPrices) cny = res === '2K' && !(ratio && WIDE.includes(ratio)) ? model.pixelPrices.large : model.pixelPrices.small;
  return cny + (model.refPriceCny || 0) * refs;
}

export function imagePriceUzs(model, rate = rateFor(model), resolution = null, opts = {}) {
  const s = moneySettings();
  const raw = imageCost(model, resolution, opts) * rate * (1 + s.markupPercent / 100);
  return Math.ceil(raw / s.roundTo) * s.roundTo;
}

function imageCatalog(all) {
  const rate = currentRate();
  const rateKie = kieRate();
  const rateBrioi = brioiRate();
  const list = imageModels().map((m) => ({ ...m, group: groupOf(m, 'image') }));
  return (all ? list : wanted(list, 'image')).map((m) => {
    if (m.provider === 'brioi') {
      const pricesByRes = Object.fromEntries(m.resolutions.map((r) => [r, imagePriceUzs(m, rateBrioi, r)]));
      const costsByRes = Object.fromEntries(m.resolutions.map((r) => [r, Math.round(imageCost(m, r) * 100) / 100]));
      return {
        ...m,
        cny: undefined,
        cnyBySize: undefined,
        build: undefined,
        remote: undefined,
        edit: undefined,
        priceUzs: pricesByRes[m.resolutions[0]],
        pricesByRes,
        costsByRes: config.personalMode ? costsByRes : undefined,
        costUnit: config.personalMode ? 'cny' : undefined,
      };
    }
    if (m.provider === 'kie') {
      const pricesByRes = Object.fromEntries(m.resolutions.map((r) => [r, imagePriceUzs(m, rateKie, r)]));
      const costsByRes = Object.fromEntries(m.resolutions.map((r) => [r, imageCost(m, r)]));
      return {
        ...m,
        credits: undefined,
        build: undefined,
        kieModel: undefined,
        priceUzs: pricesByRes[m.resolutions[0]],
        pricesByRes,
        costsByRes: config.personalMode ? costsByRes : undefined,
        costUnit: config.personalMode ? 'credits' : undefined,
      };
    }
    if (m.cnyByRes || m.pixelPrices) {
      const pricesByRes = Object.fromEntries(m.resolutions.map((r) => [r, imagePriceUzs(m, rate, r)]));
      const costsByRes = Object.fromEntries(m.resolutions.map((r) => [r, Math.round(imageCost(m, r) * 10000) / 10000]));
      return {
        ...m,
        priceUzs: pricesByRes[m.resolutions[0]],
        priceCny: config.personalMode ? costsByRes[m.resolutions[0]] : undefined,
        pricesByRes,
        costsByRes: config.personalMode ? costsByRes : undefined,
        costUnit: config.personalMode ? 'cny' : undefined,
      };
    }
    return { ...m, priceUzs: imagePriceUzs(m, rate), priceCny: config.personalMode ? m.priceCny : undefined };
  });
}

// Cheapest first: prompt help should cost a fraction of a sum.
const TEXT_PREFERENCE = ['gemini-4-hydrogen', 'gemini-4-carbon', 'gemini-4-neon'];

/** Chat models usable with our key for prompt help, with their token prices (CNY per 1M tokens), cheapest first. */
export function textModels() {
  const pricing = state.pricing;
  if (!pricing?.data) return [];
  const s = moneySettings();
  // new-api: model_ratio 1 = 2 CNY per 1M input tokens; output = input × completion_ratio.
  const groupRatio = Number(pricing.group_ratio?.[config.apiGroup] ?? 1) || 1;
  return pricing.data.filter(
    (raw) =>
      raw.specs?.type === 'language' &&
      (raw.supported_endpoint_types || ['openai']).includes('openai') &&
      Array.isArray(raw.enable_groups) && raw.enable_groups.includes(config.apiGroup) &&
      sellable(raw, s),
  ).map((raw) => {
    const input = Number(raw.model_ratio || 0) * 2 * groupRatio;
    return { id: raw.model_name, inputPerM: input, outputPerM: input * Number(raw.completion_ratio || 1) };
  }).sort((a, b) => a.outputPerM - b.outputPerM || a.id.localeCompare(b.id));
}

/** The chosen chat model, or (none chosen, or no longer sold) the cheap one we prefer. */
export function textModel(id = '') {
  const usable = textModels();
  return [id, ...TEXT_PREFERENCE].map((x) => usable.find((m) => m.id === x)).find(Boolean) || usable[0] || null;
}

export function textCostCny(model, usage) {
  const p = Number(usage?.prompt_tokens || 0);
  const c = Number(usage?.completion_tokens || 0);
  return (p * model.inputPerM + c * model.outputPerM) / 1e6;
}

export function catalogLoaded() {
  return Boolean(state.pricing?.data) || kie.enabled() || Boolean(brioi.enabled() && state.brioiPricing?.data);
}

/** What was picked up by itself: when the prices were read, how many models were added, which could not be. */
export function autoInfo() {
  const b = brioi.enabled() && state.brioiPricing?.data ? brioiAutoModels(state.brioiPricing.data) : null;
  return {
    kie: kie.enabled() ? kieAutoInfo() : null,
    brioi: b ? { pricesAt: state.brioiPricingAt || null, auto: b.video.length + b.image.length, skipped: b.skipped } : null,
  };
}
