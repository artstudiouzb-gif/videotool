// «Фото»: the photo studio. A description and reference pictures → a picture; a finished picture goes
// to the video studio with one press («Анимировать»).
import { ic } from './icons.js';
import { openPicker, groupBadge } from './picker.js';
import { promptConflicts, conflictsHtml, conflictLine } from './promptCheck.js';
import { refPictures } from './refPictures.js';
import { openHeroes, heroText, dropHero } from './heroes.js';

const TX = {
  ru: {
    prompt: 'Описание фото', promptPh: 'Например: стакан гранатового сока на деревянном столе, мягкий утренний свет, крупный план', lostQuotes: 'ИИ не сохранил текст: {q}. Проверьте описание', enhance: 'Улучшить', translate: 'EN', undo: 'Вернуть мой текст',
    refs: 'Референсы', refsHint: 'до {n} фото', drop: 'Перетащите фото, вставьте из буфера или нажмите, чтобы выбрать', fromLibrary: 'Из медиатеки', refTag: 'В тексте на фото можно сослаться: @image1, @image2…', noRefs: 'Эта модель работает только по тексту',
    model: 'Модель', perPhoto: 'за фото', ratio: 'Формат', quality: 'Качество', autoQuality: 'авто', transparent: 'Прозрачный фон', count: 'Сколько вариантов', total: 'Итого',
    create: 'Создать фото', needPrompt: 'Опишите, что должно быть на фото', uploading: 'Фото ещё загружается', overBudget: '{msg}\n\nВсё равно создать?', started: 'Фото создаётся', ready: 'Фото готово', failed: 'Не получилось',
    results: 'Готовые фото', empty: 'Здесь появятся ваши фото', emptyText: 'Опишите идею слева и нажмите «Создать фото»', more: 'Показать ещё', working: 'Создаём фото…',
    tools: 'Обработать', toolsTitle: 'Убрать фон или увеличить фото', own: 'Обработать своё фото', size: 'Сейчас {w}×{h}', bg: 'Убрать фон', bgHint: 'Останется предмет или человек на прозрачном фоне, PNG', up: 'Увеличить ×{n}', upHint: 'Получится {w}×{h}. Чётче, но искажённые лица и надписи не исправит', upNone: 'Увеличить нельзя: фото уже очень большое или файл больше 20 МБ.', toolsOff: 'Для обработки нужен ключ kie.ai в «Настройках».', toolStarted: 'Обработка началась, обычно это до минуты',
    animate: 'Анимировать', animateTitle: 'Открыть видеостудию с этим фото', edit: 'Изменить', editTitle: 'Взять это фото за основу и описать правку', repeat: 'Повторить', repeatTitle: 'Вернуть описание и настройки этого фото', download: 'Скачать', check: 'Проверить', del: 'Удалить',
    delConfirm: 'Удалить это фото? Оно пропадёт и из медиатеки.', noModels: 'Сейчас нет доступных моделей для фото. Проверьте ключи в «Настройках».', library: 'Фото из медиатеки', libraryEmpty: 'В медиатеке пока нет фото', tooMany: 'Не больше {n} фото для этой модели', big: '{n}: больше 30 МБ', notImage: '{n}: нужен PNG, JPG или WebP',
  },
  uz: {
    prompt: 'Rasm tavsifi', promptPh: 'Masalan: yog‘och stolda anor sharbati, mayin tonggi yorug‘lik, yaqin plan', lostQuotes: 'Sun’iy intellekt bu matnni saqlamadi: {q}. Tavsifni tekshiring', enhance: 'Yaxshilash', translate: 'EN', undo: 'Matnimni qaytarish',
    refs: 'Referenslar', refsHint: '{n} tagacha rasm', drop: 'Rasmni tashlang, joylang yoki tanlash uchun bosing', fromLibrary: 'Mediatekadan', refTag: 'Matnda rasmga murojaat: @image1, @image2…', noRefs: 'Bu model faqat matn bilan ishlaydi',
    model: 'Model', perPhoto: 'rasm uchun', ratio: 'Format', quality: 'Sifat', autoQuality: 'avto', transparent: 'Shaffof fon', count: 'Nechta variant', total: 'Jami',
    create: 'Rasm yaratish', needPrompt: 'Rasmda nima bo‘lishini yozing', uploading: 'Rasm hali yuklanmoqda', overBudget: '{msg}\n\nBaribir yaratilsinmi?', started: 'Rasm yaratilmoqda', ready: 'Rasm tayyor', failed: 'Bo‘lmadi',
    results: 'Tayyor rasmlar', empty: 'Rasmlaringiz shu yerda chiqadi', emptyText: 'Chapda g‘oyani yozing va «Rasm yaratish»ni bosing', more: 'Yana ko‘rsatish', working: 'Rasm yaratilmoqda…',
    tools: 'Ishlov berish', toolsTitle: 'Fonni olib tashlash yoki rasmni kattalashtirish', own: 'O‘z rasmimga ishlov berish', size: 'Hozir {w}×{h}', bg: 'Fonni olib tashlash', bgHint: 'Buyum yoki odam shaffof fonda qoladi, PNG', up: '×{n} kattalashtirish', upHint: '{w}×{h} bo‘ladi. Aniqroq, lekin buzilgan yuz va yozuvlarni tuzatmaydi', upNone: 'Kattalashtirib bo‘lmaydi: rasm juda katta yoki fayl 20 MB dan oshiq.', toolsOff: 'Buning uchun «Sozlamalar»da kie.ai kaliti kerak.', toolStarted: 'Ishlov boshlandi, odatda bir daqiqagacha',
    animate: 'Jonlantirish', animateTitle: 'Video studiyani shu rasm bilan ochish', edit: 'O‘zgartirish', editTitle: 'Shu rasm asosida o‘zgartirishni yozing', repeat: 'Takrorlash', repeatTitle: 'Shu rasmning tavsifi va sozlamalarini qaytarish', download: 'Yuklab olish', check: 'Tekshirish', del: 'O‘chirish',
    delConfirm: 'Rasm o‘chirilsinmi? U mediatekadan ham o‘chadi.', noModels: 'Hozir rasm modellari yo‘q. «Sozlamalar»da kalitlarni tekshiring.', library: 'Mediatekadagi rasmlar', libraryEmpty: 'Mediatekada hali rasm yo‘q', tooMany: 'Bu model uchun {n} tadan ko‘p emas', big: '{n}: 30 MB dan katta', notImage: '{n}: PNG, JPG yoki WebP kerak',
  },
};

const ACTIVE = new Set(['submitting', 'queued', 'in_progress']);
const RANK = { '512': 0.5, '1K': 1, '1080P': 1, '1.5K': 1.5, '2K': 2, '3K': 2.5, '4K': 3, '8K': 4 };
const rank = (r) => RANK[String(r).toUpperCase()] ?? 0; // «auto»: the model decides
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const PAGE = 24;
const fileUrl = (id) => `/api/assets/${encodeURIComponent(id)}/file`;

export function mountPhoto(app, ctx) {
  app.innerHTML = '';
  const root = document.createElement('div');
  app.append(root);
  const { api, esc, sum, toast, errText, PM, state } = ctx;
  const tr = (k, vars = {}) => String((TX[ctx.lang()] || TX.ru)[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
  const el = (id) => root.querySelector(`#${id}`);
  const saved = (() => { try { return JSON.parse(localStorage.getItem('vt_photo') || '{}'); } catch { return {}; } })();
  const S = (state.photo ||= { prompt: '', model: null, ratio: '1:1', resolution: null, minRes: 'all', count: 1, transparent: false, refs: [], ...saved });
  S.refs = (S.refs || []).filter((r) => r.ref || r.loading);
  let undo = null;
  let models = null;
  let jobs = [];
  let next = null;
  let timer = null;
  let quoteTimer = null;
  let quoted = null; // { key, priceUzs }: the server's exact price for these settings
  let alive = true;
  let busy = false;

  const save = () => localStorage.setItem('vt_photo', JSON.stringify({ ...S, refs: S.refs.filter((r) => r.ref).map((r) => ({ ref: r.ref, preview: fileUrl(r.ref.slice(2)) })) }));
  const model = () => models?.find((m) => m.id === S.model) || null;
  const priceAt = (m, r) => m.pricesByRes?.[r] ?? m.priceUzs;
  const tiersOf = (m) => Object.keys(m.sizes[S.ratio] || m.sizes[m.ratios[0]]).sort((a, b) => rank(a) - rank(b));

  /** Something sensible to start with: Nano Banana or Seedream where it is cheapest, else any cheap model. */
  function firstModel() {
    const fits = models.filter((m) => m.maxImages >= S.refs.length);
    const cheap = (list) => [...list].sort((a, b) => a.priceUzs - b.priceUzs)[0];
    return ['nano-banana-3', 'nano-banana-2.1', 'seedream-5.5'].map((k) => cheap(fits.filter((m) => m.group?.key === k))).find(Boolean) || cheap(fits) || models[0];
  }

  function normalize() {
    if (!models?.length) return;
    if (!model()) S.model = firstModel().id;
    const m = model();
    if (!m.sizes[S.ratio]) S.ratio = m.sizes['1:1'] ? '1:1' : m.ratios[0];
    const tiers = tiersOf(m);
    if (!tiers.includes(S.resolution)) S.resolution = tiers.includes('2K') ? '2K' : tiers[0];
    if (S.refs.length > m.maxImages) S.refs = S.refs.slice(0, m.maxImages);
    save();
  }

  // ---------------------------------------------------------------- price
  const request = () => ({ model: S.model, prompt: S.prompt, ratio: S.ratio, resolution: S.resolution, transparent: Boolean(S.transparent && model()?.transparent), images: S.refs.filter((r) => r.ref).map((r) => r.ref) });
  const priceKey = () => { const { prompt, ...rest } = request(); return JSON.stringify(rest); };
  const onePrice = () => (quoted?.key === priceKey() ? quoted.priceUzs : priceAt(model(), S.resolution));
  const total = () => `${PM() ? '≈ ' : ''}${sum(onePrice() * S.count)}`;
  function askQuote() {
    clearTimeout(quoteTimer);
    const key = priceKey();
    if (!model() || quoted?.key === key) return;
    quoteTimer = setTimeout(async () => {
      try {
        const q = await api('POST', '/api/images/quote', { ...request(), prompt: 'x' });
        if (!alive || priceKey() !== key) return;
        quoted = { key, priceUzs: q.priceUzs };
        root.querySelectorAll('[data-total]').forEach((x) => { x.textContent = total(); });
      } catch { /* the list price stays */ }
    }, 250);
  }

  // ---------------------------------------------------------------- drawing
  const shape = (r) => {
    const [w, h] = r.split(':').map(Number);
    if (!w || !h) return '';
    const k = 16 / Math.max(w, h);
    return `<span class="ratio-shape" style="width:${Math.round(w * k)}px;height:${Math.round(h * k)}px"></span>`;
  };

  const conflicts = () => promptConflicts(S.prompt, { ratio: S.ratio, ratios: model().ratios, resolution: S.resolution, resolutions: tiersOf(model()) });
  const applyFix = (kind, v) => { S[kind] = v; };

  function formHtml() {
    const m = model();
    const tiers = tiersOf(m);
    const p = m.provider || '888';
    const max = m.promptMax || 5000;
    const tier = (r) => `<button type="button" class="chip res-chip ${r === S.resolution ? 'active' : ''}" data-res="${esc(r)}">${r === 'auto' ? tr('autoQuality') : esc(r)}<small>${sum(priceAt(m, r))}</small></button>`;
    return `
      <div class="step">
        <div class="step-title"><label for="phPrompt">${tr('prompt')}</label><span class="hint" id="phCount">${S.prompt.length}/${max}</span></div>
        <textarea class="textarea" id="phPrompt" maxlength="${max}" placeholder="${esc(tr('promptPh'))}">${esc(S.prompt)}</textarea>
        <div id="phWarn">${conflictsHtml(conflicts(), ctx.lang())}</div>
        ${state.config?.providers?.['888'] ? `<div class="prompt-tools">
          <button type="button" class="btn btn-sm" data-enhance="image">${ic('sparkles')}${tr('enhance')}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-enhance="translate">${tr('translate')}</button>
          ${undo != null ? `<button type="button" class="btn btn-sm btn-ghost" data-undo>${tr('undo')}</button>` : ''}
        </div>` : ''}
      </div>
      <div class="step">
        <div class="step-title">${tr('model')}</div>
        <div class="model-card" data-p="${p}"><button type="button" class="model-btn" data-model>
          ${groupBadge(m.group?.family || m.family)}
          <span class="mb-main"><span class="name">${esc(m.group?.name || m.name || m.id)}</span>
            <span class="mb-sub"><span class="prov-tag"><i class="pdot"></i>${esc(ctx.picker().providerNames[p])}</span><span class="chan">${esc(p === '888' ? m.id : m.name || '')}</span></span></span>
          <span class="mb-price"><b>${sum(priceAt(m, S.resolution))}</b><small>${tr('perPhoto')}</small></span>
          <svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button></div>
      </div>
      <div class="step">
        <div class="step-title">${tr('refs')}${m.maxImages ? `<span class="hint">${tr('refsHint', { n: m.maxImages })}</span>` : ''}</div>
        ${m.maxImages ? `<label class="drop" id="phDrop"><input type="file" id="phFile" multiple hidden accept="${TYPES.join(',')}" /><div>${ic('clip')}${tr('drop')}</div></label>
          <div class="row wrap studio-lib-row"><button type="button" class="btn btn-sm btn-ghost" data-library>${ic('folder')}${tr('fromLibrary')}</button><button type="button" class="btn btn-sm btn-ghost" data-heroes>${ic('user')}${ctx.t('studio.heroes')}</button></div>
          ${S.refs.length ? `<div class="refs">${S.refs.map((r, i) => `<div class="ref ${r.loading ? 'loading' : ''}"><img src="${esc(r.preview)}" alt="" /><button type="button" class="tag" data-tag="@image${i + 1}">@image${i + 1}</button><button type="button" class="x" data-unref="${i}" aria-label="${tr('del')}">×</button></div>`).join('')}</div>
          <div class="dim small" style="margin-top:8px">${tr('refTag')}</div>` : ''}` : `<div class="dim small">${tr('noRefs')}</div>`}
      </div>
      <div class="step">
        <div class="step-title">${tr('ratio')}</div>
        <div class="chips">${m.ratios.map((r) => `<button type="button" class="chip ratio-chip ${r === S.ratio ? 'active' : ''}" data-ratio="${esc(r)}">${shape(r)}${esc(r)}</button>`).join('')}</div>
      </div>
      ${tiers.length > 1 ? `<div class="step"><div class="step-title">${tr('quality')}</div><div class="chips">${tiers.map(tier).join('')}</div></div>` : ''}
      <div class="step">
        <div class="step-title">${tr('count')}</div>
        <div class="chips">${[1, 2, 3, 4].map((n) => `<button type="button" class="chip ${n === S.count ? 'active' : ''}" data-count="${n}">${n}</button>`).join('')}</div>
        ${m.transparent ? `<label class="row small check-row"><span class="switch"><input type="checkbox" id="phTransparent" ${S.transparent ? 'checked' : ''} /><span></span></span><span>${tr('transparent')}</span></label>` : ''}
        ${m.hints?.length ? `<ul class="model-hints">${m.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      </div>
      <div class="create-bar"><button type="submit" class="btn btn-primary btn-lg btn-block" id="phCreate" title="Ctrl/⌘ + Enter" ${busy ? 'disabled' : ''}>
        <span class="cb-go">${ic('sparkles')}${tr('create')}${S.count > 1 ? ` × ${S.count}` : ''} · <span data-total>${total()}</span></span><span class="cb-wait">${ctx.t('studio.sending')}</span></button></div>`;
  }

  const nameOf = (j) => { if (j.params?.tool) return 'kie.ai'; const m = models?.find((x) => x.id === j.model); return m?.group?.name || m?.name || j.model; };
  function cardHtml(j) {
    const p = j.params || {};
    const done = j.status === 'completed' && j.assetId;
    const ratio = /^\d+:\d+$/.test(p.ratio) ? p.ratio.replace(':', ' / ') : '1 / 1';
    const btn = (act, icon, label, title = '', cls = 'btn-ghost') => `<button type="button" class="btn btn-sm ${cls}" data-act="${act}"${title ? ` title="${esc(title)}"` : ''}>${icon ? ic(icon) : ''}${label}</button>`;
    return `<article class="job ph-job${p.transparent ? ' ph-clear' : ''}" data-ph="${j.id}">
      ${done ? `<button type="button" class="ph-pic" data-act="open" style="aspect-ratio:${ratio}"><img src="${fileUrl(j.assetId)}" alt="${esc(j.prompt.slice(0, 120))}" loading="lazy" /></button>`
        : `<div class="job-media" style="aspect-ratio:${ratio}"><div class="state">${ACTIVE.has(j.status) ? `<div class="spinner"></div>${tr('working')}` : `${ic('alert')}<div>${esc(j.error || tr('failed'))}</div>`}</div></div>`}
      <div class="job-body">
        ${ctx.promptRow(j)}
        <div class="job-meta"><span class="tag-s" title="${esc(j.model)}"><i class="pdot" data-p="${j.provider || '888'}"></i>${esc(nameOf(j))}</span>${p.resolution && p.resolution !== 'auto' ? `<span class="tag-s">${esc(p.resolution)}</span>` : ''}<span class="tag-s">${PM() ? '≈ ' : ''}${sum(j.costUzs)}</span></div>
        <div class="job-actions">
          ${done ? btn('animate', 'video', tr('animate'), tr('animateTitle'), 'btn-primary') + btn('edit', 'pen', tr('edit'), tr('editTitle')) + btn('tools', 'wand', tr('tools'), tr('toolsTitle')) + `<a class="btn btn-sm btn-ghost" href="${fileUrl(j.assetId)}?download=1" download title="${tr('download')}" aria-label="${tr('download')}">${ic('download')}</a>` : ''}
          ${j.status === 'review' ? btn('check', 'search', tr('check'), '', 'btn-primary') : ''}
          ${ACTIVE.has(j.status) || p.tool ? '' : `<button type="button" class="btn btn-sm btn-ghost" data-act="repeat" title="${esc(tr('repeatTitle'))}" aria-label="${tr('repeat')}">${ic('repeat')}</button>`}
          ${done || j.status === 'failed' ? `<button type="button" class="btn btn-sm btn-ghost" data-act="delete" title="${tr('del')}" aria-label="${tr('del')}" style="margin-left:auto">${ic('trash')}</button>` : ''}
        </div>
      </div></article>`;
  }
  function drawResults() {
    const box = el('phResults');
    if (!box) return;
    box.innerHTML = jobs.length ? `<div class="jobs-grid ph-grid">${jobs.map(cardHtml).join('')}</div>${next ? `<button type="button" class="btn btn-ghost btn-block" data-more style="margin-top:16px">${tr('more')}</button>` : ''}`
      : `<div class="empty"><div class="big">${ic('image')}</div><div>${tr('empty')}</div><div class="dim small">${tr('emptyText')}</div></div>`;
  }
  function drawForm() {
    const form = el('phForm');
    if (!form) return;
    normalize();
    form.innerHTML = formHtml();
    askQuote();
  }
  function draw() {
    if (!alive) return;
    if (!models) { root.innerHTML = `<div class="empty" style="margin:40px auto;max-width:420px"><div class="spinner"></div>${ctx.t('common.loading')}</div>`; return; }
    if (!models.length) { root.innerHTML = `<div class="notice warn">${tr('noModels')}</div>`; return; }
    root.innerHTML = `<div class="studio"><form class="card studio-form" id="phForm"></form><section><div class="section-title"><h2>${tr('results')}</h2><label class="btn btn-sm btn-ghost" title="${esc(tr('toolsTitle'))}">${ic('wand')}${tr('own')}<input type="file" accept="image/png,image/jpeg,image/webp" hidden data-ownpic /></label></div><div id="phResults"></div></section></div>`;
    drawForm();
    drawResults();
  }

  // ---------------------------------------------------------------- references
  function addFiles(files) {
    const m = model();
    for (const file of files) {
      if (!TYPES.includes(file.type)) { toast(tr('notImage', { n: file.name }), 'error'); continue; }
      if (file.size > 30 * 1024 * 1024) { toast(tr('big', { n: file.name }), 'error'); continue; }
      if (S.refs.length >= m.maxImages) { toast(tr('tooMany', { n: m.maxImages }), 'error'); break; }
      const r = { preview: URL.createObjectURL(file), loading: true };
      S.refs.push(r);
      api('POST', '/api/uploads', file, { raw: true, headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent((file.name || 'photo').slice(0, 120)) } })
        .then((res) => { r.ref = res.ref; r.loading = false; })
        .catch((err) => { toast(`${file.name}: ${errText(err)}`, 'error'); S.refs = S.refs.filter((x) => x !== r); })
        .finally(() => { if (alive) drawForm(); else save(); });
    }
    drawForm();
  }
  function addRef(assetId) {
    const ref = `a:${assetId}`;
    const m = model();
    if (S.refs.some((r) => r.ref === ref)) return true;
    if (S.refs.length >= m.maxImages) { toast(tr(m.maxImages ? 'tooMany' : 'noRefs', { n: m.maxImages }), 'error'); return false; }
    S.refs.push({ ref, preview: fileUrl(assetId) });
    return true;
  }
  function pickHeroes() {
    const has = (h) => h.refs.some((r) => S.refs.some((x) => x.ref === r));
    openHeroes(ctx, {
      picked: has,
      toggle: (h) => {
        if (has(h)) {
          S.prompt = dropHero(S.prompt, S.refs.map((r, i) => (h.refs.includes(r.ref) ? i + 1 : 0)).filter(Boolean));
          S.refs = S.refs.filter((r) => !h.refs.includes(r.ref));
        } else {
          const room = model().maxImages - S.refs.length;
          if (room <= 0) return toast(ctx.t('studio.heroFull', { n: model().maxImages, h: h.name }), 'error');
          const refs = h.refs.slice(0, room);
          S.prompt = heroText(S.prompt, { ...h, refs }, S.refs.length + 1);
          S.refs.push(...refs.map((ref) => ({ ref, preview: fileUrl(ref.slice(2)) })));
        }
        drawForm();
      },
    });
  }
  async function library() {
    let assets;
    try {
      ({ assets } = await api('GET', '/api/assets?kind=image'));
    } catch (err) {
      return toast(errText(err), 'error');
    }
    const on = (a) => S.refs.some((r) => r.ref === a.ref);
    const body = ctx.openModal(`<h2>${tr('library')}</h2>${assets.length ? `<div class="lib-grid" style="margin-top:14px">${assets.map((a) => `<button type="button" class="lib-item ${on(a) ? 'picked' : ''}" data-ref="${esc(a.ref)}" title="${esc(a.name || '')}"><img src="${esc(a.url)}" alt="" loading="lazy" /><span>${esc((a.name || '').slice(0, 28))}</span></button>`).join('')}</div>` : `<div class="empty">${tr('libraryEmpty')}</div>`}`, { wide: true });
    body.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ref]');
      if (!b) return;
      if (on({ ref: b.dataset.ref })) { S.refs = S.refs.filter((r) => r.ref !== b.dataset.ref); b.classList.remove('picked'); }
      else if (addRef(b.dataset.ref.slice(2))) b.classList.add('picked');
      drawForm();
    });
  }

  // ---------------------------------------------------------------- create & follow
  async function submit() {
    if (busy || !model()) return;
    if (!S.prompt.trim()) { toast(tr('needPrompt'), 'error'); el('phPrompt')?.focus(); return; }
    if (S.refs.some((r) => r.loading)) return toast(tr('uploading'), 'info');
    busy = true;
    const answer = await ctx.askConflicts(S.prompt, conflicts(), applyFix, !model().pixelPrices).catch(() => 'stop');
    if (!alive) return;
    if (answer !== 'go') { busy = false; return drawForm(); }
    drawForm(); // a fixed setting is shown; the button stays off while sending
    const req = request();
    let confirmOverBudget = false;
    try {
      for (let i = 0; i < S.count; i++) {
        // Several variants of one description are what was asked for; only the first may be an accidental repeat.
        const send = () => ctx.createPaid('/api/images', { ...req, confirmOverBudget, ...(i ? { confirmDuplicate: true } : {}) });
        let res;
        try {
          res = await send();
        } catch (err) {
          if (err.code !== 'OVER_BUDGET' || !confirm(tr('overBudget', { msg: errText(err) }))) throw err;
          confirmOverBudget = true;
          res = await send();
        }
        ctx.setBalance(res.balance);
        jobs = [res.job, ...jobs.filter((j) => j.id !== res.job.id)];
        if (!i) toast(tr('started'), 'ok');
        drawResults();
        // On a phone the results are below the form: show that it has started.
        if (!i && matchMedia('(max-width: 900px)').matches) el('phResults')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        follow();
        if (res.job.status === 'failed') break; // refused: the other variants would be refused as well
      }
    } catch (err) {
      if (err.code !== 'OVER_BUDGET') toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error', 8000);
    } finally {
      busy = false;
      if (alive && el('phCreate')) el('phCreate').disabled = false;
      ctx.refreshMe();
    }
  }
  function follow() {
    clearTimeout(timer);
    if (!alive || !jobs.some((j) => ACTIVE.has(j.status))) return;
    timer = setTimeout(async () => {
      try {
        const { jobs: fresh } = await api('GET', `/api/jobs?ids=${jobs.filter((j) => ACTIVE.has(j.status)).map((j) => j.id).join(',')}`);
        let changed = false;
        for (const f of fresh) {
          const i = jobs.findIndex((j) => j.id === f.id);
          if (i < 0 || jobs[i].status === f.status) continue;
          changed ||= !ACTIVE.has(f.status);
          if (f.status === 'completed') { toast(tr('ready'), 'ok'); ctx.notifyDone(f.id, true, f.prompt); }
          if (f.status === 'failed') toast(`${tr('failed')}: ${f.error || ''}`, 'error', 9000);
          jobs[i] = f;
        }
        if (changed && alive) { drawResults(); ctx.refreshMe(); }
      } catch { /* try again */ }
      follow();
    }, 3000);
  }
  async function load(cursor) {
    const r = await api('GET', `/api/jobs?kind=image&limit=${PAGE}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
    // A finished picture that was deleted from the media library has nothing to show.
    const list = r.jobs.filter((j) => !(j.status === 'completed' && !j.assetId));
    jobs = cursor ? [...jobs, ...list.filter((x) => !jobs.some((j) => j.id === x.id))] : list;
    next = r.nextCursor || null;
  }

  // ---------------------------------------------------------------- events
  function pickModel() {
    openPicker(ctx.picker(), {
      kind: 'image', models, currentId: S.model, res: S.resolution, minRes: S.minRes, hasRefs: S.refs.length > 0,
      fits: (m) => m.maxImages >= S.refs.length, price: priceAt, rank,
      onMinRes: (r) => { S.minRes = r; save(); },
      onPick: ({ id, res }) => { S.model = id; S.resolution = res; drawForm(); },
    });
  }
  function openBig(j) {
    const body = ctx.openModal(`<img class="ph-big" src="${fileUrl(j.assetId)}" alt="" /><p class="muted small">${esc(j.prompt)}</p>
      <div class="row wrap"><button type="button" class="btn btn-primary" data-act="animate">${ic('video')}${tr('animate')}</button><button type="button" class="btn btn-ghost" data-act="edit">${ic('pen')}${tr('edit')}</button><button type="button" class="btn btn-ghost" data-act="tools">${ic('wand')}${tr('tools')}</button>
      <a class="btn btn-ghost" href="${fileUrl(j.assetId)}?download=1" download>${ic('download')}${tr('download')}</a></div>`, { wide: true });
    body.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { ctx.closeModal(); act(b.dataset.act, j); } });
  }
  /** Background removal and enlarging: what is possible for this picture, with prices. */
  async function openTools(assetId) {
    const ref = `a:${assetId}`;
    const body = ctx.openModal(`<h2>${tr('tools')}</h2><div class="muted">${ctx.t('common.loading')}</div>`);
    let o;
    try {
      o = await api('GET', `/api/photo-tools?ref=${encodeURIComponent(ref)}`);
    } catch (err) {
      ctx.closeModal();
      return toast(errText(err), 'error');
    }
    if (!body.isConnected) return;
    const row = (d, icon, title, hint, x) => `<button type="button" class="btn btn-ghost ph-tool" ${d}>${ic(icon)}<span><b>${title}</b><small>${hint}</small></span><b class="nowrap">${PM() ? '≈ ' : ''}${sum(x.priceUzs)}</b></button>`;
    body.innerHTML = `<h2>${tr('tools')}</h2><img class="ph-big ph-tool-pic" src="${fileUrl(assetId)}" alt="" /><p class="dim small">${tr('size', o)}</p>
      <div class="ph-tools">${o.bg ? row('data-tool="bg"', 'scissors', tr('bg'), tr('bgHint'), o.bg) : ''}
      ${o.upscale.map((x) => row(`data-tool="upscale" data-factor="${x.factor}"`, 'expand', tr('up', { n: x.factor }), tr('upHint', x), x)).join('')}</div>
      ${o.bg || o.upscale.length ? (o.upscale.length ? '' : `<p class="dim small">${tr('upNone')}</p>`) : `<p class="muted">${tr('toolsOff')}</p>`}`;
    body.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-tool]');
      if (!b) return;
      body.querySelectorAll('[data-tool]').forEach((x) => { x.disabled = true; });
      const req = { ref, tool: b.dataset.tool, factor: Number(b.dataset.factor) || undefined };
      const send = (extra = {}) => ctx.createPaid('/api/photo-tools', { ...req, ...extra });
      try {
        if (req.tool === 'bg' && o.bg.shrink) req.image = await smaller(fileUrl(assetId));
        let res;
        try {
          res = await send();
        } catch (err) {
          if (err.code !== 'OVER_BUDGET' || !confirm(tr('overBudget', { msg: errText(err) }))) throw err;
          res = await send({ confirmOverBudget: true });
        }
        ctx.setBalance(res.balance);
        jobs = [res.job, ...jobs.filter((x) => x.id !== res.job.id)];
        if (res.job.status === 'failed') toast(`${tr('failed')}: ${res.job.error || ''}`, 'error', 9000);
        else toast(tr('toolStarted'), 'ok');
        if (body.isConnected) ctx.closeModal();
        if (!alive) return;
        drawResults();
        follow();
        ctx.refreshMe();
      } catch (err) {
        if (err.code !== 'OVER_BUDGET') toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error', 8000);
        body.querySelectorAll('[data-tool]').forEach((x) => { x.disabled = false; });
      }
    });
  }
  /** A copy the service takes: up to 4096 px and 5 MB. */
  async function smaller(src) {
    const img = new Image();
    img.src = src;
    await img.decode();
    for (const [side, q] of [[4000, 0.95], [4000, 0.85], [3000, 0.85], [2400, 0.8]]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.naturalWidth * k);
      cv.height = Math.round(img.naturalHeight * k);
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, cv.width, cv.height);
      g.drawImage(img, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/jpeg', q);
      if (url.length * 0.75 < 4.9 * 1024 ** 2 && cv.width * cv.height <= 16e6) return url;
    }
    throw new Error(tr('failed'));
  }
  async function act(name, j) {
    if (name === 'tools') return openTools(j.assetId);
    if (name === 'open') return openBig(j);
    if (name === 'animate') return ctx.animate({ assetId: j.assetId, ratio: j.params?.ratio });
    if (name === 'edit') {
      // The current model may take no pictures: move to one that does.
      if (!model().maxImages) S.model = models.filter((m) => m.maxImages).sort((a, b) => a.priceUzs - b.priceUzs)[0]?.id || S.model;
      S.refs = [];
      if (!addRef(j.assetId)) return;
      if (model().sizes[j.params?.ratio]) S.ratio = j.params.ratio;
      if (S.prompt.trim()) undo = S.prompt;
      S.prompt = '';
      drawForm();
      el('phPrompt').focus();
      el('phForm').scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    if (name === 'repeat') {
      const p = j.params || {};
      S.prompt = j.prompt;
      if (models.some((m) => m.id === j.model)) S.model = j.model;
      if (p.ratio) S.ratio = p.ratio;
      S.resolution = p.resolution || S.resolution;
      S.transparent = Boolean(p.transparent);
      S.refs = (p.images || []).filter((r) => /^a:/.test(r)).map((ref) => ({ ref, preview: fileUrl(ref.slice(2)) }));
      drawForm();
      el('phForm').scrollIntoView({ block: 'start', behavior: 'smooth' });
      return;
    }
    try {
      if (name === 'check') {
        const { job } = await api('POST', `/api/jobs/${j.id}/check`);
        jobs = jobs.map((x) => (x.id === job.id ? job : x));
        follow();
      }
      if (name === 'delete') {
        if (j.assetId && !confirm(tr('delConfirm'))) return;
        if (j.assetId) await api('DELETE', `/api/assets/${encodeURIComponent(j.assetId)}`);
        await api('DELETE', `/api/jobs/${j.id}`);
        jobs = jobs.filter((x) => x.id !== j.id);
        S.refs = S.refs.filter((r) => r.ref !== `a:${j.assetId}`);
        drawForm();
      }
    } catch (err) {
      toast(errText(err), 'error');
    }
    drawResults();
  }
  async function enhance(mode, btn) {
    const text = S.prompt.trim();
    if (!text) return toast(tr('needPrompt'), 'error');
    root.querySelectorAll('[data-enhance]').forEach((b) => { b.disabled = true; });
    btn.insertAdjacentHTML('afterbegin', '<span class="spinner spinner-sm"></span>');
    try {
      const refs = S.refs.filter((r) => r.ref);
      // As in the video studio: the prompt is written for this model and frame, and the references are seen.
      const context = { counts: { image: refs.length }, ...(mode === 'image' ? { model: S.model, ratio: S.ratio, pictures: await refPictures(refs.map((r, i) => ({ tag: `@image${i + 1}`, kind: 'image', src: r.preview }))) } : {}) };
      const before = conflicts().filter((c) => c.ask);
      const r = await api('POST', '/api/prompt/enhance', { ...context, text, mode });
      undo = text;
      S.prompt = r.text.slice(0, model().promptMax || 5000);
      if (r.lostQuotes) toast(tr('lostQuotes', { q: r.lostQuotes.map((q) => `«${q}»`).join(', ') }), 'error', 9000);
      // The new text no longer names the format, so the warning under it is gone: say it once more.
      if (before.length && !conflicts().length) toast(conflictLine(before[0], ctx.lang()), 'info', 9000);
    } catch (err) {
      toast(errText(err), 'error');
    }
    if (alive) drawForm();
  }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.act) { const j = jobs.find((x) => x.id === b.closest('[data-ph]')?.dataset.ph); if (j) act(d.act, j); return; }
    if (d.fix) { applyFix(d.fix, d.value); return drawForm(); }
    if (d.model !== undefined) return pickModel();
    if (d.library !== undefined) return library();
    if (d.enhance) return enhance(d.enhance, b);
    if (d.more !== undefined) { b.disabled = true; load(next).catch((err) => toast(errText(err), 'error')).finally(drawResults); return; }
    if (d.tag) {
      const area = el('phPrompt');
      area.setRangeText(`${d.tag} `, area.selectionStart, area.selectionEnd, 'end');
      S.prompt = area.value;
      save();
      area.focus();
      return;
    }
    if (d.undo !== undefined) { S.prompt = undo; undo = null; }
    else if ('heroes' in d) pickHeroes();
    else if (d.unref) S.refs.splice(Number(d.unref), 1);
    else if (d.ratio) S.ratio = d.ratio;
    else if (d.res) S.resolution = d.res;
    else if (d.count) S.count = Number(d.count);
    else return;
    drawForm();
  });
  root.addEventListener('input', (e) => {
    if (e.target.id !== 'phPrompt') return;
    S.prompt = e.target.value;
    el('phCount').textContent = `${S.prompt.length}/${e.target.maxLength}`;
    el('phWarn').innerHTML = conflictsHtml(conflicts(), ctx.lang());
    save();
  });
  root.addEventListener('change', (e) => {
    if (e.target.dataset.ownpic !== undefined) {
      const [file] = e.target.files;
      e.target.value = '';
      if (!file) return;
      if (!TYPES.includes(file.type)) return toast(tr('notImage', { n: file.name }), 'error');
      if (file.size > 30 * 1024 * 1024) return toast(tr('big', { n: file.name }), 'error');
      api('POST', '/api/uploads', file, { raw: true, headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent((file.name || 'photo').slice(0, 120)) } })
        .then((res) => openTools(res.ref.slice(2))).catch((err) => toast(`${file.name}: ${errText(err)}`, 'error'));
      return;
    }
    if (e.target.id === 'phFile') addFiles([...e.target.files]);
    if (e.target.id === 'phTransparent') { S.transparent = e.target.checked; save(); askQuote(); }
  });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } });
  root.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files || [])].filter((x) => x.type.startsWith('image/'));
    if (files.length && model()?.maxImages) { e.preventDefault(); addFiles(files); }
  });
  for (const type of ['dragover', 'dragleave', 'drop']) {
    root.addEventListener(type, (e) => {
      const drop = e.target.closest?.('#phDrop');
      if (!drop) return;
      e.preventDefault();
      drop.classList.toggle('over', type === 'dragover');
      if (type === 'drop') addFiles([...e.dataTransfer.files]);
    });
  }
  root.addEventListener('submit', (e) => { e.preventDefault(); submit(); });

  draw();
  Promise.all([api('GET', '/api/image-models').then((r) => { models = r.models; }), load()])
    .catch((err) => { toast(errText(err), 'error'); models ||= []; })
    .finally(() => { draw(); follow(); });
  return () => { alive = false; clearTimeout(timer); clearTimeout(quoteTimer); };
}
