// Spending reports for personal mode: what generation cost, in CNY and UZS.
import { config } from './config.js';
import { db, now } from './db.js';
import { rateInfo, walletSummary, moneySettings } from './pricing.js';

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

export function spentSince(from, to = 2 ** 31) {
  const r = db
    .prepare(`SELECT COALESCE(SUM(cost_cny),0) AS cny, COALESCE(SUM(cost_uzs),0) AS uzs, COUNT(*) AS count
              FROM jobs WHERE ${COUNTED} AND created_at >= ? AND created_at < ?`)
    .get(from, to);
  return { cny: round2(r.cny), uzs: Math.round(r.uzs), count: r.count };
}

function localDay(ts) {
  return new Date((ts + OFF()) * 1000).toISOString().slice(0, 10);
}

export function fundingList() {
  return db.prepare('SELECT id, created_at, cny, uzs, note FROM funding ORDER BY created_at DESC, id DESC').all()
    .map((f) => ({ ...f, rate: f.cny > 0 ? Math.round((f.uzs / f.cny) * 100) / 100 : null }));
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
    .prepare(`SELECT created_at, cost_cny, cost_uzs FROM jobs WHERE ${COUNTED} AND created_at >= ?`)
    .all(start30);
  const byDay = new Map();
  for (let i = 0; i < 30; i++) byDay.set(localDay(start30 + i * 86400 + 3600), { day: localDay(start30 + i * 86400 + 3600), cny: 0, uzs: 0, count: 0 });
  for (const r of rows) {
    const d = byDay.get(localDay(r.created_at));
    if (!d) continue;
    d.cny += r.cost_cny;
    d.uzs += r.cost_uzs;
    d.count += 1;
  }
  const daily = [...byDay.values()].map((d) => ({ ...d, cny: round2(d.cny) }));

  const byModel = db
    .prepare(`SELECT model, COUNT(*) AS count, SUM(cost_cny) AS cny, SUM(cost_uzs) AS uzs
              FROM jobs WHERE ${COUNTED} AND created_at >= ? GROUP BY model ORDER BY uzs DESC`)
    .all(from)
    .map((m) => ({ ...m, cny: round2(m.cny) }));

  const counts = Object.fromEntries(
    db.prepare(`SELECT status, COUNT(*) AS c FROM jobs WHERE kind = 'video' AND created_at >= ? GROUP BY status`).all(from).map((r) => [r.status, r.c]),
  );
  const completed = db
    .prepare(`SELECT COUNT(*) AS c, COALESCE(SUM(cost_cny),0) AS cny, COALESCE(SUM(cost_uzs),0) AS uzs FROM jobs
              WHERE kind = 'video' AND status = 'completed' AND created_at >= ?`)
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
    lowBalanceCny: settings.lowBalanceCny,
    totals,
    budget: settings.monthlyBudget > 0
      ? { monthly: settings.monthlyBudget, spent: totals.month.uzs, left: settings.monthlyBudget - totals.month.uzs }
      : null,
    daily,
    byModel,
    counts: {
      completed: counts.completed || 0,
      failed: counts.failed || 0,
      active: (counts.queued || 0) + (counts.in_progress || 0) + (counts.submitting || 0),
      review: counts.review || 0,
    },
    avgCompleted: completed.c ? { cny: round2(completed.cny / completed.c), uzs: Math.round(completed.uzs / completed.c) } : null,
    forecast,
    funding: { list: funding, totalCny: fundedCny, totalUzs: fundedUzs },
    reconcile,
  };
}
