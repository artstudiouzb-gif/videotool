// «Герои»: people, products and places kept once with their photos and used in any request:
// the video studio, «Фото», «Ролик из идеи».
import { ic } from './icons.js';

const TX = {
  ru: {
    title: 'Герои', hint: 'Сохраните человека, товар или место один раз и добавляйте в любой запрос одним нажатием.', add: 'Новый герой', empty: 'Пока никого нет. Добавьте человека, товар или место с 1–4 фото.',
    person: 'Человек', product: 'Товар', place: 'Место', name: 'Имя или название', namePh: 'Например: Азиз', kind: 'Кто или что это', note: 'Что важно помнить', notePh: 'Например: всегда в синей куртке', photos: 'Фото: от 1 до {n}, лучше с разных сторон',
    upload: 'Загрузить', library: 'Из медиатеки', save: 'Сохранить', back: 'Назад', edit: 'Изменить', del: 'Удалить', delAsk: 'Удалить героя «{n}»? Фото останутся в медиатеке.', done: 'Готово', saved: 'Герой сохранён', noPhotos: 'фото удалены', unphoto: 'Убрать фото', libEmpty: 'В медиатеке пока нет фото', loading: 'Загрузка…', bad: '«{n}»: нужно фото PNG, JPG или WebP до 30 МБ',
  },
  uz: {
    title: 'Qahramonlar', hint: "Odam, mahsulot yoki joyni bir marta saqlang va istalgan so'rovga bir bosishda qo'shing.", add: 'Yangi qahramon', empty: "Hozircha hech kim yo'q. Odam, mahsulot yoki joyni 1–4 ta rasm bilan qo'shing.",
    person: 'Odam', product: 'Mahsulot', place: 'Joy', name: 'Ismi yoki nomi', namePh: 'Masalan: Aziz', kind: 'Bu kim yoki nima', note: 'Nimani eslab qolish kerak', notePh: "Masalan: doim ko'k kurtkada", photos: 'Rasmlar: 1 dan {n} tagacha, turli tomondan bo\'lsa yaxshi',
    upload: 'Yuklash', library: 'Mediatekadan', save: 'Saqlash', back: 'Orqaga', edit: "O'zgartirish", del: "O'chirish", delAsk: "«{n}» o'chirilsinmi? Rasmlar mediatekada qoladi.", done: 'Tayyor', saved: 'Qahramon saqlandi', noPhotos: "rasmlar o'chirilgan", unphoto: 'Rasmni olib tashlash', libEmpty: "Mediatekada hali rasm yo'q", loading: 'Yuklanmoqda…', bad: '«{n}»: 30 MB gacha PNG, JPG yoki WebP kerak',
  },
};
const TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const PHOTOS = 4;
const src = (ref) => `/api/assets/${encodeURIComponent(ref.slice(2))}/file`;

/**
 * Puts a hero into a description: «Азиз пьёт чай» → «Азиз (@image1, @image2) пьёт чай».
 * first: the number of the hero's first picture among the references.
 */
export function heroText(prompt, hero, first) {
  const tags = `(${hero.refs.map((_, i) => `@image${first + i}`).join(', ')}${hero.note ? `; ${hero.note.replace(/[()]/g, ',')}` : ''})`;
  // «Аня», but not inside «Таня».
  const found = new RegExp(`(?<!\\p{L})${hero.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'iu').exec(prompt);
  const at = found ? found.index : -1;
  if (at < 0) return `${prompt.trim()}${prompt.trim() ? ' ' : ''}${hero.name} ${tags}`;
  // The whole word with its ending: «Азиза», «Азизом».
  const end = at + hero.name.length + (/^[\p{L}'’ʻ-]*/u.exec(prompt.slice(at + hero.name.length))[0].length);
  return `${prompt.slice(0, end)} ${tags}${prompt.slice(end)}`;
}

/** Takes a hero out of the text. numbers: which references were theirs (from 1); the later ones move down. */
export function dropHero(prompt, numbers) {
  const gone = new Set(numbers);
  return prompt
    .replace(/ ?\((@image\d+(?:, @image\d+)*)(?:; [^)]*)?\)/gi, (all, tags) => (tags.match(/\d+/g).every((n) => gone.has(Number(n))) ? '' : all))
    .replace(/ ?@image(\d+)/gi, (all, n) => (gone.has(Number(n)) ? '' : all.replace(/\d+/, Number(n) - numbers.filter((x) => x < Number(n)).length)));
}

/**
 * The window with the heroes. picked(hero): is it in the request; toggle(hero) → adds or removes it.
 * onClose(heroes) gets the fresh list.
 */
export async function openHeroes(ctx, { picked, toggle, onChange }) {
  const { api, esc, toast, errText, openModal, closeModal } = ctx;
  const tr = (k, v = {}) => String((TX[ctx.lang()] || TX.ru)[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v[x] ?? '');
  let heroes;
  try {
    ({ heroes } = await api('GET', '/api/heroes'));
  } catch (err) {
    return toast(errText(err), 'error');
  }
  let H = null; // the hero being edited
  let library = null;
  const body = openModal('', { wide: true });

  const list = () => `
    <h3 class="hr-title">${tr('title')}</h3><p class="dim small">${tr('hint')}</p>
    ${heroes.length ? `<div class="hr-list">${heroes.map((h) => `<div class="hr-item${picked(h) ? ' picked' : ''}">
      <button type="button" class="hr-main" data-hero="${h.id}" aria-pressed="${picked(h)}" ${h.refs.length ? '' : 'disabled'}>
        ${h.refs.length ? `<img src="${esc(src(h.refs[0]))}" alt="" />` : `<span class="hr-none">${ic('image')}</span>`}
        <span><strong>${esc(h.name)}</strong><small>${tr(h.kind)} · ${h.refs.length ? `${ic('image')}${h.refs.length}` : tr('noPhotos')}</small></span></button>
      <button type="button" class="icon-btn" data-heroedit="${h.id}" title="${tr('edit')}" aria-label="${tr('edit')}">${ic('pen')}</button>
      <button type="button" class="icon-btn" data-herodel="${h.id}" title="${tr('del')}" aria-label="${tr('del')}">${ic('trash')}</button></div>`).join('')}</div>`
      : `<div class="empty">${tr('empty')}</div>`}
    <div class="row wrap hr-foot"><button type="button" class="btn btn-sm btn-ghost" data-heronew>${ic('user')}${tr('add')}</button><button type="button" class="btn btn-sm btn-primary" data-herodone>${tr('done')}</button></div>`;

  const form = () => `
    <h3 class="hr-title">${H.id ? esc(H.name) : tr('add')}</h3>
    <form class="stack" data-heroform>
      <div><div class="label">${tr('kind')}</div><div class="chips">${['person', 'product', 'place'].map((k) => `<button type="button" class="chip ${H.kind === k ? 'active' : ''}" data-herokind="${k}">${tr(k)}</button>`).join('')}</div></div>
      <div><label class="label" for="hrName">${tr('name')}</label><input class="input" id="hrName" maxlength="60" value="${esc(H.name)}" placeholder="${tr('namePh')}" /></div>
      <div><label class="label" for="hrNote">${tr('note')}</label><input class="input" id="hrNote" maxlength="300" value="${esc(H.note)}" placeholder="${tr('notePh')}" /></div>
      <div><div class="label">${tr('photos', { n: PHOTOS })}</div>
        <div class="refs">${H.refs.map((r, i) => `<div class="ref"><img src="${esc(src(r))}" alt="" /><button type="button" class="x" data-herounref="${i}" aria-label="${tr('unphoto')}">×</button></div>`).join('')}</div>
        ${H.busy ? `<p class="dim small">${tr('loading')}</p>` : ''}
        ${H.refs.length < PHOTOS ? `<div class="row wrap"><label class="btn btn-sm btn-ghost">${ic('upload')}${tr('upload')}<input type="file" hidden multiple accept="${TYPES.join(',')}" data-herofile /></label>
          <button type="button" class="btn btn-sm btn-ghost" data-herolib>${ic('folder')}${tr('library')}</button></div>` : ''}
        ${library && H.refs.length < PHOTOS ? (library.length ? `<div class="lib-grid hr-lib">${library.map((a) => `<button type="button" class="lib-item ${H.refs.includes(a.ref) ? 'picked' : ''}" data-heroref="${esc(a.ref)}"><img src="${esc(a.url)}" alt="" loading="lazy" /></button>`).join('')}</div>` : `<p class="dim small">${tr('libEmpty')}</p>`) : ''}
      </div>
      <div class="row wrap hr-foot"><button type="button" class="btn btn-sm btn-ghost" data-heroback>${tr('back')}</button><button class="btn btn-sm btn-primary" ${H.busy ? 'disabled' : ''}>${tr('save')}</button></div>
    </form>`;
  const keep = () => { if (H && body.querySelector('#hrName')) { H.name = body.querySelector('#hrName').value; H.note = body.querySelector('#hrNote').value; } };
  const draw = () => { keep(); body.innerHTML = H ? form() : list(); };
  const show = (h) => { H = null; library = null; if (h) H = { name: '', note: '', kind: 'person', ...h, refs: [...(h.refs || [])] }; body.innerHTML = ''; draw(); };
  const fresh = (r) => { heroes = r.heroes; onChange?.(heroes); };
  draw();

  body.addEventListener('submit', async (e) => {
    e.preventDefault();
    keep();
    if (H.busy) return;
    H.busy = true;
    try {
      const { id, name, kind, note, refs } = H;
      fresh(await api(id ? 'PUT' : 'POST', id ? `/api/heroes/${id}` : '/api/heroes', { name, kind, note, refs }));
      toast(tr('saved'), 'ok');
      show(null);
    } catch (err) {
      H.busy = false;
      toast(errText(err), 'error');
    }
  });
  body.addEventListener('change', async (e) => {
    if (!('herofile' in e.target.dataset)) return;
    const at = H;
    const files = [...e.target.files].slice(0, PHOTOS - at.refs.length);
    at.busy = true;
    draw();
    for (const file of files) {
      if (!TYPES.includes(file.type) || file.size > 30 * 1024 * 1024) { toast(tr('bad', { n: file.name }), 'error'); continue; }
      try {
        const r = await api('POST', '/api/uploads', file, { raw: true, headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name.slice(0, 120)) } });
        if (!at.refs.includes(r.ref)) at.refs.push(r.ref);
      } catch (err) {
        toast(`${file.name}: ${errText(err)}`, 'error');
      }
    }
    at.busy = false;
    if (H === at) draw();
  });
  body.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    const byId = (id) => heroes.find((h) => h.id === id);
    if (d.hero) { toggle(byId(d.hero)); draw(); }
    else if ('herodone' in d) closeModal();
    else if ('heronew' in d) show({});
    else if (d.heroedit) show(byId(d.heroedit));
    else if ('heroback' in d) show(null);
    else if (d.herokind) { H.kind = d.herokind; draw(); }
    else if (d.herounref) { H.refs.splice(Number(d.herounref), 1); draw(); }
    else if ('herolib' in d) {
      try { library = (await api('GET', '/api/assets?kind=image')).assets; if (H) draw(); } catch (err) { toast(errText(err), 'error'); }
    } else if (d.heroref) {
      H.refs = H.refs.includes(d.heroref) ? H.refs.filter((r) => r !== d.heroref) : [...H.refs, d.heroref].slice(0, PHOTOS);
      draw();
    } else if (d.herodel) {
      const h = byId(d.herodel);
      if (!confirm(tr('delAsk', { n: h.name }))) return;
      try { fresh(await api('DELETE', `/api/heroes/${h.id}`)); draw(); } catch (err) { toast(errText(err), 'error'); }
    }
  });
}
