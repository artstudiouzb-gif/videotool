// ArtStudio landing: RU/UZ, reveal-on-scroll, tilt, spotlight, sticky showcase.
(() => {
  // The one place to change the Telegram bot.
  const BOT = 'artstudiouzbot';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(pointer: fine)').matches;

  /* ---------------- i18n ---------------- */
  const UZ = {
    skip: 'Asosiy qismga',
    'nav.features': 'Imkoniyatlar', 'nav.showcase': 'Interfeys', 'nav.how': 'Qanday olish', 'nav.faq': 'Savollar',
    'cta.short': 'Yozish', 'cta.main': 'ArtStudio’ni olish', 'cta.look': 'Interfeysni ko‘rish',
    'hero.eyebrow': 'Kompyuteringizda ishlaydi',
    'hero.t1': 'O‘z AI-videostudiyangiz.', 'hero.t2': 'Eng kuchli modellar\u00a0— bitta oynada.',
    'hero.lead': 'Seedance, Kling, Veo, HappyWan, Muse va boshqa neyrotarmoqlar. Har bir generatsiya narxi so‘mda — tugmani bosishdan oldin. Kalitlar va fayllaringiz o‘zingizda qoladi.',
    'hero.note': 'Narxi — so‘rov bo‘yicha. Telegram-botda javob beramiz.',
    shotNote: 'Dastur interfeysi. Skrinshotlardagi summalar — namuna uchun.',
    'float.auto': 'Avto-kanal', 'float.autoSub': 'eng arzon ishlayotgani', 'float.gen': 'Generatsiya',
    'float.price': 'Narx oldindan ko‘rinadi', 'float.priceSub': 'so‘mda, ishga tushirishdan oldin',
    'models.title': 'Dasturda mavjud modellar',
    'stat.providers': 'provayder: 888API, Brioi, kie.ai', 'stat.families': 'videomodellar oilasi',
    'stat.lang': 'ikki tilda interfeys', 'stat.os': 'ikki marta bosib ishga tushirish',
    'feat.kicker': 'Imkoniyatlar', 'feat.title': 'AI-video uchun hammasi — o‘nta oyna va obunalarsiz',
    'feat.sub': 'Nimani ko‘rmoqchi ekaningizni yozasiz, modelni tanlaysiz va narxni ko‘rasiz. Qolganini dastur o‘zi qiladi.',
    'f.canvas.t': 'Holst: tugunlar zanjiri',
    'f.canvas.d': 'Matn, rasm, video va audioni strelkalar bilan ulang. Bir modeldagi rasm boshqa modeldagi videoning birinchi kadriga aylanadi — hammasi bitta polotnoda.',
    'f.price.t': 'Narx so‘mda — oldindan',
    'f.price.d': 'Yuan kursi o‘zi yangilanadi. Ishga tushirishdan oldin rolik narxi ko‘rinadi, «Xarajatlar»da esa qancha sarflangani.',
    'f.auto.t': 'Avto-kanal',
    'f.auto.d': 'Bitta modelning bir nechta kanali bo‘ladi. Dastur eng arzon ishlayotganini tanlaydi, u ishlamay qolsa — vazifani o‘zi keyingisiga o‘tkazadi.',
    'f.voice.t': 'Ovoz va tovush', 'f.voice.d': 'Ovoz, musiqa va audio — o‘sha dasturda, video yonida.',
    'f.lib.t': 'Kutubxona va papkalar', 'f.lib.d': 'Barcha roliklar, rasmlar va promptlar saqlanadi. Loyihalar bo‘yicha joylang, bir bosishda yuklab oling.',
    'f.local.t': 'Lokal va maxfiy', 'f.local.d': 'Dastur kompyuteringizda ishlaydi. API-kalitlar va fayllar tanlangan provayderdan boshqa hech qayerga ketmaydi.',
    'f.upd.t': 'Yangilanishlar va yangi modellar',
    'f.upd.d': 'Neyrotarmoqlar har oy chiqadi. Dastur yangi versiya haqida o‘zi xabar beradi, yangilanish bitta fayl bilan o‘rnatiladi — sozlamalar va kutubxona saqlanadi.',
    'upd.title': 'Yangi versiya mavjud', 'upd.sub': 'Yangi modellar va yaxshilanishlar', 'upd.btn': 'Yangilash',
    'show.kicker': 'Interfeys', 'show.title': 'Soatlab ishlash qulay bo‘lgan sokin to‘q interfeys',
    's1.t': 'Studiya', 's1.d': 'Sahnani tasvirlang, «Yaxshilash»ni bosing — prompt batafsilroq bo‘ladi. Model, davomiylik va formatni tanlang. Tugma narxni darhol ko‘rsatadi.',
    's2.t': 'Holst', 's2.d': 'Murakkab roliklar uchun: tugunlar zanjirini yig‘ing — matn, referenslar, rasm, video — va bosqichma-bosqich ishga tushiring.',
    's3.t': 'Narxlar va kanallar', 's3.d': 'Barcha provayderlarning barcha modellari bitta jadvalda: so‘mdagi narx, ishonchlilik reytingi, hozir qaysi kanallar ishlayapti.',
    'how.kicker': 'Qanday olish', 'how.title': 'Uch qadam — va siz allaqachon generatsiya qilasiz',
    'h1.t': 'Telegram-botga yozing', 'h1.d': 'Dastur nima uchun kerakligini ayting. Javob beramiz, narxini aytamiz va provayder tanlashda yordam beramiz.',
    'h2.t': 'Arxivni oling', 'h2.d': 'Tizimingiz uchun arxiv va qisqa yo‘riqnoma. Windows uchun hammasi ichida — hech narsa o‘rnatish shart emas.',
    'h3.t': 'Ikki marta bosib ishga tushiring', 'h3.d': 'Birinchi ishga tushirishda dastur provayder kaliti va parolni so‘raydi — va brauzerda ochiladi.',
    'faq.kicker': 'Savollar', 'faq.title': 'Ko‘p beriladigan savollar',
    q1: 'Dastur qancha turadi?', a1: 'Narxini so‘rov bo‘yicha aytamiz — Telegram-botga yozing. Bu dasturni bir martalik xarid qilish, generatsiyalar esa alohida to‘lanadi.',
    q2: 'Generatsiyalar qanday to‘lanadi?', a2: 'Provayderdagi balansni to‘ldirasiz (888API, xohlasangiz Brioi yoki kie.ai) va API-kalitingizni kiritasiz. Dastur har bir generatsiya narxini so‘mda oldindan ko‘rsatadi va xarajatlarni hisoblab boradi.',
    q3: 'Qaysi kompyuterlarda ishlaydi?', a3: 'Windows, macOS va Linux. Internet kerak — generatsiya neyrotarmoq serverlarida bajariladi, shuning uchun kuchli videokarta shart emas.',
    q4: 'Texnik bilim kerakmi?', a4: 'Yo‘q. Dastur ikki marta bosish bilan ishga tushadi va brauzerda ochiladi. Biror narsa chiqmasa — botda yordam beramiz.',
    q5: 'Yangilanishlar qanday keladi?', a5: 'Dastur yangi versiyani o‘zi tekshiradi va bildirishnoma ko‘rsatadi. Yangilanish bitta fayl bilan o‘rnatiladi, sozlamalar, kalitlar va kutubxona saqlanadi.',
    q6: 'Videolarim va kalitlarim qayerda saqlanadi?', a6: 'Kompyuteringizda, dastur papkasida. Kalitlar faqat tanlangan neyrotarmoq provayderiga yuboriladi.',
    'final.title': 'Videoni tezroq va arzonroq qilishga tayyormisiz?',
    'final.sub': 'Botga yozing — javob beramiz, narxini aytamiz va birinchi ishga tushirishda yordam beramiz.',
    'foot.note': 'Model nomlari ularning huquq egalariga tegishli. ArtStudio ularning ishlab chiquvchilari bilan bog‘liq emas.',
    'alt.canvas': 'ArtStudio holsti: matn tuguni rasm tuguniga ulangan',
    _title: 'ArtStudio — kompyuteringizdagi o‘z AI-videostudiyangiz',
    _desc: 'ArtStudio — neyrotarmoqlar yordamida video va rasm yaratish dasturi: Seedance, Kling, Veo, HappyWan, Muse va boshqa modellar bitta oynada. Har bir generatsiya narxi so‘mda oldindan.',
  };
  // Russian is the page's own text: remember it so switching back is lossless.
  const RU = {};
  $$('[data-i18n]').forEach((el) => { RU[el.dataset.i18n] = el.textContent; });
  $$('[data-i18n-alt]').forEach((el) => { RU[el.dataset.i18nAlt] = el.alt; });
  RU._title = document.title;
  RU._desc = $('meta[name="description"]').content;

  function setLang(lang) {
    const dict = lang === 'uz' ? UZ : RU;
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach((el) => { const v = dict[el.dataset.i18n]; if (v != null) el.textContent = v; });
    $$('[data-i18n-alt]').forEach((el) => { const v = dict[el.dataset.i18nAlt]; if (v != null) el.alt = v; });
    document.title = dict._title;
    $('meta[name="description"]').content = dict._desc;
    $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    // The bot greets the visitor in the language of the page they came from.
    $$('[data-bot]').forEach((a) => { a.href = `https://t.me/${BOT}?start=site_${lang}`; });
    try { localStorage.setItem('vt.lang', lang); } catch { /* private mode */ }
  }
  const fromUrl = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try { saved = localStorage.getItem('vt.lang'); } catch { /* ignore */ }
  const initial = ['ru', 'uz'].includes(fromUrl) ? fromUrl : saved || (/^uz/i.test(navigator.language) ? 'uz' : 'ru');
  setLang(initial);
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

  /* ---------------- reveal on scroll ---------------- */
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('.reveal').forEach((el) => io.observe(el));

  /* ---------------- sticky showcase ---------------- */
  const shots = $$('.frame-body img');
  const steps = $$('.step');
  const show = (i) => {
    shots.forEach((im, k) => im.classList.toggle('on', k === i));
    steps.forEach((s, k) => s.classList.toggle('on', k === i));
  };
  show(0);
  const sio = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) show(Number(e.target.dataset.shot));
  }, { rootMargin: '-45% 0px -45% 0px' });
  steps.forEach((s) => sio.observe(s));

  if (reduce) return;

  /* ---------------- hero mockup: tilted at first, straightens as you scroll ---------------- */
  const stage = $('#stage');
  const visual = $('.hero-visual');
  let ry = 0;
  const tilt = () => {
    if (!stage) return;
    const r = visual.getBoundingClientRect();
    // 0 when the mockup's top is at the bottom of the screen, 1 when it reaches the upper third.
    const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.75)));
    stage.style.setProperty('--rx', `${(22 * (1 - p)).toFixed(2)}deg`);
    stage.style.setProperty('--sc', (0.92 + 0.08 * p).toFixed(3));
    stage.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
  };
  let traf = 0;
  addEventListener('scroll', () => { if (!traf) traf = requestAnimationFrame(() => { traf = 0; tilt(); }); }, { passive: true });
  addEventListener('resize', tilt);
  tilt();

  /* ---------------- pointer effects (desktop only) ---------------- */
  if (finePointer) {
    const root = document.documentElement;
    let raf = 0; let px = 0; let py = 0;
    addEventListener('pointermove', (e) => {
      px = e.clientX; py = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        root.style.setProperty('--mx', `${px}px`);
        root.style.setProperty('--my', `${py}px`);
        ry = (px / innerWidth - 0.5) * 6; // a slight turn after the pointer
        tilt();
      });
    }, { passive: true });

    // Spotlight inside the feature cards.
    $$('.card').forEach((c) => c.addEventListener('pointermove', (e) => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--cx', `${e.clientX - r.left}px`);
      c.style.setProperty('--cy', `${e.clientY - r.top}px`);
    }));

    // Magnetic call-to-action buttons.
    $$('.magnetic').forEach((b) => {
      b.addEventListener('pointermove', (e) => {
        const r = b.getBoundingClientRect();
        const x = (e.clientX - r.left - r.width / 2) * 0.18; const y = (e.clientY - r.top - r.height / 2) * 0.3;
        b.style.transform = `translate(${x}px, ${y}px)`;
      });
      b.addEventListener('pointerleave', () => { b.style.transform = ''; });
    });
  }
})();
