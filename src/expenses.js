// Spending reports for personal mode: what generation cost, per provider
// (888API and Brioi in CNY, kie.ai in credits) and in UZS for all of them.
import { config } from './config.js';
import { db, now } from './db.js';
import {
  rateInfo, walletSummary, moneySettings, kieWalletSummary, kieRateInfo, brioiWalletSummary, brioiRateInfo,
  yunhuiWalletSummary, yunhuiRateInfo,
} from './pricing.js';
import * as kie from './kie.js';
import * as brioi from './brioi.js';
import * as yunhui from './yunhui.js';

const OFF = () => config.tzOffsetHours * 3600;

// A job costs money unless it was refunded (rejected or failed tasks are refunded by 888API).
const COUNTED = `refunded = 0 AND status != 'failed'`;

/** Unix time of the start of a local period (Tashkent time by default). */
export function periodStart(kind, at = now()) {
  const local = new Date((at + OFF()) * 1000);
  const dayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) / 1000 - OFF();
  switch (kind) {
    case 'today':
      return dayStart;
    case 'week':
      return dayStart - 6 * 86400; // last 7 days including today
    case 'month':
      return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) / 1000 - OFF();
    case '30d':
      return dayStart - 29 * 86400;
    default:
      return 0;
  }
}

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

/**
 * Spending of a period: UZS for everything, and each provider in its own money
 * (estimates): `cny` 888API, `credits` kie.ai, `brioi` Brioi yuan; `by` splits it per provider.
 */
export function spentSince(from, to = 2 ** 31) {
  const rows = db
    .prepare(`SELECT provider, COALESCE(SUM(cost_cny),0) AS cny, COALESCE(SUM(cost_uzs),0) AS uzs, COUNT(*) AS count,
                     COALESCE(SUM(COALESCE(money_credits, cost_credits)),0) AS credits
              FROM jobs WHERE ${COUNTED} AND created_at >= ? AND created_at < ? GROUP BY provider`)
    .all(from, to);
  const by = {};
  for (const p of ['888', 'kie', 'brioi', 'yunhui']) {
    const r = rows.find((x) => (x.provider || '888') === p);
    by[p] = { uzs: Math.round(r?.uzs || 0), count: r?.count || 0, amount: round2(p === 'kie' ? r?.credits : r?.cny) };
  }
  return {
    cny: by['888'].amount,
    credits: by.kie.amount,
    brioi: by.brioi.amount,
    yunhui: by.yunhui.amount,
    uzs: by['888'].uzs + by.kie.uzs + by.brioi.uzs + by.yunhui.uzs,
    count: by['888'].count + by.kie.count + by.brioi.count + by.yunhui.count,
    by,
  };
}

function localDay(ts) {
  return new Date((ts + OFF()) * 1000).toISOString().slice(0, 10);
}

export function kieFundingList() {
  return db.prepare('SELECT id, created_at, credits, usd, uzs, note FROM kie_funding ORDER BY created_at DESC, id DESC').all()
    .map((f) => ({ ...f, rate: f.credits > 0 ? Math.round((f.uzs / f.credits) * 100) / 100 : null }));
}

export function brioiFundingList() {
  return db.prepare('SELECT id, created_at, cny, uzs, note FROM brioi_funding ORDER BY created_at DESC, id DESC').all()
    .map((f) => ({ ...f, rate: f.cny > 0 ? Math.round((f.uzs / f.cny) * 100) / 100 : null }));
}

export function yunhuiFundingList() {
  return db.prepare('SELECT id, created_at, cny, uzs, note FROM yunhui_funding ORDER BY created_at DESC, id DESC').all()
    .map((f) => ({ ...f, rate: f.cny > 0 ? Math.round((f.uzs / f.cny) * 100) / 100 : null }));
}

export function fundingList() {
  return db.prepare('SELECT id, created_at, cny, uzs, note FROM funding ORDER BY created_at DESC, id DESC').all()
    .map((f) => ({ ...f, rate: f.cny > 0 ? Math.round((f.uzs / f.cny) * 100) / 100 : null }));
}

const LOG_CHARGE = 2;
const LOG_ERROR = 5;
const LOG_REFUND = 6;

// Tables of each gateway: its top-ups and its daily balance readings.
const FUNDING = { '888': 'funding', brioi: 'brioi_funding', yunhui: 'yunhui_funding' };
const SNAPSHOTS = { '888': 'wallet_snapshots', brioi: 'brioi_wallet_snapshots', yunhui: 'yunhui_wallet_snapshots' };

/** Money moved between two moments, from the ledger and the top-ups list. */
function movement(a, b, p = '888') {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const l = db
    .prepare(`SELECT COALESCE(SUM(CASE WHEN type = ${LOG_CHARGE} THEN cny END), 0) AS charged,
                     COALESCE(SUM(CASE WHEN type = ${LOG_REFUND} THEN cny END), 0) AS refunded
                FROM ledger WHERE provider = ? AND at >= ? AND at < ?`)
    .get(p, lo, hi);
  const f = db.prepare(`SELECT COALESCE(SUM(cny), 0) AS cny FROM ${FUNDING[p]} WHERE created_at >= ? AND created_at < ?`).get(lo, hi);
  // Balance change over [lo, hi).
  return f.cny - l.charged + l.refunded;
}

/** A gateway's balance at moment `at`: from the nearest saved wallet reading, corrected by the money moved since. */
function balanceAt(at, p = '888') {
  const before = db.prepare(`SELECT last_at AS t, last_cny AS cny FROM ${SNAPSHOTS[p]} WHERE last_at <= ? ORDER BY last_at DESC LIMIT 1`).get(at);
  const after = db.prepare(`SELECT first_at AS t, first_cny AS cny FROM ${SNAPSHOTS[p]} WHERE first_at >= ? ORDER BY first_at LIMIT 1`).get(at);
  const snap = [before, after].filter(Boolean).sort((x, y) => Math.abs(x.t - at) - Math.abs(y.t - at))[0];
  if (!snap) return null;
  const cny = snap.t <= at ? snap.cny + movement(snap.t, at, p) : snap.cny - movement(at, snap.t, p);
  return { cny: round2(cny), snapshotAt: snap.t, gap: Math.abs(snap.t - at) };
}

function moneyState(e) {
  if (!e.records && !e.moneyAt) return 'norecord';
  if (e.currency === 'credits') {
    // kie.ai does not charge failed tasks; the task itself says what it cost.
    if (e.charged > 0) return e.status === 'failed' ? 'unrefunded' : 'charged';
    return 'none';
  }
  if (e.charged > 0 && e.refunded >= e.charged - 0.005) return 'refunded';
  if (e.charged > 0 && e.refunded > 0) return 'partial';
  // A failed generation that was paid and not (yet) refunded is the case to look at.
  if (e.charged > 0) return e.status === 'failed' ? 'unrefunded' : 'charged';
  if (e.refunded > 0) return 'refunded';
  return 'none';
}

/**
 * Every generation of the period with what the gateway (888API or Brioi) really took
 * and returned, plus the start-of-period balance and the money flow up to now.
 */
export function ledgerReport(from, to, wallet, p = '888') {
  const sums = db
    .prepare(`SELECT COALESCE(SUM(CASE WHEN type = ${LOG_CHARGE} THEN cny END), 0) AS charged,
                     COALESCE(SUM(CASE WHEN type = ${LOG_REFUND} THEN cny END), 0) AS refunded
                FROM ledger WHERE provider = ? AND at >= ? AND at < ?`)
    .get(p, from, to);
  const topups = db.prepare(`SELECT COALESCE(SUM(cny), 0) AS cny FROM ${FUNDING[p]} WHERE created_at >= ? AND created_at < ?`).get(from, to).cny;
  const first = db.prepare('SELECT MIN(at) AS at FROM ledger WHERE provider = ?').get(p).at;
  const walletCny = wallet?.cny != null ? round2(wallet.cny) : null;

  let start = null;
  let source = null;
  const snap = from > 0 ? balanceAt(from, p) : null;
  if (snap) {
    start = snap.cny;
    source = 'snapshot';
  } else if (walletCny != null) {
    // No reading near the period start: count back from the balance now.
    start = round2(walletCny - topups + sums.charged - sums.refunded);
    source = 'computed';
  }
  const expected = start != null ? round2(start + topups - sums.charged + sums.refunded) : null;
  const flow = {
    start,
    source,
    snapshotAt: source === 'snapshot' ? snap.snapshotAt : null,
    topups: round2(topups),
    charged: round2(sums.charged),
    refunded: round2(sums.refunded),
    spent: round2(sums.charged - sums.refunded),
    now: walletCny,
    expected,
    diff: source === 'snapshot' && walletCny != null && to >= now() - 60 ? round2(walletCny - expected) : null,
    ledgerSince: first ?? null,
    // false: the ledger starts after the period start, older charges are unknown
    complete: first != null && from > 0 && first <= from,
  };

  const jobs = db
    .prepare(
      `SELECT j.id, j.kind, j.model, j.prompt, j.status, j.cost_cny, j.created_at, j.completed_at, j.error, j.task_id,
              j.money_charged, j.money_refunded, j.money_error, j.money_at, j.provider, j.cost_credits, j.money_credits,
              COALESCE(SUM(CASE WHEN l.type = ${LOG_CHARGE} THEN l.cny END), 0) AS l_charged,
              COALESCE(SUM(CASE WHEN l.type = ${LOG_REFUND} THEN l.cny END), 0) AS l_refunded,
              MAX(l.type = ${LOG_ERROR}) AS l_error, COUNT(l.id) AS records
         FROM jobs j LEFT JOIN ledger l ON l.job_id = j.id
        WHERE j.created_at >= ? AND j.created_at < ? AND j.provider = ? GROUP BY j.id`,
    )
    .all(from, to, p)
    .map((j) => {
      const charged = round2(Math.max(j.money_charged || 0, j.l_charged));
      const refunded = round2(Math.max(j.money_refunded || 0, j.l_refunded));
      const e = {
        id: j.id,
        at: j.created_at,
        kind: j.kind || 'video',
        provider: p,
        currency: 'cny',
        model: j.model,
        prompt: String(j.prompt || '').slice(0, 160),
        status: j.status,
        error: j.status === 'failed' ? String(j.error || '').slice(0, 200) : null,
        estimate: round2(j.cost_cny),
        charged,
        refunded,
        net: round2(charged - refunded),
        noCharge: Boolean(j.money_error || j.l_error) && !charged,
        records: j.records,
        moneyAt: j.money_at,
      };
      e.state = moneyState(e);
      return e;
    });

  // Records of the log no generation of this app matches (made on the 888API site, or before the app knew).
  const outside = db
    .prepare(
      `SELECT id, at, type, model, cny, content FROM ledger
        WHERE job_id IS NULL AND provider = ? AND type IN (${LOG_CHARGE}, ${LOG_REFUND}) AND at >= ? AND at < ?`,
    )
    .all(p, from, to)
    .map((l) => ({
      id: 'l' + l.id,
      at: l.at,
      kind: 'outside',
      provider: p,
      currency: 'cny',
      model: l.model,
      prompt: String(l.content || '').slice(0, 160),
      status: l.type === LOG_CHARGE ? 'charge' : 'refund',
      estimate: null,
      charged: l.type === LOG_CHARGE ? round2(l.cny) : 0,
      refunded: l.type === LOG_REFUND ? round2(l.cny) : 0,
      net: round2(l.type === LOG_CHARGE ? l.cny : -l.cny),
      state: 'outside',
      records: 1,
    }));

  const all = [...jobs, ...outside].sort((a, b) => b.at - a.at);
  const count = (f) => all.filter(f).length;
  return {
    flow,
    counts: {
      all: all.length,
      ok: count((e) => e.status === 'completed'),
      failed: count((e) => e.status === 'failed'),
      refunded: count((e) => e.state === 'refunded' || e.state === 'partial'),
      norecord: count((e) => e.state === 'norecord'),
      outside: outside.length,
    },
    entries: all.slice(0, 500),
    truncated: all.length > 500,
  };
}

export function report({ period = 'month' } = {}) {
  const t = now();
  const from = periodStart(['today', 'week', 'month', '30d', 'all'].includes(period) ? period : 'month', t);
  const settings = moneySettings();

  const totals = {
    today: spentSince(periodStart('today', t)),
    week: spentSince(periodStart('week', t)),
    month: spentSince(periodStart('month', t)),
    all: spentSince(0),
  };

  // Last 30 local days, zero-filled.
  const start30 = periodStart('30d', t);
  const rows = db
    .prepare(`SELECT created_at, cost_cny, cost_uzs, provider, COALESCE(money_credits, cost_credits) AS credits FROM jobs
              WHERE ${COUNTED} AND created_at >= ?`)
    .all(start30);
  const byDay = new Map();
  for (let i = 0; i < 30; i++) {
    const day = localDay(start30 + i * 86400 + 3600);
    // `p`: the same day per provider, `amount` in its own money (CNY or credits).
    const p = Object.fromEntries(['888', 'kie', 'brioi', 'yunhui'].map((x) => [x, { uzs: 0, amount: 0, count: 0 }]));
    byDay.set(day, { day, cny: 0, credits: 0, uzs: 0, count: 0, p });
  }
  for (const r of rows) {
    const d = byDay.get(localDay(r.created_at));
    if (!d) continue;
    const prov = r.provider || '888';
    if (prov === '888') d.cny += r.cost_cny;
    if (prov === 'kie') d.credits += r.credits || 0;
    d.uzs += r.cost_uzs;
    d.count += 1;
    const x = d.p[prov] || (d.p[prov] = { uzs: 0, amount: 0, count: 0 });
    x.uzs += r.cost_uzs;
    x.amount += prov === 'kie' ? r.credits || 0 : r.cost_cny;
    x.count += 1;
  }
  const daily = [...byDay.values()].map((d) => ({
    ...d,
    cny: round2(d.cny),
    credits: round2(d.credits),
    p: Object.fromEntries(Object.entries(d.p).map(([k, v]) => [k, { ...v, amount: round2(v.amount) }])),
  }));

  const byModel = db
    .prepare(`SELECT model, provider, COUNT(*) AS count, SUM(cost_cny) AS cny, SUM(cost_uzs) AS uzs,
                     SUM(CASE WHEN provider = 'kie' THEN COALESCE(money_credits, cost_credits) END) AS credits
              FROM jobs WHERE ${COUNTED} AND created_at >= ? GROUP BY model, provider ORDER BY uzs DESC`)
    .all(from)
    .map((m) => ({ ...m, cny: round2(m.cny), credits: m.credits == null ? null : round2(m.credits) }));

  const counts = Object.fromEntries(
    db.prepare(`SELECT status, COUNT(*) AS c FROM jobs WHERE kind = 'video' AND created_at >= ? GROUP BY status`).all(from).map((r) => [r.status, r.c]),
  );
  const completed = db
    .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(cost_cny),0) AS cny, COALESCE(SUM(cost_uzs),0) AS uzs FROM jobs
              WHERE kind = 'video' AND provider = '888' AND status = 'completed' AND created_at >= ?`)
    .get(from);

  const wallet = walletSummary();
  const rate = rateInfo();
  // Forecasts: how far the current 888API balance goes (in videos; pictures and prompt help are cheap extras).
  const avgCny = completed.c ? completed.cny / completed.c : null;
  const perDayCny = totals.week.cny / 7;
  const forecast = wallet?.cny != null
    ? {
        videosLeft: avgCny ? Math.floor(wallet.cny / avgCny) : null,
        daysLeft: perDayCny > 0 ? Math.floor(wallet.cny / perDayCny) : null,
      }
    : null;

  const funding = fundingList();
  const fundedCny = round2(funding.reduce((s, f) => s + f.cny, 0));
  const fundedUzs = funding.reduce((s, f) => s + f.uzs, 0);
  // Reconciliation: what 888API actually took (top-ups minus balance) vs what we recorded.
  const reconcile = funding.length && wallet?.cny != null
    ? {
        fundedCny,
        walletCny: round2(wallet.cny),
        spentBy888: round2(fundedCny - wallet.cny),
        tracked: totals.all.cny,
        diff: round2(fundedCny - wallet.cny - totals.all.cny),
      }
    : null;

  return {
    period,
    rate,
    wallet,
    kie: kie.enabled() || hasJobs('kie') ? kieReport(from, t, settings) : null,
    brioi: brioi.enabled() || hasJobs('brioi') ? gatewayReport('brioi', from, t, settings) : null,
    yunhui: yunhui.enabled() || hasJobs('yunhui') ? gatewayReport('yunhui', from, t, settings) : null,
    lowBalanceCny: settings.lowBalanceCny,
    totals,
    budget: settings.monthlyBudget > 0
      ? { monthly: settings.monthlyBudget, spent: totals.month.uzs, left: settings.monthlyBudget - totals.month.uzs }
      : null,
    daily,
    byModel,
    counts: {
      completed: counts.completed || 0, // all providers
      failed: counts.failed || 0,
      active: (counts.queued || 0) + (counts.in_progress || 0) + (counts.submitting || 0),
      review: counts.review || 0,
    },
    avgCompleted: completed.c ? { cny: round2(completed.cny / completed.c), uzs: Math.round(completed.uzs / completed.c) } : null,
    forecast,
    funding: { list: funding, totalCny: fundedCny, totalUzs: fundedUzs },
    reconcile,
    ledger: ledgerReport(from, t + 1, wallet),
  };
}

const hasJobs = (p) => Boolean(db.prepare('SELECT 1 FROM jobs WHERE provider = ? LIMIT 1').get(p));

// Brioi and 云绘API: their own wallet, rate, warning level and top-ups.
const GATEWAY = {
  brioi: { wallet: brioiWalletSummary, rate: brioiRateInfo, low: (s) => s.lowBalanceBrioi, funding: brioiFundingList },
  yunhui: { wallet: yunhuiWalletSummary, rate: yunhuiRateInfo, low: (s) => s.lowBalanceYunhui, funding: yunhuiFundingList },
};

/** A yuan gateway's part of «Расходы» (Brioi, 云绘API): balance, top-ups, rate, spending and the usage-log ledger. */
function gatewayReport(p, from, t, settings) {
  const g = GATEWAY[p];
  const wallet = g.wallet();
  const sum = (a, b = t + 1) =>
    db
      .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(cost_cny),0) AS cny, COALESCE(SUM(cost_uzs),0) AS uzs
                  FROM jobs WHERE provider = ? AND ${COUNTED} AND created_at >= ? AND created_at < ?`)
      .get(p, a, b);
  const period = sum(from);
  const week = sum(periodStart('week', t));
  const videos = db
    .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(cost_cny),0) AS cny FROM jobs
              WHERE provider = ? AND kind = 'video' AND status = 'completed' AND created_at >= ?`)
    .get(p, from);
  const avg = videos.c ? videos.cny / videos.c : null;
  const perDay = week.cny / 7;
  const funding = g.funding();
  return {
    wallet,
    rate: g.rate(),
    lowBalance: g.low(settings),
    period: { count: period.c, cny: round2(period.cny), uzs: Math.round(period.uzs) },
    forecast: wallet?.cny != null
      ? { videosLeft: avg ? Math.floor(wallet.cny / avg) : null, daysLeft: perDay > 0 ? Math.floor(wallet.cny / perDay) : null }
      : null,
    funding: {
      list: funding,
      totalCny: round2(funding.reduce((s, f) => s + f.cny, 0)),
      totalUzs: funding.reduce((s, f) => s + f.uzs, 0),
    },
    ledger: ledgerReport(from, t + 1, wallet, p),
  };
}

/** kie.ai part of «Расходы»: its own balance, top-ups, rate and spending in credits. */
function kieReport(from, t, settings) {
  const wallet = kieWalletSummary();
  const sum = (a, b = t + 1) =>
    db
      .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(COALESCE(money_credits, cost_credits)),0) AS credits, COALESCE(SUM(cost_uzs),0) AS uzs
                  FROM jobs WHERE provider = 'kie' AND ${COUNTED} AND created_at >= ? AND created_at < ?`)
      .get(a, b);
  const period = sum(from);
  const week = sum(periodStart('week', t));
  const videos = db
    .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(COALESCE(money_credits, cost_credits)),0) AS credits FROM jobs
              WHERE provider = 'kie' AND kind = 'video' AND status = 'completed' AND created_at >= ?`)
    .get(from);
  const avg = videos.c ? videos.credits / videos.c : null;
  const perDay = week.credits / 7;
  const funding = kieFundingList();
  // Every kie.ai generation of the period with what kie.ai reported it cost.
  const entries = db
    .prepare(
      `SELECT id, kind, model, prompt, status, error, created_at, cost_credits, money_credits, money_at FROM jobs
        WHERE provider = 'kie' AND created_at >= ? AND created_at < ? ORDER BY created_at DESC LIMIT 300`,
    )
    .all(from, t + 1)
    .map((j) => {
      const charged = round2(j.money_credits || 0);
      const e = {
        id: j.id,
        at: j.created_at,
        kind: j.kind || 'video',
        provider: 'kie',
        currency: 'credits',
        model: j.model,
        prompt: String(j.prompt || '').slice(0, 160),
        status: j.status,
        error: j.status === 'failed' ? String(j.error || '').slice(0, 200) : null,
        estimate: round2(j.cost_credits),
        charged,
        refunded: 0,
        net: charged,
        noCharge: Boolean(j.money_at) && !charged,
        records: j.money_at ? 1 : 0,
        moneyAt: j.money_at,
      };
      e.state = moneyState(e);
      return e;
    });
  return {
    entries,
    wallet,
    rate: kieRateInfo(),
    lowBalance: settings.lowBalanceKie,
    period: { count: period.c, credits: round2(period.credits), uzs: Math.round(period.uzs) },
    forecast: wallet?.credits != null
      ? { videosLeft: avg ? Math.floor(wallet.credits / avg) : null, daysLeft: perDay > 0 ? Math.floor(wallet.credits / perDay) : null }
      : null,
    funding: {
      list: funding,
      totalCredits: round2(funding.reduce((s, f) => s + f.credits, 0)),
      totalUsd: round2(funding.reduce((s, f) => s + (f.usd || 0), 0)),
      totalUzs: funding.reduce((s, f) => s + f.uzs, 0),
    },
  };
}
