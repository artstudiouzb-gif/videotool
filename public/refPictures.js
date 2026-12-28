// Small copies of the attached references for «Улучшить»: the text model looks at them.
// A picture goes as it is (made smaller), a video as three moments side by side.
const SIDE = 640;
const MAX = 8;

const within = (ms, p) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error('timeout')), ms); })]);

function shrink(sources, w, h, side) {
  const k = Math.min(1, side / Math.max(w, h));
  const c = document.createElement('canvas');
  const cw = Math.max(1, Math.round(w * k));
  c.width = cw * sources.length;
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; // a transparent PNG would turn black in JPEG
  g.fillRect(0, 0, c.width, c.height);
  sources.forEach((s, i) => g.drawImage(s, i * cw, 0, cw, c.height));
  return c.toDataURL('image/jpeg', 0.8);
}

async function fromImage(src) {
  const img = new Image();
  img.src = src;
  await within(10000, img.decode());
  return shrink([img], img.naturalWidth, img.naturalHeight, SIDE);
}

async function fromVideo(src) {
  const v = document.createElement('video');
  const event = (name) => within(10000, new Promise((ok, no) => {
    v.addEventListener(name, ok, { once: true });
    v.addEventListener('error', () => no(new Error('video')), { once: true });
  }));
  try {
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    const ready = event('loadeddata');
    v.src = src;
    await ready;
    const len = Number.isFinite(v.duration) ? v.duration : 0;
    const shots = [];
    for (const at of len > 1 ? [0.1, 0.5, 0.9] : [0.5]) {
      const seeked = event('seeked');
      v.currentTime = len * at || 0.01;
      await seeked;
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      shots.push(c);
    }
    return shrink(shots, v.videoWidth, v.videoHeight, 400);
  } finally {
    v.removeAttribute('src');
    v.load();
  }
}

/** [{ tag, kind, src }] → [{ tag, kind, data }]; a file that cannot be read is left out. */
export async function refPictures(list) {
  const seen = list.filter((r) => r.src && r.kind !== 'audio').slice(0, MAX);
  const out = await Promise.all(seen.map((r) => (r.kind === 'video' ? fromVideo(r.src) : fromImage(r.src))
    .then((data) => ({ tag: r.tag, kind: r.kind, data }))
    .catch(() => null)));
  return out.filter(Boolean);
}
