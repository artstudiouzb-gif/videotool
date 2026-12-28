// What 888API model specs and their Chinese notes say about references, prompt and defaults,
// read into one shape the studio and the server both check before anything is sent (and paid).

const num = (v) => (Number(v) > 0 ? Number(v) : null);
const MB = 1024 * 1024;

function notesText(specs) {
  const n = specs?.notes;
  // reference_note (2026-12): "参考图最多 9 张、参考音频最多 3 条（需配图，合计 ≤15 秒）；提示词最长 10000 字符".
  const parts = [...(Array.isArray(n) ? n : n ? [n] : []), specs?.reference_note].filter(Boolean).map(String);
  return parts.join('；');
}

function kindRules(o = {}) {
  return {
    maxBytes: num(o.max_bytes_each),
    totalBytes: num(o.max_total_bytes),
    minSeconds: num(o.min_seconds_each ?? o.min_seconds),
    maxSeconds: num(o.max_seconds_each ?? o.max_seconds),
    totalSeconds: num(o.max_total_seconds ?? o.total_seconds ?? o.total_max_seconds),
  };
}

/** Limits on the attached files; null fields mean "not stated". */
export function referenceRules(specs = {}) {
  const notes = notesText(specs);
  const audio = kindRules(specs.audio_reference);
  const video = kindRules(specs.video_reference);
  // "参考图片、视频、音频合计最多 20 件", "参考素材合计最多 50 份", "合计最多 15 份".
  const totalFromNotes = num(/合计最多\s*(\d+)\s*[件份]/.exec(notes)?.[1]);
  // "每段参考音频须为 2–15 秒".
  const audioEach = /每段参考音频须为\s*(\d+)\s*[–-]\s*(\d+)\s*秒/.exec(notes);
  if (audioEach) {
    audio.minSeconds ??= num(audioEach[1]);
    audio.maxSeconds ??= num(audioEach[2]);
  }
  // "音频总时长不超过 15 秒".
  audio.totalSeconds ??= num(/音频总时长不超过\s*(\d+)\s*秒/.exec(notes)?.[1]);
  // reference_note: "参考视频最多 10 条（合计 ≤15 秒）", "参考音频最多 3 条（需配图，合计 ≤15 秒）".
  video.totalSeconds ??= num(/参考视频最多\s*\d+\s*条（[^）]*合计\s*≤\s*(\d+)\s*秒/.exec(notes)?.[1]);
  audio.totalSeconds ??= num(/参考音频最多\s*\d+\s*条（[^）]*合计\s*≤\s*(\d+)\s*秒/.exec(notes)?.[1]);
  return {
    maxItems: num(specs.max_reference_items ?? specs.max_total_materials) ?? totalFromNotes,
    // All the files together, whatever their kind (seedance2.5-4k-omni: 100 MB).
    totalBytes: num(specs.max_total_reference_bytes),
    // Seconds of reference video and audio together ("音视频合计不超过 30 秒").
    mediaSeconds: num(specs.reference_total_seconds ?? specs.max_reference_media_total_seconds)
      ?? num(/音视频合计不超过\s*(\d+)\s*秒/.exec(notes)?.[1]),
    image: {
      maxBytes: num(specs.image_reference?.max_bytes_each),
      totalBytes: num(specs.image_reference?.max_total_bytes),
      types: /仅支持\s*PNG\s*\/\s*JPE?G/i.test(notes) ? ['image/png', 'image/jpeg'] : null,
    },
    video,
    audio,
    // Audio alone is never enough; some models want a picture in particular.
    audioNeedsImage: Boolean(specs.audio_reference?.requires_image || specs.audio_reference?.requires_visual_reference)
      || /音频必须搭配参考图|参考音频须搭配参考图|参考音频最多\s*\d+\s*条（需配图/.test(notes),
    imageRequired: /至少提供\s*1\s*张参考图/.test(notes),
  };
}

/** Longest prompt the model takes (888API stopped at 5000 when nothing else is stated). */
export function promptLimit(specs = {}) {
  return num(specs.max_prompt_chars ?? specs.max_prompt_length ?? specs.prompt_max_length ?? specs.max_prompt)
    ?? num(/提示词最[多长]\s*(\d+)\s*字符/.exec(notesText(specs))?.[1])
    ?? 5000;
}

/**
 * First and last frame as separate fields (first_frame / last_frame). Only the models whose docs
 * show those fields: the plural mode of other models has no documented protocol.
 */
export function firstLastFrames(specs = {}) {
  return specs.explicit_first_last_frames === true || (specs.generation_modes || []).includes('first_last_frame');
}

export function defaults(specs = {}, { durations = [], ratios = [] } = {}) {
  const d = Number(specs.default_duration);
  let r = specs.default_ratio ? String(specs.default_ratio) : null;
  if (r === 'auto' && !ratios.includes('auto') && ratios.includes('adaptive')) r = 'adaptive';
  return {
    defaultDuration: durations.includes(d) ? d : null,
    defaultRatio: r && ratios.includes(r) ? r : null,
  };
}

// Phrases of the notes, put in Russian. Limits that are checked anyway are left out of the hints.
const NOTE_HINTS = [
  [/不支持真人素材/, 'Без реальных людей на референсах'],
  [/适用于\s*3D\s*漫剧/, 'Для 3D-мультфильмов'],
  [/仅按生成视频秒数计费，参考视频不加时|暂按输出时长计费/, 'Платите только за секунды результата, референс-видео не добавляет'],
  [/全部参考视频的实际总时长合计计费/, 'Цена: секунды ролика плюс секунды всех референс-видео'],
  [/按参考上限\s*(\d+)\s*秒临时预留/, (m) => `С видео при запуске на балансе держат ещё ${m[1]} с, лишнее сразу возвращают`],
  [/参考视频不额外收费/, 'Референс-видео без доплаты'],
  [/对提示词的理解有时不够准确/, 'Иногда неточно понимает описание — сначала сделайте одну пробную'],
  [/成片时长以实际返回为准/, 'С референс-видео длина ролика может отличаться от выбранной'],
  [/可能错读、重复或增添内容/, 'Может ошибиться, повторить или добавить слово — не читает строго по тексту'],
  [/时长跟随原片/, 'Длина — как у видео'],
  [/仅返回音频/, 'Результат — только звук, видео не меняется'],
  [/参考视频累计时长加输出时长不得超过\s*(\d+)\s*秒/, (m) => `Референс-видео + результат — не дольше ${m[1]} с`],
  [/首尾帧与多素材参考不可混用|首帧、首尾帧与多模态参考场景不可混用/, 'Первый/последний кадр нельзя смешивать с другими референсами'],
  [/尾帧须搭配首帧/, 'Последний кадр — только вместе с первым'],
  [/部分场景要求提供参考图/, 'Иногда требуется картинка-референс'],
  [/参考视频暂未开放|不支持参考视频/, 'Референс-видео не принимает'],
  [/参考图仅支持\s*PNG\s*\/\s*JPE?G/i, 'Картинки — только PNG или JPEG'],
  [/音频必须搭配参考图片/, 'Аудио — только вместе с картинкой'],
  [/音频需至少搭配/, 'Аудио — только вместе с картинкой или видео'],
  [/至少提供\s*1\s*张参考图/, 'Нужна хотя бы одна картинка'],
  [/合计最多\s*(\d+)\s*[件份]/, (m) => `Всего файлов — не больше ${m[1]}`],
  [/音视频合计不超过\s*(\d+)\s*秒/, (m) => `Видео и аудио вместе — до ${m[1]} с`],
  [/音频总时长不超过\s*(\d+)\s*秒/, (m) => `Аудио всего — до ${m[1]} с`],
  [/每段参考音频须为\s*(\d+)\s*[–-]\s*(\d+)\s*秒/, (m) => `Каждое аудио — ${m[1]}–${m[2]} с`],
];

/**
 * Short Russian hints from the model's Chinese notes and description (deduplicated, in the order above).
 * Newer models state the important things (billing, warnings) only in the description.
 */
export function noteHints(specs = {}, description = '') {
  const notes = [notesText(specs), String(description || '')].filter(Boolean).join('；');
  if (!notes) return [];
  const out = [];
  for (const [re, text] of NOTE_HINTS) {
    const m = re.exec(notes);
    if (!m) continue;
    const s = typeof text === 'function' ? text(m) : text;
    if (!out.includes(s)) out.push(s);
  }
  return out;
}

/**
 * Check the attached files against the rules. files: [{ kind: 'image'|'video'|'audio', size?, mime?, seconds? }].
 * Returns the first problem as a sentence, or null. Unknown size or length is not held against the file.
 */
/**
 * Billing that adds the reference videos: "按生成时长和全部参考视频的实际总时长合计计费" (HappyWan-480p…).
 * Returns null, or { reserveSeconds }: what 888API holds on the balance at submit while a video is attached.
 */
export function refVideoBilling(specs = {}, description = '') {
  const text = [notesText(specs), String(description || '')].join('；');
  if (!/全部参考视频的实际总时长合计计费/.test(text)) return null;
  const reserve = num(/按参考上限\s*(\d+)\s*秒临时预留/.exec(text)?.[1]) ?? num(specs.video_reference?.max_total_seconds);
  return { reserveSeconds: reserve };
}

export function checkReferences(rules, files, { frames = false } = {}) {
  if (!rules) return null;
  const of = (k) => files.filter((f) => f.kind === k);
  const images = of('image');
  const videos = of('video');
  const audios = of('audio');
  if (rules.maxItems && files.length > rules.maxItems) return `Всего файлов не больше ${rules.maxItems} (сейчас ${files.length})`;
  if (rules.imageRequired && !images.length && !frames) return 'Этой модели нужна хотя бы одна картинка-референс';
  if (rules.audioNeedsImage && audios.length && !images.length) return 'Аудио этой модели нужно дополнить картинкой';
  const names = { image: 'Картинка', video: 'Видео', audio: 'Аудио' };
  for (const [kind, list] of [['image', images], ['video', videos], ['audio', audios]]) {
    const r = rules[kind] || {};
    if (r.minCount && list.length && list.length < r.minCount) return `${names[kind]}: нужно ни одного или не меньше ${r.minCount}`;
    let bytes = 0;
    for (const f of list) {
      bytes += f.size || 0;
      if (r.maxBytes && f.size > r.maxBytes) return `${names[kind]} больше ${Math.floor(r.maxBytes / MB)} МБ — эта модель такой не примет`;
      if (r.types && f.mime && !r.types.includes(f.mime)) return 'Эта модель принимает картинки только PNG или JPEG';
      if (r.minSeconds && f.seconds && f.seconds < r.minSeconds - 0.05) return `${names[kind]} короче ${r.minSeconds} с — нужно не меньше`;
      if (r.maxSeconds && f.seconds > r.maxSeconds + 0.05) return `${names[kind]} длиннее ${r.maxSeconds} с — нужно не больше`;
    }
    if (r.totalBytes && bytes > r.totalBytes) return `${names[kind]}: все файлы вместе больше ${Math.floor(r.totalBytes / MB)} МБ`;
    const secs = list.reduce((s, f) => s + (f.seconds || 0), 0);
    if (r.totalSeconds && secs > r.totalSeconds + 0.05) return `${names[kind]}: всего ${Math.round(secs)} с, а можно до ${r.totalSeconds} с`;
  }
  const allBytes = files.reduce((s, f) => s + (f.size || 0), 0);
  if (rules.totalBytes && allBytes > rules.totalBytes) return `Все файлы вместе больше ${Math.floor(rules.totalBytes / MB)} МБ — эта модель столько не примет`;
  const media = [...videos, ...audios].reduce((s, f) => s + (f.seconds || 0), 0);
  if (rules.mediaSeconds && media > rules.mediaSeconds + 0.05) return `Видео и аудио вместе — ${Math.round(media)} с, а можно до ${rules.mediaSeconds} с`;
  return null;
}

/** Model names from 888API's "stable models" notice (<code>name</code> items of the recommendation block). */
export function parseRecommendations(html) {
  const text = String(html || '');
  const start = text.search(/<div data-notice="[^"]*recommendation[^"]*"/);
  if (start < 0) return null;
  const next = text.indexOf('<div data-notice=', start + 20);
  const block = text.slice(start, next < 0 ? undefined : next);
  const at = /data-published-at="([^"]+)"/.exec(block)?.[1] || null;
  const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  // The list the pricing page shows with "picks" on (888api.xin/pricing?picks=true): base64 JSON
  // [{name, kind, price, time, rate 0–100, hours, tag: steady | recent | value | ''}].
  const picks = [];
  const raw = /data-picks="([A-Za-z0-9+/=]+)"/.exec(block)?.[1];
  if (raw) {
    try {
      const list = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
      for (const p of Array.isArray(list) ? list : []) {
        const name = typeof p?.name === 'string' ? p.name.trim().slice(0, 120) : '';
        if (!name) continue;
        const rate = Number(p.rate);
        const hours = Number(p.hours);
        picks.push({
          name,
          kind: String(p.kind || ''),
          tag: ['steady', 'recent', 'value'].includes(p.tag) ? p.tag : '',
          rate: Number.isFinite(rate) ? Math.min(100, Math.max(0, rate)) : null,
          hours: Number.isInteger(hours) && hours >= 0 ? hours : null,
          time: String(p.time || '').slice(0, 40),
          price: String(p.price || '').slice(0, 80),
        });
      }
    } catch {
      /* fall back to the names in the text */
    }
  }
  const codes = [...block.matchAll(/<code>([^<]{1,120})<\/code>/g)].map((m) => decode(m[1]).trim()).filter(Boolean);
  const names = [...new Set(picks.length ? picks.map((p) => p.name) : codes)];
  return names.length ? { names, picks, publishedAt: at } : null;
}

/** What a reference is for (chosen in the studio): the words the model gets next to its tag. */
export const REF_ROLES = {
  image: {
    person: 'the person: keep the same face, hair, build and clothes',
    product: 'the product: keep the same shape, colours, label and logo',
    place: 'the location: keep the place and its light',
    style: 'the visual style only (palette, light, texture), not its objects',
    pose: 'the pose and framing only, not the person or the place',
  },
  video: {
    motion: 'the movement of the subject only',
    camera: 'the camera movement and pace only',
    edit: 'the source video to change: keep everything that is not mentioned',
    style: 'the visual style only, not its objects',
  },
  audio: {
    voice: 'the voice of the speaker',
    speech: 'the exact speech, with lips in sync',
    rhythm: 'the rhythm and mood',
  },
};

export const rolePhrase = (kind, role) => (Object.hasOwn(REF_ROLES[kind] || {}, String(role)) ? REF_ROLES[kind][role] : '');
