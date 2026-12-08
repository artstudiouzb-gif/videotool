// kie.ai models offered in the studio and on the canvas. kie.ai has no public price API,
// so the credit prices come from kie.ai/pricing (1 credit ≈ $0.005) and are an estimate:
// the real charge of every task is read back from kie.ai (creditsConsumed).
//
// Each entry has the same shape as an 888API model (see pricing.videoModels) plus:
//   provider: 'kie', kieModel, credits(resolution, seconds), build(params) → task input.

const VEO_RATIOS = ['16:9', '9:16'];
const KLING_RATIOS = ['16:9', '9:16', '1:1', '4:3', '3:4', '21:9'];

/** @image1 → @image_1 (Kling numbers its references with an underscore). */
const klingTags = (prompt) => prompt.replace(/@(image|video)(\d+)(?!\d)/gi, (_, k, n) => `@${k.toLowerCase()}_${n}`);

function veo(id, tier, credits, { reference = false, name, description }) {
  return {
    id,
    name,
    family: 'Google Veo',
    description,
    kieModel: 'veo-3-1',
    tagStyle: 'none', // Veo takes images as frames or materials, not as tags in the text
    sound: true,
    faces: false,
    perSecond: false,
    durations: reference ? [8] : [4, 6, 8],
    ratios: VEO_RATIOS,
    resolutions: ['720P', '1080P', '4K'],
    maxImages: reference ? 3 : 2,
    maxVideos: 0,
    maxAudios: 0,
    textToVideo: !reference,
    modes: reference ? ['reference_to_video'] : ['text_to_video', 'image_to_video'],
    credits: (res) => credits[res] ?? credits['720P'],
    build: ({ prompt, seconds, ratio, resolution, images }) => {
      const input = { prompt, model: tier, aspect_ratio: ratio, duration: seconds, resolution: resolution.toLowerCase() };
      if (reference) {
        input.generation_type = 'REFERENCE_2_VIDEO';
        input.image_urls = images;
      } else if (images.length) {
        // 1 picture: the first frame; 2: first and last frame.
        input.generation_type = 'FIRST_AND_LAST_FRAMES_2_VIDEO';
        input.image_urls = images;
      } else input.generation_type = 'TEXT_2_VIDEO';
      return input;
    },
  };
}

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

export const KIE_VIDEO_MODELS = [
  veo('veo-3.1-fast', 'veo3_fast', { '720P': 60, '1080P': 65, '4K': 180 }, {
    name: 'Veo 3.1 Fast',
    description: 'Google Veo 3.1, быстрая версия: видео со звуком по тексту или по первому и последнему кадру.',
  }),
  veo('veo-3.1-lite', 'veo3_lite', { '720P': 30, '1080P': 35, '4K': 150 }, {
    name: 'Veo 3.1 Lite',
    description: 'Google Veo 3.1, самая дешёвая версия: видео со звуком по тексту или по кадрам.',
  }),
  veo('veo-3.1-quality', 'veo3', { '720P': 250, '1080P': 255, '4K': 370 }, {
    name: 'Veo 3.1 Quality',
    description: 'Google Veo 3.1, максимальное качество: видео со звуком по тексту или по кадрам.',
  }),
  veo('veo-3.1-fast-ref', 'veo3_fast', { '720P': 60, '1080P': 65, '4K': 180 }, {
    reference: true,
    name: 'Veo 3.1 Fast · по референсам',
    description: 'Google Veo 3.1 Fast по 1–3 фото-референсам (персонаж, предмет, место). Только 8 секунд.',
  }),
  veo('veo-3.1-lite-ref', 'veo3_lite', { '720P': 30, '1080P': 35, '4K': 150 }, {
    reference: true,
    name: 'Veo 3.1 Lite · по референсам',
    description: 'Google Veo 3.1 Lite по 1–3 фото-референсам. Только 8 секунд.',
  }),
  kling('kling-4.0', 'kling-4.0/reference-to-video', { '720P': 28.5, '1080P': 42.5, '4K': 99 }, {
    name: 'Kling 4.0',
    resolutions: ['720P', '1080P', '4K'],
    durations: [3, 5, 8, 10, 15, 20, 25, 30],
    description: 'Kling 4.0: видео со звуком до 30 секунд, до 10 фото-референсов (@image1…).',
  }),
  kling('kling-4.0-flash', 'kling-4.0/flash-reference-to-video', { '720P': 17 }, {
    name: 'Kling 4.0 Flash',
    resolutions: ['720P'],
    durations: [3, 5, 8, 10, 15, 20],
    description: 'Kling 4.0 Flash: быстрее и дешевле, 720p, до 20 секунд, до 10 фото-референсов.',
  }),
];

const NB_RATIOS = ['1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];

function image(id, kieModel, credits, { maxImages, name, description, ratios = NB_RATIOS }) {
  return {
    id,
    name,
    family: 'Google Nano Banana',
    description,
    kieModel,
    ratios,
    resolutions: ['1K', '2K', '4K'],
    // Same shape as 888API image models: ratio → resolution → what is sent.
    sizes: Object.fromEntries(ratios.map((r) => [r, { '1K': '1K', '2K': '2K', '4K': '4K' }])),
    maxImages,
    credits: (res) => credits[res] ?? credits['1K'],
    build: ({ prompt, ratio, resolution, images }) => {
      const input = { prompt, aspect_ratio: ratio, resolution, output_format: 'png' };
      if (images.length) input.image_input = images;
      return input;
    },
  };
}

export const KIE_IMAGE_MODELS = [
  image('nano-banana-pro', 'nano-banana-pro', { '1K': 18, '2K': 18, '4K': 24 }, {
    name: 'Nano Banana Pro',
    maxImages: 8,
    description: 'Google Nano Banana Pro: точный текст на картинке, до 8 референсов.',
  }),
  image('nano-banana-2.1', 'nano-banana-2-1', { '1K': 4, '2K': 6, '4K': 9 }, {
    name: 'Nano Banana 2.1',
    maxImages: 10,
    ratios: [...NB_RATIOS, '1:4', '4:1'],
    description: 'Google Nano Banana 2.1: быстро и дёшево, до 10 референсов.',
  }),
];

/** Dollars per credit (kie.ai/pricing: 1 credit ≈ $0.005). */
export const USD_PER_CREDIT = 0.005;
