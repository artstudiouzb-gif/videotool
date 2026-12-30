// Prices and new models of kie.ai and new models of Brioi, refreshed by themselves: kie.ai's public price
// list every hour, the model pages in the docs once a day (Brioi's prices are read in src/pricing.js). What was read is kept in data/kie-auto.json, so a restart or an
// outage of kie.ai changes nothing: the last known prices stay, and the catalog's own ones behind them.
import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import * as kie from './kie.js';
import { KIE_VIDEO_MODELS, KIE_IMAGE_MODELS } from './kieCatalog.js';
import * as brioi from './brioi.js';
import { BRIOI_VIDEO_MODELS, BRIOI_IMAGE_MODELS } from './brioiCatalog.js';
import { brioiDocUrls, brioiModel, brioiSpec, unknownBrioi } from './autoBrioi.js';
import { assembleAll, docUrls, livePrice, priceRows, specOf } from './autoKie.js';

const FILE = path.join(config.dataDir, 'kie-auto.json');
/** Raised when autoKie reads the docs differently: the kept specs are then read again. */
const SPEC_VERSION = 1;
const HOUR = 3600 * 1000;
const PRICES_TTL = HOUR;
const DOCS_TTL = 24 * HOUR;
const PAGE_TTL = 7 * 24 * HOUR; // a page already read is looked at again weekly
const RETRY = 10 * 60 * 1000;

const state = { records: [], pricesAt: 0, docsAt: 0, specs: {}, newIds: {} };
let nextPrices = 0;
let nextDocs = 0;
let built = null; // { video, image, skipped }, rebuilt after a refresh

try {
  const kept = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  if (Array.isArray(kept.records)) Object.assign(state, { records: kept.records, pricesAt: Number(kept.pricesAt) || 0 });
  if (kept.version === SPEC_VERSION && kept.specs) Object.assign(state, { specs: kept.specs, docsAt: Number(kept.docsAt) || 0 });
  if (kept.newIds) state.newIds = kept.newIds;
  nextPrices = state.pricesAt + PRICES_TTL;
  nextDocs = state.docsAt + DOCS_TTL;
} catch {
  /* first run */
}

function save() {
  try {
    const tmp = `${FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ version: SPEC_VERSION, ...state }));
    fs.renameSync(tmp, FILE);
  } catch (err) {
    console.warn('[auto] kie.ai data not saved:', err.message);
  }
}

// ---------------------------------------------------------------- reading

async function readPrices() {
  const page = async (pageNum) => {
    const r = await fetch(`${config.kieApiBase}/client/v1/model-pricing/page`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageNum, pageSize: 100 }),
      signal: AbortSignal.timeout(20000),
    });
    const body = await r.json();
    if (!Array.isArray(body?.data?.records)) throw new Error(`прайс не прочитан (${body?.code ?? r.status})`);
    return body.data;
  };
  const first = await page(1);
  const pages = Math.min(40, Math.ceil((Number(first.total) || first.records.length) / 100));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => page(i + 2)));
  const keep = ({ modelDescription, interfaceType, creditPrice, creditUnit, anchor }) => ({ modelDescription, interfaceType, creditPrice, creditUnit, anchor });
  return [first, ...rest].flatMap((p) => p.records).filter((r) => ['video', 'image'].includes(r?.interfaceType) || isMusic(r) || Object.values(TOOL_ROWS).some((is) => is(r))).map(keep);
}

/** The one music model used here: a track for «Монтаж». */
const MUSIC = 'ace-music-v1-flash/song-generate';
const isMusic = (r) => r?.interfaceType === 'music' && decodeURIComponent(String(r.anchor || '')).endsWith(`model=${MUSIC}`);
// Helpers of tools.js: the line of the price list, and the price of 2026-12-30 until the list is read.
const upscaleRow = (tier) => (r) => new RegExp(`^kie image upscale,.*\\b${tier}\\b`, 'i').test(r?.modelDescription);
const TOOL_ROWS = {
  bg: (r) => /^recraft remove background,/i.test(r?.modelDescription),
  'upscale:2K': upscaleRow('2K'), 'upscale:4K': upscaleRow('4K'), 'upscale:8K': upscaleRow('8K'),
  sound: (r) => /^suno, generate sounds$/i.test(r?.modelDescription),
  'extend:360P': (r) => /flash-1-2-extend, video, 360p$/i.test(r?.modelDescription),
  'extend:720P': (r) => /flash-1-2-extend, video, 720p$/i.test(r?.modelDescription),
  speech: (r) => /^nemotron-3-5-transcribe,/i.test(r?.modelDescription) && /per minute/i.test(r?.creditUnit),
};
const TOOL_PRICES = { bg: 1, 'upscale:2K': 1.5, 'upscale:4K': 4, 'upscale:8K': 12, sound: 2.5, speech: 0.3, 'extend:360P': 4, 'extend:720P': 9 };

async function text(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function readDocs() {
  const urls = docUrls(await text(`${config.kieDocsBase}/llms.txt`)).filter((u) => u.startsWith(`${config.kieDocsBase}/`));
  if (!urls.length) throw new Error('список моделей в документации пуст');
  const specs = {};
  const queue = [];
  for (const u of urls) {
    if (state.specs[u]) specs[u] = state.specs[u];
    if (!specs[u] || Date.now() - specs[u].at > PAGE_TTL) queue.push(u);
  }
  const worker = async () => {
    for (let u = queue.shift(); u; u = queue.shift()) {
      try {
        const md = await text(u);
        let spec = null;
        try {
          spec = specOf(md, u);
        } catch {
          /* a page written some other way: the model is not offered */
        }
        specs[u] = { at: Date.now(), spec };
      } catch {
        /* not loaded: what was known about it stays, and it is read next time */
      }
    }
  };
  await Promise.all(Array.from({ length: 6 }, worker));
  return specs;
}

let running = null;
/** Refresh what is due (everything with `force`). Never throws: old data stays on a failure. */
export function refreshKieAuto(force = false) {
  if (!kie.enabled()) return Promise.resolve();
  running ??= (async () => {
    let changed = false;
    if (force || Date.now() >= nextPrices) {
      nextPrices = Date.now() + RETRY;
      try {
        const records = await readPrices();
        if (records.length) {
          Object.assign(state, { records, pricesAt: Date.now(), musicAt: Date.now(), toolsAt: Date.now() });
          nextPrices = Date.now() + PRICES_TTL;
          changed = true;
        }
      } catch (err) {
        console.warn('[auto] kie.ai prices:', err.message);
      }
    }
    if (config.kieDocsBase && (force || Date.now() >= nextDocs)) {
      nextDocs = Date.now() + RETRY;
      try {
        const specs = await readDocs();
        Object.assign(state, { specs, docsAt: Date.now() });
        nextDocs = Date.now() + DOCS_TTL;
        changed = true;
      } catch (err) {
        console.warn('[auto] kie.ai docs:', err.message);
      }
    }
    if (changed) {
      built = null;
      rememberNew();
      save();
    }
  })().finally(() => { running = null; });
  return running;
}

// ---------------------------------------------------------------- the catalog

/** The hand-written model with today's prices where the price list has them. */
function withLivePrice(m, rows) {
  const video = Boolean(m.durations);
  const own = [...new Set([m.kieModel, m.kieModelFor?.({ images: ['x'] })].filter(Boolean))]
    .map((name) => livePrice(rows, name))
    .filter((p) => p && p.unit === (video ? 'second' : 'image'));
  if (!own.length) return m;
  const table = {};
  for (const r of m.resolutions) {
    const known = own.map((p) => p.byRes[r] ?? p.any).filter((x) => x > 0);
    if (known.length) table[r] = Math.max(...known);
  }
  if (!Object.keys(table).length) return m;
  return {
    ...m,
    ...(video ? {} : { refCredits: Math.max(0, ...own.map((p) => p.ref)) }),
    credits: (r, seconds) => (table[r] ? table[r] * (video ? seconds : 1) : m.credits(r, seconds)),
  };
}

function build() {
  if (built) return built;
  const rows = priceRows(state.records);
  const hand = [...KIE_VIDEO_MODELS, ...KIE_IMAGE_MODELS];
  let auto = { models: [], skipped: [] };
  try {
    auto = assembleAll(Object.values(state.specs).map((x) => x.spec).filter(Boolean), rows, hand);
  } catch (err) {
    console.warn('[auto] kie.ai models:', err.message);
  }
  const taken = new Set(hand.map((m) => m.id));
  const fresh = auto.models.filter((m) => !taken.has(m.id));
  built = {
    video: [...KIE_VIDEO_MODELS.map((m) => withLivePrice(m, rows)), ...fresh.filter((m) => m.durations)],
    image: [...KIE_IMAGE_MODELS.map((m) => withLivePrice(m, rows)), ...fresh.filter((m) => !m.durations)],
    auto: fresh.map((m) => m.id),
    skipped: auto.skipped,
  };
  return built;
}

/** When each model was first seen; the ones of the very first reading are not «new». */
function rememberNew() {
  const first = !Object.keys(state.newIds).length;
  for (const id of build().auto) state.newIds[id] ??= first ? 0 : Date.now();
}

/** Credits per track, or null when kie.ai's price list was read and does not have it. */
export function kieMusicPrice() {
  const row = (state.records || []).find(isMusic);
  if (row) return Number(row.creditPrice) > 0 ? Number(row.creditPrice) : null;
  return state.musicAt ? null : 5; // the price of 2026-12-30, until the list is read
}
/** Credits of a helper (per minute for speech), or null when it is in kie.ai's price list no more. */
export function kieToolPrice(key) {
  const row = (state.records || []).find(TOOL_ROWS[key]);
  if (row) return Number(row.creditPrice) > 0 ? Number(row.creditPrice) : null;
  return state.toolsAt ? null : TOOL_PRICES[key];
}
export const kieVideoModels = () => build().video;
export const kieImageModels = () => build().image;
/** Unix ms when the model appeared at kie.ai while this studio was watching, else 0. */
export const kieFirstSeen = (id) => state.newIds[id] || 0;
export const kieAutoInfo = () => ({ pricesAt: state.pricesAt || null, docsAt: state.docsAt || null, auto: build().auto.length, skipped: build().skipped });

// ---------------------------------------------------------------- Brioi

// Brioi's price list names its new models; what each of them takes is in its docs. The pages are read
// only when the list has a model this studio does not know.
const BRIOI_FILE = path.join(config.dataDir, 'brioi-auto.json');
const BRIOI_VERSION = 1;
const brioiKnown = new Set([...BRIOI_VIDEO_MODELS, ...BRIOI_IMAGE_MODELS].map((m) => m.remote));
const brioiState = { at: 0, names: [], specs: {}, seen: {} };
let nextBrioi = 0;
try {
  const kept = JSON.parse(fs.readFileSync(BRIOI_FILE, 'utf8'));
  if (kept.version === BRIOI_VERSION) Object.assign(brioiState, { at: kept.at || 0, names: kept.names || [], specs: kept.specs || {} });
  brioiState.seen = kept.seen || {};
} catch {
  /* first run */
}

let brioiRunning = null;
/** Read the docs for the models of Brioi's price list that are not in the catalog. Never throws. */
export function refreshBrioiAuto(data, force = false) {
  const unknown = unknownBrioi(data, brioiKnown);
  const fresh = unknown.some((r) => !brioiState.names.includes(r.model_name));
  const due = Date.now() - brioiState.at > DOCS_TTL;
  if (!config.brioiDocsBase || !brioi.enabled() || !unknown.length || !(force || ((fresh || due) && Date.now() >= nextBrioi))) return Promise.resolve();
  brioiRunning ??= (async () => {
    nextBrioi = Date.now() + RETRY;
    try {
      const urls = brioiDocUrls(await text(`${config.brioiDocsBase}/llms.txt`)).filter((u) => u.startsWith(`${config.brioiDocsBase}/`));
      const pages = await Promise.all(urls.map(text));
      const specs = {};
      for (const raw of unknown) {
        for (const md of pages) {
          let spec = null;
          try {
            spec = brioiSpec(md, raw);
          } catch {
            /* a page written some other way */
          }
          if (!spec) continue;
          specs[raw.model_name] = spec;
          break;
        }
      }
      const first = !brioiState.at;
      Object.assign(brioiState, { at: Date.now(), names: unknown.map((r) => r.model_name), specs });
      for (const name of Object.keys(specs)) brioiState.seen[name] ??= first ? 0 : Date.now();
      fs.writeFileSync(BRIOI_FILE, JSON.stringify({ version: BRIOI_VERSION, ...brioiState }));
    } catch (err) {
      console.warn('[auto] Brioi docs:', err.message);
    }
  })().finally(() => { brioiRunning = null; });
  return brioiRunning;
}

/** Studio models for the new lines of Brioi's price list: { video, image, skipped: [names] }. */
export function brioiAutoModels(data) {
  const out = { video: [], image: [], skipped: [] };
  for (const raw of unknownBrioi(data, brioiKnown)) {
    const spec = brioiState.specs[raw.model_name];
    const m = spec && brioiModel(spec, raw);
    if (m) out[spec.kind].push({ ...m, firstSeen: brioiState.seen[raw.model_name] || undefined });
    else out.skipped.push(raw.model_name);
  }
  return out;
}
