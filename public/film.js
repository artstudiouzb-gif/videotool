// «Ролик из идеи»: idea → scenes → a frame for each → a video from each frame → «Монтаж».
// Every step shows its price before the press; every scene can be changed or made again alone.
import { ic } from './icons.js';
import { openPicker, groupBadge } from './picker.js';
import { openHeroes, heroText } from './heroes.js';
import { startReel } from './reel.js';

const TX = {
  ru: {
    title: 'Ролик из идеи', sub: 'Опишите идею. ИИ напишет сцены, студия сделает кадры и оживит их, а готовые клипы соберутся в «Монтаже».', idea: 'Идея ролика', ideaPh: 'Например: реклама чайханы в Самарканде. Утро, повар готовит плов, друзья собираются за столом, в конце приглашение зайти',
    ratio: 'Формат', length: 'Длина', sec: '{n} с', lang: 'Язык текста', voice: 'Текст диктора', voiceHint: 'слова для озвучки и субтитров', heroes: 'Герои', heroAdd: 'Добавить героев', write: 'Написать сценарий', rewrite: 'Написать заново', writing: 'Пишу сценарий…', rewriteAsk: 'Заменить сцены новыми? Готовые кадры и видео останутся в медиатеке.', writeHint: 'Сценарий пишет ИИ из «Улучшить», обычно это копейки.',
    models: 'Чем создавать', image: 'Кадры', video: 'Видео', perPhoto: 'за кадр', perScene: 'за {n} с', look: 'Общий стиль всех кадров', scenes: 'Сцены', total: 'Осталось создать', all: 'всего', of: '{a} из {b}', free: 'Всё готово',
    makeFrames: 'Создать кадры · {n}', makeVideos: 'Оживить кадры · {n}', toReel: 'Собрать в «Монтаже»', toVoice: 'Озвучить текст', voiceTitle: 'Открыть «Озвучку» с текстом диктора', reelAsk: 'В «Монтаже» уже есть ролик. Заменить его этим?', reelPart: 'Готовы не все сцены ({a} из {b}). Собрать из готовых?',
    scene: 'Сцена {n}', secs: 'секунд', line: 'Диктор', frameText: 'Что в кадре', motion: 'Что происходит', details: 'Описания для ИИ', frame: 'Кадр', frameAgain: 'Кадр заново', clip: 'Видео', clipAgain: 'Видео заново', up: 'Выше', down: 'Ниже', del: 'Удалить сцену', delAsk: 'Удалить сцену? Готовые файлы останутся в медиатеке.', add: 'Добавить сцену', noFrame: 'Кадра пока нет', makingFrame: 'Создаётся кадр…', makingVideo: 'Создаётся видео…', failed: 'Не получилось: {e}', review: 'Сервис не подтвердил задачу. Проверьте её в «Мои видео»', stale: 'Кадр изменился, видео снято по старому',
    mine: 'Мои ролики', fresh: 'Новый ролик', delFilm: 'Удалить ролик', delFilmAsk: 'Удалить этот сценарий? Кадры и видео останутся.', untitled: 'Без названия', name: 'Название', noModels: 'Сейчас нет подходящих моделей. Проверьте ключи в «Настройках».', heroGone: '{n} не поместится: модель кадров берёт до {m} фото', started: 'Отправлено: {n}', overBudget: '{msg}\n\nВсё равно создать?', needImage: 'Опишите, что в кадре', saveFail: 'Не сохранилось: {e}', max: 'Больше 10 сцен нельзя', back: 'Кадр', play: 'Смотреть видео', snap: 'модель сделает {n} с',
  },
  uz: {
    title: "G'oyadan rolik", sub: "G'oyani yozing. Sun'iy intellekt sahnalarni yozadi, studiya kadrlarni yaratib jonlantiradi, tayyor kliplar «Montaj»da yig'iladi.", idea: "Rolik g'oyasi", ideaPh: "Masalan: Samarqanddagi choyxona reklamasi. Tong, oshpaz osh damlaydi, do'stlar stol atrofida yig'iladi, oxirida taklif",
    ratio: 'Format', length: 'Uzunligi', sec: '{n} s', lang: 'Matn tili', voice: 'Diktor matni', voiceHint: 'ovozlash va subtitr uchun', heroes: 'Qahramonlar', heroAdd: "Qahramon qo'shish", write: 'Ssenariy yozish', rewrite: 'Qaytadan yozish', writing: 'Ssenariy yozilmoqda…', rewriteAsk: 'Sahnalar yangisiga almashtirilsinmi? Tayyor kadr va videolar mediatekada qoladi.', writeHint: "Ssenariyni «Yaxshilash»dagi sun'iy intellekt yozadi, bu juda arzon.",
    models: 'Nima bilan yaratish', image: 'Kadrlar', video: 'Video', perPhoto: 'kadr uchun', perScene: '{n} s uchun', look: 'Barcha kadrlarning umumiy uslubi', scenes: 'Sahnalar', total: 'Yaratish qoldi', all: 'jami', of: '{a} / {b}', free: 'Hammasi tayyor',
    makeFrames: 'Kadrlarni yaratish · {n}', makeVideos: 'Kadrlarni jonlantirish · {n}', toReel: "«Montaj»da yig'ish", toVoice: 'Matnni ovozlash', voiceTitle: '«Ovozlash»ni diktor matni bilan ochish', reelAsk: '«Montaj»da rolik bor. Shunga almashtirilsinmi?', reelPart: "Hamma sahna tayyor emas ({a} / {b}). Tayyorlaridan yig'ilsinmi?",
    scene: '{n}-sahna', secs: 'soniya', line: 'Diktor', frameText: 'Kadrda nima bor', motion: "Nima bo'ladi", details: "Sun'iy intellekt uchun tavsiflar", frame: 'Kadr', frameAgain: 'Kadr qaytadan', clip: 'Video', clipAgain: 'Video qaytadan', up: 'Yuqoriga', down: 'Pastga', del: "Sahnani o'chirish", delAsk: "Sahna o'chirilsinmi? Tayyor fayllar mediatekada qoladi.", add: "Sahna qo'shish", noFrame: "Hali kadr yo'q", makingFrame: 'Kadr yaratilmoqda…', makingVideo: 'Video yaratilmoqda…', failed: "Bo'lmadi: {e}", review: 'Xizmat vazifani tasdiqlamadi. «Videolarim»da tekshiring', stale: "Kadr o'zgardi, video eskisidan olingan",
    mine: 'Roliklarim', fresh: 'Yangi rolik', delFilm: "Rolikni o'chirish", delFilmAsk: "Bu ssenariy o'chirilsinmi? Kadr va videolar qoladi.", untitled: 'Nomsiz', name: 'Nomi', noModels: "Hozir mos model yo'q. «Sozlamalar»da kalitlarni tekshiring.", heroGone: "{n} sig'maydi: kadr modeli {m} tagacha rasm oladi", started: 'Yuborildi: {n}', overBudget: '{msg}\n\nBaribir yaratilsinmi?', needImage: "Kadrda nima borligini yozing", saveFail: 'Saqlanmadi: {e}', max: "10 tadan ko'p sahna bo'lmaydi", back: 'Kadr', play: "Videoni ko'rish", snap: 'model {n} s qiladi',
  },
};

const ACTIVE = new Set(['submitting', 'queued', 'in_progress']);
const RATIOS = ['9:16', '16:9', '1:1'];
const LENGTHS = [15, 30, 45, 60];
const MAX_SCENES = 10;
const EMPTY = { title: '', idea: '', seconds: 30, ratio: '9:16', lang: 'ru', voice: true, heroes: [], look: '', scenes: [], imageModel: null, imageRes: null, videoModel: null, videoRes: null, auto: true };
const RANK = { '512': 0.5, '1K': 1, '1080P': 1, '1.5K': 1.5, '2K': 2, '3K': 2.5, '4K': 3, '8K': 4 };
const rank = (r) => RANK[String(r).toUpperCase()] ?? 0;
const fileUrl = (id) => `/api/assets/${encodeURIComponent(id)}/file`;
const LAST = 'vt_film';

/** The length this model can make that is nearest to the scene's, not shorter where possible. */
export const snap = (durations, seconds) => {
  const up = durations.filter((d) => d >= seconds);
  return up.length ? Math.min(...up) : Math.max(...durations);
};

/** The request text for a scene's frame: { prompt, images }. maxImages: how many photos the model takes. */
export function frameRequest(scene, look, heroes, maxImages) {
  const images = [];
  let prompt = scene.image.trim();
  const left = [];
  for (const h of heroes.filter((x) => scene.who?.includes(x.id) && x.refs.length)) {
    const refs = h.refs.slice(0, Math.max(0, maxImages - images.length));
    if (!refs.length) { left.push(h.name); continue; }
    prompt = heroText(prompt, { ...h, refs }, images.length + 1);
    images.push(...refs);
  }
  if (images.length) prompt += ' Keep the people, products and places exactly as in their pictures.';
  if (look?.trim()) prompt += `\n\nStyle: ${look.trim()}`;
  return { prompt, images, left };
}

export function mountFilm(app, ctx) {
  app.innerHTML = '';
  const root = document.createElement('div');
  app.append(root);
  const { api, esc, sum, toast, errText, PM, state } = ctx;
  const tr = (k, vars = {}) => String((TX[ctx.lang()] || TX.ru)[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
  const $ = (s) => root.querySelector(s);
  let F = { ...EMPTY, lang: ctx.lang() };
  let id = null;
  let films = [];
  let heroes = [];
  let images = [];
  let ready = false;
  let alive = true;
  let writing = false;
  let sending = false;
  let timer = null;
  let saveTimer = null;
  let saving = Promise.resolve();
  const jobs = new Map(); // job id → its last known state

  // ---------------------------------------------------------------- keeping
  const worthKeeping = () => F.scenes.length > 0 || F.idea.trim();
  /** Paid tasks are written down at once, typing a moment later. */
  function save(now = false) {
    clearTimeout(saveTimer);
    if (!worthKeeping()) return saving;
    if (!now) { saveTimer = setTimeout(() => save(true), 700); return saving; }
    saveTimer = null;
    const target = F;
    saving = saving.then(async () => {
      const body = { title: target.title || target.idea.slice(0, 60), data: target };
      if (target.id) await api('PUT', `/api/films/${target.id}`, body);
      else {
        const r = await api('POST', '/api/films', body);
        target.id = r.id;
        if (F === target) { id = r.id; localStorage.setItem(LAST, id); }
      }
    }).catch((err) => toast(tr('saveFail', { e: errText(err) }), 'error'));
    return saving;
  }
  async function open(filmId) {
    if (saveTimer) await save(true);
    const r = filmId ? await api('GET', `/api/films/${filmId}`) : null;
    if (!alive) return;
    id = r?.id || null;
    // New films keep the chosen models.
    F = r ? { ...EMPTY, ...r.data, id } : { ...EMPTY, lang: ctx.lang(), ratio: F.ratio, imageModel: F.imageModel, imageRes: F.imageRes, videoModel: F.videoModel, videoRes: F.videoRes, auto: F.auto };
    F.scenes = (F.scenes || []).map((s) => ({ who: [], line: '', motion: '', image: '', seconds: 5, ...s }));
    if (id) localStorage.setItem(LAST, id); else localStorage.removeItem(LAST);
    fixModels();
    draw();
    await poll();
  }

  // ---------------------------------------------------------------- models and prices
  const videos = () => state.models || [];
  const imageModel = () => images.find((m) => m.id === F.imageModel) || null;
  const videoModel = () => videos().find((m) => m.id === F.videoModel) || null;
  const imageFits = (m) => Boolean(m.sizes?.[F.ratio]);
  const videoFits = (m) => m.maxImages > 0 && (m.ratios.includes(F.ratio) || m.ratios.includes('adaptive'));
  const tiers = (m) => Object.keys(m.sizes[F.ratio] || {}).sort((a, b) => rank(a) - rank(b));
  const imagePrice = (m, r) => m.pricesByRes?.[r] ?? m.priceUzs;
  const videoPrice = (m, seconds, r) => { const t = m.pricesByRes?.[r] || m.prices; return t[snap(m.durations, seconds)]; };
  const photos = () => Math.max(0, ...F.scenes.map((s) => heroes.filter((h) => s.who.includes(h.id)).reduce((n, h) => n + h.refs.length, 0)));

  function fixModels() {
    if (!imageModel() || !imageFits(imageModel())) {
      const fits = images.filter((m) => imageFits(m) && m.maxImages > 0);
      const cheap = (l) => [...l].sort((a, b) => a.priceUzs - b.priceUzs)[0];
      F.imageModel = (['nano-banana-3', 'nano-banana-2.1', 'seedream-5.5'].map((k) => cheap(fits.filter((m) => m.group?.key === k))).find(Boolean) || cheap(fits) || images.find(imageFits))?.id || null;
    }
    const im = imageModel();
    if (im && !tiers(im).includes(F.imageRes)) F.imageRes = tiers(im).includes('2K') ? '2K' : tiers(im)[0];
    if (!videoModel() || !videoFits(videoModel())) {
      const fits = videos().filter((m) => videoFits(m) && ctx.works(m));
      const resOf = (m) => (m.resolutions.includes('720P') ? '720P' : m.resolutions[0]);
      // Best those that start exactly from the frame; the others take it as a reference.
      const starts = fits.some((m) => m.firstLast) ? fits.filter((m) => m.firstLast) : fits;
      const studio = starts.find((m) => m.id === state.form.model);
      const best = studio || starts.filter((m) => m.resolutions.includes('720P') || m.resolutions.includes('1080P')).sort((a, b) => videoPrice(a, 5, resOf(a)) - videoPrice(b, 5, resOf(b)))[0] || starts[0];
      F.videoModel = best?.id || null;
      F.auto = state.form.autoChannel !== false;
    }
    const vm = videoModel();
    if (vm?.resolutions.length && !vm.resolutions.includes(F.videoRes)) F.videoRes = vm.resolutions.includes('720P') ? '720P' : vm.resolutions[0];
  }

  // ---------------------------------------------------------------- scenes
  const job = (jid) => (jid ? jobs.get(jid) : null);
  const running = (jid) => { const j = job(jid); return Boolean(jid) && (!j || ACTIVE.has(j.status)); };
  const clipDone = (s) => Boolean(s.video);
  const needFrame = () => F.scenes.filter((s) => !s.frame && !running(s.frameJob) && s.image.trim());
  const needVideo = () => F.scenes.filter((s) => s.frame && !s.video && !running(s.videoJob) && job(s.videoJob)?.status !== 'review');
  const priceFrames = (list) => (imageModel() ? list.length * imagePrice(imageModel(), F.imageRes) : 0);
  const priceVideos = (list) => (videoModel() ? list.reduce((n, s) => n + (videoPrice(videoModel(), s.seconds, F.videoRes) || 0), 0) : 0);
  const about = (n) => `${PM() ? '≈ ' : ''}${sum(n)}`;

  // ---------------------------------------------------------------- drawing
  const chips = (list, on, attr, label) => `<div class="chips">${list.map((v) => `<button type="button" class="chip ${v === on ? 'active' : ''}" ${attr}="${v}">${label(v)}</button>`).join('')}</div>`;
  const heroPills = (ids, attr) => heroes.filter((h) => ids.includes(h.id)).map((h) => `<span class="fl-hero">${h.refs[0] ? `<img src="${esc(fileUrl(h.refs[0].slice(2)))}" alt="" />` : ''}${esc(h.name)}<button type="button" ${attr}="${h.id}" aria-label="×">×</button></span>`).join('');
  const modelButton = (kind, m, res, price, per) => (m ? `<button type="button" class="fl-model" data-p="${m.provider || '888'}" data-pick="${kind}">${groupBadge(m.group?.family || m.family)}
    <span class="fl-mname"><small>${tr(kind)}</small><strong>${esc(m.group?.name || m.name || m.id)}</strong><small><i class="pdot" data-p="${m.provider || '888'}"></i>${esc(ctx.picker().providerNames[m.provider || '888'])} · ${esc(res || '')}</small></span>
    <span class="fl-price"><strong>${sum(price)}</strong><small>${per}</small></span></button>` : `<div class="notice">${tr('noModels')}</div>`);

  function sceneHtml(s, i) {
    const fj = job(s.frameJob);
    const vj = job(s.videoJob);
    const making = running(s.frameJob) ? 'makingFrame' : running(s.videoJob) ? 'makingVideo' : '';
    const bad = [fj, vj].find((j) => j?.status === 'failed');
    const review = [fj, vj].find((j) => j?.status === 'review');
    const m = videoModel();
    const real = m && snap(m.durations, s.seconds);
    const [w, h] = F.ratio.split(':');
    return `<article class="card fl-scene" data-scene="${i}">
      <div class="fl-pic" style="aspect-ratio:${w}/${h}">
        ${s.video && !s.showFrame ? `<video src="/api/jobs/${s.video}/video" controls playsinline preload="metadata" ${s.frame ? `poster="${fileUrl(s.frame)}"` : ''}></video>`
          : s.frame ? `<img src="${fileUrl(s.frame)}" alt="" />` : `<div class="dim small">${ic('image')}<br>${making ? '' : tr('noFrame')}</div>`}
        ${making ? `<div class="fl-making"><div class="spinner"></div>${tr(making)}</div>` : ''}
      </div>
      <div class="fl-body">
        <div class="fl-head"><span class="fl-n">${i + 1}</span><input class="input" data-k="title" maxlength="120" value="${esc(s.title || '')}" placeholder="${tr('scene', { n: i + 1 })}" aria-label="${tr('scene', { n: i + 1 })}" />
          <label class="fl-secs"><input class="input" type="number" min="3" max="15" data-k="seconds" value="${s.seconds}" /><span class="dim small">${tr('secs')}</span></label></div>
        ${real && real !== s.seconds ? `<div class="dim small">${ic('clock')}${tr('snap', { n: real })}</div>` : ''}
        ${F.voice || s.line ? `<label class="label">${tr('line')}<textarea class="textarea" rows="2" data-k="line">${esc(s.line || '')}</textarea></label>` : ''}
        <details ${s.open || !s.image ? 'open' : ''} data-open><summary>${tr('details')}</summary>
          <label class="label">${tr('frameText')}<textarea class="textarea" rows="4" data-k="image">${esc(s.image)}</textarea></label>
          <label class="label">${tr('motion')}<textarea class="textarea" rows="3" data-k="motion">${esc(s.motion)}</textarea></label>
        </details>
        <div class="row wrap fl-who">${heroPills(s.who, 'data-unwho')}<button type="button" class="btn btn-sm btn-ghost" data-act="who">${ic('user')}${tr('heroes')}</button></div>
        ${bad ? `<div class="fl-bad small">${ic('alert')}${tr('failed', { e: esc(bad.error || '') })}</div>` : ''}${review ? `<div class="fl-bad small">${ic('alert')}${tr('review')}</div>` : ''}
        ${s.stale ? `<div class="fl-bad small">${ic('alert')}${tr('stale')}</div>` : ''}
        <div class="row wrap fl-acts">
          <button type="button" class="btn btn-sm btn-ghost" data-act="frame" ${making || sending ? 'disabled' : ''}>${ic('image')}${tr(s.frame ? 'frameAgain' : 'frame')}${imageModel() ? ` · ${about(priceFrames([s]))}` : ''}</button>
          ${s.frame ? `<button type="button" class="btn btn-sm btn-ghost" data-act="clip" ${making || sending ? 'disabled' : ''}>${ic('video')}${tr(s.video ? 'clipAgain' : 'clip')}${m ? ` · ${about(priceVideos([s]))}` : ''}</button>` : ''}
          ${s.video && s.frame ? `<button type="button" class="btn btn-sm btn-ghost" data-act="flip">${ic(s.showFrame ? 'film' : 'eye')}${tr(s.showFrame ? 'play' : 'back')}</button>` : ''}
          <span class="fl-move"><button type="button" class="icon-btn" data-act="up" ${i ? '' : 'disabled'} aria-label="${tr('up')}" title="${tr('up')}">↑</button><button type="button" class="icon-btn" data-act="down" ${i < F.scenes.length - 1 ? '' : 'disabled'} aria-label="${tr('down')}" title="${tr('down')}">↓</button><button type="button" class="icon-btn" data-act="del" aria-label="${tr('del')}" title="${tr('del')}">${ic('trash')}</button></span>
        </div>
      </div></article>`;
  }

  function barHtml() {
    const nf = needFrame();
    const nv = needVideo();
    const done = F.scenes.filter(clipDone).length;
    // What is still to be paid for the whole film: also videos of scenes without a frame yet.
    const left = priceFrames(F.scenes.filter((s) => !s.frame && !running(s.frameJob))) + priceVideos(F.scenes.filter((s) => !s.video && !running(s.videoJob)));
    const main = nf.length ? 'frames' : nv.length ? 'videos' : 'reel';
    const cls = (k) => (k === main ? 'btn-primary' : 'btn-ghost');
    return `<div class="fl-total">${left ? `<span class="dim small">${tr('total')}</span><strong>${about(left)}</strong>` : `<strong>${tr('free')}</strong>`}<span class="dim small">${ic('film')}${tr('of', { a: done, b: F.scenes.length })}</span></div>
      <div class="row wrap">
        ${nf.length ? `<button type="button" class="btn ${cls('frames')}" data-batch="frames" ${sending || !imageModel() ? 'disabled' : ''}>${ic('image')}${tr('makeFrames', { n: nf.length })} · ${about(priceFrames(nf))}</button>` : ''}
        ${nv.length ? `<button type="button" class="btn ${cls('videos')}" data-batch="videos" ${sending || !videoModel() ? 'disabled' : ''}>${ic('video')}${tr('makeVideos', { n: nv.length })} · ${about(priceVideos(nv))}</button>` : ''}
        ${F.scenes.some((s) => s.line?.trim()) && state.config?.providers?.['888'] ? `<button type="button" class="btn btn-ghost" data-tovoice title="${tr('voiceTitle')}">${ic('mic')}${tr('toVoice')}</button>` : ''}
        ${done ? `<button type="button" class="btn ${cls('reel')}" data-toreel>${ic('scissors')}${tr('toReel')}</button>` : ''}
      </div>`;
  }

  function draw() {
    if (!alive || !ready) return;
    const im = imageModel();
    const vm = videoModel();
    const opts = films.some((f) => f.id === id) || !id ? films : [{ id, title: F.title || F.idea.slice(0, 60) }, ...films];
    root.innerHTML = `
      <div class="page-head fl-top"><div><h1>${tr('title')}</h1><p class="muted">${tr('sub')}</p></div>
        ${opts.length ? `<div class="row fl-pick"><select class="select select-sm" data-film aria-label="${tr('mine')}"><option value="">${id ? tr('fresh') : tr('mine')}</option>${opts.map((f) => `<option value="${f.id}" ${f.id === id ? 'selected' : ''}>${esc(f.title || tr('untitled'))}</option>`).join('')}</select>
          ${id ? `<button type="button" class="icon-btn" data-delfilm title="${tr('delFilm')}" aria-label="${tr('delFilm')}">${ic('trash')}</button>` : ''}</div>` : ''}</div>
      <section class="card stack">
        <div><label class="label" for="flIdea">${tr('idea')}</label><textarea class="textarea" id="flIdea" rows="4" maxlength="5000" placeholder="${tr('ideaPh')}">${esc(F.idea)}</textarea></div>
        <div class="fl-opts">
          <div><div class="label">${tr('ratio')}</div>${chips(RATIOS, F.ratio, 'data-ratio', (r) => r)}</div>
          <div><div class="label">${tr('length')}</div>${chips(LENGTHS, F.seconds, 'data-len', (n) => tr('sec', { n }))}</div>
          <div><div class="label">${tr('lang')}</div>${chips(['ru', 'uz', 'en'], F.lang, 'data-lang', (l) => ({ ru: 'Русский', uz: 'O‘zbekcha', en: 'English' })[l])}</div>
        </div>
        <label class="row small check-row"><span class="switch"><input type="checkbox" data-voiceon ${F.voice ? 'checked' : ''} /><span></span></span><span>${tr('voice')} <span class="dim">${tr('voiceHint')}</span></span></label>
        <div class="row wrap fl-who">${heroPills(F.heroes, 'data-unhero')}<button type="button" class="btn btn-sm btn-ghost" data-heroes>${ic('user')}${tr('heroAdd')}</button></div>
        <div class="row wrap"><button type="button" class="btn ${F.scenes.length ? 'btn-ghost' : 'btn-primary btn-lg'}" data-write ${writing || !F.idea.trim() ? 'disabled' : ''}>${ic('sparkles')}${tr(writing ? 'writing' : F.scenes.length ? 'rewrite' : 'write')}</button><span class="dim small">${tr('writeHint')}</span></div>
      </section>
      ${F.scenes.length ? `
      <section class="card stack"><div class="step-title">${tr('models')}</div>
        <div class="fl-models">${modelButton('image', im, F.imageRes, im ? imagePrice(im, F.imageRes) : 0, tr('perPhoto'))}${modelButton('video', vm, F.videoRes, vm ? videoPrice(vm, 5, F.videoRes) : 0, vm ? tr('perScene', { n: snap(vm.durations, 5) }) : '')}</div>
        <div class="fl-opts"><div><label class="label" for="flTitle">${tr('name')}</label><input class="input" id="flTitle" maxlength="120" value="${esc(F.title)}" /></div>
        <div class="fl-wide"><label class="label" for="flLook">${tr('look')}</label><input class="input" id="flLook" maxlength="400" value="${esc(F.look)}" /></div></div>
      </section>
      <div class="fl-scenes">${F.scenes.map(sceneHtml).join('')}</div>
      <button type="button" class="btn btn-ghost" data-addscene>+ ${tr('add')}</button>
      <div class="fl-bar" id="flBar">${barHtml()}</div>` : ''}`;
  }
  const drawBar = () => { if ($('#flBar')) $('#flBar').innerHTML = barHtml(); };
  /** One scene anew: typing and playing videos in the others go on. */
  function drawScene(s) {
    const i = F.scenes.indexOf(s);
    const old = $(`[data-scene="${i}"]`);
    if (!old) return;
    if (old.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) { s.redraw = true; return; }
    delete s.redraw;
    old.outerHTML = sceneHtml(s, i);
  }

  // ---------------------------------------------------------------- creating
  /** A paid request; over the month's budget it asks first. */
  async function pay(url, body) {
    let r;
    try {
      r = await ctx.createPaid(url, body);
    } catch (err) {
      if (err.code !== 'OVER_BUDGET' || !confirm(tr('overBudget', { msg: errText(err) }))) throw err;
      r = await ctx.createPaid(url, { ...body, confirmOverBudget: true });
    }
    ctx.setBalance(r.balance);
    jobs.set(r.job.id, r.job);
    return r.job;
  }
  async function makeFrame(s, again) {
    const m = imageModel();
    if (!s.image.trim()) throw new Error(tr('needImage'));
    const req = frameRequest(s, F.look, heroes, m.maxImages);
    if (req.left.length) toast(tr('heroGone', { n: req.left.join(', '), m: m.maxImages }), 'info', 8000);
    s.frameJob = (await pay('/api/images', { model: m.id, prompt: req.prompt, ratio: F.ratio, resolution: F.imageRes, images: req.images, ...(again ? { confirmDuplicate: true } : {}) })).id;
  }
  async function makeVideo(s, again) {
    const m = videoModel();
    const prompt = `${m.firstLast ? '' : 'The video starts from @image1 as its first frame. '}${s.motion.trim() || 'Natural gentle movement, the camera slowly moves in.'}${m.sound ? ' No speech, no music.' : ''}`;
    s.videoJob = (await pay('/api/jobs', {
      model: m.id, prompt, seconds: snap(m.durations, s.seconds), ratio: m.ratios.includes(F.ratio) ? F.ratio : 'adaptive', resolution: F.videoRes,
      refs: { images: [`a:${s.frame}`] }, ...(m.firstLast ? { frames: true } : {}), ...(m.line && F.auto ? { autoChannel: true } : {}),
      // Scenes with the same movement start from different frames: only a repeat by hand is a repeat.
      ...(again ? { confirmDuplicate: true } : {}),
    })).id;
    s.videoFrame = s.frame;
  }
  async function run(list, make, again = false) {
    if (sending || !list.length) return;
    sending = true;
    draw();
    const film = F;
    let n = 0;
    try {
      for (const s of list) {
        await make(s, again);
        n++;
        await save(true);
        if (!alive || F !== film) break;
        drawScene(s);
      }
    } catch (err) {
      toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error', 8000);
    }
    sending = false;
    if (n && alive) toast(tr('started', { n }), 'ok');
    if (n && PM()) ctx.refreshMe();
    draw();
    poll();
  }

  /** What the finished tasks brought: the frame's file or the video. Returns whether the scene changed. */
  function settle(s) {
    const f = job(s.frameJob);
    const v = job(s.videoJob);
    const before = JSON.stringify([s.frame, s.video, s.stale]);
    if (f?.status === 'completed' && f.assetId) { s.frame = f.assetId; s.frameJob = null; s.showFrame = Boolean(s.video); }
    if (v?.status === 'completed' && v.hasVideo) { s.video = v.id; s.videoJob = null; s.shot = s.videoFrame; s.showFrame = false; }
    s.stale = Boolean(s.video && s.shot && s.shot !== s.frame) || undefined;
    return JSON.stringify([s.frame, s.video, s.stale]) !== before;
  }
  async function poll() {
    clearTimeout(timer);
    if (!alive) return;
    const film = F;
    const ids = film.scenes.flatMap((s) => [s.frameJob, s.videoJob]).filter((x) => x && (!jobs.has(x) || ACTIVE.has(jobs.get(x).status) || jobs.get(x).status === 'review'));
    if (ids.length) {
      try {
        const r = await api('GET', `/api/jobs?ids=${ids.join(',')}`);
        if (!alive || F !== film) return;
        const was = new Map(ids.map((x) => [x, jobs.get(x)?.status]));
        for (const j of r.jobs) jobs.set(j.id, j);
        // Deleted elsewhere: the scene is free again.
        for (const x of ids) if (!r.jobs.some((j) => j.id === x)) for (const s of film.scenes) { if (s.frameJob === x) s.frameJob = null; if (s.videoJob === x) s.videoJob = null; }
        let kept = false;
        for (const s of film.scenes) {
          const touched = [s.frameJob, s.videoJob].some((x) => x && was.has(x) && was.get(x) !== jobs.get(x)?.status);
          if (settle(s)) kept = true;
          if (touched || kept) drawScene(s);
        }
        if (kept) save(true);
        drawBar();
      } catch { /* the next round */ }
    }
    if (alive && film.scenes.some((s) => running(s.frameJob) || running(s.videoJob) || [s.frameJob, s.videoJob].some((x) => job(x)?.status === 'review'))) timer = setTimeout(poll, 4000);
  }

  // ---------------------------------------------------------------- actions
  async function write() {
    if (writing || !F.idea.trim() || (F.scenes.length && !confirm(tr('rewriteAsk')))) return;
    writing = true;
    draw();
    const film = F;
    try {
      const r = await api('POST', '/api/film/script', { idea: film.idea, seconds: film.seconds, ratio: film.ratio, lang: film.lang, voice: film.voice, heroes: film.heroes });
      Object.assign(film, { title: r.title, look: r.look, scenes: r.scenes });
      if (F === film) fixModels();
      if (F === film) save(true); else await api('PUT', `/api/films/${film.id}`, { title: film.title, data: film }).catch(() => {});
    } catch (err) {
      toast(errText(err), 'error', 8000);
    }
    writing = false;
    draw();
  }
  function toReel() {
    const done = F.scenes.filter(clipDone);
    if (done.length < F.scenes.length && !confirm(tr('reelPart', { a: done.length, b: F.scenes.length }))) return;
    const ok = startReel({
      title: F.title, ratio: F.ratio,
      clips: done.map((s, i) => ({ ref: `j:${s.video}`, kind: 'video', name: (s.title || tr('scene', { n: i + 1 })).slice(0, 120) })),
      captionText: done.map((s) => s.line?.trim()).filter(Boolean).join('\n'),
    }, () => confirm(tr('reelAsk')));
    if (ok) location.hash = '#/reel';
  }
  function pick(kind) {
    if (kind === 'image') {
      openPicker(ctx.picker(), {
        kind: 'image', models: images.filter(imageFits), currentId: F.imageModel, res: F.imageRes, minRes: 'all', hasRefs: photos() > 0,
        fits: (m) => m.maxImages >= photos(), price: imagePrice, rank, onMinRes: () => {},
        onPick: ({ id: m, res }) => { F.imageModel = m; F.imageRes = res; fixModels(); save(); draw(); },
      });
    } else {
      openPicker(ctx.picker(), {
        kind: 'video', models: videos().filter(videoFits), currentId: F.videoModel, auto: F.auto, res: F.videoRes, minRes: 'all', seconds: 5, hasRefs: false,
        fits: () => true, price: (m, r) => videoPrice(m, 5, r), onMinRes: () => {},
        onPick: ({ id: m, res, auto }) => { F.videoModel = m; F.videoRes = res; F.auto = auto; fixModels(); save(); draw(); },
      });
    }
  }
  const chooseHeroes = (list, after) => openHeroes(ctx, {
    picked: (h) => list().includes(h.id),
    toggle: (h) => { const l = list(); if (l.includes(h.id)) l.splice(l.indexOf(h.id), 1); else l.push(h.id); after(h); save(); draw(); },
    onChange: (all) => { heroes = all; draw(); },
  });

  function onInput(e) {
    const v = e.target.value;
    if (e.target.id === 'flIdea') { F.idea = v; $('[data-write]').disabled = writing || !v.trim(); }
    else if (e.target.id === 'flTitle') F.title = v;
    else if (e.target.id === 'flLook') F.look = v;
    else if (e.target.dataset.k) {
      const s = F.scenes[e.target.closest('[data-scene]').dataset.scene];
      if (e.target.dataset.k === 'seconds') { if (!(Number(v) >= 3)) return; s.seconds = Math.min(15, Math.round(Number(v))); } else s[e.target.dataset.k] = v;
      drawBar();
    } else return;
    save();
  }
  function onChange(e) {
    if ('film' in e.target.dataset) open(e.target.value).catch((err) => toast(errText(err), 'error'));
    else if ('voiceon' in e.target.dataset) { F.voice = e.target.checked; save(); draw(); }
    else if (e.target.dataset.k === 'seconds') setTimeout(() => { const s = F.scenes[e.target.closest('[data-scene]')?.dataset.scene]; if (s) drawScene(s); }, 0);
  }
  function onBlur(e) {
    const box = e.target.closest?.('[data-scene]');
    const s = box && F.scenes[box.dataset.scene];
    if (s?.redraw && !box.contains(e.relatedTarget)) setTimeout(() => drawScene(s), 0);
  }
  async function onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const d = b.dataset;
    if (d.ratio) {
      F.ratio = d.ratio; fixModels(); save(); draw();
    } else if (d.len) { F.seconds = Number(d.len); save(); draw(); }
    else if (d.lang) { F.lang = d.lang; save(); draw(); }
    else if ('write' in d) write();
    else if ('heroes' in d) chooseHeroes(() => F.heroes, () => {});
    else if (d.unhero) { F.heroes = F.heroes.filter((x) => x !== d.unhero); save(); draw(); }
    else if (d.pick) pick(d.pick);
    else if (d.batch === 'frames') run(needFrame(), makeFrame);
    else if (d.batch === 'videos') run(needVideo(), makeVideo);
    else if ('toreel' in d) toReel();
    else if ('tovoice' in d) {
      state.voice = { ...(state.voice || {}), mode: 'voice_text', prompt: F.scenes.map((s) => s.line?.trim()).filter(Boolean).join('\n'), promptAuto: false };
      location.hash = '#/voice';
    } else if ('addscene' in d) {
      if (F.scenes.length >= MAX_SCENES) return toast(tr('max'), 'error');
      F.scenes.push({ title: '', seconds: 5, who: [], image: '', motion: '', line: '', open: true }); save(); draw();
    } else if ('delfilm' in d) {
      if (!confirm(tr('delFilmAsk'))) return;
      clearTimeout(saveTimer);
      saveTimer = null;
      try {
        await saving;
        await api('DELETE', `/api/films/${id}`);
        films = films.filter((f) => f.id !== id);
        await open(null);
      } catch (err) { toast(errText(err), 'error'); }
    } else {
      const box = b.closest('[data-scene]');
      if (!box) return;
      const i = Number(box.dataset.scene);
      const s = F.scenes[i];
      if (d.unwho) { s.who = s.who.filter((x) => x !== d.unwho); save(); draw(); }
      else if (d.act === 'who') chooseHeroes(() => s.who, () => {});
      else if (d.act === 'frame') run([s], makeFrame, Boolean(s.frame));
      else if (d.act === 'clip') run([s], makeVideo, Boolean(s.video));
      else if (d.act === 'flip') { s.showFrame = !s.showFrame; drawScene(s); }
      else if (d.act === 'del') { if (confirm(tr('delAsk'))) { F.scenes.splice(i, 1); save(); draw(); } }
      else if (d.act === 'up' || d.act === 'down') { F.scenes.splice(i, 1); F.scenes.splice(d.act === 'up' ? i - 1 : i + 1, 0, s); save(); draw(); }
    }
  }
  root.addEventListener('input', onInput);
  root.addEventListener('change', onChange);
  root.addEventListener('focusout', onBlur);
  root.addEventListener('click', onClick);
  root.addEventListener('toggle', (e) => { if ('open' in (e.target.dataset || {})) { const s = F.scenes[e.target.closest('[data-scene]').dataset.scene]; if (s) s.open = e.target.open || undefined; } }, true);

  (async () => {
    root.innerHTML = `<div class="empty"><div class="spinner"></div>${ctx.t('common.loading')}</div>`;
    try {
      const [im, he, fi] = await Promise.all([api('GET', '/api/image-models'), api('GET', '/api/heroes'), api('GET', '/api/films'), videos().length ? null : ctx.loadModels()]);
      if (!alive) return;
      images = im.models;
      heroes = he.heroes;
      films = fi.films;
      ready = true;
      const last = localStorage.getItem(LAST);
      await open(films.some((f) => f.id === last) ? last : null);
    } catch (err) {
      if (alive) root.innerHTML = `<div class="empty">${esc(errText(err))}</div>`;
    }
  })();

  return () => {
    if (saveTimer) save(true);
    alive = false;
    clearTimeout(timer);
  };
}
