// The description says one thing and the settings another («9:16» in the text, 16:9 chosen): found
// before money is spent. Only clear mentions count; a prompt that also names the chosen value is fine.

const RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9', '9:21', '1:2', '2:1', '1:4', '4:1', '1:8', '8:1'];
const value = (r) => { const [w, h] = String(r).split(':').map(Number); return w > 0 && h > 0 ? w / h : 0; };
const shapeOf = (r) => { const v = value(r); return !v ? null : v > 1.02 ? 'wide' : v < 0.98 ? 'tall' : 'square'; };
const FIRST = { tall: ['9:16', '3:4', '2:3', '4:5'], wide: ['16:9', '4:3', '3:2', '21:9'], square: ['1:1'] };

const FRAME = '(?:видео|ролик|формат|кадр|фото|ориентаци|изображени|картинк|съ[её]мк|video|clip|format|frame|photo|image|orientation|aspect|kadr|rasm|rolik)';
const SHAPES = [
  ['tall', `вертикальн\\p{L}*|портретн\\p{L}*(?=\\s+(?:формат|ориентаци))|vertical|portrait(?=\\s+(?:format|orientation|video))|vertikal`],
  ['wide', `горизонтальн\\p{L}*|альбомн\\p{L}*|широкоэкранн\\p{L}*|horizontal|widescreen|landscape(?=\\s+(?:format|orientation|video))|gorizontal`],
  ['square', `квадратн\\p{L}*|square|kvadrat`],
].map(([shape, words]) => [shape, new RegExp(`(?<!\\p{L})(?:(?:${words})\\s+${FRAME}|${FRAME}\\p{L}*\\s+(?:${words})(?!\\p{L}))`, 'iu')]);

/** Ratios named in the text, and shapes named in words («вертикальное видео»). */
function ratiosIn(text) {
  const ratios = new Set();
  // «9:16», «9*16», «9х16», «9 на 16»; not a clock (12:09:16) and not a size of a thing (3 на 4 метра).
  const re = /(?<![\d:.,])(\d{1,4})\s*(?:([:xх×*/\\-])|\s(?:на|by|ga)\s)\s*(\d{1,4})(?![\d:]|[.,]\d)(?!\s*(?:мм|см|м|метр\p{L}*|мет|cm|mm|m|meters?|metr\p{L}*|шт|человек\p{L}*|секунд\p{L}*|сек|sec\p{L}*|с)(?!\p{L}))/giu;
  for (const [, a, sep, b] of text.matchAll(re)) {
    const [w, h] = [Number(a), Number(b)];
    if (w >= 200 && h >= 200) {
      // A size in pixels: 1080x1920.
      const near = RATIOS.find((r) => Math.abs(value(r) / (w / h) - 1) < 0.02);
      if (near) ratios.add(near);
      continue;
    }
    const r = `${w}:${h}`;
    // «3/4» and «2-3» mostly mean something else: with these signs only the usual frame formats count.
    if (/[/\\-]/.test(sep || '') && !['9:16', '16:9', '21:9'].includes(r)) continue;
    if (RATIOS.includes(r)) ratios.add(r);
  }
  return { ratios: [...ratios], shapes: SHAPES.filter(([, x]) => x.test(text)).map(([s]) => s) };
}

/** Whole lengths named in the text («видео на 10 секунд»); seconds of a scene do not count. */
function secondsIn(text) {
  const S = '(?:секунд\\p{L}*|сек|с|seconds?|secs?|s|soniya\\p{L}*)(?!\\p{L})';
  const V = '(?:видео|ролик|клип|video|clip|rolik)';
  const res = [
    `(?:длительность|продолжительность|хронометраж|duration|davomiyligi)[^\\d\\n]{0,12}(\\d{1,3})\\s*${S}`,
    `(?<![\\d–-])(\\d{1,3})[\\s-]*(?:секундн\\p{L}*|second|sec|soniyali\\p{L}*)\\s+${V}`,
    `${V}\\p{L}*\\s+(?:на|длиной|длиною|for|of)\\s+(\\d{1,3})\\s*${S}`,
  ];
  return [...new Set(res.flatMap((r) => [...text.matchAll(new RegExp(r, 'giu'))].map((m) => Number(m[1]))))];
}

const same = (r) => String(r).toUpperCase().replace('1440P', '2K').replace('2160P', '4K');
function resolutionsIn(text) {
  const out = [...text.matchAll(/(?<![\p{L}\d])(?:(360|480|540|720|768|1080|1440|2160)\s?[pр]|([248])[kк])(?![\p{L}\d])/giu)];
  return [...new Set(out.map((m) => same(m[1] ? `${m[1]}P` : `${m[2]}K`)))];
}

/**
 * [{ kind: 'ratio'|'seconds'|'resolution', said, now, fix, ask }]: `fix` is the setting to switch to,
 * null when this model has none; `ask` — worth a question before the launch («4K» is often only style).
 */
export function promptConflicts(prompt, { ratio, ratios = [], seconds, durations, resolution, resolutions } = {}) {
  const text = String(prompt || '');
  const out = [];
  const shape = shapeOf(ratio);
  if (shape) {
    const found = ratiosIn(text);
    if (found.ratios.length) {
      if (!found.ratios.includes(ratio)) out.push({ kind: 'ratio', said: found.ratios.join(', '), now: ratio, fix: found.ratios.find((r) => ratios.includes(r)) || null, ask: true });
    } else if (found.shapes.length && !found.shapes.includes(shape)) {
      const want = found.shapes[0];
      out.push({ kind: 'ratio', shape: want, now: ratio, fix: FIRST[want].find((r) => ratios.includes(r)) || ratios.find((r) => shapeOf(r) === want) || null, ask: true });
    }
  }
  if (durations?.length) {
    const said = secondsIn(text);
    if (said.length && !said.includes(Number(seconds))) out.push({ kind: 'seconds', said: said[0], now: Number(seconds), fix: said.find((s) => durations.includes(s)) || null, ask: true });
  }
  if (resolution && resolutions?.length) {
    const said = resolutionsIn(text);
    const fix = !said.includes(same(resolution)) && resolutions.find((r) => said.includes(same(r)));
    // Said only when it can be chosen: «8K, ultra detailed» is a figure of speech for most models.
    if (fix) out.push({ kind: 'resolution', said: fix, now: resolution, fix, ask: false });
  }
  return out;
}

const TX = {
  ru: {
    ratio: 'В описании формат {said}, а выбран {now}.', shape: 'В описании {said} кадр, а выбран формат {now}.', seconds: 'В описании {said} сек, а выбрано {now} сек.', resolution: 'В описании качество {said}, а выбрано {now}.',
    tall: 'вертикальный', wide: 'горизонтальный', square: 'квадратный', cant: 'Эта модель так не умеет: выберите другую или поправьте текст.',
    set: 'Поставить {v}', sec: 'сек', title: 'Описание и настройки не совпадают', note: 'Результат получится по настройкам, а не по тексту.', fixGo: 'Исправить и создать', fix: 'Исправить настройки', asis: 'Создать как есть', back: 'Вернуться',
  },
  uz: {
    ratio: 'Tavsifda format {said}, lekin {now} tanlangan.', shape: 'Tavsifda {said} kadr, lekin {now} formati tanlangan.', seconds: 'Tavsifda {said} soniya, lekin {now} soniya tanlangan.', resolution: 'Tavsifda sifat {said}, lekin {now} tanlangan.',
    tall: 'vertikal', wide: 'gorizontal', square: 'kvadrat', cant: 'Bu model bunday qila olmaydi: boshqasini tanlang yoki matnni tuzating.',
    set: '{v} qilish', sec: 'soniya', title: 'Tavsif va sozlamalar mos emas', note: 'Natija matn bo‘yicha emas, sozlamalar bo‘yicha chiqadi.', fixGo: 'Tuzatib yaratish', fix: 'Sozlamalarni tuzatish', asis: 'Shundayligicha yaratish', back: 'Qaytish',
  },
};
export const conflictText = (lang, key, vars = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), (TX[lang] || TX.ru)[key]);

/** The sentence about one conflict. */
export function conflictLine(c, lang) {
  const line = c.shape ? conflictText(lang, 'shape', { said: conflictText(lang, c.shape), now: c.now }) : conflictText(lang, c.kind, { said: c.said, now: c.now });
  return c.fix ? line : `${line} ${conflictText(lang, 'cant')}`;
}

/** The warnings under a description, each with a button that puts the setting right (data-fix, data-value). */
export function conflictsHtml(list, lang) {
  // Every value comes from fixed lists and numbers, never from the text itself.
  return list.map((c) => `<div class="prompt-warn" role="status"><span>⚠ ${conflictLine(c, lang)}</span>${c.fix ? `<button type="button" class="btn btn-sm" data-fix="${c.kind}" data-value="${c.fix}">${conflictText(lang, 'set', { v: c.kind === 'seconds' ? `${c.fix} ${conflictText(lang, 'sec')}` : c.fix })}</button>` : ''}</div>`).join('');
}
