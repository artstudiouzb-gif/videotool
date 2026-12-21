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
  const UZ = {
    skip: 'Asosiy qismga',
    'nav.features': 'Imkoniyatlar', 'nav.showcase': 'Interfeys', 'nav.pricing': 'Narxlar', 'nav.how': 'Qanday boshlash', 'nav.faq': 'Savollar',
    'cta.short': 'Yozish', 'cta.main': 'ArtStudio’ni olish', 'cta.look': 'Qanday ko‘rinadi',
    'hero.eyebrow': 'Video uchun neyrotarmoqlar — kompyuteringizda',
    'hero.t1': 'Sahnani yozing.', 'hero.t2': 'Videoni oling.',
    'hero.lead': 'ArtStudio — Seedance, Kling, HappyWan, MiniMax, Gemini Omni va boshqa video-neyrotarmoqlar uchun qulay qobiq-dastur. Rolik narxi so‘mda generatsiyani boshlashdan oldin ko‘rinadi.',
    'hero.live': 'Hozir generatsiya qilinmoqda:', 'hero.promo': 'ishga tushirish narxi', 'hero.next': 'Pastga',
    'hero.note': 'Qobiq-dastur — 345\u00a0000 so‘mdan, bir martalik xarid. Generatsiyalar provayderga alohida to‘lanadi. Devordagi kadrlar — illyustratsiya, narxlar — namuna uchun.',
    'models.aria': 'Modellar', 'models.title': 'Dastur ichidagi video-neyrotarmoqlar',
    'stat.providers': 'provayder: 888API, Brioi, kie.ai', 'stat.families': 'videomodellar oilasi',
    'stat.lang': 'interfeys rus va o‘zbek tillarida', 'stat.os': 'ikki marta bosib ishga tushirish',
    'feat.title': 'AI-video uchun hammasi bitta dasturda — ortiqcha oynalar va obunalarsiz',
    'feat.sub': 'Sahnani yozing, neyrotarmoqni tanlang — narx darhol ko‘rinadi. Kurs, kanallar, fayllar va xarajatlarni dastur o‘zi boshqaradi.',
    'f.price.t': 'Narx so‘mda — ishga tushirishdan oldin',
    'f.price.d': 'Yuan kursi o‘zi yangilanadi. Rolik narxi generatsiyadan oldin ko‘rinadi, «Xarajatlar»da esa qancha sarflangani.',
    'calc.dur': 'Davomiylik', 'calc.res': 'Sifat', 'calc.note': 'Hisob namunasi. Haqiqiy narxlarni dastur provayderdan oladi.',
    'u.sec': 'soniya', 'u.sum': 'so‘m',
    'f.auto.t': 'Avto-kanal: arzonroq va uzilishlarsiz',
    'f.auto.d': 'Bitta model turli kanallar orqali sotiladi, narxlar esa bir necha baravar farq qiladi. Dastur eng arzon ishlayotgan kanalni oladi, nosozlikda esa vazifani o‘zi keyingisiga o‘tkazadi.',
    'f.canvas.t': 'Holst: butun ssenariy bitta polotnoda',
    'f.canvas.d': 'Matn, rasm, video va ovozni strelkalar bilan ulang. Bir neyrotarmoqdagi kadr boshqasidagi videoning birinchi kadriga aylanadi.',
    'node.text': 'Matn', 'node.textV': 'Registonda atlas ko‘ylakdagi qiz', 'node.img': 'Rasm', 'node.video': 'Video',
    'f.voice.t': 'Ovoz va tovush', 'f.voice.d': 'Ovoz, musiqa va audio — o‘sha dasturda, alohida servislarsiz.',
    'f.lib.t': 'Loyihalar kutubxonasi', 'f.lib.d': 'Har bir rolik, rasm va prompt saqlanadi. Papkalarga joylang va bir bosishda yuklab oling.',
    'f.local.t': 'Fayllaringiz — o‘zingizda', 'f.local.d': 'Dastur kompyuteringizda ishlaydi. Kalitlar va fayllar faqat tanlangan neyrotarmoq provayderiga yuboriladi.',
    'f.upd.t': 'Yangi modellar — qayta o‘rnatishsiz',
    'f.upd.d': 'Neyrotarmoqlar har oy chiqadi. Dastur yangilanish haqida o‘zi xabar beradi, u bitta fayl bilan o‘rnatiladi — sozlamalar va kutubxona saqlanadi.',
    'show.title': 'Uzoq ishlash uchun sokin interfeys', 'show.aria': 'Dastur ekranlari',
    's1.t': 'Studiya', 's1.d': 'Sahnani tasvirlang va «Yaxshilash»ni bosing — prompt batafsilroq bo‘ladi. Model, davomiylik va formatni tanlang — narx darhol ko‘rinadi.',
    's2.t': 'Holst', 's2.d': 'Murakkab roliklar uchun: matn, referenslar, rasm va videodan iborat zanjir, u bosqichma-bosqich ishga tushadi.',
    's3.t': 'Narxlar va kanallar', 's3.d': 'Barcha provayderlarning barcha modellari bitta jadvalda: so‘mdagi narx, ishonchlilik va hozir qaysi kanallar ishlayapti.',
    shotNote: 'Dastur interfeysi. Skrinshotlardagi summalar — namuna uchun.',
    'alt.studio': 'ArtStudio studiyasi: sahna tavsifi, neyrotarmoq tanlash va rolik narxi so‘mda',
    'alt.canvas': 'ArtStudio holsti: matn, rasm va video zanjirga ulangan',
    'alt.prices': 'ArtStudio narxlar jadvali: video-neyrotarmoqlar va kanallar so‘mdagi narxlari bilan',
    'how.title': 'Birinchi rolikkacha uch qadam',
    'h1.t': 'Telegramga yozing', 'h1.d': 'Vazifangizni ayting — paket va provayderni tanlashga yordam beramiz.',
    'h2.t': 'Arxivni oling', 'h2.d': 'Tizimingiz uchun arxiv va qisqa yo‘riqnoma. Windows uchun hammasi ichida — hech narsa o‘rnatish shart emas.',
    'h3.t': 'Ikki marta bosib ishga tushiring', 'h3.d': 'Dastur provayder kaliti va parolni so‘raydi, brauzerda ochiladi — va generatsiya qilish mumkin.',
    'faq.title': 'Savollar va javoblar',
    q1: 'Dastur qancha turadi?', a1: 'Qobiq-dasturning bir martalik xaridi: Start — 345\u00a0000 so‘m, Pro — 645\u00a0000 so‘m, Studiya — 1\u00a0245\u00a0000 so‘m. Generatsiyalar narxga kirmaydi — ularni provayderga, uning narxlari bo‘yicha to‘laysiz.',
    q2: 'Generatsiyalar qanday to‘lanadi?', a2: 'Provayderdagi balansni to‘ldirasiz (888API, xohlasangiz Brioi yoki kie.ai) va API-kalitingizni kiritasiz. Dastur har bir generatsiya narxini so‘mda oldindan ko‘rsatadi va xarajatlarni hisoblab boradi.',
    q3: 'Qaysi kompyuterlarda ishlaydi?', a3: 'Windows, macOS va Linux. Internet kerak — generatsiya neyrotarmoq serverlarida bajariladi, shuning uchun kuchli videokarta shart emas.',
    q4: 'Texnik bilim kerakmi?', a4: 'Yo‘q. Dastur ikki marta bosish bilan ishga tushadi va brauzerda ochiladi. Biror narsa chiqmasa — botda yordam beramiz.',
    q5: 'Yangilanishlar qanday keladi?', a5: 'Dastur yangi versiyani o‘zi tekshiradi va bildirishnoma ko‘rsatadi. Yangilanish bitta fayl bilan o‘rnatiladi, sozlamalar, kalitlar va kutubxona saqlanadi.',
    q6: 'Videolarim va kalitlarim qayerda saqlanadi?', a6: 'Kompyuteringizda, dastur papkasida. Kalitlar faqat tanlangan neyrotarmoq provayderiga yuboriladi.',
    'final.title': 'Birinchi sahnangiz tavsifni kutmoqda',
    'final.sub': 'Botga yozing — paket tanlash va dasturni ishga tushirishda yordam beramiz. −50% ishga tushirish narxi birinchi xaridorlar uchun.',
    'pr.title': 'Bir marta to‘laysiz — dastur sizniki',
    'pr.sub': 'Qobiq-dasturni bir marta sotib olasiz. Generatsiyalar alohida — to‘g‘ridan-to‘g‘ri provayderga, uning narxlari bo‘yicha, bizning ustamamizsiz to‘lanadi.',
    'pr.cur': 'so‘m', 'pr.launch': 'Ishga tushirish narxi: birinchi xaridorlar uchun −50%', 'pr.cta': 'Tanlash', 'pr.badge': 'Tavsiya etamiz',
    'p1.n': 'Start', 'p1.d': 'Sinab ko‘rish va o‘zingiz uchun rolik qilish uchun.',
    'p2.n': 'Pro', 'p2.d': 'Blogerlar va SMM uchun: har hafta video.',
    'p3.n': 'Studiya', 'p3.d': 'Jamoa, studiya yoki agentlik uchun.',
    'f.one': 'Qobiq-dastur 1 ta kompyuter uchun', 'f.all': 'Barcha modellar va provayderlar', 'f.upd3': 'Yangilanishlar 3 oy',
    'f.help': 'Telegram-botda yordam', 'f.upd12': 'Yangilanishlar 12 oy',
    'f.setup': 'Birga sozlaymiz: o‘rnatish, 888API kaliti, birinchi to‘ldirish',
    'f.three': '3 tagacha kompyuter', 'f.setup3': 'Barcha kompyuterlarda o‘rnatish va sozlash', 'f.train': 'Jamoani o‘qitish — 1 soat',
    'pr.renew': 'Yangilanishlarni uzaytirish — yiliga 195\u00a0000 so‘m. Uzaytirmasangiz ham dastur ishlayveradi, faqat yangi versiyalarsiz.',
    'foot.note': 'Model nomlari ularning huquq egalariga tegishli. ArtStudio ularning ishlab chiquvchilari bilan bog‘liq emas.',
    q7: 'Dasturda qaysi video-neyrotarmoqlar bor?',
    a7: 'Seedance 2.0–2.6, Kling 4.0 va 4.5, HappyWan, Wan 3, MiniMax H3, Gemini Omni, Grok Imagine, PixVerse, Magi va Muse. Ro‘yxat provayderlar va dastur yangilanishlari bilan kengayib boradi.',
    q8: 'Rasm ham yaratsa bo‘ladimi?',
    a8: 'Ha, holstda. «Rasm» tuguni Nano Banana, Seedream, GPT Image va Muse Image bilan ishlaydi — muqovalar, referenslar va videoning birinchi kadri uchun.',
    'buy.title': 'Nima sotib olasiz',
    'buy.yes.t': 'Xaridga kiradi',
    'buy.y1': 'Kompyuteringiz uchun qobiq-dastur: studiya, holst, ovoz, kutubxona',
    'buy.y2': '888API, Brioi va kie.ai’ga kalitingiz orqali ulanish',
    'buy.y3': 'Ishga tushirishdan oldin so‘mdagi narx, avto-kanal va xarajatlar hisobi',
    'buy.y4': 'Yangilanishlar va yordam — tanlangan paket bo‘yicha',
    'buy.no.t': 'Alohida to‘lanadi',
    'buy.n1': 'Generatsiyalarning o‘zi — provayderga, uning tarifi bo‘yicha',
    'buy.n2': 'Provayderdagi akkaunt va balans — o‘zingiz to‘ldirasiz',
    'buy.n3': 'Internet: neyrotarmoqlar provayder serverlarida ishlaydi',
    'buy.note': 'ArtStudio neyrotarmoqlarni yaratmaydi va sotmaydi. Bu qulay qobiq: so‘rovlaringizni kalitingiz orqali provayderga yuboradi, narxni ko‘rsatadi va natijalarni bitta oynada yig‘adi.',
    q0: 'Aynan nimani sotib olaman?',
    a0: 'Video-neyrotarmoqlar bilan ishlash uchun qobiq-dasturni. Neyrotarmoqlarning o‘zi provayderlar serverlarida ishlaydi (888API, Brioi, kie.ai): ularda akkaunt ochasiz, balansni to‘ldirasiz va API-kalit olasiz. ArtStudio shu kalit orqali ulanadi, narxlarni so‘mda ko‘rsatadi va hammasini bitta oynada yig‘adi.',
    'buy.y5': 'API’si bor boshqa provayder — so‘rov bo‘yicha ulaymiz',
    q9: 'Boshqa provayderni ulash mumkinmi?',
    a9: 'Ha. Agar provayderda video yoki rasm generatsiyasi uchun API bo‘lsa, uni so‘rov bo‘yicha dasturga qo‘shishimiz mumkin. Qaysi provayderdan foydalanishingizni botga yozing.',
    // Texts drawn by the script.
    _done: 'Tayyor ✓', _try: 'urinilmoqda…', _fail: 'xato', _ok: 'tayyor',
    _title: 'Neyrotarmoqlar bilan video yaratish — Seedance, Kling | ArtStudio',
    _desc: 'Seedance, Kling, HappyWan, MiniMax, Gemini Omni video-neyrotarmoqlari uchun qulay qobiq-dastur: bitta oyna va rolik narxi so‘mda oldindan. Generatsiyalar — provayderda.',
  };
  // Russian is the page's own text: remember it so switching back is lossless.
  const RU = { _done: 'Готово ✓', _try: 'пробуем…', _fail: 'сбой', _ok: 'готово' };
  $$('[data-i18n]').forEach((el) => { RU[el.dataset.i18n] = el.textContent; });
  $$('[data-i18n-alt]').forEach((el) => { RU[el.dataset.i18nAlt] = el.alt; });
  $$('[data-i18n-aria]').forEach((el) => { RU[el.dataset.i18nAria] = el.getAttribute('aria-label'); });
  RU._title = document.title;
  RU._desc = $('meta[name="description"]').content;

  let lang = 'ru';
  const t = (k) => (lang === 'uz' ? UZ : RU)[k] ?? RU[k] ?? k;

  function setLang(next) {
    lang = next;
    const dict = lang === 'uz' ? UZ : RU;
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach((el) => { const v = dict[el.dataset.i18n]; if (v != null) el.textContent = v; });
    $$('[data-i18n-alt]').forEach((el) => { const v = dict[el.dataset.i18nAlt]; if (v != null) el.alt = v; });
    $$('[data-i18n-aria]').forEach((el) => { const v = dict[el.dataset.i18nAria]; if (v != null) el.setAttribute('aria-label', v); });
    document.title = dict._title;
    $('meta[name="description"]').content = dict._desc;
    // Each language is its own page for search engines (?lang=uz).
    $('link[rel="canonical"]')?.setAttribute('href', `https://artstudio.uz/videotool/${lang === 'uz' ? '?lang=uz' : ''}`);
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    // The bot greets the visitor in the language of the page they came from.
    $$('[data-bot]').forEach((a) => { a.href = `https://t.me/${BOT}?start=site_${lang}`; });
    // Texts the script drew: captions on the wall, units, channel states.
    $$('.tile[data-i]').forEach((tile) => {
      const s = SCENES[tile.dataset.i];
      tile.querySelector('.cap p').textContent = s[lang];
      tile.querySelector('.chip.sum').textContent = `${fmtSum(s.price)} ${t('u.sum')}`;
      tile.querySelector('.done-b').textContent = t('_done');
    });
    $$('.chans em').forEach((em) => em.setAttribute('data-u', t('u.sum')));
    renderChans();
    try { localStorage.setItem('vt.lang', lang); } catch { /* private mode */ }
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
  try { saved = localStorage.getItem('vt.lang'); } catch { /* ignore */ }
  setLang(['ru', 'uz'].includes(fromUrl) ? fromUrl : saved || (/^uz/i.test(navigator.language) ? 'uz' : 'ru'));
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));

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
