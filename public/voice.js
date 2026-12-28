// «Озвучка»: 888API SeedAudio. Translate the speech of a video, voice a video with a sample voice,
// or read a text in a sample voice. The result is an audio file kept in the media library.

const TX = {
  ru: {
    title: 'Озвучка',
    subtitle: 'Перевод речи в видео, озвучка видео и текст голосом — через 888API (SeedAudio). Результат — аудиофайл: его можно скачать или подложить в видео в студии.',
    noKey: 'Озвучка работает через 888API: добавьте его ключ в «Настройки → API-ключи».',
    noModels: '888API сейчас не продаёт модели озвучки. Загляните позже.',
    'mode.voice_translation': 'Перевести видео',
    'mode.voice_video': 'Озвучить видео',
    'mode.voice_text': 'Текст голосом',
    'about.voice_translation': 'Речь из видео на другом языке, образец голоса не нужен. Узбекского среди языков 888API пока нет.',
    'about.voice_video': 'Новая речь для видео голосом с образца.',
    'about.voice_text': 'Любой текст голосом с образца.',
    video: 'Видео',
    videoHint: 'Одно видео. Можно загрузить или взять из «Моих видео».',
    upload: '📎 Загрузить',
    fromLibrary: 'Из медиатеки…',
    remove: 'Убрать',
    voices: 'Образец голоса',
    voicesHint: 'От 1 до {n} записей, каждая 2–30 секунд. В тексте это @audio1, @audio2…',
    language: 'На какой язык',
    text: 'Что сказать',
    textHint: '@video1 — видео, @audio1 — первый образец голоса. Текст можно писать по-русски.',
    duration: 'Длительность',
    durationHint: 'Примерно: точная длина зависит от текста и темпа.',
    speech_rate: 'Темп',
    pitch_rate: 'Высота голоса',
    loudness_rate: 'Громкость',
    normal: 'обычный',
    create: '🎙 Создать озвучку',
    total: 'Итого',
    cost: '888API спишет ¥{cny}',
    recent: 'Последние озвучки',
    empty: 'Здесь появятся готовые озвучки',
    toStudio: '➕ В студию',
    toStudioDone: 'Аудио добавлено к референсам студии',
    download: 'Скачать',
    check: 'Проверить',
    ready: 'Озвучка готова',
    failed: 'Не получилось',
    tooShort: '«{name}» короче 2 секунд — нужно 2–30 с',
    tooLong: '«{name}» длиннее 30 секунд — нужно 2–30 с',
    needVideo: 'Добавьте видео',
    needVoice: 'Добавьте образец голоса',
    needText: 'Напишите, что озвучить',
    uploading: 'Файл ещё загружается',
    overBudget: '{msg}\n\nВсё равно создать?',
    tpl_voice_translation: 'Переведи речь в @video1 на {lang}, сохрани голос, интонацию и темп.',
    tpl_voice_video: 'Озвучь @video1 голосом @audio1. Текст: «…»',
    tpl_voice_text: 'Голосом @audio1 спокойно прочитай: «…»',
  },
  uz: {
    title: 'Ovoz berish',
    subtitle: 'Videodagi nutqni tarjima qilish, videoni ovozlash va matnni ovoz bilan o‘qish — 888API (SeedAudio) orqali. Natija — audio fayl: yuklab olish yoki studiyada videoga qo‘shish mumkin.',
    noKey: 'Ovoz berish 888API orqali ishlaydi: kalitini «Sozlamalar → API kalitlari»ga qo‘shing.',
    noModels: '888API hozir ovoz modellarini sotmayapti. Keyinroq qarang.',
    'mode.voice_translation': 'Videoni tarjima qilish',
    'mode.voice_video': 'Videoni ovozlash',
    'mode.voice_text': 'Matnni ovozda',
    'about.voice_translation': 'Videodagi nutq boshqa tilda, ovoz namunasi kerak emas. 888API tillari orasida o‘zbek tili hozircha yo‘q.',
    'about.voice_video': 'Video uchun namuna ovozida yangi nutq.',
    'about.voice_text': 'Istalgan matn namuna ovozida.',
    video: 'Video',
    videoHint: 'Bitta video. Yuklang yoki «Videolarim»dan tanlang.',
    upload: '📎 Yuklash',
    fromLibrary: 'Mediatekadan…',
    remove: 'Olib tashlash',
    voices: 'Ovoz namunasi',
    voicesHint: '1 dan {n} tagacha yozuv, har biri 2–30 soniya. Matnda @audio1, @audio2…',
    language: 'Qaysi tilga',
    text: 'Nima deyish kerak',
    textHint: '@video1 — video, @audio1 — birinchi ovoz namunasi.',
    duration: 'Davomiyligi',
    durationHint: 'Taxminan: aniq uzunlik matn va tezlikka bog‘liq.',
    speech_rate: 'Tezlik',
    pitch_rate: 'Ovoz balandligi',
    loudness_rate: 'Ovoz kuchi',
    normal: 'oddiy',
    create: '🎙 Ovoz yaratish',
    total: 'Jami',
    cost: '888API ¥{cny} yechadi',
    recent: 'Oxirgi ovozlar',
    empty: 'Tayyor ovozlar shu yerda chiqadi',
    toStudio: '➕ Studiyaga',
    toStudioDone: 'Audio studiya referenslariga qo‘shildi',
    download: 'Yuklab olish',
    check: 'Tekshirish',
    ready: 'Ovoz tayyor',
    failed: 'Bo‘lmadi',
    tooShort: '«{name}» 2 soniyadan qisqa — 2–30 s kerak',
    tooLong: '«{name}» 30 soniyadan uzun — 2–30 s kerak',
    needVideo: 'Video qo‘shing',
    needVoice: 'Ovoz namunasini qo‘shing',
    needText: 'Nima ovozlanishini yozing',
    uploading: 'Fayl hali yuklanmoqda',
    overBudget: '{msg}\n\nBaribir yaratilsinmi?',
    tpl_voice_translation: '@video1 dagi nutqni {lang} tiliga tarjima qil, ovoz, ohang va tezlikni saqla.',
    tpl_voice_video: '@video1 ni @audio1 ovozida ovozla. Matn: «…»',
    tpl_voice_text: '@audio1 ovozida xotirjam o‘qi: «…»',
  },
};

const ACTIVE = new Set(['submitting', 'queued', 'in_progress']);
const DIAL_LABELS = {
  speech_rate: (v) => (v === 0 ? null : `${v > 0 ? '+' : '−'}${Math.abs(v)}%`),
  pitch_rate: (v) => (v === 0 ? null : `${v > 0 ? '+' : '−'}${Math.abs(v)}`),
  loudness_rate: (v) => (v === 0 ? null : `${v > 0 ? '+' : '−'}${Math.abs(v)}%`),
};

export function mountVoice(app, ctx) {
  // Own element: its listeners go away with it when another page replaces #app.
  app.innerHTML = '';
  const root = document.createElement('div');
  app.append(root);
  const { api, esc, sum, toast, errText, PM, state } = ctx;
  const tr = (k, vars = {}) => String((TX[ctx.lang()] || TX.ru)[k] ?? TX.ru[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');
  const S = (state.voice = {
    mode: 'voice_translation', video: null, audios: [], prompt: '', promptAuto: true, lang: 'ru',
    duration: 10, speech_rate: 0, pitch_rate: 0, loudness_rate: 0,
    ...(state.voice || {}),
  });
  let catalog = null;
  let jobs = [];
  let library = { video: [], audio: [] };
  let timer = null;
  let alive = true;
  let busy = false;

  const langName = (code) => {
    try {
      return new Intl.DisplayNames([ctx.lang() === 'uz' ? 'uz' : 'ru'], { type: 'language' }).of(code) || code;
    } catch {
      return code;
    }
  };
  const model = () => catalog?.models.find((m) => m.mode === S.mode) || null;
  const template = () => tr(`tpl_${S.mode}`, { lang: langName(S.lang) });
  const needVideo = () => S.mode !== 'voice_text';
  const needVoice = () => S.mode !== 'voice_translation';
  if (S.promptAuto || !S.prompt) S.prompt = template();

  /** Seconds of an audio or video file read in the browser, or null. */
  function seconds(src, kind) {
    return new Promise((done) => {
      const el = document.createElement(kind);
      const finish = (v) => { el.removeAttribute('src'); done(v); };
      el.preload = 'metadata';
      el.onloadedmetadata = () => finish(Number.isFinite(el.duration) ? el.duration : null);
      el.onerror = () => finish(null);
      setTimeout(() => finish(null), 15000);
      el.src = src;
    });
  }

  function voiceProblem(r) {
    if (r.seconds == null) return null;
    if (r.seconds < 1.95) return tr('tooShort', { name: r.name || 'audio' });
    if (r.seconds > 30.05) return tr('tooLong', { name: r.name || 'audio' });
    return null;
  }

  // ---------------------------------------------------------------- drawing
  function formHtml() {
    const m = model();
    const modes = catalog.models.map((x) => `<button type="button" class="chip ${x.mode === S.mode ? 'active' : ''}" data-vmode="${x.mode}">
      ${esc(tr(`mode.${x.mode}`))}<small style="margin-left:6px;opacity:.75">${PM() ? '≈ ' : ''}${sum(x.priceUzs)}</small></button>`).join('');
    const libOptions = (list, used) => list.filter((a) => !used.includes(a.ref))
      .map((a) => `<option value="${esc(a.ref)}">${esc((a.name || a.ref).slice(0, 60))}</option>`).join('');
    const videoBlock = needVideo() ? `
      <div class="step">
        <div class="step-title">${tr('video')}</div>
        <div class="dim small" style="margin-bottom:8px">${tr('videoHint')}</div>
        ${S.video ? `<div class="voice-file">
            <video src="${esc(S.video.preview)}" controls preload="metadata" playsinline></video>
            <div class="row" style="justify-content:space-between;margin-top:6px"><span class="dim small">${esc((S.video.name || '').slice(0, 60))}${S.video.loading ? ' · …' : ''}</span>
            <button type="button" class="btn btn-sm btn-ghost" data-vremove="video">${tr('remove')}</button></div></div>`
          : `<div class="row" style="gap:8px;flex-wrap:wrap">
            <label class="btn btn-sm">${tr('upload')}<input type="file" id="vVideoFile" hidden accept="video/mp4,video/quicktime" /></label>
            ${library.video.length ? `<select class="select" id="vVideoPick" style="flex:1;min-width:180px"><option value="">${tr('fromLibrary')}</option>${libOptions(library.video, [])}</select>` : ''}
          </div>`}
      </div>` : '';
    const voicesBlock = needVoice() ? `
      <div class="step">
        <div class="step-title">${tr('voices')}<span class="hint">${S.audios.length}/${m?.maxAudios || 5}</span></div>
        <div class="dim small" style="margin-bottom:8px">${tr('voicesHint', { n: m?.maxAudios || 5 })}</div>
        ${S.audios.map((r, i) => `<div class="voice-sample">
            <span class="tag-s">@audio${i + 1}</span>
            <audio src="${esc(r.preview)}" controls preload="metadata"></audio>
            <span class="dim small">${r.seconds != null ? `${Math.round(r.seconds * 10) / 10} с` : r.loading ? '…' : ''}</span>
            <button type="button" class="btn btn-sm btn-ghost" data-vremove="${i}" title="${tr('remove')}">✕</button>
            ${voiceProblem(r) ? `<div class="small" style="color:var(--warn);flex-basis:100%">⚠ ${esc(voiceProblem(r))}</div>` : ''}
          </div>`).join('')}
        ${S.audios.length < (m?.maxAudios || 5) ? `<div class="row" style="gap:8px;flex-wrap:wrap">
            <label class="btn btn-sm">${tr('upload')}<input type="file" id="vAudioFile" hidden multiple accept="audio/mpeg,audio/wav,audio/x-wav,audio/mp4,audio/x-m4a" /></label>
            ${library.audio.length ? `<select class="select" id="vAudioPick" style="flex:1;min-width:180px"><option value="">${tr('fromLibrary')}</option>${libOptions(library.audio, S.audios.map((a) => a.ref))}</select>` : ''}
          </div>` : ''}
      </div>` : '';
    const langBlock = S.mode === 'voice_translation' ? `
      <div class="step">
        <div class="step-title"><label for="vLang">${tr('language')}</label></div>
        <select class="select" id="vLang">${catalog.languages
          .map((c) => [c, langName(c)]).sort((a, b) => (a[0] === 'ru' ? -1 : b[0] === 'ru' ? 1 : a[1].localeCompare(b[1])))
          .map(([c, n]) => `<option value="${c}" ${c === S.lang ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
      </div>` : '';
    const dial = (key) => `<div class="voice-dial"><span class="dim small">${tr(key)}</span><div class="chips">
      ${catalog.dials[key].map((v) => `<button type="button" class="chip ${S[key] === v ? 'active' : ''}" data-vdial="${key}" data-v="${v}">${esc(DIAL_LABELS[key](v) || tr('normal'))}</button>`).join('')}</div></div>`;
    const textBlock = S.mode === 'voice_text' ? `
      <div class="step">
        <div class="step-title">${tr('duration')}</div>
        <div class="dim small" style="margin-bottom:6px">${tr('durationHint')}</div>
        <div class="dur-row"><input type="range" id="vDur" min="2" max="120" step="1" value="${S.duration}" /><span class="dur-val" id="vDurVal">${S.duration} с</span></div>
        ${['speech_rate', 'pitch_rate', 'loudness_rate'].map(dial).join('')}
      </div>` : '';
    return `
      <div class="step">
        <div class="chips" role="group">${modes}</div>
        <div class="dim small" style="margin-top:8px">${esc(tr(`about.${S.mode}`))}</div>
        ${m?.hints?.length ? `<ul class="model-hints">${m.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      </div>
      ${videoBlock}${voicesBlock}${langBlock}
      <div class="step">
        <div class="step-title"><label for="vPrompt">${tr('text')}</label><span class="hint" id="vCount">${S.prompt.length}/${m?.promptMax || 9400}</span></div>
        <textarea class="textarea" id="vPrompt" maxlength="${m?.promptMax || 9400}">${esc(S.prompt)}</textarea>
        <div class="dim small" style="margin-top:6px">${tr('textHint')}</div>
      </div>
      ${textBlock}
      <div class="step">
        <div class="summary-row" style="display:flex;justify-content:space-between;align-items:baseline">
          <span class="muted">${tr('total')}</span>
          <span class="price-big">${PM() ? '≈ ' : ''}${sum(m?.priceUzs || 0)}</span>
        </div>
        ${PM() && m?.priceCny != null ? `<div class="dim small" style="text-align:right">${tr('cost', { cny: m.priceCny.toFixed(4).replace(/0+$/, '').replace(/\.$/, '') })}</div>` : ''}
      </div>
      <div class="create-bar"><button type="submit" class="btn btn-primary btn-lg btn-block" id="vCreate" ${busy ? 'disabled' : ''}>${tr('create')} · ${PM() ? '≈ ' : ''}${sum(m?.priceUzs || 0)}</button></div>`;
  }

  function jobHtml(j) {
    const p = j.params || {};
    const status = ctx.t(`status.${j.status}`);
    let body = '';
    if (j.status === 'completed' && j.assetId) {
      const url = `/api/assets/${encodeURIComponent(j.assetId)}/file`;
      body = `<audio src="${url}" controls preload="metadata" style="width:100%"></audio>
        <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">
          <a class="btn btn-sm btn-primary" href="${url}?download=1">${tr('download')}</a>
          <button type="button" class="btn btn-sm" data-vstudio="${esc(j.assetId)}">${tr('toStudio')}</button>
          <button type="button" class="btn btn-sm btn-ghost" data-vdelete="${j.id}" style="margin-left:auto">✕</button>
        </div>`;
    } else if (j.status === 'failed') {
      body = `<div class="small" style="color:var(--warn)">⚠ ${esc(j.error || tr('failed'))}</div>
        ${j.errorOriginal ? `<details class="err-orig"><summary>${ctx.t('job.errorOriginal')}</summary><div>${esc(j.errorOriginal.slice(0, 400))}</div>${j.errorRequestId ? `<div>${ctx.t('job.requestId')}: <code>${esc(j.errorRequestId)}</code></div>` : ''}</details>` : ''}
        <div class="row" style="margin-top:6px"><button type="button" class="btn btn-sm btn-ghost" data-vdelete="${j.id}" style="margin-left:auto">✕</button></div>`;
    } else if (j.status === 'review') {
      body = `<div class="small">${esc(j.error || '')}</div>
        ${j.taskId ? `<div class="row" style="margin-top:6px"><button type="button" class="btn btn-sm btn-primary" data-vcheck="${j.id}">${tr('check')}</button></div>` : ''}`;
    } else {
      body = `<div class="progress ${j.progress > 0 ? '' : 'indeterminate'}"><i style="width:${Math.max(4, j.progress || 0)}%"></i></div>`;
    }
    const meta = [
      tr(`mode.${p.mode}`),
      p.targetLanguage ? langName(p.targetLanguage) : null,
      p.duration ? `${p.duration} с` : null,
      `${PM() ? '≈ ' : ''}${sum(j.costUzs)}`,
      PM() && j.money?.charged != null ? `¥${Number(j.money.charged).toFixed(2)}` : null,
    ].filter(Boolean);
    return `<div class="voice-job" data-vjob="${j.id}">
      <div class="row" style="justify-content:space-between"><span class="status ${j.status}">${esc(status)}</span>
        <span class="dim small">${new Date(j.createdAt * 1000).toLocaleString(ctx.lang() === 'uz' ? 'uz-UZ' : 'ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div>
      <div class="job-prompt" title="${esc(j.prompt)}">${esc(j.prompt)}</div>
      <div class="job-meta">${meta.map((x) => `<span class="tag-s">${esc(x)}</span>`).join('')}</div>
      ${body}
    </div>`;
  }

  function draw() {
    if (!alive) return;
    const focused = document.activeElement?.id;
    const caret = focused === 'vPrompt' ? document.activeElement.selectionStart : null;
    let main;
    if (!state.config?.providers?.['888']) main = `<div class="notice warn">${tr('noKey')}</div>`;
    else if (!catalog) main = `<div class="muted">${ctx.t('common.loading')}</div>`;
    else if (!catalog.models.length) main = `<div class="notice warn">${tr('noModels')}</div>`;
    else {
      main = `<div class="studio">
        <form class="card studio-form" id="voiceForm">${formHtml()}</form>
        <section class="card voice-list"><h3 style="margin-top:0">${tr('recent')}</h3>
          ${jobs.length ? jobs.map(jobHtml).join('') : `<div class="dim small">${tr('empty')}</div>`}</section>
      </div>`;
    }
    root.innerHTML = `<div class="page-head"><div><h1>${tr('title')}</h1><p class="muted hide-m">${tr('subtitle')}</p></div></div>${main}`;
    if (focused === 'vPrompt' && document.getElementById('vPrompt')) {
      const el = document.getElementById('vPrompt');
      el.focus();
      if (caret != null) el.setSelectionRange(caret, caret);
    }
  }

  // ---------------------------------------------------------------- files
  async function upload(file, kind) {
    const r = { preview: URL.createObjectURL(file), name: file.name, loading: true };
    if (kind === 'video') S.video = r;
    else S.audios.push(r);
    draw();
    if (kind === 'audio') seconds(r.preview, 'audio').then((v) => { r.seconds = v; draw(); });
    try {
      const res = await api('POST', '/api/uploads', file, { raw: true, headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name.slice(0, 120)) } });
      r.ref = res.ref;
      r.loading = false;
    } catch (err) {
      toast(`${file.name}: ${errText(err)}`, 'error');
      if (kind === 'video') S.video = null;
      else S.audios = S.audios.filter((x) => x !== r);
    }
    draw();
  }

  function pick(ref, kind) {
    const a = library[kind].find((x) => x.ref === ref);
    if (!a) return;
    const r = { ref: a.ref, preview: a.url, name: a.name };
    if (kind === 'video') S.video = r;
    else {
      S.audios.push(r);
      seconds(r.preview, 'audio').then((v) => { r.seconds = v; draw(); });
    }
    draw();
  }

  // ---------------------------------------------------------------- create & follow
  async function submit(confirmOverBudget = false) {
    const m = model();
    if (!m || busy) return;
    if (needVideo() && !S.video) return toast(tr('needVideo'), 'error');
    if (needVoice() && !S.audios.length) return toast(tr('needVoice'), 'error');
    if (!S.prompt.trim()) return toast(tr('needText'), 'error');
    if ((S.video?.loading) || S.audios.some((r) => r.loading)) return toast(tr('uploading'), 'info');
    const bad = S.audios.map(voiceProblem).find(Boolean);
    if (bad) return toast(bad, 'error', 7000);
    busy = true;
    draw();
    try {
      const body = {
        model: m.id,
        prompt: S.prompt,
        refs: { videos: needVideo() ? [S.video.ref] : [], audios: needVoice() ? S.audios.map((r) => r.ref) : [] },
        confirmOverBudget,
      };
      if (S.mode === 'voice_translation') body.targetLanguage = S.lang;
      if (S.mode === 'voice_text') Object.assign(body, { duration: S.duration, speech_rate: S.speech_rate, pitch_rate: S.pitch_rate, loudness_rate: S.loudness_rate });
      const { job } = await ctx.createPaid('/api/voice', body);
      if (!jobs.some((j) => j.id === job.id)) jobs.unshift(job);
      if (job.status === 'failed') toast(`${tr('failed')}: ${job.error || ''}`, 'error', 9000);
      else toast(ctx.t('studio.started'), 'ok');
      ctx.refreshMe();
      follow();
    } catch (err) {
      if (err.code === 'OVER_BUDGET') {
        busy = false;
        if (confirm(tr('overBudget', { msg: errText(err) }))) return submit(true);
        return draw();
      }
      toast(errText(err), err.code === 'CANCELLED' ? 'info' : 'error', 8000);
    } finally {
      busy = false;
      draw();
    }
  }

  function follow() {
    clearTimeout(timer);
    if (!alive || !jobs.some((j) => ACTIVE.has(j.status))) return;
    timer = setTimeout(async () => {
      const ids = jobs.filter((j) => ACTIVE.has(j.status)).map((j) => j.id);
      try {
        const { jobs: fresh } = await api('GET', `/api/jobs?ids=${ids.join(',')}`);
        for (const f of fresh) {
          const i = jobs.findIndex((j) => j.id === f.id);
          if (i < 0) continue;
          if (jobs[i].status !== f.status) {
            if (f.status === 'completed') {
              toast(`✅ ${tr('ready')}`, 'ok');
              ctx.notifyDone?.(f.id, true, f.prompt);
              loadLibrary();
            } else if (f.status === 'failed') toast(`${tr('failed')}: ${f.error || ''}`, 'error', 9000);
          }
          jobs[i] = f;
        }
        if (fresh.some((f) => !ACTIVE.has(f.status))) ctx.refreshMe();
        if (document.activeElement?.id !== 'vPrompt') draw();
        else for (const f of fresh) {
          const el = root.querySelector(`[data-vjob="${f.id}"]`);
          if (el) el.outerHTML = jobHtml(f);
        }
      } catch {
        /* try again */
      }
      follow();
    }, 4000);
  }

  async function loadLibrary() {
    const [v, a] = await Promise.all([
      api('GET', '/api/assets?kind=video').catch(() => ({ assets: [] })),
      api('GET', '/api/assets?kind=audio').catch(() => ({ assets: [] })),
    ]);
    library = { video: v.assets || [], audio: a.assets || [] };
    if (S.video && !S.video.name) S.video.name = library.video.find((x) => x.ref === S.video.ref)?.name || '';
  }

  // ---------------------------------------------------------------- events
  root.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.vmode) {
      const auto = S.promptAuto || S.prompt === template();
      S.mode = b.dataset.vmode;
      if (auto) { S.prompt = template(); S.promptAuto = true; }
      return draw();
    }
    if (b.dataset.vdial) {
      S[b.dataset.vdial] = Number(b.dataset.v);
      return draw();
    }
    if (b.dataset.vremove != null) {
      if (b.dataset.vremove === 'video') S.video = null;
      else S.audios.splice(Number(b.dataset.vremove), 1);
      return draw();
    }
    if (b.dataset.vstudio) {
      const ref = `a:${b.dataset.vstudio}`;
      state.refs = state.refs || { images: [], videos: [], audios: [] };
      if (!state.refs.audios.some((r) => r.ref === ref)) state.refs.audios.push({ ref, preview: `/api/assets/${encodeURIComponent(b.dataset.vstudio)}/file`, mime: 'audio/wav' });
      ctx.saveRefs?.();
      toast(tr('toStudioDone'), 'ok');
      location.hash = '#/studio';
      return;
    }
    if (b.dataset.vcheck) {
      b.disabled = true;
      try {
        const { job } = await api('POST', `/api/jobs/${b.dataset.vcheck}/check`);
        jobs = jobs.map((j) => (j.id === job.id ? job : j));
        if (job.status === 'completed') loadLibrary();
      } catch (err) {
        toast(errText(err), 'error');
      }
      draw();
      follow();
      return;
    }
    if (b.dataset.vdelete) {
      try {
        await api('DELETE', `/api/jobs/${b.dataset.vdelete}`);
        jobs = jobs.filter((j) => j.id !== b.dataset.vdelete);
        draw();
      } catch (err) {
        toast(errText(err), 'error');
      }
    }
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'vVideoFile' && el.files[0]) upload(el.files[0], 'video');
    if (el.id === 'vAudioFile') {
      const room = (model()?.maxAudios || 5) - S.audios.length;
      [...el.files].slice(0, room).forEach((f) => upload(f, 'audio'));
    }
    if (el.id === 'vVideoPick' && el.value) pick(el.value, 'video');
    if (el.id === 'vAudioPick' && el.value) pick(el.value, 'audio');
    if (el.id === 'vLang') {
      const auto = S.promptAuto || S.prompt === template();
      S.lang = el.value;
      if (auto) { S.prompt = template(); S.promptAuto = true; }
      draw();
    }
  });
  root.addEventListener('input', (e) => {
    const el = e.target;
    if (el.id === 'vPrompt') {
      S.prompt = el.value;
      S.promptAuto = false;
      const c = document.getElementById('vCount');
      if (c) c.textContent = `${el.value.length}/${el.maxLength}`;
    }
    if (el.id === 'vDur') {
      S.duration = Number(el.value);
      const v = document.getElementById('vDurVal');
      if (v) v.textContent = `${S.duration} с`;
    }
  });
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    submit();
  });

  draw();
  if (state.config?.providers?.['888']) {
    Promise.all([
      api('GET', '/api/voice').then((c) => { catalog = c; }),
      api('GET', '/api/jobs?kind=audio&limit=30').then((r) => { jobs = r.jobs || []; }),
      loadLibrary(),
    ])
      .catch((err) => toast(errText(err), 'error'))
      .finally(() => {
        if (catalog && !catalog.models.some((m) => m.mode === S.mode)) S.mode = catalog.models[0]?.mode || S.mode;
        draw();
        follow();
      });
  }
  return () => {
    alive = false;
    clearTimeout(timer);
  };
}
