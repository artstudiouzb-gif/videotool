// kie.ai models offered in the studio and on the canvas (Google Veo is left out: not used). Checked against docs.kie.ai 2026-12-17. The prices here
// are a fallback (checked 2026-12-28): src/autoCatalog.js puts kie.ai's own price list over them. Still an estimate:
// the real charge of every task is read back from kie.ai (creditsConsumed).
//
// Each entry has the same shape as an 888API model (see pricing.videoModels) plus:
//   provider: 'kie', kieModel, credits(resolution, seconds), build(params) → task input.

// 'auto': the shape of the references (16:9 without any) — docs.kie.ai, Kling 4.0 / Gemini Omni.
const KLING_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'auto'];
const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** @image1 → @image_1 (Kling numbers its references with an underscore). */
const klingTags = (prompt) => prompt.replace(/@(image|video)(\d+)(?!\d)/gi, (_, k, n) => `@${k.toLowerCase()}_${n}`);

function kling(id, kieModel, perSecond, { resolutions, durations, name, description }) {
  return {
    id,
    name,
    family: 'Kling',
    description,
    kieModel,
    tagStyle: 'kling',
    sound: true,
    faces: true,
    perSecond: true,
    promptMax: 8000, // docs.kie.ai, Kling 4.0: "Maximum 8000 characters"
    durations,
    ratios: KLING_RATIOS,
    resolutions,
    // Reference videos are billed by their own length too; only pictures for now.
    maxImages: 10,
    maxVideos: 0,
    maxAudios: 0,
    textToVideo: true,
    modes: ['text_to_video', 'image_to_video'],
    credits: (res, seconds) => (perSecond[res] ?? perSecond[resolutions[0]]) * seconds,
    build: ({ prompt, seconds, ratio, resolution, images }) => {
      const input = { prompt: klingTags(prompt), duration: seconds, resolution: resolution.toLowerCase(), aspect_ratio: ratio };
      if (images.length) input.image_urls = images;
      return input;
    },
  };
}

/**
 * Gemini Omni 1.2 Flash (Google): video with sound from text and up to 6 reference pictures, 3–15 s.
 * Its first/last-frame and video-edit modes are not offered yet. Pictures are materials, not tags.
 */
function geminiOmni(id, kieModel, perSecond, { name, description }) {
  const resolutions = ['360P', '720P', '1080P', '4K'];
  return {
    id,
    name,
    family: 'Gemini Omni',
    description,
    kieModel,
    tagStyle: 'none',
    sound: true,
    faces: true,
    perSecond: true,
    durations: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    ratios: ['16:9', '9:16', 'auto'],
    resolutions,
    maxImages: 6,
    maxVideos: 0,
    maxAudios: 0,
    textToVideo: true,
    modes: ['text_to_video', 'reference_to_video'],
    credits: (res, seconds) => (perSecond[res] ?? perSecond['720P']) * seconds,
    build: ({ prompt, seconds, ratio, resolution, images }) => {
      const input = { prompt, duration: seconds, aspect_ratio: ratio, resolution: resolution.toLowerCase() };
      if (images.length) input.image_urls = images;
      return input;
    },
  };
}

/**
 * Kling 4.5 Preview (docs.kie.ai, 2026-12): two endpoints. Text only → text-to-video; with pictures →
 * image-to-video, picture 1 the first frame and picture 2 the last one. 480p 11.8, 1080p 44.2 credits a second.
 */
const KLING45 = {
  id: 'kling-4.5-preview',
  name: 'Kling 4.5 Preview',
  family: 'Kling',
  description: 'Kling 4.5 Preview: видео со звуком 3–45 с, 480p (черновик) или 1080p. Картинка 1 — первый кадр, картинка 2 — последний.',
  kieModel: 'kling-4.5-preview/text-to-video',
  kieModelFor: ({ images = [] } = {}) => (images.length ? 'kling-4.5-preview/image-to-video' : 'kling-4.5-preview/text-to-video'),
  tagStyle: 'none',
  sound: true,
  faces: true,
  perSecond: true,
  promptMax: 22000, // 22 000 characters for non-English text, 52 000 for English only
  durations: range(3, 45),
  ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9', 'auto'],
  resolutions: ['480P', '1080P'],
  maxImages: 2,
  maxVideos: 0,
  maxAudios: 0,
  textToVideo: true,
  modes: ['text_to_video', 'image_to_video', 'first_last_frame'],
  hints: ['Картинка 1 — первый кадр, картинка 2 — последний; с картинкой формат кадра берётся из неё'],
  credits: (res, seconds) => ({ '480P': 11.8, '1080P': 44.2 }[res] ?? 11.8) * seconds,
  build: ({ prompt, seconds, ratio, resolution, images }) => {
    const input = { prompt, duration: seconds, resolution: resolution.toLowerCase() };
    if (images.length) {
      input.first_frame_url = images[0];
      if (images[1]) input.last_frame_url = images[1];
    } else input.aspect_ratio = ratio;
    return input;
  },
};

/** Kling 4.5 Preview with 1–9 pictures as references (people, things, places), named @image_1… in the text. */
const KLING45_REF = {
  ...KLING45,
  id: 'kling-4.5-preview-ref',
  name: 'Kling 4.5 Preview · референсы',
  description: 'Kling 4.5 Preview по 1–9 картинкам-референсам (@image1…): персонажи, вещи, места в одном видео. 3–45 с, 480p или 1080p, со звуком.',
  kieModel: 'kling-4.5-preview/reference-to-video',
  kieModelFor: undefined,
  tagStyle: 'kling',
  promptMax: 20000,
  ratios: KLING_RATIOS.filter((r) => r !== 'auto'),
  maxImages: 9,
  textToVideo: false,
  modes: ['reference_to_video'],
  hints: ['Нужна хотя бы одна картинка'],
  build: ({ prompt, seconds, ratio, resolution, images }) => ({
    prompt: klingTags(prompt), duration: seconds, resolution: resolution.toLowerCase(), aspect_ratio: ratio, image_urls: images,
  }),
};

export const KIE_VIDEO_MODELS = [
  geminiOmni('gemini-omni-1.2-flash', 'google/gemini-omni-flash-1-2', { '360P': 4, '720P': 9, '1080P': 10, '4K': 22 }, {
    name: 'Gemini Omni 1.2 Flash',
    description: 'Google Gemini Omni 1.2 Flash: видео со звуком 3–15 секунд по тексту и до 6 фото-референсов (персонаж, место, стиль).',
  }),
  kling('kling-4.0', 'kling-4.0/reference-to-video', { '720P': 28.5, '1080P': 42.5, '4K': 99 }, {
    name: 'Kling 4.0',
    resolutions: ['720P', '1080P', '4K'],
    durations: range(3, 30), // any whole second, 3–30 (docs)
    description: 'Kling 4.0: видео со звуком до 30 секунд, до 10 фото-референсов (@image1…).',
  }),
  KLING45,
  KLING45_REF,
  kling('kling-4.0-flash', 'kling-4.0/flash-reference-to-video', { '720P': 17 }, {
    name: 'Kling 4.0 Flash',
    resolutions: ['720P'],
    durations: range(3, 20),
    description: 'Kling 4.0 Flash: быстрее и дешевле, 720p, до 20 секунд, до 10 фото-референсов.',
  }),
];

const NB_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
// Extra-tall and extra-wide (Nano Banana 2.1 and 3); 'auto' follows the reference, 1:1 without one.
const NB_TALL = ['1:4', '4:1', '1:8', '8:1'];

function image(id, kieModel, credits, { maxImages, name, description, ratios = NB_RATIOS, resolutions = ['1K', '2K', '4K'], outputFormat = 'png', transparent = false }) {
  return {
    id,
    name,
    family: 'Google Nano Banana',
    description,
    kieModel,
    ratios,
    resolutions,
    // Same shape as 888API image models: ratio → resolution → what is sent.
    sizes: Object.fromEntries(ratios.map((r) => [r, Object.fromEntries(resolutions.map((x) => [x, x]))])),
    maxImages,
    promptMax: 20000, // docs.kie.ai: prompt up to 20 000 characters
    // Nano Banana 3: background transparent → PNG with alpha (same price).
    transparent,
    credits: (res) => credits[res] ?? credits['1K'],
    build: ({ prompt, ratio, resolution, images, transparent: clear }) => {
      const input = { prompt, aspect_ratio: ratio, resolution };
      // Nano Banana 3 has no output_format (JPEG, or PNG with a transparent background).
      if (outputFormat) input.output_format = outputFormat;
      if (transparent && clear) input.background = 'transparent';
      if (images.length) input.image_input = images;
      return input;
    },
  };
}

/** Seedream 5.5 (docs.kie.ai, 2026-12): 1K / 1.5K 3.6, 2K 6.3, 3K 14.2 credits; up to 10 references. */
const SEEDREAM55_RATIOS = ['1:1', '4:3', '3:4', '16:9', '9:16', '2:3', '3:2', '21:9'];
const SEEDREAM55 = {
  id: 'seedream-5.5',
  name: 'Seedream 5.5',
  family: 'ByteDance Seedream',
  description: 'Seedream 5.5 (ByteDance): фото и правка по картинкам, до 3K, до 10 референсов, прозрачный фон.',
  kieModel: 'seedream/5-5-text-to-image',
  kieModelFor: ({ images = [] } = {}) => (images.length ? 'seedream/5-5-image-to-image' : 'seedream/5-5-text-to-image'),
  ratios: SEEDREAM55_RATIOS,
  resolutions: ['1K', '1.5K', '2K', '3K'],
  sizes: Object.fromEntries(SEEDREAM55_RATIOS.map((r) => [r, { '1K': '1K', '1.5K': '1.5K', '2K': '2K', '3K': '3K' }])),
  maxImages: 10,
  promptMax: 5000,
  transparent: true,
  credits: (res) => ({ '1K': 3.6, '1.5K': 3.6, '2K': 6.3, '3K': 14.2 }[res] ?? 6.3),
  build: ({ prompt, ratio, resolution, images, transparent: clear }) => {
    const input = { prompt, aspect_ratio: ratio, size: resolution, output_format: 'png' };
    if (clear) input.background = 'transparent';
    if (images.length) input.image_urls = images;
    return input;
  },
};

export const KIE_IMAGE_MODELS = [
  image('nano-banana-3', 'nano-banana-3', { '1K': 4, '2K': 6, '4K': 9, '8K': 18 }, {
    name: 'Nano Banana 3',
    maxImages: 14,
    ratios: [...NB_RATIOS, ...NB_TALL, 'auto'],
    resolutions: ['1K', '2K', '4K', '8K'],
    outputFormat: null,
    transparent: true,
    description: 'Google Nano Banana 3 (декабрь 2026): до 8K, 14 соотношений включая 1:4, 4:1, 1:8, 8:1, до 14 референсов.',
  }),
  image('nano-banana-pro', 'nano-banana-pro', { '1K': 18, '2K': 18, '4K': 24 }, {
    name: 'Nano Banana Pro',
    maxImages: 8,
    ratios: [...NB_RATIOS, 'auto'],
    description: 'Google Nano Banana Pro: точный текст на картинке, до 8 референсов.',
  }),
  image('nano-banana-2.1', 'nano-banana-2-1', { '1K': 4, '2K': 6, '4K': 9 }, {
    name: 'Nano Banana 2.1',
    maxImages: 10,
    ratios: [...NB_RATIOS, ...NB_TALL, 'auto'],
    description: 'Google Nano Banana 2.1: быстро и дёшево, до 10 референсов.',
  }),
  SEEDREAM55,
];

/** Dollars per credit (kie.ai/pricing: 1 credit ≈ $0.005). */
export const USD_PER_CREDIT = 0.005;
