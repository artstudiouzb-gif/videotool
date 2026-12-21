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
    'nav.aria': 'Навигация по разделам',
    skip: 'Перейти к основному содержимому',
    'nav.features': 'Возможности',
    'nav.showcase': 'Интерфейс',
    'nav.pricing': 'Цены',
    'nav.how': 'Как начать',
    'nav.faq': 'Вопросы и ответы',
    'cta.short': 'Связаться',
    'cta.main': 'Получить ArtStudio',
    'cta.look': 'Посмотреть интерфейс',
    'hero.eyebrow': 'Ваша AI-видеостудия на компьютере',
    'hero.t1': 'Все нейросети для видео',
    'hero.t2': 'в одной программе.',
    'hero.lead': 'Seedance, Kling, HappyWan и другие AI-модели для видео — в едином рабочем пространстве. ArtStudio напрямую подключается к провайдеру по вашему API-ключу и заранее показывает стоимость каждой генерации в сумах.',
    'trust1': 'Прямое подключение по API',
    'trust2': 'Стоимость заранее — в сумах',
    'trust3': 'Разовая покупка программы',
    'hero.live': 'Сейчас создаётся:',
    'hero.promo': 'первым покупателям',
    'hero.next': 'Прокрутить вниз',
    'models.aria': 'Список моделей',
    'models.title': 'Популярные AI-модели для видео',
    'stat.providers': 'провайдера: 888API, Brioi, kie.ai',
    'stat.families': 'семейств видеомоделей',
    'stat.lang': 'интерфейс на русском и узбекском языках',
    'stat.os': 'работает на вашем компьютере',
    'feat.title': 'Всё необходимое для создания AI-видео — в одной программе',
    'feat.sub': 'Опишите сцену, выберите модель и узнайте стоимость ещё до запуска. ArtStudio поможет сравнить каналы, пересчитать цены в сумах, организовать файлы и контролировать расходы.',
    'f.price.t': 'Стоимость в сумах — до запуска',
    'f.price.d': 'ArtStudio автоматически пересчитывает цены в юанях и долларах в сумы. Вы видите стоимость генерации до запуска, а в разделе «Расходы» можете отслеживать все затраты.',
    'calc.dur': 'Длительность',
    'calc.res': 'Качество',
    'calc.note': 'Расчёт ориентировочный. Актуальную стоимость программа получает напрямую от провайдера.',
    'u.sec': 'сек.',
    'u.sum': 'сум',
    'f.auto.t': 'Автовыбор канала: выгоднее и надёжнее',
    'f.auto.d': 'В 888API одна и та же модель доступна через несколько каналов с разными ценами. ArtStudio выбирает самый дешёвый из работающих каналов, а при сбое автоматически переключает задачу на следующий.',
    'f.canvas.t': 'Холст: весь сценарий — перед глазами',
    'f.canvas.d': 'Объединяйте текст, изображения, видео и звук в единую последовательность блоков. Например, изображение, созданное одной моделью, можно использовать как первый кадр видео в другой.',
    'node.text': 'Текст',
    'node.textV': 'Девушка в атласном платье на площади Регистан',
    'node.img': 'Изображение',
    'node.video': 'Видео',
    'f.voice.t': 'Озвучка и перевод видео',
    'f.voice.d': 'Озвучивайте текст голосом по образцу, озвучивайте видео или переводите речь в нём на другой язык — прямо в ArtStudio.',
    'f.lib.t': 'Все проекты в одном месте',
    'f.lib.d': 'Видео, изображения и промпты сохраняются в библиотеке. Сортируйте материалы по папкам и скачивайте готовые файлы в один клик.',
    'f.local.t': 'Ваши файлы — на вашем компьютере',
    'f.local.d': 'Аккаунт, баланс и API-ключ находятся у выбранного вами провайдера и оформлены на ваше имя. Файлы хранятся на компьютере, а запросы отправляются напрямую провайдеру.',
    'f.upd.t': 'Каталог моделей обновляется сам',
    'f.upd.d': 'Новые модели, которые появляются в 888API, сами возникают в программе: каталог и цены обновляются каждую минуту. О новой версии ArtStudio программа сообщит сама — она ставится одним файлом, настройки и библиотека сохраняются.',
    'show.title': 'Продуманный интерфейс для комфортной работы',
    'show.aria': 'Скриншоты интерфейса программы',
    's1.t': 'Студия',
    's1.d': 'Опишите сцену и нажмите «Улучшить» — ArtStudio поможет сделать промпт подробнее. Выберите модель, длительность и формат видео: стоимость отобразится сразу.',
    's2.t': 'Холст',
    's2.d': 'Для сложных проектов объединяйте текст, референсы, изображения и видео в цепочку связанных этапов. Каждый блок запускается отдельно, а готовый результат автоматически передаётся в следующий.',
    's3.t': 'Цены и каналы',
    's3.d': 'Сравнивайте модели и каналы разных провайдеров в одной таблице: стоимость в сумах, надёжность и доступность каналов в данный момент.',
    shotNote: 'Интерфейс программы. Цены на скриншотах приведены для примера.',
    'alt.studio': 'Студия ArtStudio: описание сцены, выбор AI-модели и предварительная стоимость видео',
    'alt.canvas': 'Холст ArtStudio: единая цепочка из текста, изображений и видео',
    'alt.prices': 'Таблица ArtStudio: сравнение AI-моделей, провайдеров и стоимости генерации в сумах',
    'how.title': 'Три шага — и можно создавать первое видео',
    'h1.t': 'Напишите нам в Telegram',
    'h1.d': 'Расскажите, для чего вам ArtStudio. Поможем подобрать подходящий тариф и провайдера.',
    'h2.t': 'Скачайте программу',
    'h2.d': 'Получите архив для вашей операционной системы и краткую инструкцию. В версии для Windows всё необходимое уже включено — дополнительная установка не требуется.',
    'h3.t': 'Запустите и начните работу',
    'h3.d': 'При первом запуске программа запросит API-ключ провайдера и пароль, после чего откроется в браузере. Теперь можно создавать видео.',
    'faq.title': 'Часто задаваемые вопросы',
    q1: 'Сколько стоит программа?',
    a1: 'ArtStudio приобретается один раз: Старт — 345\u00a0000\u00a0сумов, Про — 645\u00a0000\u00a0сумов, Студия — 1\u00a0245\u00a0000\u00a0сумов. Генерации в стоимость программы не входят: они оплачиваются отдельно провайдеру по его тарифам.',
    q2: 'Как оплачиваются генерации?',
    a2: 'Вы самостоятельно пополняете баланс у провайдера через Alipay (888API, а также при желании Brioi или kie.ai) и вводите свой API-ключ в программу. ArtStudio заранее показывает стоимость каждой генерации в сумах и ведёт учёт расходов. В тарифах «Про» и «Студия» поможем с первым пополнением.',
    q3: 'На каких компьютерах работает ArtStudio?',
    a3: 'ArtStudio работает на Windows, macOS и Linux. В версии для Windows уже есть всё необходимое; на macOS и Linux ставится бесплатный Node.js 22 — с этим поможем. Нужен интернет: генерация выполняется на серверах нейросетей, поэтому мощная видеокарта не требуется.',
    q4: 'Нужны ли специальные технические знания?',
    a4: 'Нет. На Windows и macOS программа запускается двойным щелчком, на Linux — одной командой, а интерфейс открывается в браузере. Если возникнут вопросы или сложности, поможем через Telegram-бот.',
    q5: 'Как устанавливаются обновления?',
    a5: 'ArtStudio самостоятельно проверяет наличие новых версий и уведомляет вас об обновлении. Для установки достаточно одного файла. Ваши настройки, API-ключи и библиотека проектов сохраняются.',
    q6: 'Где хранятся мои ключи и видео?',
    a6: 'Файлы сохраняются на вашем компьютере, в папке программы. API-ключ передаётся только выбранному вами провайдеру: ArtStudio взаимодействует с ним напрямую.',
    'final.title': 'Создайте своё первое видео уже сегодня',
    'final.sub': 'Напишите нам в Telegram — поможем выбрать тариф, установить программу и начать работу. Первым покупателям доступна скидка 50%.',
    'pr.title': 'Один раз покупаете программу — пользуетесь без ограничений по сроку',
    'pr.sub': 'ArtStudio приобретается один раз. Генерации оплачиваются отдельно — напрямую провайдеру и по его тарифам, без наценки со стороны ArtStudio.',
    'pr.cur': 'сум',
    'pr.launch': 'Стартовая скидка 50% первым покупателям',
    'pr.cta': 'Выбрать тариф',
    'pr.badge': 'Оптимальный выбор',
    'p1.n': 'Старт',
    'p1.d': 'Для знакомства с программой и создания личных видео.',
    'p2.n': 'Про',
    'p2.d': 'Для блогеров и SMM-специалистов, которые регулярно выпускают видео.',
    'p3.n': 'Студия',
    'p3.d': 'Для команд, видеостудий и агентств.',
    'f.one': 'Лицензия на 1 компьютер',
    'f.all': 'Доступ ко всем моделям и провайдерам',
    'f.upd3': 'Обновления в течение 3 месяцев',
    'f.help': 'Поддержка через Telegram-бот',
    'f.upd12': 'Обновления в течение 12 месяцев',
    'f.setup': 'Помощь с установкой, настройкой API-ключа 888API и первым пополнением баланса',
    'f.three': 'Лицензия — до 3 компьютеров',
    'f.setup3': 'Установим и настроим программу на всех компьютерах',
    'f.train': 'Обучение команды — 1 час',
    'pr.renew': 'Продление обновлений — 195\u00a0000\u00a0сумов в год. Даже без продления программа продолжит работать, но новые версии будут недоступны.',
    'foot.note': 'Названия моделей принадлежат их правообладателям. ArtStudio не аффилирована с разработчиками указанных моделей. Кадры на демонстрационной стене служат иллюстрациями, цены приведены для примера.',
    q7: 'Какие AI-модели для видео доступны в программе?',
    a7: 'Seedance 2.0–2.6, Kling 4.0 и 4.5, HappyWan, Wan 3, MiniMax H3, Gemini Omni, Grok Imagine, PixVerse, Magi и Muse. Большинство работает по ключу 888API; Gemini Omni — через Brioi или kie.ai, Grok Imagine — через Brioi. Список пополняется по мере того, как провайдеры добавляют новые модели.',
    q8: 'Можно ли создавать изображения?',
    a8: 'Да. Для этого предусмотрен Холст. Блок «Изображение» поддерживает Nano Banana, Seedream, GPT Image и Muse Image. Создавайте обложки, референсы и первые кадры для будущих видео.',
    'buy.title': 'Что входит в стоимость',
    'buy.yes.t': 'В стоимость входит',
    'buy.y1': 'Программа для вашего компьютера: Студия, Холст, озвучка и библиотека проектов',
    'buy.y2': 'Прямое подключение к API 888API, Brioi и kie.ai с использованием вашего ключа',
    'buy.y3': 'Предварительный расчёт стоимости каждой генерации в сумах, автовыбор канала и учёт расходов',
    'buy.y4': 'Обновления и поддержка — в соответствии с выбранным тарифом',
    'buy.no.t': 'Оплачивается отдельно',
    'buy.n1': 'Генерации — напрямую провайдеру по его тарифам',
    'buy.n2': 'Аккаунт и баланс провайдера — пополняете самостоятельно через Alipay',
    'buy.n3': 'Подключение к интернету: генерация выполняется на серверах провайдеров',
    'buy.note': 'ArtStudio — программа-интерфейс, которая делает работу с AI-моделями удобнее и понятнее. Аккаунт, баланс и API-ключ оформляются у выбранного провайдера на ваше имя. Генерации оплачиваются отдельно — по тарифам провайдера.',
    q0: 'Что именно я покупаю?',
    a0: 'Вы приобретаете ArtStudio — программу для компьютера, которая объединяет инструменты работы с AI-моделями для видео. Сами нейросети работают на серверах провайдеров (888API, Brioi, kie.ai). У провайдера вы создаёте аккаунт, пополняете баланс через Alipay и получаете API-ключ. ArtStudio подключается по этому ключу, показывает стоимость генераций в сумах и объединяет рабочие инструменты в одном интерфейсе.',
    'buy.y5': 'По запросу подключим другого провайдера, если у него есть API',
    q9: 'Можно ли подключить другого провайдера?',
    a9: 'Да. Если провайдер предоставляет API для генерации видео или изображений, мы можем добавить его в программу по запросу. Напишите в бот, какого провайдера вы хотели бы подключить.',
    _done: 'Готово ✓',
    _try: 'пробуем…',
    _fail: 'сбой',
    _ok: 'готово',
    _title: 'Создание видео с помощью ИИ — Seedance, Kling и другие | ArtStudio',
    _desc: 'Seedance, Kling, HappyWan, MiniMax и Gemini Omni — в одной программе. Прямое подключение к провайдерам и предварительный расчёт стоимости каждого видео в сумах.',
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
    ['.plans > .plan'], ['.plans-note'], ['.faq > details'], ['.stats > .stat'], ['.final-in'],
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
