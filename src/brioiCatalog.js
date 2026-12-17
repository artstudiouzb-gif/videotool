// Brioi models offered in the studio («Brioi» tab) and on the canvas. Brioi's /api/pricing has
// prices but no specs, so durations, ratios, resolutions and reference limits come from
// docs.brioi.com (checked 2026-12-17). Prices are an estimate (pricing.brioiCost): the real charge of every task
// is read back from Brioi's usage log, like 888API's.
//
// Each entry has the same shape as a kie.ai model (see pricing.videoModels) plus:
//   provider: 'brioi', remote (Brioi's model name), build(params) → request body without `model`,
//   flat: one price per video whatever the length, perSecTable: CNY per second by resolution
//   (models whose real price lives in a billing plugin the public price list does not explain).

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/** Long ranges are offered as a few useful steps. */
const steps = (a, b) => (b - a <= 12 ? range(a, b) : [...new Set([a, ...[5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 45].filter((n) => n > a && n < b), b])]);

const RATIOS6 = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'];

/** @image1 → @图片1, @video1 → @视频1, @audio1 → @音频1 (Brioi's unified tags). */
const cnTags = (p) => p.replace(/@(image|video|audio)(\d+)(?!\d)/gi, (_, k, n) => `@${{ image: '图片', video: '视频', audio: '音频' }[k.toLowerCase()]}${n}`);
/** MiniMax H3: <Picture 1>, <Video 1>, <Audio 1>. */
const minimaxTags = (p) => p.replace(/@(image|video|audio)(\d+)(?!\d)/gi, (_, k, n) => `<${{ image: 'Picture', video: 'Video', audio: 'Audio' }[k.toLowerCase()]} ${n}>`);

function refList(images, videos, audios) {
  return [
    ...images.map((url) => ({ type: 'image', url })),
    ...videos.map((url) => ({ type: 'video', url })),
    ...audios.map((url) => ({ type: 'audio', url })),
  ];
}

/** The common request: prompt, duration, aspect_ratio, resolution (lowercase), ref[]. */
function unified({ tags = cnTags, fixedResolution } = {}) {
  return ({ prompt, seconds, ratio, resolution, images, videos, audios }) => {
    const body = { prompt: tags(prompt), duration: seconds, aspect_ratio: ratio };
    const res = fixedResolution || resolution;
    if (res) body.resolution = res === '4K' ? '4K' : res.toLowerCase();
    const ref = refList(images, videos, audios);
    if (ref.length) body.ref = ref;
    return body;
  };
}

function model(remote, o) {
  return {
    id: `brioi/${remote}`,
    remote,
    name: o.name,
    family: o.family,
    description: o.description,
    tagStyle: o.tagStyle || 'cn',
    sound: o.sound ?? true,
    faces: o.faces ?? true,
    perSecond: !o.flat,
    flat: Boolean(o.flat),
    perSecTable: o.perSecTable || null,
    durations: o.durations,
    ratios: o.ratios || RATIOS6,
    resolutions: o.resolutions,
    maxImages: o.maxImages || 0,
    maxVideos: o.maxVideos || 0,
    maxAudios: o.maxAudios || 0,
    textToVideo: o.textToVideo ?? true,
    modes: o.textToVideo === false ? ['reference_to_video'] : ['text_to_video', 'reference_to_video'],
    build: o.build || unified(),
    ...(o.promptMax ? { promptMax: o.promptMax } : {}),
    ...(o.hints ? { hints: o.hints } : {}),
    ...(o.refRules ? { refRules: o.refRules } : {}),
    ...(o.refVideoBilling ? { refVideoBilling: o.refVideoBilling } : {}),
  };
}

export const BRIOI_VIDEO_MODELS = [
  model('seedance-2-5', {
    name: 'Seedance 2.5',
    family: 'ByteDance Seedance',
    durations: steps(4, 30),
    resolutions: ['480P', '720P', '1080P'],
    maxImages: 30, maxVideos: 10, maxAudios: 10,
    description: 'Seedance 2.5: видео со звуком 4–30 с, до 1080p; картинки, видео и аудио как референсы (@image1…).',
  }),
  model('seedance-2-5-flash', {
    name: 'Seedance 2.5 Flash',
    family: 'ByteDance Seedance',
    durations: steps(4, 30),
    resolutions: ['480P', '720P'],
    maxImages: 10, maxVideos: 5, maxAudios: 5,
    description: 'Seedance 2.5 Flash: быстрее и дешевле, до 720p, 4–30 с.',
  }),
  model('seedance-2-0', {
    name: 'Seedance 2.0',
    family: 'ByteDance Seedance',
    durations: range(4, 15),
    resolutions: ['480P', '720P', '1080P', '4K'],
    maxImages: 9, maxVideos: 3, maxAudios: 3,
    description: 'Seedance 2.0: 4–15 с, до 4K, до 9 картинок, 3 видео и 3 аудио.',
  }),
  model('seedance-2-0-fast', {
    name: 'Seedance 2.0 Fast',
    family: 'ByteDance Seedance',
    durations: range(4, 15),
    resolutions: ['480P', '720P'],
    maxImages: 9, maxVideos: 3, maxAudios: 3,
    description: 'Seedance 2.0 Fast: быстрее, до 720p.',
  }),
  model('seedance-2-0-mini', {
    name: 'Seedance 2.0 Mini',
    family: 'ByteDance Seedance',
    durations: range(4, 15),
    resolutions: ['480P', '720P'],
    maxImages: 9, maxVideos: 3, maxAudios: 3,
    description: 'Seedance 2.0 Mini: самая дешёвая Seedance, до 720p.',
  }),
  model('kling-4.0', {
    name: 'Kling 4.0',
    family: 'Kling',
    durations: [3, 5, 8, 10, 15, 20, 25, 30],
    ratios: ['16:9', '9:16', '1:1', '21:9'],
    resolutions: ['720P', '1080P'],
    maxImages: 10, maxVideos: 5,
    description: 'Kling 4.0: видео со звуком до 30 с, до 10 картинок и 5 видео-референсов.',
  }),
  model('kling-4.0-flash', {
    name: 'Kling 4.0 Flash',
    family: 'Kling',
    durations: [3, 5, 8, 10, 15, 20],
    ratios: ['16:9', '9:16', '1:1', '21:9'],
    resolutions: ['720P'],
    maxImages: 10,
    description: 'Kling 4.0 Flash: быстрее и дешевле, 720p, до 20 с.',
  }),
  model('gemini-omni-1.2-flash', {
    name: 'Gemini Omni 1.2 Flash',
    family: 'Gemini Omni',
    flat: true,
    durations: range(3, 15),
    ratios: ['16:9', '9:16'],
    resolutions: ['360P', '720P', '1080P', '4K'],
    maxImages: 6, maxVideos: 3,
    description: 'Google Gemini Omni 1.2 Flash: видео со звуком 3–15 с, до 6 картинок и 3 видео-референсов. Одна цена за ролик.',
  }),
  model('omni-fast', {
    name: 'Omni Fast',
    family: 'Omni',
    flat: true,
    durations: [10],
    ratios: ['16:9', '9:16'],
    resolutions: ['720P'],
    tagStyle: 'none',
    maxImages: 5, maxVideos: 1,
    description: 'Omni Fast: 10-секундный ролик по тексту, до 5 картинок или видео для переделки.',
    build: ({ prompt, ratio, images, videos }) => {
      const body = { prompt, duration: 10, size: ratio === '9:16' ? '720x1280' : '1280x720' };
      if (images.length) body.images = videos.length ? images.slice(0, 3) : images;
      if (videos.length) body.videos = videos;
      return body;
    },
  }),
  model('wan3.0-video', {
    name: 'Wan 3.0',
    family: 'Alibaba Wan',
    durations: steps(4, 30),
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: ['480P', '720P', '1080P'],
    perSecTable: { '480P': 0.14, '720P': 0.28, '1080P': 0.56 },
    maxImages: 10, maxVideos: 5, maxAudios: 5,
    description: 'Wan 3.0: 4–30 с, до 1080p, картинки, видео и аудио как референсы.',
    build: ({ prompt, seconds, ratio, resolution, images, videos, audios }) => {
      const media = [
        ...images.map((url) => ({ type: 'reference_image', url })),
        ...videos.map((url) => ({ type: 'reference_video', url })),
        ...audios.map((url) => ({ type: 'reference_audio', url })),
      ];
      const body = { prompt: cnTags(prompt), duration: seconds, ratio, resolution };
      if (media.length) body.media = media;
      return body;
    },
  }),
  model('wan3.0-video-prime', {
    name: 'Wan 3.0 Prime',
    family: 'Alibaba Wan',
    durations: steps(4, 30),
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: ['480P', '720P', '1080P'],
    perSecTable: { '480P': 0.234, '720P': 0.468, '1080P': 0.936 },
    maxImages: 10, maxVideos: 5, maxAudios: 5,
    description: 'Wan 3.0 Prime: быстрая версия Wan 3.0.',
    build: (p) => BRIOI_VIDEO_MODELS.find((m) => m.remote === 'wan3.0-video').build(p),
  }),
  model('happywan', {
    name: 'HappyWan',
    family: 'Alibaba Wan',
    durations: steps(4, 45),
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    resolutions: ['480P', '720P', '1080P'],
    perSecTable: { '480P': 0.147, '720P': 0.294, '1080P': 0.588 },
    maxImages: 50, maxVideos: 10, maxAudios: 10,
    description: 'HappyWan: до 45 с, до 1080p, со звуком; до 50 картинок-референсов.',
  }),
  model('happywan-prime', {
    name: 'HappyWan Prime',
    family: 'Alibaba Wan',
    durations: steps(4, 45),
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'],
    resolutions: ['480P', '720P', '1080P'],
    perSecTable: { '480P': 0.3375, '720P': 0.675, '1080P': 1.35 },
    maxImages: 50, maxVideos: 10, maxAudios: 10,
    description: 'HappyWan Prime: быстрее и качественнее HappyWan, официальная подпись AIGC.',
  }),
  model('magi-2', {
    name: 'MAGI-2',
    family: 'Sand AI MAGI',
    durations: steps(4, 30),
    ratios: ['16:9', '9:16', '21:9', '4:3', '1:1', '3:4'],
    resolutions: ['1080P'],
    textToVideo: false,
    maxImages: 10, maxVideos: 3, maxAudios: 5,
    description: 'MAGI-2: 1080p со звуком, 4–30 с; нужен хотя бы один референс. С видео-референсом цена ×1,6.',
  }),
  model('minimax-h3', {
    name: 'MiniMax H3',
    family: 'MiniMax',
    tagStyle: 'minimax',
    durations: range(4, 15),
    resolutions: ['768P', '2K'],
    maxImages: 9, maxVideos: 3, maxAudios: 3,
    description: 'MiniMax H3 (Hailuo): 4–15 с, 768p или 2K, картинки, видео и аудио как референсы.',
    build: ({ prompt, seconds, ratio, resolution, images, videos, audios }) => {
      const body = { prompt: minimaxTags(prompt), duration: seconds, ratio, resolution };
      const ref = refList(images, videos, audios);
      if (ref.length) body.ref = ref;
      return body;
    },
  }),
  model('minimax-h3-max', {
    name: 'MiniMax H3 Max',
    family: 'MiniMax',
    durations: range(5, 15),
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4', '3:2', '2:3', '21:9'],
    resolutions: ['480P', '768P'],
    maxImages: 5, maxVideos: 1, maxAudios: 1,
    description: 'MiniMax H3 Max: со звуком, 5–15 с, 480p или 768p.',
  }),
  model('minimax-h3-max-turbo', {
    name: 'MiniMax H3 Max Turbo',
    family: 'MiniMax',
    durations: range(5, 15),
    ratios: ['16:9', '4:3', '1:1', '3:4', '9:16', '21:9'],
    resolutions: ['480P', '768P'],
    maxImages: 9, maxVideos: 3, maxAudios: 3,
    refRules: { maxItems: 12 },
    description: 'MiniMax H3 Max Turbo (декабрь 2026): быстрая H3 Max, 5–15 с, 480p или 768p; до 9 картинок, 3 видео и 3 аудио.',
  }),
  model('kling-4.5-preview', {
    name: 'Kling 4.5 Preview',
    family: 'Kling',
    tagStyle: 'none',
    durations: steps(4, 45),
    resolutions: ['480P', '1080P'],
    maxImages: 2,
    promptMax: 22000,
    hints: ['Картинка 1 — первый кадр, картинка 2 — последний; с картинкой формат кадра берётся из неё'],
    description: 'Kling 4.5 Preview (декабрь 2026): видео со звуком 4–45 с, 480p (черновик) или 1080p; первый и последний кадр.',
    build: ({ prompt, seconds, ratio, resolution, images }) => {
      const body = { prompt, duration: seconds, resolution: resolution.toLowerCase() };
      if (images.length) body.ref = images.slice(0, 2).map((url, i) => ({ type: 'image', role: i ? 'last_frame' : 'first_frame', url }));
      else body.aspect_ratio = ratio;
      return body;
    },
  }),
  model('pixverse-v7', {
    name: 'PixVerse V7',
    family: 'PixVerse',
    durations: steps(4, 60),
    ratios: ['16:9', '9:16', '4:3', '3:4', '3:2', '2:3', '1:1', '21:9'],
    resolutions: ['480P', '720P', '1080P', '2K'],
    maxImages: 30, maxVideos: 5, maxAudios: 5,
    // Docs: 40 files at most; videos up to 30 s together, audio 3–30 s and only with a picture or a video.
    refRules: { maxItems: 40, video: { totalSeconds: 30 }, audio: { totalSeconds: 30 }, audioNeedsImage: true },
    // Reference videos are billed on top of the output; 30 s are held at submit.
    refVideoBilling: { reserveSeconds: 30 },
    description: 'PixVerse V7 (декабрь 2026): видео со звуком 4–60 с, до 2K; до 30 картинок, 5 видео и 5 аудио. Секунды референс-видео оплачиваются отдельно.',
    build: ({ prompt, seconds, ratio, resolution, images, videos, audios }) => {
      const body = unified()({ prompt, seconds, ratio, resolution, images, videos, audios });
      if (resolution === '2K') body.resolution = '2k';
      return body;
    },
  }),
  model('muse-video', {
    name: 'Muse Video',
    family: 'Meta Muse',
    durations: [...range(2, 10), 20, 30, 40],
    ratios: ['16:9', '9:16', '1:1', '4:3', '3:4'],
    resolutions: ['720P'],
    maxImages: 9,
    description: 'Muse Video (Meta): со звуком, 2–40 с, 720p, до 9 картинок-референсов.',
    build: unified({ fixedResolution: '720P' }),
  }),
  model('grok-imagine-video-1.5', {
    name: 'Grok Imagine Video 1.5',
    family: 'xAI Grok',
    tagStyle: 'none',
    durations: range(1, 15),
    ratios: ['16:9', '9:16', '1:1'],
    resolutions: ['480P', '720P', '1080P'],
    maxImages: 7,
    description: 'Grok Imagine Video 1.5 (xAI): со звуком, 1–15 с, до 1080p, до 7 картинок-материалов.',
    build: unified({ tags: (p) => p }),
  }),
];

// ---------------------------------------------------------------- pictures (async)

const NB_RATIOS_2 = ['1:1', '16:9', '9:16', '4:3', '3:4'];
const NB_RATIOS_PRO = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
const SEEDREAM = {
  '1:1': { '1K': '1024x1024', '2K': '2048x2048' },
  '16:9': { '1K': '1376x768', '2K': '1920x1080' },
  '9:16': { '1K': '768x1376', '2K': '1080x1920' },
  '3:2': { '1K': '1264x848', '2K': '1536x1024' },
  '2:3': { '1K': '848x1264', '2K': '1024x1536' },
  '4:3': { '1K': '1200x896', '2K': '1536x1152' },
  '3:4': { '1K': '896x1200', '2K': '1152x1536' },
  '21:9': { '1K': '1792x768', '2K': '2016x864' },
};
// GPT Image 2: sides divisible by 16, longest ≤ 3840, at most 8 294 400 pixels.
const GPT_SIZES = {
  '1:1': { '1K': '1024x1024', '2K': '2048x2048' },
  '3:2': { '1K': '1536x1024' },
  '2:3': { '1K': '1024x1536' },
  '16:9': { '1K': '1536x864', '4K': '3840x2160' },
  '9:16': { '1K': '864x1536', '4K': '2160x3840' },
};

const SEEDREAM_DEAR = ['2048x2048', '1536x1920', '1920x1536'];

function seedream(remote, { name, cny, cheap, description }) {
  return {
    id: `brioi/${remote}`,
    remote,
    name,
    family: 'ByteDance Seedream',
    description,
    ratios: Object.keys(SEEDREAM),
    resolutions: ['1K', '2K'],
    sizes: SEEDREAM,
    maxImages: 10,
    cny, // by tier, the dear one for 2K (used when the ratio is not known)
    // The real tier goes by the exact size sent.
    cnyBySize: (size) => (SEEDREAM_DEAR.includes(size) ? cny['2K'] : cheap),
    isDearSize: (size) => SEEDREAM_DEAR.includes(size),
    build: ({ prompt, size, images }) => {
      const body = { prompt, size };
      if (images.length) body.image_urls = images;
      return body;
    },
  };
}

function nano(remote, { name, maxImages, ratios, description }) {
  return {
    id: `brioi/${remote}`,
    remote,
    name,
    family: 'Google Nano Banana',
    description,
    ratios,
    resolutions: ['1K', '2K', '4K'],
    sizes: Object.fromEntries(ratios.map((r) => [r, { '1K': '1K', '2K': '2K', '4K': '4K' }])),
    maxImages,
    cny: { '1K': 0.22, '2K': 0.24, '4K': 0.38 },
    build: ({ prompt, ratio, resolution, images }) => {
      const body = { prompt, aspect_ratio: ratio, image_size: resolution };
      if (images.length) body.image_urls = images;
      return body;
    },
  };
}

// Gemini-native Nano Banana (2.1 and 3): a synchronous generateContent call, not a task.
// Ratios from docs.brioi.com «Gemini 原生同步图片生成» (2026-12-09); 8K only for Nano Banana 3,
// and then references must be sent inline (base64).
const NB_NATIVE_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '16:9', '9:16', '21:9'];

function nanoNative(remote, { name, resolutions, maxImages, cny, description }) {
  return {
    id: `brioi/${remote}`,
    remote,
    name,
    family: 'Google Nano Banana',
    description,
    ratios: NB_NATIVE_RATIOS,
    resolutions,
    sizes: Object.fromEntries(NB_NATIVE_RATIOS.map((r) => [r, Object.fromEntries(resolutions.map((x) => [x, x]))])),
    maxImages,
    cny,
    sync: true,
    // refs: [{ url, mime }] or [{ data (base64), mime }].
    build: ({ prompt, ratio, resolution, refs = [] }) => ({
      contents: [{
        role: 'user',
        parts: [
          { text: prompt },
          ...refs.map((r) => (r.data ? { inlineData: { mimeType: r.mime, data: r.data } } : { fileData: { mimeType: r.mime, fileUri: r.url } })),
        ],
      }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { imageSize: resolution, aspectRatio: ratio } },
    }),
  };
}

export const BRIOI_IMAGE_MODELS = [
  nanoNative('nano-banana-3', {
    name: 'Nano Banana 3',
    resolutions: ['1K', '2K', '4K', '8K'],
    maxImages: 14,
    cny: { '1K': 0.22, '2K': 0.24, '4K': 0.38, '8K': 0.68 },
    description: 'Google Nano Banana 3 (декабрь 2026): до 8K, 10 соотношений, до 14 референсов.',
  }),
  nanoNative('nano-banana-2.1', {
    name: 'Nano Banana 2.1',
    resolutions: ['1K', '2K', '4K'],
    maxImages: 10,
    cny: { '1K': 0.22, '2K': 0.24, '4K': 0.38 },
    description: 'Google Nano Banana 2.1: быстро, 10 соотношений, до 10 референсов.',
  }),
  nano('nano-banana-pro', { name: 'Nano Banana Pro', maxImages: 14, ratios: NB_RATIOS_PRO, description: 'Google Nano Banana Pro: точный текст на картинке, до 14 референсов.' }),
  nano('nano-banana-2', { name: 'Nano Banana 2', maxImages: 5, ratios: NB_RATIOS_2, description: 'Google Nano Banana 2: до 5 референсов.' }),
  seedream('seedream-5.5', {
    name: 'Seedream 5.5',
    // Brioi's price list: the dear tier is only 2048x2048 / 1536x1920 / 1920x1536 (> 2.61 Mpx);
    // every other size, 2K 16:9 included, is the cheap one; each reference picture adds a step.
    // Used only when the price list cannot be read; refs add a step each (read from the list).
    cny: { '1K': 0.091, '2K': 0.161 },
    cheap: 0.091,
    description: 'Seedream 5.5: 1K или 2K, до 10 референсов.',
  }),
  seedream('seedream-5.0-pro', {
    name: 'Seedream 5.0 Pro',
    cny: { '1K': 0.22, '2K': 0.24 },
    cheap: 0.22,
    description: 'Seedream 5.0 Pro: 1K или 2K, до 10 референсов.',
  }),
  {
    id: 'brioi/gpt-image-2',
    remote: 'gpt-image-2',
    name: 'GPT Image 2',
    family: 'OpenAI',
    description: 'OpenAI GPT Image 2: точно следует описанию, правка по картинкам (до 16).',
    ratios: Object.keys(GPT_SIZES),
    resolutions: ['1K', '2K', '4K'],
    sizes: GPT_SIZES,
    maxImages: 16,
    cny: { '1K': 0.05, '2K': 0.08, '4K': 0.1 },
    edit: true, // with reference pictures it goes to /v1/images/async/edits
    build: ({ prompt, size, images }) => {
      const body = { prompt, size, quality: 'auto', n: 1 };
      if (images.length) body.images = images;
      return body;
    },
  },
];
