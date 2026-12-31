import fs from 'node:fs';
import path from 'node:path';

// Minimal .env loader (no dependency): KEY=VALUE lines, # comments.
const envFile = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let value = m[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1);
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}

const num = (v, d) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? d : Number(v));
const bool = (v, d) => (v === undefined || v === '' ? d : /^(1|true|yes|on)$/i.test(v));

const personalMode = bool(process.env.PERSONAL_MODE, true);

export const config = {
  // Personal mode: one owner, no sign-up, no internal wallet. Spending is tracked
  // against the real 888API balance, topped up via Alipay.
  personalMode,
  tzOffsetHours: num(process.env.TZ_OFFSET_HOURS, 5), // Asia/Tashkent
  monthlyBudget: num(process.env.MONTHLY_BUDGET_UZS, 0),
  lowBalanceCny: num(process.env.LOW_BALANCE_CNY, 20),
  port: num(process.env.PORT, 3000),
  host: process.env.HOST || '0.0.0.0',
  // Local run (ArtStudio.bat / .command / .sh): open the studio in the browser once it listens.
  openBrowser: process.env.OPEN_BROWSER === 'true',
  dataDir: path.resolve(process.env.DATA_DIR || './data'),

  // 888api
  apiBase: (process.env.API_BASE || 'https://888api.xin').replace(/\/+$/, ''),
  apiKey: process.env.API_KEY || '',
  apiGroup: process.env.API_GROUP || 'default',

  // kie.ai — second provider (Gemini Omni, Kling 4.0, Nano Banana…). Off without a key.
  kieApiKey: process.env.KIE_API_KEY || '',
  kieApiBase: (process.env.KIE_API_BASE || 'https://api.kie.ai').replace(/\/+$/, ''),
  // File uploads live on a separate host (docs: File Upload API).
  kieUploadBase: (process.env.KIE_UPLOAD_BASE || 'https://kieai.redpandaai.co').replace(/\/+$/, ''),
  // Its docs: new models are read from there (src/autoCatalog.js). Off when the API address is changed (tests).
  kieDocsBase: (process.env.KIE_DOCS_BASE ?? (process.env.KIE_API_BASE ? '' : 'https://docs.kie.ai')).replace(/\/+$/, ''),
  lowBalanceKie: num(process.env.LOW_BALANCE_KIE, 200), // credits
  // Brioi (vip.brioi.com) — third provider, the same new-api engine as 888API. Off without a key.
  brioiApiKey: process.env.BRIOI_API_KEY || '',
  brioiApiBase: (process.env.BRIOI_API_BASE || 'https://vip.brioi.com').replace(/\/+$/, ''),
  // Its docs: what the new models of its price list take (src/autoCatalog.js). Off when the API address is changed.
  brioiDocsBase: (process.env.BRIOI_DOCS_BASE ?? (process.env.BRIOI_API_BASE ? '' : 'https://docs.brioi.com')).replace(/\/+$/, ''),
  brioiGroup: process.env.BRIOI_GROUP || 'auto', // the key's group; 'auto' picks the first that has the model
  lowBalanceBrioi: num(process.env.LOW_BALANCE_BRIOI, 20), // CNY

  // «Улучшить» with the owner's own key (keys are set in Settings).
  textAiBase: {
    openai: (process.env.OPENAI_API_BASE || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    anthropic: (process.env.ANTHROPIC_API_BASE || 'https://api.anthropic.com').replace(/\/+$/, ''),
    google: (process.env.GOOGLE_AI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, ''),
  },

  // Russian and Uzbek texts of the 888API notices (src/notices.js). Off when the API address is changed (tests) or empty.
  noticesTranslationsUrl: process.env.NOTICES_TRANSLATIONS_URL ?? (process.env.API_BASE && !/888api\.xin/.test(process.env.API_BASE) ? ''
    : 'https://raw.githubusercontent.com/artstudiouzb-gif/videotool/refs/heads/claude/notices/translations.json'),

  // Fallback rate when there are no kie.ai top-ups recorded and the CBU rate is unavailable.
  usdUzsRate: num(process.env.USD_UZS_RATE, 12800),

  // Money: defaults, all can be changed later in the admin panel.
  markupPercent: personalMode ? 0 : num(process.env.MARKUP_PERCENT, 30),
  cnyUzsRate: num(process.env.CNY_UZS_RATE, 1750),
  rateSource: process.env.RATE_SOURCE || (personalMode ? 'funding' : 'cbu'), // funding | cbu | manual
  // Central Bank rates (JSON per currency). Tests point it at a closed port so they never use the network.
  cbuUrl: (process.env.CBU_URL || 'https://cbu.uz/ru/arkhiv-kursov-valyut/json').replace(/\/+$/, ''),
  priceRoundTo: num(process.env.PRICE_ROUND_TO, personalMode ? 10 : 100),
  minTopup: num(process.env.MIN_TOPUP_UZS, 10000),
  welcomeBonus: num(process.env.WELCOME_BONUS_UZS, 0),
  paymentInstructions:
    process.env.PAYMENT_INSTRUCTIONS ||
    'Переведите сумму на карту 8600 0000 0000 0000 (Имя Фамилия) и укажите номер заявки в комментарии.',

  // Admin account created/updated on start.
  adminLogin: process.env.ADMIN_LOGIN || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',

  // Two-factor login via the owner's Telegram bot. The token can also be set in Settings.
  telegramBotToken: process.env.TELEGRAM_BOT_TOKEN || '',
  telegramApiBase: (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, ''),
  // Emergency switch if Telegram is unreachable: log in with the password only.
  twoFactorOff: bool(process.env.TWO_FACTOR_OFF, false),

  lowDiskGb: num(process.env.LOW_DISK_GB, 2), // warn the owner when less is free
  storeVideos: bool(process.env.STORE_VIDEOS, true),
  // «Скачать» sends the browser straight to the provider's file link when it still works.
  directDownloads: bool(process.env.DIRECT_DOWNLOADS, true),
  pollIntervalMs: num(process.env.POLL_INTERVAL_MS, 8000),
  cookieSecure: bool(process.env.COOKIE_SECURE, false),
  trustProxy: bool(process.env.TRUST_PROXY, false),
};

fs.mkdirSync(config.dataDir, { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'videos'), { recursive: true });
fs.mkdirSync(path.join(config.dataDir, 'assets'), { recursive: true });
