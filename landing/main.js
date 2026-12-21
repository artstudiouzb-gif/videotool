// ArtStudio landing: RU/UZ, the wall of clips, the price example, the auto-channel demo, screen tabs.
(() => {
  // The one place to change the Telegram bot.
  const BOT = 'artstudiouzbot';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;
  const SCENES = window.SCENES || [];
  const sceneSVG = window.sceneSVG || (() => '');
  const fmtSum = window.fmtSum || String;

  /* ---------------- i18n ---------------- */
  // The page is written in Uzbek; Russian lives here.
  const RU = {
    'nav.aria': 'Разделы',
    skip: 'К содержимому',
    'nav.features': 'Возможности',
    'nav.showcase': 'Интерфейс',
    'nav.pricing': 'Цены',
    'nav.how': 'Как начать',
    'nav.faq': 'Вопросы',
    'cta.short': 'Написать',
    'cta.main': 'Получить ArtStudio',
    'cta.look': 'Как это выглядит',
    'hero.eyebrow': 'Нейросети для видео — на вашем компьютере',
    'hero.t1': 'Все видео-нейросети',
    'hero.t2': 'в одном окне.',
    'hero.lead': 'ArtStudio — удобная оболочка для Seedance, Kling, HappyWan, MiniMax, Gemini Omni и других. Пишете сцену, видите цену до запуска — получаете ролик.',
    'hero.live': 'Сейчас генерируется:',
    'hero.promo': 'цена запуска',
    'hero.next': 'Дальше',
    'hero.note': 'Программа-оболочка — от 345\u00a0000 сум, разовая покупка. Генерации оплачиваются провайдеру отдельно. Кадры на стене — иллюстрации, цены — для примера.',
    'models.aria': 'Модели',
    'models.title': 'Видео-нейросети, которые уже внутри',
    'stat.providers': 'провайдера: 888API, Brioi, kie.ai',
    'stat.families': 'семейств видео-моделей',
    'stat.lang': 'интерфейс на русском и узбекском',
    'stat.os': 'запуск двойным кликом',
    'feat.title': 'Всё для ИИ-видео в одной программе — без вкладок и подписок',
    'feat.sub': 'Опишите сцену, выберите нейросеть — и сразу увидите цену. Курс, каналы, файлы и расходы программа берёт на себя.',
    'f.price.t': 'Цена в сумах — до запуска',
    'f.price.d': 'Курс юаня обновляется сам. Стоимость ролика видна до генерации, а в «Расходах» — сколько уже потрачено.',
    'calc.dur': 'Длительность',
    'calc.res': 'Качество',
    'calc.note': 'Пример расчёта. Настоящие цены программа берёт у провайдера.',
    'u.sec': 'сек',
    'u.sum': 'сум',
    'f.auto.t': 'Авто-канал: дешевле и без сбоев',
    'f.auto.d': 'Одну модель продают через разные каналы, и цены отличаются в разы. Программа берёт самый дешёвый рабочий канал, а при сбое сама переносит задачу на следующий.',
    'f.canvas.t': 'Холст: весь сценарий на одном полотне',
    'f.canvas.d': 'Соединяйте текст, картинки, видео и звук стрелками. Кадр из одной нейросети становится первым кадром видео в другой.',
    'node.text': 'Текст',
    'node.textV': 'Девушка в атласном платье на Регистане',
    'node.img': 'Картинка',
    'node.video': 'Видео',
    'f.voice.t': 'Озвучка и звук',
    'f.voice.d': 'Голос, музыка и аудио — в той же программе, без отдельных сервисов.',
    'f.lib.t': 'Библиотека проектов',
    'f.lib.d': 'Каждый ролик, картинка и промпт сохраняются. Раскладывайте по папкам и скачивайте в один клик.',
    'f.local.t': 'Ваши файлы — у вас',
    'f.local.d': 'Программа работает на вашем компьютере. Ключи и файлы уходят только выбранному провайдеру нейросети.',
    'f.upd.t': 'Новые модели — без переустановки',
    'f.upd.d': 'Нейросети выходят каждый месяц. Программа сама сообщает об обновлении, оно ставится одним файлом — настройки и библиотека остаются.',
    'show.title': 'Спокойный интерфейс для долгой работы',
    'show.aria': 'Экраны программы',
    's1.t': 'Студия',
    's1.d': 'Опишите сцену и нажмите «Улучшить» — промпт станет подробнее. Выберите модель, длительность и формат — цена видна сразу.',
    's2.t': 'Холст',
    's2.d': 'Для сложных роликов: цепочка из текста, референсов, картинки и видео, которая запускается шаг за шагом.',
    's3.t': 'Цены и каналы',
    's3.d': 'Все модели всех провайдеров в одной таблице: цена в сумах, надёжность и какие каналы работают прямо сейчас.',
    shotNote: 'Интерфейс программы. Суммы на скриншотах — для примера.',
    'alt.studio': 'Студия ArtStudio: описание сцены, выбор нейросети и цена ролика в сумах',
    'alt.canvas': 'Холст ArtStudio: текст, картинка и видео соединены в цепочку',
    'alt.prices': 'Таблица цен ArtStudio: видео-нейросети и каналы с ценами в сумах',
    'how.title': 'Три шага до первого ролика',
    'h1.t': 'Напишите в Telegram',
    'h1.d': 'Расскажите о задаче — подскажем пакет и провайдера.',
    'h2.t': 'Получите архив',
    'h2.d': 'Архив для вашей системы и короткая инструкция. Для Windows всё уже внутри — ничего устанавливать не нужно.',
    'h3.t': 'Запустите двойным кликом',
    'h3.d': 'Программа спросит ключ провайдера и пароль, откроется в браузере — и можно генерировать.',
    'tp.kicker': 'Новая услуга',
    'tp.title': 'Пополним баланс за сумы',
    'tp.sub': 'Неудобно пополнять 888API через Alipay? Вы платите в сумах — баланс у провайдера пополняем мы.',
    'tp.s1': 'Пишете в бот сумму и провайдера',
    'tp.s2': 'Платите в сумах — стоимость услуги называем заранее',
    'tp.s3': 'Баланс пополнен — продолжаете создавать видео',
    'tp.cta': 'Пополнить баланс',
    'tp.cur': 'сум',
    'tp.n1': 'Вы',
    'tp.n1s': 'платите в сумах',
    'tp.n2s': 'пополняет баланс',
    'tp.n3s': 'баланс готов ✓',
    'faq.title': 'Вопросы и ответы',
    q1: 'Сколько стоит программа?',
    a1: 'Разовая покупка программы-оболочки: Старт — 345\u00a0000 сум, Про — 645\u00a0000 сум, Студия — 1\u00a0245\u00a0000 сум. Генерации в цену не входят — их оплачиваете провайдеру, по его ценам.',
    q2: 'Как оплачиваются сами генерации?',
    a2: 'Вы пополняете баланс у провайдера (888API, по желанию Brioi или kie.ai) и вставляете свой API-ключ. Если Alipay неудобен, пополним баланс за сумы. Программа показывает цену каждой генерации в сумах до запуска и ведёт учёт расходов.',
    q3: 'На каких компьютерах работает?',
    a3: 'Windows, macOS и Linux. Нужен интернет — генерация идёт на серверах нейросетей, поэтому мощная видеокарта не нужна.',
    q4: 'Нужны ли технические навыки?',
    a4: 'Нет. Программа запускается двойным кликом и открывается в браузере. Если что-то не получится — поможем в боте.',
    q5: 'Как приходят обновления?',
    a5: 'Программа сама проверяет новую версию и показывает уведомление. Обновление ставится одним файлом, ваши настройки, ключи и библиотека сохраняются.',
    q6: 'Где хранятся мои видео и ключи?',
    a6: 'На вашем компьютере, в папке программы. Ключи отправляются только выбранному провайдеру нейросетей.',
    'final.title': 'Ваша первая сцена ждёт описания',
    'final.sub': 'Напишите в бот — поможем выбрать пакет и запустить программу. Цена запуска −50% действует для первых покупателей.',
    'pr.title': 'Платите один раз — программа ваша',
    'pr.sub': 'Программу-оболочку вы покупаете один раз. Генерации оплачиваются отдельно — напрямую провайдеру, по его ценам, без нашей наценки.',
    'pr.cur': 'сум',
    'pr.launch': 'Цена запуска: −50% для первых покупателей',
    'pr.cta': 'Выбрать',
    'pr.badge': 'Рекомендуем',
    'p1.n': 'Старт',
    'p1.d': 'Чтобы попробовать и делать ролики для себя.',
    'p2.n': 'Про',
    'p2.d': 'Для блогеров и SMM: видео каждую неделю.',
    'p3.n': 'Студия',
    'p3.d': 'Для команды, студии или агентства.',
    'f.one': 'Программа-оболочка на 1 компьютер',
    'f.all': 'Все модели и провайдеры',
    'f.upd3': 'Обновления 3 месяца',
    'f.help': 'Помощь в Telegram-боте',
    'f.upd12': 'Обновления 12 месяцев',
    'f.setup': 'Настроим вместе: установка, ключ 888API, первое пополнение',
    'f.three': 'До 3 компьютеров',
    'f.setup3': 'Установка и настройка на всех компьютерах',
    'f.train': 'Обучение команды — 1 час',
    'pr.renew': 'Продление обновлений — 195\u00a0000 сум в год. Без продления программа продолжает работать, просто без новых версий.',
    'foot.note': 'Названия моделей принадлежат их правообладателям. ArtStudio не связан с их разработчиками.',
    q7: 'Какие нейросети для видео есть в программе?',
    a7: 'Seedance 2.0–2.6, Kling 4.0 и 4.5, HappyWan, Wan 3, MiniMax H3, Gemini Omni, Grok Imagine, PixVerse, Magi и Muse. Список растёт вместе с провайдерами и обновлениями программы.',
    q8: 'Можно ли делать картинки?',
    a8: 'Да, на холсте. Узел «Картинка» работает с Nano Banana, Seedream, GPT Image и Muse Image — для обложек, референсов и первого кадра видео.',
    'buy.title': 'Что вы покупаете',
    'buy.yes.t': 'Входит в покупку',
    'buy.y1': 'Программа-оболочка для вашего компьютера: студия, холст, озвучка, библиотека',
    'buy.y2': 'Подключение к 888API, Brioi и kie.ai по вашему ключу',
    'buy.y3': 'Цены в сумах до запуска, авто-канал и учёт расходов',
    'buy.y4': 'Обновления и помощь — по выбранному пакету',
    'buy.no.t': 'Оплачивается отдельно',
    'buy.n1': 'Сами генерации — провайдеру, по его тарифу',
    'buy.n2': 'Аккаунт и баланс у провайдера — пополняете сами или через нас в сумах',
    'buy.n3': 'Интернет: нейросети работают на серверах провайдеров',
    'buy.note': 'ArtStudio не создаёт и не продаёт нейросети. Это удобная оболочка: она отправляет ваши запросы провайдеру по вашему ключу, показывает цену и собирает результаты в одном окне.',
    q0: 'Что именно я покупаю?',
    a0: 'Программу-оболочку для работы с видео-нейросетями. Сами нейросети работают на серверах провайдеров (888API, Brioi, kie.ai): у них вы заводите аккаунт, пополняете баланс и получаете API-ключ. ArtStudio подключается по этому ключу, показывает цены в сумах и собирает всё в одном окне.',
    'buy.y5': 'Другой провайдер с API — подключим по запросу',
    q9: 'Можно подключить другого провайдера?',
    a9: 'Да. Если у провайдера есть API для генерации видео или картинок, мы можем добавить его в программу по запросу. Напишите в бот, каким провайдером вы пользуетесь.',
    _done: 'Готово ✓',
    _try: 'пробуем…',
    _fail: 'сбой',
    _ok: 'готово',
    _title: 'Создание видео нейросетями — Seedance, Kling | ArtStudio',
    _desc: 'Удобная программа-оболочка для видео-нейросетей Seedance, Kling, HappyWan, MiniMax, Gemini Omni: одно окно и цена ролика в сумах до запуска. Генерации — у провайдера.',
  };
  // Uzbek is the page's own text: remember it so switching back is lossless.
  const UZ = { _done: 'Tayyor ✓', _try: 'urinib ko‘rilyapti…', _fail: 'xato', _ok: 'tayyor' };
  $$('[data-i18n]').forEach((el) => { UZ[el.dataset.i18n] = el.textContent; });
  $$('[data-i18n-alt]').forEach((el) => { UZ[el.dataset.i18nAlt] = el.alt; });
  $$('[data-i18n-aria]').forEach((el) => { UZ[el.dataset.i18nAria] = el.getAttribute('aria-label'); });
  UZ._title = document.title;
  UZ._desc = $('meta[name="description"]').content;

  let lang = 'uz';
  const t = (k) => (lang === 'ru' ? RU : UZ)[k] ?? UZ[k] ?? k;

  function setLang(next) {
    lang = next;
    const dict = lang === 'ru' ? RU : UZ;
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach((el) => { const v = dict[el.dataset.i18n]; if (v != null) el.textContent = v; });
    $$('[data-i18n-alt]').forEach((el) => { const v = dict[el.dataset.i18nAlt]; if (v != null) el.alt = v; });
    $$('[data-i18n-aria]').forEach((el) => { const v = dict[el.dataset.i18nAria]; if (v != null) el.setAttribute('aria-label', v); });
    document.title = dict._title;
    $('meta[name="description"]').content = dict._desc;
    // Each language is its own page for search engines (?lang=ru).
    $('link[rel="canonical"]')?.setAttribute('href', `https://artstudio.uz/videotool/${lang === 'ru' ? '?lang=ru' : ''}`);
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    // The bot greets the visitor in the language of the page they came from.
    // A price card's button opens the bot right on that package: site-pro_uz.
    $$('[data-bot]').forEach((a) => { a.href = `https://t.me/${BOT}?start=site${a.dataset.bot ? '-' + a.dataset.bot : ''}_${lang}`; });
    // Texts the script drew: captions on the wall, units, channel states.
    $$('.tile[data-i]').forEach((tile) => {
      const s = SCENES[tile.dataset.i];
      tile.querySelector('.cap p').textContent = s[lang];
      tile.querySelector('.chip.sum').textContent = `${fmtSum(s.price)} ${t('u.sum')}`;
      tile.querySelector('.done-b').textContent = t('_done');
    });
    $$('.chans em').forEach((em) => em.setAttribute('data-u', t('u.sum')));
    renderChans();
  }

  /* ---------------- the wall of clips ---------------- */
  const wall = $('#wall');
  // A scene with a real clip (`video` in scenes.js) shows its first frame and plays only while it is
  // the one being «rendered»; without a clip, the drawn illustration stands in.
  const frame = (s) => (s.video
    ? `<video class="sc" src="${s.video}#t=0.1" muted loop playsinline preload="metadata" aria-hidden="true"></video>`
    : sceneSVG(s.id));
  const tile = (i) => `<div class="tile" data-i="${i}">${frame(SCENES[i])}<span class="prog"></span><span class="done-b"></span>
      <div class="cap"><p></p><div class="chips"><span class="chip">${SCENES[i].model}</span><span class="chip sum"></span></div></div></div>`;
  if (wall && SCENES.length) {
    const COLS = 4;
    const PER = 5;
    wall.innerHTML = Array.from({ length: COLS }, (_, c) => {
      const html = Array.from({ length: PER }, (_, k) => tile((c * 2 + k * 3) % SCENES.length)).join('');
      return `<div class="col"><div class="track" style="--d:${48 + c * 9}s">${html}${html}</div></div>`;
    }).join('');
  }
  const finalWall = $('#finalWall');
  if (finalWall && SCENES.length) finalWall.innerHTML = Array.from({ length: 12 }, (_, k) => tile((k * 5) % SCENES.length)).join('');
  $('#nodeImg') && ($('#nodeImg').innerHTML = sceneSVG('registan'));
  $('#nodeVid') && ($('#nodeVid').innerHTML = sceneSVG('registan'));

  /* ---------------- price example ---------------- */
  // Example rates only (сум per second): the page says the real prices come from the provider.
  const RATE = { 720: 420, 1080: 820 };
  const calc = { dur: 5, res: 720 };
  let shownSum = 2100;
  const sumEl = $('#calcSum');
  const showSum = () => {
    const to = RATE[calc.res] * calc.dur;
    const from = shownSum;
    shownSum = to;
    if (reduce) { sumEl.textContent = fmtSum(to); return; }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, (now - t0) / 450);
      sumEl.textContent = fmtSum(from + (to - from) * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  $$('[data-dur],[data-res]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.dur ? 'dur' : 'res';
    calc[key] = Number(b.dataset[key]);
    $$(`[data-${key}]`).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    showSum();
  }));

  /* ---------------- auto-channel demo ---------------- */
  // The cheapest channel fails, the task moves to the next one, which works.
  const chans = $$('#chans li');
  let chanStep = 0;
  const STEPS = [[], ['try'], ['fail'], ['fail', 'try'], ['fail', 'ok'], ['fail', 'ok']];
  function renderChans() {
    const st = STEPS[chanStep];
    chans.forEach((li, i) => {
      li.className = st[i] || '';
      li.querySelector('.st').textContent = st[i] ? t(`_${st[i]}`) : '';
    });
  }

  /* ---------------- screen tabs ---------------- */
  const tabs = $$('[role=tab][data-shot]');
  const shots = $$('.screen-body img');
  const pick = (i, focus) => {
    tabs.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    shots.forEach((im, k) => im.classList.toggle('on', k === i));
    $('#shot').setAttribute('aria-labelledby', tabs[i].id);
    if (focus) tabs[i].focus();
  };
  tabs.forEach((b, i) => {
    b.addEventListener('click', () => pick(i));
    b.addEventListener('keydown', (e) => {
      const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (d) { e.preventDefault(); pick((i + d + tabs.length) % tabs.length, true); }
    });
  });

  /* ---------------- language ---------------- */
  const fromUrl = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try { saved = localStorage.getItem('artstudio.lang'); } catch { /* ignore */ }
  // Uzbek unless the visitor asked for Russian (the link or their earlier choice).
  setLang(['ru', 'uz'].includes(fromUrl) ? fromUrl : saved === 'ru' ? 'ru' : 'uz');
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => {
    setLang(b.dataset.lang);
    try { localStorage.setItem('artstudio.lang', b.dataset.lang); } catch { /* private mode */ }
  }));

  const year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());

  /* ---------------- nav + floating button ---------------- */
  const nav = $('#nav');
  const fab = $('.fab');
  const hero = $('.hero');
  const onScroll = () => {
    nav.classList.toggle('scrolled', scrollY > 10);
    fab.classList.toggle('show', scrollY > hero.offsetHeight * 0.8);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (reduce) return;

  /* ---------------- motion, only while it is on screen ---------------- */
  // Off-screen walls stop their animations: phones stay cool.
  const pauseIo = new IntersectionObserver((entries) => {
    for (const e of entries) e.target.classList.toggle('paused', !e.isIntersecting);
  });
  [hero, $('.final')].forEach((el) => el && pauseIo.observe(el));

  // Every few seconds one visible frame "renders": a progress line, then «Готово».
  const live = $('#liveModel');
  setInterval(() => {
    if (hero.classList.contains('paused') || document.hidden) return;
    const shown = $$('.tile', wall).filter((x) => {
      const r = x.getBoundingClientRect();
      return r.top > 70 && r.bottom < innerHeight - 40 && r.left > innerWidth * 0.45 && r.right < innerWidth;
    });
    const x = shown[Math.floor(Math.random() * shown.length)];
    if (!x) return;
    live.textContent = SCENES[x.dataset.i].model.split(' · ')[0];
    live.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
    x.classList.add('gen');
    const clip = x.querySelector('video');
    clip?.play().catch(() => {});
    setTimeout(() => { x.classList.remove('gen'); x.classList.add('done'); }, 2200);
    setTimeout(() => { x.classList.remove('done'); clip?.pause(); }, 5200);
  }, 3200);

  // The channel demo runs while its card is visible.
  let chanTimer = 0;
  const chanIo = new IntersectionObserver(([e]) => {
    clearInterval(chanTimer);
    if (e.isIntersecting) chanTimer = setInterval(() => { chanStep = (chanStep + 1) % STEPS.length; renderChans(); }, 1100);
  });
  if (chans.length) chanIo.observe($('#chans'));

  // The wall turns a little after the pointer.
  if (finePointer && wall) {
    let raf = 0;
    addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const x = e.clientX / innerWidth - 0.5;
        const y = e.clientY / innerHeight - 0.5;
        wall.style.transform = `rotateX(${14 - y * 6}deg) rotateY(${-18 + x * 8}deg) rotateZ(-9deg)`;
      });
    }, { passive: true });
  }

  /* ---------------- sections arrive as they scroll in ---------------- */
  const groups = [
    ['.sec-head'], ['.feat > .fcard', '.minis > .mini'], ['.tabs'], ['.screen'], ['.steps > li'],
    ['.plans > .plan'], ['.plans-note'], ['.topup'], ['.faq > details'], ['.stats > .stat'], ['.final-in'],
  ];
  const revealIo = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); revealIo.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const sels of groups) {
    for (const sel of sels) {
      $$(sel).forEach((el, i) => {
        el.classList.add('rv');
        el.style.setProperty('--i', String(Math.min(i, 6)));
        revealIo.observe(el);
      });
    }
  }

  /* ---------------- numbers count up ---------------- */
  const countIo = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      countIo.unobserve(e.target);
      const b = e.target;
      const [, n, rest] = /^(\d+)(.*)$/.exec(b.textContent) || [];
      if (!n) continue;
      const to = Number(n);
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 1200);
        b.textContent = `${Math.round(to * (1 - (1 - k) ** 3))}${rest}`;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  });
  $$('.stat b').forEach((b) => /^\d/.test(b.textContent) && countIo.observe(b));

  /* ---------------- a gleam on the buttons that matter ---------------- */
  $$('.hero-cta .btn-primary, .plan.hot .btn, .final .btn-primary').forEach((b) => b.classList.add('shine'));

  /* ---------------- light under the pointer ---------------- */
  if (finePointer) {
    $$('.fcard, .plan, .steps > li, .mini, .tabs button').forEach((card) => {
      card.classList.add('lit');
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', `${e.clientX - r.left}px`);
        card.style.setProperty('--my', `${e.clientY - r.top}px`);
      }, { passive: true });
    });
    const glow = $('.glow');
    let graf = 0;
    addEventListener('pointermove', (e) => {
      if (graf) return;
      graf = requestAnimationFrame(() => {
        graf = 0;
        glow.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        glow.classList.toggle('on', scrollY > hero.offsetHeight * 0.6);
      });
    }, { passive: true });
  }
})();
