// «Монтаж»: put clips in order, trim them, add a voice, music and captions; the server makes one MP4.

const TX = {
  ru: {
    title: 'Монтаж', subtitle: 'Соберите клипы в готовый ролик: порядок, обрезка, озвучка, музыка и субтитры. Делается на вашем компьютере или сервере, бесплатно.',
    clips: 'Клипы', add: 'Добавить из медиатеки', upload: 'Загрузить', empty: 'Добавьте готовые видео или картинки — они пойдут друг за другом.',
    up: 'Раньше', down: 'Позже', remove: 'Убрать', mute: 'Без звука', from: 'С', to: 'До', shows: 'Показывать', sec: 'с',
    setFrom: 'Начать отсюда', setTo: 'Закончить здесь', choose: 'Выберите клип, чтобы посмотреть и обрезать',
    look: 'Вид', ratio: 'Формат', quality: 'Качество', fit: 'Кадр', cover: 'Заполнить (обрезать края)', contain: 'Целиком (размытый фон)',
    transition: 'Переход', none: 'Без перехода', fade: 'Плавный', black: 'Через чёрный',
    sound: 'Звук', voice: 'Озвучка', music: 'Музыка', noAudio: 'Нет', volume: 'Громкость', clipSound: 'Звук клипов', addAudio: 'Загрузить аудио',
    longVoice: 'Озвучка длиннее ролика на {n} с — конец не поместится.',
    captions: 'Субтитры', captionsHint: 'Каждая строка — отдельная надпись. Время распределится само по длине текста{by}. Можно вставить готовый SRT.',
    byVoice: ' на всю озвучку', byReel: ' на весь ролик', exact: 'Настроить время вручную', pos: 'Место', bottom: 'Внизу', middle: 'По центру', top: 'Вверху',
    name: 'Название', nameHint: 'Ролик', total: 'Длина ролика', make: 'Собрать ролик', making: 'Отправляем…', started: 'Ролик собирается — он появится в «Мои видео»',
    clear: 'Начать заново', clearAsk: 'Убрать все клипы и настройки?', full: 'Не больше {n} клипов', pickTitle: 'Добавить клипы', pickHint: 'Нажимайте по порядку. Можно добавить один файл несколько раз.', done: 'Готово', libEmpty: 'В медиатеке пока нет видео и картинок',
    noFf: 'Для сборки нужна бесплатная программа ffmpeg', noFfText: 'Её нужно установить один раз на компьютер, где работает ArtStudio, и перезапустить ArtStudio.', again: 'Проверить снова',
    install: 'Установить ffmpeg ({n} МБ)', installText: 'Нажмите кнопку — программа сама скачает ffmpeg из каталога PyPI, проверит и установит в папку данных. Это нужно один раз.', installing: 'Скачиваем и проверяем…', installed: 'Готово, можно собирать ролики', byHand: 'Установить вручную', askAdmin: 'Попросите администратора открыть эту страницу и установить ffmpeg.',
    fromVoice: 'Взять текст из озвучки', fromVoiceAsk: 'Заменить текст субтитров текстом озвучки?', style: 'Стиль', outline: 'Обводка', box: 'Плашка', plain: 'Тень', size: 'Размер', s: 'Мелкий', m: 'Средний', l: 'Крупный', color: 'Цвет', hiColor: 'Цвет слова', words: 'Выделять слова по очереди', tooMany: 'Слишком много субтитров с выделением слов. Выключите выделение или сократите текст.',
    playAll: 'Весь ролик', pause: 'Пауза', seek: 'Место в ролике', previewHint: 'Просмотр приблизительный: готовый ролик собирается точнее.',
    win: 'Откройте «Терминал» и выполните:', mac: 'Откройте «Терминал» и выполните (нужен Homebrew):', linux: 'Выполните на сервере:', stillNo: 'ffmpeg пока не найден',
    bad: 'Клип {n}: конец должен быть хотя бы на 0,5 с позже начала',
  },
  uz: {
    title: 'Montaj', subtitle: "Kliplarni tayyor rolikka yig'ing: tartib, kesish, ovoz, musiqa va subtitrlar. Kompyuteringiz yoki serveringizda bajariladi, bepul.",
    clips: 'Kliplar', add: "Mediatekadan qo'shish", upload: 'Yuklash', empty: "Tayyor video yoki rasmlarni qo'shing — ular ketma-ket boradi.",
    up: 'Oldinroq', down: 'Keyinroq', remove: 'Olib tashlash', mute: 'Ovozsiz', from: 'Dan', to: 'Gacha', shows: "Ko'rsatish", sec: 's',
    setFrom: 'Shu yerdan boshlash', setTo: 'Shu yerda tugatish', choose: "Ko'rish va kesish uchun klipni tanlang",
    look: "Ko'rinish", ratio: 'Format', quality: 'Sifat', fit: 'Kadr', cover: "To'ldirish (chetlari kesiladi)", contain: "To'liq (xira fon)",
    transition: "O'tish", none: "O'tishsiz", fade: 'Silliq', black: 'Qora orqali',
    sound: 'Ovoz', voice: 'Ovozlash', music: 'Musiqa', noAudio: "Yo'q", volume: 'Balandlik', clipSound: 'Kliplar ovozi', addAudio: 'Audio yuklash',
    longVoice: "Ovoz rolikdan {n} s uzun — oxiri sig'maydi.",
    captions: 'Subtitrlar', captionsHint: "Har bir qator — alohida yozuv. Vaqt matn uzunligiga qarab{by} o'zi taqsimlanadi. Tayyor SRT qo'yish mumkin.",
    byVoice: ' butun ovoz bo‘ylab', byReel: ' butun rolik bo‘ylab', exact: "Vaqtni qo'lda sozlash", pos: 'Joyi', bottom: 'Pastda', middle: "O'rtada", top: 'Tepada',
    name: 'Nomi', nameHint: 'Rolik', total: 'Rolik uzunligi', make: "Rolikni yig'ish", making: 'Yuborilmoqda…', started: "Rolik yig'ilmoqda — «Videolarim»da chiqadi",
    clear: 'Boshidan boshlash', clearAsk: 'Barcha klip va sozlamalar olib tashlansinmi?', full: "{n} tadan ko'p klip bo'lmaydi", pickTitle: "Kliplar qo'shish", pickHint: "Tartib bilan bosing. Bitta faylni bir necha marta qo'shish mumkin.", done: 'Tayyor', libEmpty: "Mediatekada hali video va rasm yo'q",
    noFf: "Yig'ish uchun bepul ffmpeg dasturi kerak", noFfText: "Uni ArtStudio ishlaydigan kompyuterga bir marta o'rnatib, ArtStudio ni qayta ishga tushiring.", again: 'Qayta tekshirish',
    install: "ffmpeg o'rnatish ({n} MB)", installText: "Tugmani bosing — dastur ffmpeg'ni PyPI katalogidan o'zi yuklab oladi, tekshiradi va ma'lumotlar papkasiga o'rnatadi. Bu bir marta kerak.", installing: 'Yuklab olinmoqda va tekshirilmoqda…', installed: "Tayyor, rolik yig'ish mumkin", byHand: "Qo'lda o'rnatish", askAdmin: "Administratordan shu sahifani ochib, ffmpeg o'rnatishni so'rang.",
    fromVoice: 'Matnni ovozdan olish', fromVoiceAsk: 'Subtitr matni ovoz matni bilan almashtirilsinmi?', style: 'Uslub', outline: 'Kontur', box: 'Fonli', plain: 'Soya', size: "O'lcham", s: 'Kichik', m: "O'rta", l: 'Katta', color: 'Rang', hiColor: "So'z rangi", words: "So'zlarni navbat bilan ajratish", tooMany: "So'zlari ajratilgan subtitrlar juda ko'p. Ajratishni o'chiring yoki matnni qisqartiring.",
    playAll: 'Butun rolik', pause: 'Pauza', seek: 'Rolikdagi joy', previewHint: "Ko'rish taxminiy: tayyor rolik aniqroq yig'iladi.",
    win: '«Terminal»ni oching va bajaring:', mac: '«Terminal»ni oching va bajaring (Homebrew kerak):', linux: 'Serverda bajaring:', stillNo: 'ffmpeg hali topilmadi',
    bad: "{n}-klip: oxiri boshidan kamida 0,5 s keyin bo'lishi kerak",
  },
};
const INSTALL = { win32: ['win', 'winget install Gyan.FFmpeg'], darwin: ['mac', 'brew install ffmpeg'] };

const KEY = 'vt_reel';
const EMPTY = { title: '', ratio: '9:16', quality: '1080P', fit: 'cover', transition: 'none', clips: [], clipVolume: 100, voice: null, music: null, captionText: '', captionPos: 'bottom', captionStyle: { look: 'outline', color: '#ffffff', size: 'm', words: false } };
const COLORS = ['#ffffff', '#ffd60a', '#5dff9b', '#38e8ff', '#ff69c7', '#ff5f5f'];
const MAX_FRAMES = 1500; // as on the server
const SIZES = {
  '720P': { '9:16': [720, 1280], '16:9': [1280, 720], '1:1': [720, 720], '4:5': [720, 900] },
  '1080P': { '9:16': [1080, 1920], '16:9': [1920, 1080], '1:1': [1080, 1080], '4:5': [1080, 1350] },
};
const MAX = 30;

const load = () => {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...EMPTY };
  }
};
const store = (r) => localStorage.setItem(KEY, JSON.stringify(r));
const srcOf = (ref) => (ref.startsWith('j:') ? `/api/jobs/${ref.slice(2)}/video` : `/api/assets/${encodeURIComponent(ref.slice(2))}/file`);

/** From a video's card: put it at the end of the reel. Returns how many clips there are. */
export function addClip(clip) {
  const r = load();
  if (r.clips.length < MAX) r.clips.push(clip);
  store(r);
  return r.clips.length;
}

/** «Изменить» on a finished reel: its project again. */
export function openReel(job) {
  const p = job.params?.reel;
  if (!p) return false;
  store({ ...EMPTY, ...p, title: job.prompt });
  return true;
}

// ---------------------------------------------------------------- captions

const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const two = (n) => String(n).padStart(2, '0');
  return `${two(Math.floor(ms / 3600000))}:${two(Math.floor(ms / 60000) % 60)}:${two(Math.floor(ms / 1000) % 60)},${String(ms % 1000).padStart(3, '0')}`;
};
const TIME = /(?:(\d+):)?(\d+):(\d+)[,.](\d{1,3})\s*-->\s*(?:(\d+):)?(\d+):(\d+)[,.](\d{1,3})/;
const secs = (h, m, s, ms) => Number(h || 0) * 3600 + Number(m) * 60 + Number(s) + Number(`0.${ms}`);

/** Long lines become several captions of about the same length, cut between words. */
function pieces(text, max = 60) {
  const aim = text.length / Math.ceil(text.length / max);
  const out = [];
  let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    if (cur && (cur.length >= aim || cur.length + w.length + 1 > max)) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out;
}

/** Text → [{ from, to, text }]: an SRT keeps its times, plain lines share `span` by their length. */
export function timeCaptions(text, span) {
  if (TIME.test(text)) {
    const list = text.replace(/\r/g, '').split(/\n\s*\n/).map((b) => {
      const lines = b.split('\n');
      const i = lines.findIndex((l) => TIME.test(l));
      if (i < 0) return null;
      const m = TIME.exec(lines[i]);
      return { from: secs(m[1], m[2], m[3], m[4]), to: secs(m[5], m[6], m[7], m[8]), text: lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim() };
    }).filter((c) => c?.text && c.to > c.from).sort((a, b) => a.from - b.from);
    // One at a time: a caption ends where the next begins.
    return list.map((c, i) => ({ ...c, to: Math.min(c.to, list[i + 1]?.from ?? Infinity) })).filter((c) => c.to > c.from);
  }
  const lines = text.split('\n').flatMap((l) => pieces(l.trim()));
  const weight = (l) => l.length + 6; // a short word still needs time to be read
  const all = lines.reduce((s, l) => s + weight(l), 0);
  let t = 0;
  return lines.map((l) => {
    const from = t;
    t += (span * weight(l)) / all;
    return { from, to: t, text: l };
  });
}

/** The words that are spoken, out of the request to the voice model: «Голосом @audio1 прочитай: «…»». */
export function spokenText(prompt) {
  const text = String(prompt || '');
  const quoted = /«([\s\S]+)»/.exec(text) || /“([\s\S]+)”/.exec(text) || /"([\s\S]+)"/.exec(text);
  const said = quoted ? quoted[1] : text.replace(/^[^:\n]*@(?:audio|video)\d+[^:\n]*:\s*/i, '').replace(/@(?:audio|video)\d+/gi, '');
  // A sentence a line: each becomes a caption.
  return said.replace(/([.!?…])[ \t]+(?=\S)/g, '$1\n').replace(/[ \t]+/g, ' ').split('\n').map((l) => l.trim()).filter((l) => /[\p{L}\p{N}]/u.test(l)).join('\n');
}

/** With `words` every word gets its own frame, longer words stay longer. */
export function captionFrames(list, words) {
  if (!words) return list;
  return list.flatMap((c) => {
    const all = c.text.split(/\s+/).filter(Boolean);
    const sum = all.reduce((s, w) => s + w.length + 2, 0);
    let t = c.from;
    return all.map((w, i) => {
      const from = t;
      t = i === all.length - 1 ? c.to : t + ((c.to - c.from) * (w.length + 2)) / sum;
      return { from, to: t, text: c.text, word: i };
    });
  });
}

const FONT = { s: 0.048, m: 0.06, l: 0.078 };
function drawCaption(canvas, cap, pos, style) {
  const { width: w, height: h } = canvas;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (!cap) return;
  const size = Math.round(Math.min(w, h) * (FONT[style.size] || FONT.m));
  g.font = `700 ${size}px Onest, Arial, sans-serif`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const lines = []; // each a list of words
  for (const row of cap.text.split('\n')) {
    let cur = [];
    for (const word of row.split(/\s+/).filter(Boolean)) {
      if (cur.length && g.measureText([...cur, word].join(' ')).width > w * 0.84) {
        lines.push(cur);
        cur = [word];
      } else cur.push(word);
    }
    if (cur.length) lines.push(cur);
  }
  const lh = size * 1.25;
  const half = (lh * (lines.length - 1)) / 2;
  // The lowest part of a vertical video is under the app's own buttons.
  const mid = pos === 'top' ? h * 0.14 + half : pos === 'middle' ? h / 2 : h * (h > w ? 0.78 : 0.88) - half;
  const rows = lines.map((l, i) => {
    const text = l.join(' ');
    const width = Math.min(g.measureText(text).width, w * 0.94);
    return { l, text, width, x: (w - width) / 2, y: mid - half + i * lh };
  });
  if (style.look === 'box') {
    const wide = Math.max(...rows.map((r) => r.width)) + size * 0.9;
    g.fillStyle = 'rgba(5,3,12,.78)';
    g.beginPath();
    g.roundRect((w - wide) / 2, mid - half - lh * 0.72, wide, lines.length * lh + lh * 0.44, size * 0.35);
    g.fill();
  }
  const lit = COLORS.includes(style.color) ? style.color : '#ffffff';
  let n = 0;
  for (const r of rows) {
    if (style.look === 'outline') {
      g.lineWidth = size * 0.22;
      g.strokeStyle = 'rgba(0,0,0,.85)';
      g.strokeText(r.text, r.x, r.y, r.width);
    }
    if (style.look === 'plain') Object.assign(g, { shadowColor: 'rgba(0,0,0,.9)', shadowBlur: size * 0.25, shadowOffsetY: size * 0.05 });
    g.fillStyle = cap.word == null ? lit : '#ffffff';
    g.fillText(r.text, r.x, r.y, r.width);
    g.shadowColor = 'transparent';
    if (cap.word >= n && cap.word < n + r.l.length) {
      const before = r.l.slice(0, cap.word - n).map((x) => `${x} `).join('');
      g.fillStyle = lit === '#ffffff' ? '#ffd60a' : lit;
      g.fillText(r.l[cap.word - n], r.x + g.measureText(before).width, r.y);
    }
    n += r.l.length;
  }
}

// ---------------------------------------------------------------- the page

export function mountReel(app, ctx) {
  const { api, esc, ic, toast, errText } = ctx;
  const tr = (k, v = {}) => String((TX[ctx.lang()] || TX.ru)[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '');
  app.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'reel';
  app.append(root);
  let R = load();
  let sel = 0;
  let library = [];
  let info = null;
  let alive = true;
  let busy = false;
  const lengths = new Map(); // ref → seconds of the file
  const $ = (s) => root.querySelector(s);
  const save = () => store(R);
  const n1 = (x) => (Math.round(x * 10) / 10).toString();

  const item = (ref) => library.find((x) => x.ref === ref);
  const nameOf = (c) => c.name || item(c.ref)?.name || '…';
  const picOf = (c) => (c.kind === 'image' ? srcOf(c.ref) : item(c.ref)?.poster || null);

  function measure(ref, kind) {
    if (!ref || kind === 'image' || lengths.has(ref)) return;
    lengths.set(ref, 0);
    const el = document.createElement(kind);
    el.preload = 'metadata';
    el.onloadedmetadata = () => {
      lengths.set(ref, Number.isFinite(el.duration) ? el.duration : 0);
      el.removeAttribute('src');
      if (alive) refresh();
    };
    el.src = srcOf(ref);
  }
  const clipLength = (c) => {
    if (c.kind === 'image') return Number(c.to) || 3;
    const len = lengths.get(c.ref) || 0;
    const end = c.to ? (len ? Math.min(c.to, len) : c.to) : len;
    return Math.max(0, end - (c.from || 0));
  };
  /** Where every clip starts in the reel, and the whole length — the same rules as on the server. */
  function plan() {
    const ls = R.clips.map(clipLength);
    const join = R.transition !== 'none' && ls.length > 1 ? Math.min(0.5, Math.min(...ls) / 2.5) : 0;
    let t = 0;
    const starts = ls.map((l, i) => { const at = t; t += l - (i < ls.length - 1 ? join : 0); return at; });
    return { starts, total: Math.max(0, t) };
  }
  const captionSpan = () => {
    const { total } = plan();
    const v = R.voice && lengths.get(R.voice.ref);
    return v ? Math.min(v, total) : total;
  };
  const captions = () => (R.captionText.trim() ? timeCaptions(R.captionText, captionSpan()) : []);
  const style = () => ({ ...EMPTY.captionStyle, ...R.captionStyle });
  /** The text of the chosen voice, when the voice was made here from a text. */
  const voiceText = () => spokenText(item(R.voice?.ref)?.said);

  // ---- drawing
  const seg = (key, options) => `<div class="chips" role="group">${options.map(([v, label]) => `<button type="button" class="chip ${R[key] === v ? 'active' : ''}" data-set="${key}" data-v="${v}" aria-pressed="${R[key] === v}">${esc(label)}</button>`).join('')}</div>`;
  const clipRow = (c, i) => {
    const pic = picOf(c);
    return `<li class="reel-clip ${i === sel ? 'active' : ''}" data-clip="${i}" draggable="true">
      <button type="button" class="reel-thumb" data-sel="${i}" aria-label="${esc(nameOf(c))}">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy" />` : ic(c.kind === 'image' ? 'image' : 'video')}<b>${i + 1}</b></button>
      <div class="reel-clip-body">
        <div class="cv-ellipsis small">${esc(nameOf(c).slice(0, 90))}</div>
        <div class="reel-trim small">
          ${c.kind === 'image'
            ? `<label>${tr('shows')} <input class="input input-sm" type="number" min="0.5" max="60" step="0.5" data-f="to" data-i="${i}" value="${c.to || 3}" /> ${tr('sec')}</label>`
            : `<label>${tr('from')} <input class="input input-sm" type="number" min="0" step="0.1" data-f="from" data-i="${i}" value="${c.from || 0}" /></label>
               <label>${tr('to')} <input class="input input-sm" type="number" min="0" step="0.1" data-f="to" data-i="${i}" value="${c.to || ''}" placeholder="${lengths.get(c.ref) ? n1(lengths.get(c.ref)) : ''}" /> ${tr('sec')}</label>
               <label class="reel-check"><input type="checkbox" data-f="mute" data-i="${i}" ${c.mute ? 'checked' : ''} /> ${tr('mute')}</label>`}
        </div>
      </div>
      <div class="reel-clip-act">
        <button type="button" class="btn btn-sm btn-ghost" data-move="-1" data-i="${i}" ${i ? '' : 'disabled'} title="${tr('up')}" aria-label="${tr('up')}">↑</button>
        <button type="button" class="btn btn-sm btn-ghost" data-move="1" data-i="${i}" ${i < R.clips.length - 1 ? '' : 'disabled'} title="${tr('down')}" aria-label="${tr('down')}">↓</button>
        <button type="button" class="btn btn-sm btn-ghost" data-del="${i}" title="${tr('remove')}" aria-label="${tr('remove')}">✕</button>
      </div></li>`;
  };
  const track = (key) => {
    const list = library.filter((x) => x.kind === 'audio');
    const v = R[key];
    return `<div class="field"><label class="label" for="reel-${key}">${tr(key)}</label>
      <div class="row"><select class="select" id="reel-${key}" data-track="${key}"><option value="">${tr('noAudio')}</option>
        ${v && !list.some((x) => x.ref === v.ref) ? `<option value="${esc(v.ref)}" selected>…</option>` : ''}
        ${list.map((x) => `<option value="${esc(x.ref)}" ${v?.ref === x.ref ? 'selected' : ''}>${esc((x.name || x.id).slice(0, 60))}</option>`).join('')}</select>
      <label class="btn btn-sm btn-ghost" title="${tr('addAudio')}">${ic('upload')}<input type="file" accept="audio/*" hidden data-upaudio="${key}" /></label></div>
      ${v ? `<label class="reel-vol small">${tr('volume')} <input type="range" min="0" max="200" step="5" value="${v.volume}" data-vol="${key}" /> <span>${v.volume}%</span></label>` : ''}</div>`;
  };

  const styleSeg = (key, values) => `<div class="chips" role="group">${values.map((v) => `<button type="button" class="chip ${style()[key] === v ? 'active' : ''}" data-style="${key}" data-v="${v}" aria-pressed="${style()[key] === v}">${tr(v)}</button>`).join('')}</div>`;

  function drawNoFf() {
    const [k, cmd] = INSTALL[info.platform] || ['linux', 'sudo apt install -y ffmpeg'];
    const { mb, busy: going, percent, error } = info.install || {};
    const hand = `<p class="muted">${tr('noFfText')}</p><p class="small">${tr(k)}</p><pre>${esc(cmd)}</pre>
      <button type="button" class="btn btn-ghost" data-again>${tr('again')}</button>`;
    const auto = going
      ? `<p class="muted" role="status">${tr('installing')} ${percent}%</p><div class="progress"><i style="width:${Math.max(4, percent)}%"></i></div>`
      : `<p class="muted">${tr('installText')}</p>${error ? `<p class="reel-warn small" role="alert">${esc(error)}</p>` : ''}
        <button type="button" class="btn btn-primary" data-install>${ic('download')}${tr('install', { n: mb })}</button>
        <details class="reel-hand" ${error ? 'open' : ''}><summary class="small muted">${tr('byHand')}</summary>${hand}</details>`;
    root.innerHTML = `<div class="page-head"><div><h1>${tr('title')}</h1></div></div>
      <div class="card reel-noff"><h3>${tr('noFf')}</h3>${!ctx.admin() ? `<p class="muted">${tr('askAdmin')}</p>` : mb ? auto : hand}</div>`;
    if (going) setTimeout(followInstall, 1000);
  }
  async function followInstall() {
    if (!alive) return;
    info = await api('GET', '/api/reels').catch(() => info);
    if (info.ready) toast(tr('installed'), 'ok');
    draw();
  }

  function draw() {
    if (!alive) return;
    stopPlay();
    sel = Math.max(0, Math.min(sel, R.clips.length - 1));
    if (info && !info.ready) {
      return drawNoFf();
    }
    root.innerHTML = `
      <div class="page-head"><div><h1>${tr('title')}</h1><p class="muted hide-m">${tr('subtitle')}</p></div>
        ${R.clips.length ? `<button type="button" class="btn btn-ghost btn-sm" data-clear>${tr('clear')}</button>` : ''}</div>
      <div class="reel-cols">
        <div class="reel-main">
          <section class="card"><div class="reel-head"><h3>${tr('clips')}</h3>
            <div class="row"><button type="button" class="btn btn-sm btn-primary" data-pick>${ic('folder')}${tr('add')}</button>
            <label class="btn btn-sm btn-ghost">${ic('upload')}${tr('upload')}<input type="file" accept="video/mp4,video/quicktime,image/png,image/jpeg,image/webp" multiple hidden data-upclip /></label></div></div>
            ${R.clips.length ? `<ol class="reel-clips">${R.clips.map(clipRow).join('')}</ol>` : `<div class="empty"><div class="big">${ic('film')}</div><p class="muted">${tr('empty')}</p></div>`}</section>
          <section class="card"><h3>${tr('look')}</h3><div class="reel-grid">
            <div class="field"><span class="label">${tr('ratio')}</span>${seg('ratio', ['9:16', '16:9', '1:1', '4:5'].map((x) => [x, x]))}</div>
            <div class="field"><span class="label">${tr('quality')}</span>${seg('quality', [['1080P', '1080p'], ['720P', '720p']])}</div>
            <div class="field"><span class="label">${tr('fit')}</span>${seg('fit', ['cover', 'contain'].map((x) => [x, tr(x)]))}</div>
            <div class="field"><span class="label">${tr('transition')}</span>${seg('transition', ['none', 'fade', 'black'].map((x) => [x, tr(x)]))}</div></div></section>
          <section class="card"><h3>${tr('sound')}</h3><div class="reel-grid">${track('voice')}${track('music')}
            <div class="field"><span class="label">${tr('clipSound')}</span><label class="reel-vol small">${tr('volume')} <input type="range" min="0" max="200" step="5" value="${R.clipVolume}" data-vol="clip" /> <span>${R.clipVolume}%</span></label></div></div>
            <p class="small reel-warn" id="reelWarn"></p></section>
          <section class="card"><h3>${tr('captions')}</h3>
            <p class="dim small" id="reelCapHint"></p>
            ${voiceText() ? `<button type="button" class="btn btn-sm btn-ghost reel-fromvoice" data-fromvoice>${ic('mic')}${tr('fromVoice')}</button>` : ''}
            <textarea class="textarea" id="reelText" rows="5">${esc(R.captionText)}</textarea>
            <div class="row reel-caprow">${seg('captionPos', ['bottom', 'middle', 'top'].map((x) => [x, tr(x)]))}<button type="button" class="btn btn-sm btn-ghost" data-exact>${ic('clock')}${tr('exact')}</button></div>
            <div class="reel-grid reel-style">
              <div class="field"><span class="label">${tr('style')}</span>${styleSeg('look', ['outline', 'box', 'plain'])}</div>
              <div class="field"><span class="label">${tr('size')}</span>${styleSeg('size', ['s', 'm', 'l'])}</div>
              <div class="field"><span class="label">${tr(style().words ? 'hiColor' : 'color')}</span><div class="reel-colors">${COLORS.map((c) => `<button type="button" class="reel-color ${style().color === c ? 'active' : ''}" data-style="color" data-v="${c}" style="background:${c}" aria-label="${c}" aria-pressed="${style().color === c}"></button>`).join('')}</div></div>
              <label class="reel-check small"><input type="checkbox" data-words ${style().words ? 'checked' : ''} /> ${tr('words')}</label></div></section>
        </div>
        <aside class="reel-side"><div class="card reel-sticky">
          <div class="reel-view ${R.fit}" style="aspect-ratio:${R.ratio.replace(':', ' / ')}" id="reelView"></div>
          <div class="reel-play" ${R.clips.length ? '' : 'hidden'}>
            <button type="button" class="btn btn-sm" data-playall title="${tr('previewHint')}"></button>
            <input type="range" id="reelSeek" min="0" max="1000" value="0" aria-label="${tr('seek')}" /><span class="small muted nowrap" id="reelTime"></span></div>
          <div class="row reel-cut" id="reelCut"></div>
          <div class="field"><label class="label" for="reelTitle">${tr('name')}</label><input class="input" id="reelTitle" maxlength="200" placeholder="${tr('nameHint')}" value="${esc(R.title)}" /></div>
          <div class="row reel-total"><span class="muted">${tr('total')}</span><b id="reelTotal"></b></div>
          <button type="button" class="btn btn-primary btn-block" data-make ${R.clips.length && !busy ? '' : 'disabled'}>${ic('film')}${tr(busy ? 'making' : 'make')}</button>
        </div></aside>
      </div>`;
    drawView();
    refresh();
    paintPlay();
  }

  /** The chosen clip in the reel's frame, with the caption of that moment. */
  function drawView() {
    const c = R.clips[sel];
    const box = $('#reelView');
    if (!box) return;
    box.innerHTML = c
      ? `${c.kind === 'image' ? `<img src="${esc(srcOf(c.ref))}" alt="" />` : `<video src="${esc(srcOf(c.ref))}#t=${c.from || 0.1}" controls playsinline preload="metadata"></video>`}<canvas width="360" height="${Math.round((360 * SIZES['720P'][R.ratio][1]) / SIZES['720P'][R.ratio][0])}"></canvas>`
      : `<div class="muted small">${tr('choose')}</div>`;
    const v = box.querySelector('video');
    v?.addEventListener('timeupdate', caption);
    v?.addEventListener('play', () => { if (v.currentTime < (c.from || 0) - 0.05 || (c.to && v.currentTime >= c.to)) v.currentTime = c.from || 0; });
    v?.addEventListener('timeupdate', () => { if (c.to && !v.paused && v.currentTime >= c.to) v.pause(); });
    $('#reelCut').innerHTML = c?.kind === 'video' ? `<button type="button" class="btn btn-sm btn-ghost" data-cut="from">${tr('setFrom')}</button><button type="button" class="btn btn-sm btn-ghost" data-cut="to">${tr('setTo')}</button>` : '';
    caption();
  }
  function caption() {
    const cv = $('#reelView canvas');
    if (!cv) return;
    const c = R.clips[sel];
    const at = plan().starts[sel] + Math.max(0, ($('#reelView video')?.currentTime || 0) - (c.from || 0));
    showCaption(cv, at);
  }
  const showCaption = (cv, at) => drawCaption(cv, captionFrames(captions(), style().words).find((x) => at >= x.from && at < x.to), R.captionPos, style());

  // ---- the whole reel, played from the clips themselves
  let P = null; // { t, on, cur, els, raf, last, voice, music, plan }
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const canPlay = () => R.clips.length > 0 && R.clips.every((c) => clipLength(c) > 0);
  function paintPlay() {
    const b = $('[data-playall]');
    if (!b) return;
    b.disabled = !canPlay();
    b.innerHTML = P?.on ? `❚❚ ${tr('pause')}` : `▶ ${tr('playAll')}`;
    const { total } = plan();
    $('#reelTime').textContent = `${clock(P?.t || 0)} / ${clock(total)}`;
    if (document.activeElement !== $('#reelSeek') || P?.on) $('#reelSeek').value = total ? Math.round((1000 * (P?.t || 0)) / total) : 0;
  }
  function stopPlay() {
    if (!P) return;
    cancelAnimationFrame(P.raf);
    for (const el of [...P.els.values(), P.voice, P.music]) if (el?.pause) { el.pause(); el.removeAttribute('src'); el.load(); }
    P = null;
  }
  function pausePlay() {
    P.on = false;
    cancelAnimationFrame(P.raf);
    for (const el of [...P.els.values(), P.voice, P.music]) el?.pause?.();
    paintPlay();
  }
  function playFrom(t0) {
    stopPlay();
    const pl = plan();
    const lens = R.clips.map(clipLength);
    const join = R.transition !== 'none' && lens.length > 1 ? pl.starts[0] + lens[0] - pl.starts[1] : 0;
    const box = $('#reelView');
    const first = t0 >= pl.total - 0.1 ? 0 : t0;
    box.innerHTML = '<div class="reel-black"></div><canvas width="360" height="' + Math.round((360 * SIZES['720P'][R.ratio][1]) / SIZES['720P'][R.ratio][0]) + '"></canvas>';
    $('#reelCut').innerHTML = '';
    const p = P = { t: first, on: true, cur: 0, els: new Map(), last: performance.now(), voice: null, music: null };
    const ensure = (i) => {
      const c = R.clips[i];
      if (!c || p.els.has(i)) return p.els.get(i);
      const el = document.createElement(c.kind === 'image' ? 'img' : 'video');
      if (c.kind === 'video') {
        Object.assign(el, { preload: 'auto', playsInline: true, muted: Boolean(c.mute), volume: Math.min(1, R.clipVolume / 100) });
        el.currentTime = c.from || 0;
      }
      el.src = srcOf(c.ref);
      el.style.opacity = 0;
      box.insertBefore(el, box.querySelector('.reel-black'));
      p.els.set(i, el);
      return el;
    };
    const begin = (i, offset) => {
      p.cur = i;
      const el = ensure(i);
      if (!el.play) return;
      if (offset > 0.05) el.currentTime = (R.clips[i].from || 0) + offset;
      el.play().catch(() => {});
    };
    for (const k of ['voice', 'music']) {
      if (!R[k]) continue;
      p[k] = new Audio(srcOf(R[k].ref));
      p[k].volume = Math.min(1, R[k].volume / 100);
      p[k].loop = k === 'music';
    }
    const sound = (el, k, moving) => {
      if (!el) return;
      const len = lengths.get(R[k].ref) || 0;
      if (!moving || !len || (k === 'voice' && p.t >= len)) return el.pause();
      const at = p.t % len;
      if (Math.abs(el.currentTime - at) > 0.3) el.currentTime = at;
      if (el.paused) el.play().catch(() => {});
    };
    begin(Math.max(0, pl.starts.findLastIndex((s) => s <= first)), first - pl.starts[Math.max(0, pl.starts.findLastIndex((s) => s <= first))]);
    const tick = (time) => {
      if (P !== p || !p.on) return;
      if (!root.isConnected) return stopPlay();
      const dt = Math.min(0.25, (time - p.last) / 1000);
      p.last = time;
      const c = R.clips[p.cur];
      const el = p.els.get(p.cur);
      // The clip itself is the clock, so a slow download only pauses the show.
      const waits = el.play && !el.ended && (el.readyState < 3 || el.seeking);
      if (!el.play || el.ended || el.error) p.t += dt;
      else if (!waits) p.t = Math.max(p.t, pl.starts[p.cur] + el.currentTime - (c.from || 0));
      if (p.t >= pl.total) {
        p.t = pl.total;
        pausePlay();
        return;
      }
      if (p.cur + 1 < R.clips.length) {
        if (p.t > pl.starts[p.cur + 1] - 4) ensure(p.cur + 1);
        if (p.t >= pl.starts[p.cur + 1]) begin(p.cur + 1, 0);
      }
      const k = join && p.cur ? Math.min(1, (p.t - pl.starts[p.cur]) / join) : 1;
      for (const [i, x] of p.els) {
        if (i < p.cur && k >= 1) {
          x.pause?.();
          x.remove();
          p.els.delete(i);
        } else x.style.opacity = i > p.cur ? 0 : i < p.cur ? 1 : R.transition === 'black' ? Number(k > 0.5) : k;
      }
      box.querySelector('.reel-black').style.opacity = R.transition === 'black' && k < 1 ? 1 - Math.abs(2 * k - 1) : 0;
      sound(p.voice, 'voice', !waits);
      sound(p.music, 'music', !waits);
      showCaption(box.querySelector('canvas'), p.t);
      paintPlay();
      p.raf = requestAnimationFrame(tick);
    };
    p.raf = requestAnimationFrame(tick);
    paintPlay();
  }

  /** Numbers that depend on the lengths of the files, without redrawing the inputs. */
  function refresh() {
    if (!alive || !$('#reelTotal')) return;
    const { total } = plan();
    $('#reelTotal').textContent = `${Math.floor(total / 60)}:${String(Math.floor(total % 60)).padStart(2, '0')}`;
    const voice = R.voice && lengths.get(R.voice.ref);
    $('#reelWarn').textContent = voice && total && voice > total + 0.2 ? tr('longVoice', { n: n1(voice - total) }) : '';
    $('#reelCapHint').textContent = tr('captionsHint', { by: tr(voice ? 'byVoice' : 'byReel') });
    for (const el of root.querySelectorAll('input[data-f="to"]')) {
      const len = lengths.get(R.clips[el.dataset.i]?.ref);
      if (len) el.placeholder = n1(len);
    }
    if (!P) caption();
    paintPlay();
  }
  const change = () => { save(); draw(); };

  // ---- actions
  async function loadLibrary() {
    library = (await api('GET', '/api/assets')).assets;
    for (const c of R.clips) { if (!c.name) c.name = item(c.ref)?.name; measure(c.ref, c.kind); }
    for (const k of ['voice', 'music']) if (R[k]) measure(R[k].ref, 'audio');
  }
  function push(a) {
    if (R.clips.length >= MAX) return toast(tr('full', { n: MAX }), 'error');
    R.clips.push({ ref: a.ref, kind: a.kind, name: (a.name || '').slice(0, 120), ...(a.kind === 'image' ? { to: 3 } : {}) });
    sel = R.clips.length - 1;
    measure(a.ref, a.kind);
    return true;
  }
  async function upload(file) {
    const res = await fetch('/api/uploads', { method: 'POST', headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent(file.name) }, body: file });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);
    library.unshift(data.asset);
    return data.asset;
  }
  function pick() {
    const list = library.filter((x) => ['video', 'image'].includes(x.kind));
    const body = ctx.openModal(`<h3 style="margin:0 0 6px">${tr('pickTitle')}</h3><div class="dim small" style="margin-bottom:14px">${tr('pickHint')}</div>
      ${list.length ? `<div class="lib-grid">${list.map((a) => `<button type="button" class="lib-item" data-ref="${esc(a.ref)}">
        ${a.kind === 'image' || a.poster ? `<img src="${esc(a.poster || a.url)}" alt="" loading="lazy" />` : `<video src="${esc(a.url)}#t=0.1" muted preload="metadata"></video>`}
        <span>${esc((a.name || '').slice(0, 28))}</span></button>`).join('')}</div>` : `<div class="empty">${tr('libEmpty')}</div>`}
      <div style="margin-top:14px;text-align:right"><button type="button" class="btn btn-primary" data-pickdone>${tr('done')}</button></div>`, { wide: true });
    body.addEventListener('click', (e) => {
      if (e.target.closest('[data-pickdone]')) return ctx.closeModal();
      const b = e.target.closest('[data-ref]');
      if (b && push(item(b.dataset.ref))) {
        b.classList.add('picked');
        change();
      }
    });
  }
  async function make() {
    if (busy) return;
    const wrong = R.clips.findIndex((c) => c.kind === 'video' && c.to && c.to - (c.from || 0) < 0.5);
    if (wrong >= 0) return toast(tr('bad', { n: wrong + 1 }), 'error');
    busy = true;
    draw();
    try {
      await document.fonts.load('700 40px Onest', 'Аа Oo').catch(() => {});
      const [w, h] = SIZES[R.quality][R.ratio];
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      const { total } = plan();
      const frames = captionFrames(captions().filter((c) => !total || c.from < total), style().words);
      const caps = [];
      let bytes = 0;
      for (const [i, c] of frames.entries()) {
        drawCaption(cv, c, R.captionPos, style());
        caps.push({ from: c.from, to: c.to, png: cv.toDataURL('image/png') });
        bytes += caps[i].png.length;
        if (frames.length > MAX_FRAMES || bytes > 55e6) throw new Error(tr('tooMany'));
        if (i % 20 === 19) await new Promise((f) => setTimeout(f)); // the page stays alive
      }
      const { job } = await api('POST', '/api/reels', { ...R, clips: R.clips.map(({ ref, from, to, mute }) => ({ ref, from, to: to || null, mute })), captions: caps, folderId: ctx.folderId() || undefined });
      toast(tr('started'), 'ok');
      ctx.onJob(job);
    } catch (err) {
      toast(errText(err), 'error', 8000);
    } finally {
      busy = false;
      draw();
    }
  }

  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.set) { R[d.set] = d.v; return change(); }
    if (d.style) { R.captionStyle = { ...style(), [d.style]: d.v }; return change(); }
    if ('playall' in d) return P?.on ? pausePlay() : playFrom(P?.t || 0);
    if ('fromvoice' in d) {
      if (R.captionText.trim() && !confirm(tr('fromVoiceAsk'))) return;
      R.captionText = voiceText();
      return change();
    }
    if ('install' in d) {
      b.disabled = true;
      try {
        info.install = (await api('POST', '/api/admin/ffmpeg')).install;
      } catch (err) {
        toast(errText(err), 'error', 8000);
      }
      return draw();
    }
    if (d.sel != null) { sel = Number(d.sel); return draw(); }
    if (d.move) {
      const i = Number(d.i);
      const j = i + Number(d.move);
      [R.clips[i], R.clips[j]] = [R.clips[j], R.clips[i]];
      sel = j;
      return change();
    }
    if (d.del != null) { R.clips.splice(Number(d.del), 1); return change(); }
    if (d.cut) {
      const c = R.clips[sel];
      c[d.cut] = Math.round($('#reelView video').currentTime * 10) / 10;
      if (d.cut === 'from' && c.to && c.to <= c.from) c.to = null;
      return change();
    }
    if ('pick' in d) return pick();
    if ('make' in d) return make();
    if ('clear' in d && confirm(tr('clearAsk'))) { R = { ...EMPTY, clips: [] }; return change(); }
    if ('exact' in d && R.captionText.trim()) {
      R.captionText = captions().map((c, i) => `${i + 1}\n${stamp(c.from)} --> ${stamp(c.to)}\n${c.text}`).join('\n\n');
      return change();
    }
    if ('again' in d) {
      b.disabled = true;
      info = await api('GET', '/api/reels?again=1').catch(() => info);
      if (!info.ready) toast(tr('stillNo'), 'error');
      draw();
    }
  });
  root.addEventListener('change', async (e) => {
    const el = e.target;
    const d = el.dataset;
    if (d.f) {
      const c = R.clips[d.i];
      c[d.f] = d.f === 'mute' ? el.checked : el.value === '' ? null : Math.max(0, Number(el.value));
      sel = Number(d.i);
      return change();
    }
    if ('words' in d) { R.captionStyle = { ...style(), words: el.checked }; return change(); }
    if (el.id === 'reelSeek') return playFrom((plan().total * el.value) / 1000);
    if (d.track) {
      R[d.track] = el.value ? { ref: el.value, volume: R[d.track]?.volume ?? (d.track === 'music' ? 30 : 100) } : null;
      measure(R[d.track]?.ref, 'audio');
      return change();
    }
    if ('upclip' in d || d.upaudio) {
      const files = [...el.files];
      el.value = '';
      try {
        for (const f of files) {
          const a = await upload(f);
          if (d.upaudio) {
            R[d.upaudio] = { ref: a.ref, volume: d.upaudio === 'music' ? 30 : 100 };
            measure(a.ref, 'audio');
          } else push(a);
        }
      } catch (err) {
        toast(err.message, 'error', 8000);
      }
      change();
    }
  });
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'reelText') { R.captionText = el.value; save(); if (!P) caption(); }
    if (el.id === 'reelTitle') { R.title = el.value; save(); }
    if (el.dataset.vol) {
      const v = Number(el.value);
      if (el.dataset.vol === 'clip') R.clipVolume = v;
      else R[el.dataset.vol].volume = v;
      el.nextElementSibling.textContent = `${v}%`;
      save();
    }
  });
  // Drag a clip onto another one's place.
  let drag = null;
  root.addEventListener('dragstart', (e) => { drag = e.target.closest?.('[data-clip]')?.dataset.clip ?? null; });
  root.addEventListener('dragover', (e) => { if (drag != null && e.target.closest('[data-clip]')) e.preventDefault(); });
  root.addEventListener('drop', (e) => {
    const to = e.target.closest('[data-clip]');
    if (drag == null || !to) return;
    e.preventDefault();
    R.clips.splice(Number(to.dataset.clip), 0, ...R.clips.splice(Number(drag), 1));
    sel = Number(to.dataset.clip);
    drag = null;
    change();
  });

  draw();
  document.fonts.load('700 40px Onest', 'Аа Oo').then(() => alive && caption()).catch(() => {});
  Promise.all([api('GET', '/api/reels').then((r) => { info = r; }), loadLibrary()]).catch((err) => toast(errText(err), 'error')).finally(draw);
  return () => { stopPlay(); alive = false; };
}
