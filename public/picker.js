// The model picker of the video studio, the photo studio and the canvas. First the model (one entry,
// whoever sells it), then the service: every service has its own colour, prices are compared at the
// same resolution, the cheapest working offer is marked.
import { ic } from './icons.js';

const TX = {
  ru: {
    title: 'Выбор модели', titleImage: 'Выбор модели для фото', search: 'Поиск модели…', allServices: 'Все сервисы',
    rating: 'Надёжные', price: 'Дешевле', quality: 'Качество', anyRes: 'любое', res: 'Качество от:', withPhoto: 'С фото', fit: 'Под мои файлы', sound: 'Со звуком', fresh: 'Новые',
    'tag.new': 'новая', 'tag.cheap': 'дёшево', 'tag.sound': 'со звуком', 'tag.i2v': 'только по фото', 'tag.down': 'недоступна', from: 'от',
    perSec: 'за сек', perPhoto: 'за фото', forSec: 'за {n} сек', services: 'Где создавать', cheapest: 'дешевле всего', more: '+{n}%',
    auto: 'Авто: лучший из каналов ({w} из {n})', autoOne: 'Канал: {ch}', onlyRes: 'только {r}', channels: 'Каналы 888API вручную · {n}', current: 'выбрано',
    none: 'Нет моделей по фильтру', reset: 'Сбросить фильтры', back: 'Все модели', noFit: 'не подходит к вашим файлам', autoRes: 'авто', balance: 'баланс {b}',
    secs: '{n} сек', photo: 'фото до {n}', video: 'видео-реф', audio: 'аудио-реф', faces: 'люди', noOffers: 'Рабочих предложений сейчас нет',
  },
  uz: {
    title: 'Model tanlash', titleImage: 'Rasm uchun model', search: 'Model qidirish…', allServices: 'Barcha xizmatlar',
    rating: 'Ishonchli', price: 'Arzonroq', quality: 'Sifat', anyRes: 'istalgan', res: 'Sifat kamida:', withPhoto: 'Rasm bilan', fit: 'Fayllarimga mos', sound: 'Ovozli', fresh: 'Yangi',
    'tag.new': 'yangi', 'tag.cheap': 'arzon', 'tag.sound': 'ovozli', 'tag.i2v': 'faqat rasm bo‘yicha', 'tag.down': 'ishlamayapti', from: 'min.',
    perSec: 'soniyasi', perPhoto: 'rasm uchun', forSec: '{n} soniya', services: 'Qayerda yaratish', cheapest: 'eng arzon', more: '+{n}%',
    auto: 'Avto: eng yaxshi kanal ({w} / {n})', autoOne: 'Kanal: {ch}', onlyRes: 'faqat {r}', channels: '888API kanallari qo‘lda · {n}', current: 'tanlangan',
    none: 'Filtr bo‘yicha model yo‘q', reset: 'Filtrlarni tozalash', back: 'Barcha modellar', noFit: 'fayllaringizga mos emas', autoRes: 'avto', balance: 'balans {b}',
    secs: '{n} soniya', photo: '{n} tagacha rasm', video: 'video-ref', audio: 'audio-ref', faces: 'odamlar', noOffers: 'Hozir ishlaydigan taklif yo‘q',
  },
};

const NEW_DAYS = 14;
const COLORS = {
  Seedance: ['#6f66ff', 'S'], Seedream: ['#4f7dff', 'Sd'], Kling: ['#00a38e', 'K'], Wan: ['#f06a34', 'W'], HappyWan: ['#d97a2b', 'HW'], HappyHorse: ['#b8652a', 'HH'],
  MiniMax: ['#d43f70', 'MM'], Muse: ['#b8488f', 'Mu'], PixVerse: ['#2f8ccc', 'PV'], Vidu: ['#23998a', 'Vi'], LTX: ['#5a6b85', 'LT'], Magi: ['#a8841a', 'Mg'],
  Grok: ['#4b4f63', 'Gr'], 'Gemini Omni': ['#4285f4', 'GO'], 'Nano Banana': ['#b98600', 'NB'], 'GPT Image': ['#0f8f6f', 'GP'], Midjourney: ['#5b5fc7', 'Mj'],
  FLUX: ['#7a52b3', 'Fx'], Qwen: ['#7549e0', 'Q'], Ideogram: ['#a04f3c', 'Id'],
};
/** The badge of a model's maker. */
export function groupBadge(family) {
  const [color, label] = COLORS[family] || ['#4a4a66', String(family || '?').slice(0, 2)];
  return `<span class="model-icon" style="background:${color}">${label.replace(/[<>&"]/g, '')}</span>`;
}

const works = (m) => !m.down && !m.rating?.failing && (m.rating?.score == null || m.rating.score >= 70);

/**
 * ctx: { esc, sum, lang(), openModal, closeModal, providerNames, balance(provider), ratingTag(m), resRank(r) }
 * o: { kind: 'video'|'image', models, currentId, auto, res, minRes, seconds, hasRefs, fits(m), price(m, res), onMinRes(r), onPick({ id, res, auto }) }
 * `price` is for the chosen settings: the whole video, or one picture.
 */
export function openPicker(ctx, o) {
  const { esc, sum } = ctx;
  const resRank = o.rank || ctx.resRank;
  const t = (k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, b), (TX[ctx.lang()] || TX.ru)[k] ?? k);
  const video = o.kind === 'video';
  const provOf = (m) => m.provider || '888';
  const providers = Object.keys(ctx.providerNames).filter((p) => o.models.some((m) => provOf(m) === p));
  const current = o.models.find((m) => m.id === o.currentId);
  const f = { q: '', prov: 'all', sort: 'rating', minRes: o.minRes || 'all', photo: false, sound: false, fresh: false, fit: Boolean(o.hasRefs) };
  let open = current?.group?.key || null; // the model whose services are shown
  let res = o.res || null;
  let detail = false; // on a phone the list and the services are two screens
  let channelsOpen = false;

  const resText = (r) => (r === 'auto' ? t('autoRes') : r);
  // A tier without a number («auto») passes any quality filter.
  const fitsRes = (r) => f.minRes === 'all' || !resRank(r) || resRank(r) >= resRank(f.minRes);
  const byRank = (a, b) => resRank(a) - resRank(b);
  const isNew = (m) => m.firstSeen && Date.now() / 1000 - m.firstSeen < NEW_DAYS * 86400;
  const secsOf = (m) => (m.durations?.includes(o.seconds) ? o.seconds : m.durations?.reduce((b, x) => (Math.abs(x - o.seconds) < Math.abs(b - o.seconds) ? x : b), m.durations[0]));
  const unit = (m, r) => (video ? o.price(m, r) / secsOf(m) : o.price(m, r));

  /** The entries of the list: { key, name, family, all, list(after filters) }. */
  function groups() {
    const map = new Map();
    for (const m of o.models) {
      const g = m.group || { key: m.id, name: m.name || m.id, family: m.family };
      if (!map.has(g.key)) map.set(g.key, { ...g, all: [], list: [] });
      const G = map.get(g.key);
      G.all.push(m);
      if (f.prov !== 'all' && provOf(m) !== f.prov) continue;
      if (!m.resolutions.some(fitsRes)) continue;
      if (f.photo && !m.maxImages) continue;
      if (f.sound && !m.sound) continue;
      if (f.fresh && !isNew(m)) continue;
      if (f.fit && !o.fits(m)) continue;
      G.list.push(m);
    }
    const q = f.q.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    const out = [];
    for (const G of map.values()) {
      if (!G.list.length) continue;
      const text = `${G.name} ${G.family} ${G.all.map((m) => `${m.id} ${m.name || ''} ${m.description || ''}`).join(' ')}`.toLowerCase();
      if (!words.every((w) => text.includes(w))) continue;
      const ok = G.list.filter(works);
      const cells = (ok.length ? ok : G.list).flatMap((m) => m.resolutions.filter(fitsRes).map((r) => ({ p: provOf(m), v: unit(m, r) }))).filter((c) => c.v > 0);
      G.from = Math.min(...cells.map((c) => c.v));
      G.provs = providers.filter((p) => G.list.some((m) => provOf(m) === p)).map((p) => ({ p, works: ok.some((m) => provOf(m) === p) }));
      G.top = Math.max(...G.list.flatMap((m) => m.resolutions.map(resRank)));
      G.score = !ok.length ? -1 : Math.max(...ok.map((m) => m.rating?.score ?? 80));
      G.featured = G.list.some((m) => m.featured);
      G.picked = Math.max(0, ...G.list.map((m) => (m.recommended ? { steady: 4, value: 3, recent: 2 }[m.pick?.tag] || 1 : 0)));
      out.push(G);
    }
    const prices = out.map((g) => g.from).sort((a, b) => a - b);
    const cheap = prices.length >= 6 ? prices[Math.floor(prices.length / 5)] : 0;
    for (const g of out) g.cheap = g.from <= cheap;
    return out.sort((a, b) => b.featured - a.featured || (f.sort === 'price' ? a.from - b.from : f.sort === 'quality' ? b.top - a.top || a.from - b.from
      : (b.score >= 0) - (a.score >= 0) || b.picked - a.picked || b.provs.length - a.provs.length || b.score - a.score || a.from - b.from));
  }

  /** What each service offers for this model at this resolution, cheapest working first. */
  function offers(G) {
    const out = [];
    const add = (p, list, auto) => {
      const at = list.filter((m) => m.resolutions.includes(res));
      const pool = at.length ? at : list;
      const rOf = (m) => (m.resolutions.includes(res) ? res : m.resolutions.filter(fitsRes).sort(byRank)[0]);
      const m = [...pool].sort((a, b) => works(b) - works(a) || o.price(a, rOf(a)) - o.price(b, rOf(b)))[0];
      out.push({ p, m, r: rOf(m), auto, n: list.length, w: list.filter(works).length, price: o.price(m, rOf(m)), exact: at.length > 0, works: works(m) });
    };
    for (const p of providers) {
      const list = G.list.filter((m) => provOf(m) === p);
      if (!list.length) continue;
      if (p === '888') add(p, list, video && list.some((m) => m.line));
      else for (const m of list) add(p, [m], false);
    }
    out.sort((a, b) => b.exact - a.exact || b.works - a.works || a.price - b.price);
    const best = out.find((x) => x.exact && x.works);
    // «Cheapest» only where there is something to compare with.
    if (best && out.filter((x) => x.exact && x.works).length > 1) {
      best.best = true;
      for (const x of out) if (x !== best && x.exact) x.over = Math.round((x.price / best.price - 1) * 100);
    }
    return out;
  }

  const priceBlock = (m, r, value = o.price(m, r)) => `<span class="pk-price"><b>${sum(value)}</b><small>${video ? t('forSec', { n: secsOf(m) }) : t('perPhoto')}</small></span>`;
  const isCurrent = (m) => m.id === o.currentId;

  const body = ctx.openModal(`<h2>${t(video ? 'title' : 'titleImage')}</h2>
    <div class="pk-top">
      <input class="input" id="pkq" type="search" placeholder="${t('search')}" aria-label="${t('search')}" />
      <div class="seg" role="group">${['rating', 'price', 'quality'].map((s) => `<button type="button" data-sort="${s}">${t(s)}</button>`).join('')}</div>
    </div>
    ${providers.length > 1 ? `<div class="pk-provs" role="group">
      <button type="button" data-prov="all">${t('allServices')}</button>
      ${providers.map((p) => `<button type="button" data-prov="${p}" data-p="${p}"><i class="pdot"></i><span>${esc(ctx.providerNames[p])}</span>${ctx.balance(p) ? `<small title="${esc(t('balance', { b: ctx.balance(p) }))}">${esc(ctx.balance(p))}</small>` : ''}</button>`).join('')}
    </div>` : ''}
    <div class="chips pk-filters" id="pkf"></div>
    <div class="pk-panes" id="pkp"><div class="pk-list" id="pkl"></div><div class="pk-detail" id="pkd"></div></div>`, { wide: true, picker: true });
  const $ = (s) => body.querySelector(s);
  body.closest('.modal-card')?.classList.add('pk');

  function draw({ scroll = false } = {}) {
    const steps = video ? ['all', '720P', '1080P', '2K'] : ['all', '2K', '4K'];
    const chip = (key, label, on) => `<button type="button" class="chip ${on ? 'active' : ''}" aria-pressed="${on}" data-f="${key}">${label}</button>`;
    $('#pkf').innerHTML = `<span class="dim small">${t('res')}</span>
      ${steps.map((r) => `<button type="button" class="chip ${f.minRes === r ? 'active' : ''}" aria-pressed="${f.minRes === r}" data-min="${r}">${r === 'all' ? t('anyRes') : r}</button>`).join('')}
      <span class="chip-sep"></span>
      ${chip('photo', `${ic('image')}${t('withPhoto')}`, f.photo)}
      ${video ? chip('sound', `${ic('volume')}${t('sound')}`, f.sound) : ''}
      ${o.models.some(isNew) ? chip('fresh', `${ic('sparkles')}${t('fresh')}`, f.fresh) : ''}
      ${o.hasRefs ? chip('fit', `${ic('clip')}${t('fit')}`, f.fit) : ''}`;
    body.querySelectorAll('[data-sort]').forEach((b) => b.classList.toggle('active', b.dataset.sort === f.sort));
    body.querySelectorAll('.pk-provs [data-prov]').forEach((b) => { b.classList.toggle('active', b.dataset.prov === f.prov); b.setAttribute('aria-pressed', String(b.dataset.prov === f.prov)); });

    const all = groups();
    let G = all.find((g) => g.key === open);
    if (!G) { G = all[0]; detail = false; }
    $('#pkp').classList.toggle('detail', detail);
    $('#pkl').innerHTML = all.length ? all.map((g) => `<button type="button" class="pk-row ${g === G ? 'active' : ''}" data-open="${esc(g.key)}" ${g === G ? 'aria-current="true"' : ''}>
        ${groupBadge(g.family)}
        <span class="pk-info"><span class="pk-name">${esc(g.name)}${g.all.some(isCurrent) ? ` <i class="pk-cur" title="${t('current')}">${ic('check')}</i>` : ''}</span>
          <span class="pk-tags">${[
            g.score < 0 ? `<em class="bad">${t('tag.down')}</em>` : '',
            g.list.some(isNew) ? `<em class="new">${t('tag.new')}</em>` : '',
            g.cheap ? `<em class="cheap">${t('tag.cheap')}</em>` : '',
            resRank('4K') && g.top >= resRank('4K') ? '<em class="hd">4K</em>' : '',
            g.list.some((m) => m.sound) ? `<em>${t('tag.sound')}</em>` : '',
            video && g.list.every((m) => !m.textToVideo) ? `<em>${t('tag.i2v')}</em>` : '',
          ].join('')}</span></span>
        <span class="pk-right"><span class="pk-price"><b><small>${t('from')}</small> ${sum(g.from)}</b><small>${t(video ? 'perSec' : 'perPhoto')}</small></span>
          <span class="pk-dots">${g.provs.map((x) => `<i class="pdot ${x.works ? '' : 'off'}" data-p="${x.p}" title="${esc(ctx.providerNames[x.p])}"></i>`).join('')}</span></span>
      </button>`).join('') : `<div class="empty">${t('none')}<br /><button type="button" class="btn btn-sm btn-ghost" data-reset style="margin-top:10px">${t('reset')}</button></div>`;
    $('#pkd').innerHTML = G ? detailHtml(G) : '';
    if (scroll) $('#pkl .active')?.scrollIntoView({ block: 'nearest' });
  }

  function detailHtml(G) {
    const tiers = [...new Set(G.list.flatMap((m) => m.resolutions))].filter(fitsRes).sort(byRank);
    if (!tiers.includes(res)) res = tiers.includes(o.res) ? o.res : tiers.includes('720P') ? '720P' : tiers[0];
    const list = offers(G);
    const lead = list[0]?.m || G.list[0];
    const facts = [
      video ? (() => { const d = [...new Set(G.list.flatMap((m) => m.durations))].sort((a, b) => a - b); return t('secs', { n: d.length > 1 ? `${d[0]}–${d.at(-1)}` : d[0] }); })() : '',
      ...[['image', 'photo', 'maxImages'], ['video', 'video', 'maxVideos'], ['music', 'audio', 'maxAudios']].map(([icon, k, field]) => {
        const n = Math.max(...G.list.map((m) => m[field] || 0));
        return n ? `${ic(icon)}${t(k, { n })}` : '';
      }),
      G.list.some((m) => m.sound) ? `${ic('volume')}${t('tag.sound')}` : '',
      G.list.some((m) => m.faces) ? `${ic('user')}${t('faces')}` : '',
    ].filter(Boolean);
    const own = G.list.filter((m) => provOf(m) === '888');
    const channels = own.length > 1 ? own.filter((m) => m.resolutions.includes(res)).sort((a, b) => works(b) - works(a) || o.price(a, res) - o.price(b, res)) : [];
    const autoNow = o.auto && current?.line && own.some(isCurrent);
    return `<button type="button" class="btn btn-sm btn-ghost pk-back" data-back>← ${t('back')}</button>
      <div class="pk-head">${groupBadge(G.family)}<div><h3>${esc(G.name)}</h3><div class="pk-facts">${facts.map((x) => `<span>${x}</span>`).join('')}</div></div></div>
      ${tiers.length > 1 ? `<div class="chips pk-res">${tiers.map((r) => `<button type="button" class="chip ${r === res ? 'active' : ''}" aria-pressed="${r === res}" data-res="${esc(r)}">${esc(resText(r))}</button>`).join('')}</div>` : ''}
      <div class="pk-sub">${t('services')}</div>
      <div class="pk-offers">${list.map((x) => {
        const cur = x.auto ? autoNow : x.p === '888' && own.length > 1 ? own.some(isCurrent) && isCurrent(x.m) : isCurrent(x.m);
        const variant = /·\s*(.+)$/.exec(x.m.name || '')?.[1];
        return `<button type="button" class="pk-offer ${cur ? 'active' : ''} ${x.best ? 'best' : ''} ${x.works ? '' : 'off'}" data-p="${x.p}" data-pick="${esc(x.m.id)}" data-r="${esc(x.r)}" ${x.auto ? 'data-auto' : ''}>
          <span class="pk-info"><span class="pk-name">${esc(ctx.providerNames[x.p])}${variant ? ` <small>${esc(variant)}</small>` : ''}${x.best ? `<em class="win">${t('cheapest')}</em>` : ''}${cur ? `<em class="cur">${ic('check')}${t('current')}</em>` : ''}</span>
            <span class="pk-note">${x.auto && x.n > 1 ? t('auto', { w: x.w, n: x.n }) : x.p === '888' ? esc(t('autoOne', { ch: x.m.id })) : esc(x.m.hints?.[0] || x.m.description || '')}</span>
            <span class="pk-meta">${ctx.ratingTag(x.m)}${x.exact ? '' : `<span class="tag-s mid">${t('onlyRes', { r: esc(resText(x.r)) })}</span>`}${x.works ? '' : `<span class="tag-s badtag">${t('tag.down')}</span>`}${o.hasRefs && !o.fits(x.m) ? `<span class="tag-s mid">${t('noFit')}</span>` : ''}</span></span>
          <span class="pk-right">${priceBlock(x.m, x.r, x.price)}${x.over > 0 ? `<small class="pk-over">${t('more', { n: x.over })}</small>` : ''}</span>
        </button>`;
      }).join('') || `<div class="empty">${t('noOffers')}</div>`}</div>
      ${lead.hints?.length ? `<ul class="model-hints">${lead.hints.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>` : ''}
      ${channels.length ? `<details class="pk-channels" ${channelsOpen ? 'open' : ''}><summary>${t('channels', { n: channels.length })}</summary>
        ${channels.map((m) => `<button type="button" class="pk-chan ${isCurrent(m) && !autoNow ? 'active' : ''} ${works(m) ? '' : 'off'}" data-pick="${esc(m.id)}" data-r="${esc(res)}" title="${esc([m.description, ...(m.hints || [])].filter(Boolean).join('\n'))}">
          <span class="pk-id">${esc(m.id)}</span>${ctx.ratingTag(m)}<b>${sum(o.price(m, res))}</b></button>`).join('')}</details>` : ''}`;
  }

  body.addEventListener('click', (e) => {
    const hit = (s) => e.target.closest(s);
    let b;
    if ((b = hit('[data-pick]'))) {
      ctx.closeModal();
      o.onPick({ id: b.dataset.pick, res: b.dataset.r, auto: b.dataset.auto !== undefined });
      return;
    }
    if ((b = hit('[data-sort]'))) f.sort = b.dataset.sort;
    else if ((b = hit('[data-prov]'))) f.prov = b.dataset.prov;
    else if ((b = hit('[data-min]'))) { f.minRes = b.dataset.min; o.onMinRes?.(f.minRes); }
    else if ((b = hit('[data-f]'))) f[b.dataset.f] = !f[b.dataset.f];
    else if (hit('[data-reset]')) { Object.assign(f, { q: '', prov: 'all', minRes: 'all', photo: false, sound: false, fresh: false, fit: false }); $('#pkq').value = ''; }
    else if ((b = hit('[data-open]'))) { open = b.dataset.open; detail = true; channelsOpen = false; const top = $('#pkl').scrollTop; draw(); $('#pkl').scrollTop = top; $('#pkd').scrollTop = 0; return; }
    else if (hit('[data-back]')) { detail = false; draw({ scroll: true }); return; }
    else if ((b = hit('[data-res]'))) res = b.dataset.res;
    else return;
    draw();
  });
  body.addEventListener('toggle', (e) => { if (e.target.matches?.('.pk-channels')) channelsOpen = e.target.open; }, true);
  $('#pkq').addEventListener('input', (e) => { f.q = e.target.value; draw(); });
  draw({ scroll: true });
}
