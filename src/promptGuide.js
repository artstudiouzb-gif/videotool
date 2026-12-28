// What «Улучшить» knows: how each model family likes its prompts, how many shots fit the length,
// what each reference is for; and the check of the answer before the user sees it.
import { rolePhrase } from './specRules.js';

/**
 * How each family reads a prompt, from the makers' guides (December 2026).
 * timing: 'seconds' — follows whole-second ranges; 'shots' — follows "Shot 1", "Shot 2" only;
 * 'none' — short clips and simple descriptions work best.
 */
const VIDEO = [
  {
    re: /seedance[- ]?(2[- .]?0|2(?![-.]?\d(?!\d)))/i, timing: 'shots', words: 150,
    how: 'Seedance 2.0: first one sentence with the constant things (light, place, look, sound), then the shots. It ignores seconds: number the shots instead. One main action and one camera move in a shot; several moves at once make the picture shake.',
  },
  {
    re: /seedance/i, timing: 'seconds', words: 200,
    how: 'Seedance: first say what each reference is for, then the whole clip in one sentence with its constant light, place and sound, then the shots. One main action and one camera move in a shot. Describe what is seen, not what is absent; negatives only for subtitles and sound.',
  },
  {
    re: /kling/i, timing: 'seconds', words: 200,
    how: 'Kling: scene, characters, action, camera, then a separate line "Audio:". Concrete visible things, no abstract words. In a dialogue name the speaker before every line, with language, tone and pauses.',
  },
  {
    re: /wan/i, timing: 'seconds', words: 200,
    how: 'Wan: start with the overall style, tone and light source, then the timed parts, then a line "Audio:" with the exact sounds. When there is one shot, write "one continuous shot, no cuts".',
  },
  {
    re: /minimax|hailuo|\bh3\b/i, timing: 'seconds', words: 180,
    how: 'MiniMax: open every shot with its look and framing, then one camera move (direction, how far, how fast), then the action. After the shots one or two sentences about the ambient and foley sounds. Describe each speaker\'s voice once.',
  },
  {
    re: /omni|veo/i, timing: 'seconds', words: 130,
    how: 'Gemini Omni: plain sentences, the goal and the result, without over-prescribing. It cuts between shots on its own: when there is one shot, write "In a single continuous shot, no scene cuts". Name the sounds you want, otherwise it chooses them.',
  },
  {
    // openart.ai and oakgen.ai guides to Muse Video 2, which quote Meta's own (December 2026).
    re: /muse/i, timing: 'seconds', words: 220, silent: true,
    how: 'Muse Video: plain sentences, like shots of a script: who is there (age, hair, clothes), where, what happens, in order. Then a line "Camera:" with where it starts, how it moves and where it ends, a line "Sound:" with each sound, a line "Look:" with light and style. One clear action, or a short run of actions, in a shot; about 100 words for one shot and 40 more for each next one. Start every next shot with "Hard cut to" and its framing; for one shot write "One continuous shot, no cuts." At the first mention write "Name from @image1", then only the name; a place is "the whole scene takes place in @image2". Every spoken line once, in quotes, right after its speaker and how it is said, short enough for its shot (about five words in 2-3 seconds); with a voice sample do not describe the voice. Text in the picture: "reads exactly" and the user\'s words in quotes; otherwise no signs, menus or labels. Say what is seen, not what is absent; no production notes: they get drawn into the picture.',
  },
  {
    re: /grok/i, timing: 'none', words: 80,
    how: 'Grok Imagine: a short description of the subject, one action, the camera move, the mood and the sound.',
  },
  {
    re: /pixverse/i, timing: 'none', words: 80,
    how: 'PixVerse: 50-80 words, the main action in the first sentence, then the place, the camera angle and the style.',
  },
];
const VIDEO_ANY = { timing: 'none', words: 140, how: 'Order: subject, action, place, camera, light, style, sound.' };

const IMAGE = [
  {
    re: /nano.?banana|gemini/i, words: 120,
    how: 'Nano Banana: two to five full sentences, not keywords: subject, action, place, composition, style. For a photo write like a brief to a photographer: camera, lens, light, imperfect real texture.',
  },
  {
    re: /gpt|^image.?2/i, words: 130,
    how: 'GPT Image: scene and background, then the subject, then the key details, then the limits. Say where the text stands, its size and typeface.',
  },
  {
    re: /seedream/i, words: 110,
    how: 'Seedream: natural full sentences, not tags. Text in the picture short and in double quotes.',
  },
];
const IMAGE_ANY = { words: 110, how: 'Full sentences: subject, composition, place, light, colours, lens or art style.' };

const pick = (list, any, model) => {
  const name = model ? `${model.id} ${model.name || ''} ${model.family || ''}` : '';
  return (name && list.find((g) => g.re.test(name))) || any;
};

/** How many shots a clip of this length holds. */
export function shotPlan(seconds) {
  const s = Number(seconds) || 0;
  if (s <= 6) return [1, 1];
  if (s <= 10) return [1, 3];
  if (s <= 15) return [2, 4];
  return [Math.max(3, Math.round(s / 7)), Math.min(10, Math.round(s / 4))];
}

const KINDS = { image: 'images', video: 'videos', audio: 'audios' };
const NOUN = { image: 'picture', video: 'video', audio: 'sound' };

function references(ctx) {
  const out = [];
  for (const [kind, slot] of Object.entries(KINDS)) {
    for (let i = 1; i <= (ctx.counts?.[kind] || 0); i++) {
      const role = rolePhrase(kind, ctx.roles?.[slot]?.[i - 1]);
      if (ctx.frames && kind === 'image') out.push(`${i === 1 ? 'The FIRST' : 'The LAST'} frame of the video (attached; it has no tag)`);
      else out.push(`@${kind}${i}: ${role || `a ${NOUN[kind]}; decide what it is for from the idea${kind === 'audio' ? '' : ' and from what is seen in it'}`}`);
    }
  }
  return out;
}

const COMMON = [
  'The idea may be in Russian, Uzbek or English. Write the prompt in English.',
  'Keep everything the user asked for: people, objects, actions, order, style. Add only what makes it filmable (framing, light, motion, texture). Never invent brands, prices, names, facts, logos or on-screen text.',
  'Copy every spoken line and every on-screen text in quotes letter for letter, in its own language, never translated.',
  'Concrete visible things instead of "beautiful", "epic", "high quality", "8K".',
  'Answer with the prompt only: no title, no explanations, no markdown, no quotes around it.',
];

const TRANSLATE = 'Translate the user text into natural English suitable as a prompt for AI image and video models. '
  + 'Add nothing and leave nothing out. Keep reference tags such as @image1 exactly as written, and words in quotes in their own language. '
  + 'Answer with the translation only.';

/** The instruction for the text model. */
export function systemPrompt(ctx) {
  if (ctx.mode === 'translate') return TRANSLATE;
  const video = ctx.mode !== 'image';
  const guide = video ? pick(VIDEO, VIDEO_ANY, ctx.model) : pick(IMAGE, IMAGE_ANY, ctx.model);
  const refs = references(ctx);
  const lines = [
    `You turn a rough idea into a prompt for an AI ${video ? 'video' : 'image'} model${ctx.model ? ` (${ctx.model.name || ctx.model.id})` : ''}.`,
    '',
    guide.how,
    '',
    ...COMMON,
  ];
  if (ctx.ratio && !/auto|adaptive/i.test(ctx.ratio)) {
    lines.push(`The frame is ${ctx.ratio}: compose for it${['9:16', '3:4', '2:3', '4:5'].includes(ctx.ratio) ? ' (vertical: the subject large, close and centred)' : ''}. Do not write the ratio itself.`);
  }
  if (video) {
    if (ctx.seconds) {
      const [min, max] = shotPlan(ctx.seconds);
      const many = max > 1;
      lines.push(`The clip is ${ctx.seconds} seconds long: ${many ? `${min}-${max} shots` : 'one shot with one clear action'}. Put in only what really fits. If the user asks for one take or for a number of shots, do that.`);
      if (many && guide.timing === 'seconds') lines.push(`Start each shot with its whole seconds, like "[0-4s]", without gaps, the last one ending at ${ctx.seconds}s.`);
      if (many && guide.timing === 'shots') lines.push('Start each shot with "Shot 1:", "Shot 2:". Do not write seconds.');
    }
    lines.push(ctx.model?.sound === false
      ? 'Mention sound or speech only when the user asks for it.'
      : 'Say what is heard: speech, ambience, sounds of the actions. Do not add speech the user did not ask for. No music unless the user asks for it; then write "no music".');
    if (guide.silent) lines.push('If the user gives no spoken words, end the sound line with "No speech.": this model makes people talk on its own. If there are spoken lines, add "Only the quoted lines are spoken, each once, by the person named."');
    lines.push('People and objects stay the same from shot to shot: repeat their key features.');
  }
  if (refs.length) {
    lines.push('', 'References attached to the request:', ...refs.map((r) => `- ${r}`));
    if (ctx.frames && video) {
      lines.push('Do not describe again what the frames show. Describe the movement from the first frame'
        + `${ctx.counts.image > 1 ? ' that arrives naturally at the last one' : ''}: subject, camera, light, sound. Do not write @image tags.`);
    } else {
      lines.push(
        'Use every tag at the place where that reference works, exactly as written (@image1), and say what is taken from it. Never write a tag that is not in this list.',
        'Look at the attached pictures: name the subject by what is really seen, but do not list everything; the model sees them too. If the idea and a picture differ, the idea says what changes, the rest stays as in the picture.',
      );
    }
    if (!video) lines.push('When a picture is edited, end with what must stay unchanged.');
  }
  const limit = ctx.promptMax ? Math.floor(ctx.promptMax * 0.9) : 0;
  lines.push('', `At most ${guide.words} words${limit && limit < guide.words * 8 ? ` and at most ${limit} characters` : ''}.`);
  return lines.join('\n');
}

const tagsOf = (s) => new Set([...String(s).matchAll(/@(image|video|audio)(\d+)/gi)].map((m) => `@${m[1].toLowerCase()}${Number(m[2])}`));
const flat = (s) => String(s).toLowerCase().replace(/[’‘ʻʼ`]/g, "'").replace(/\s+/g, ' ').trim();
const quotesOf = (s) => [...String(s).matchAll(/«([^»]{2,400})»|“([^”]{2,400})”|"([^"\n]{2,400})"/g)].map((m) => (m[1] || m[2] || m[3]).trim());

/** What is wrong with an answer: { lost, extra, quotes, late, long }; null when it is fine. */
export function checkAnswer(source, answer, ctx) {
  const was = tagsOf(source);
  const has = tagsOf(answer);
  const attached = (tag) => {
    const [, kind, n] = /@(\w+?)(\d+)$/.exec(tag);
    return Number(n) >= 1 && Number(n) <= (ctx.counts?.[kind] || 0) && !(ctx.frames && kind === 'image');
  };
  const body = flat(answer);
  const out = {
    lost: [...was].filter((x) => !has.has(x)),
    extra: [...has].filter((x) => !was.has(x) && !attached(x)),
    quotes: quotesOf(source).filter((q) => !body.includes(flat(q))),
    late: ctx.mode === 'video' && ctx.seconds
      ? [...String(answer).matchAll(/\d+(?:\.\d+)?\s*s?\s*[-–—]\s*(\d+(?:\.\d+)?)\s*s(?:ec(?:onds)?)?\b/gi)].some((m) => Number(m[1]) > Number(ctx.seconds))
      : false,
    long: Boolean(ctx.promptMax && String(answer).length > ctx.promptMax),
  };
  return out.lost.length || out.extra.length || out.quotes.length || out.late || out.long ? out : null;
}

/** The second request, when the first answer broke a rule. */
export function correction(bad, ctx) {
  return [
    'Correct your prompt and answer with the whole corrected prompt only.',
    bad.lost.length && `These tags are missing: ${bad.lost.join(', ')}.`,
    bad.extra.length && `These tags point to nothing, remove them: ${bad.extra.join(', ')}.`,
    bad.quotes.length && `These words must be there letter for letter: ${bad.quotes.map((q) => `"${q}"`).join(', ')}.`,
    bad.late && `The clip ends at ${ctx.seconds}s: fit the shots into it.`,
    bad.long && `It must be shorter than ${ctx.promptMax} characters.`,
  ].filter(Boolean).join('\n');
}

/** Last repair without the model: tags to nowhere out, the length within the limit. */
export function tidy(answer, bad, ctx) {
  let s = answer;
  for (const tag of bad?.extra || []) s = s.replace(new RegExp(`${tag}(?!\\d)`, 'gi'), '');
  s = s.replace(/[ \t]{2,}/g, ' ').trim();
  if (ctx.promptMax && s.length > ctx.promptMax) {
    s = s.slice(0, ctx.promptMax);
    const end = Math.max(s.lastIndexOf('. '), s.lastIndexOf('.\n'));
    if (end > ctx.promptMax / 2) s = s.slice(0, end + 1);
  }
  return s;
}
