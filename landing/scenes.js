// ArtStudio landing: animated SVG "clips" for the wall of the first screen. They are illustrations,
// standing in for real generated videos until those are added.
(() => {
  const css = `
.sc{display:block;width:100%;height:100%}
.sc *{transform-box:fill-box}
.sc .kb{transform-box:view-box;transform-origin:50% 50%;animation:sc-kb 16s ease-in-out infinite alternate}
@keyframes sc-kb{from{transform:scale(1)}to{transform:scale(1.13) translate(-2%,-1.5%)}}
.sc .rise{animation:sc-rise 9s ease-in-out infinite alternate}
@keyframes sc-rise{from{transform:translateY(12px)}to{transform:translateY(-6px)}}
.sc .drift{animation:sc-drift 20s linear infinite alternate}
.sc .drift2{animation:sc-drift 28s linear infinite alternate-reverse}
@keyframes sc-drift{from{transform:translateX(-50px)}to{transform:translateX(50px)}}
.sc .tw{animation:sc-tw 2.2s ease-in-out infinite alternate}
@keyframes sc-tw{from{opacity:.15}to{opacity:1}}
.sc .wave{animation:sc-wave 5s ease-in-out infinite alternate}
@keyframes sc-wave{from{transform:translateX(-14px)}to{transform:translateX(14px)}}
.sc .rain{animation:sc-rain .7s linear infinite}
@keyframes sc-rain{from{transform:translateY(-40px)}to{transform:translateY(0)}}
.sc .sweep{animation:sc-sweep 4.2s ease-in-out infinite}
@keyframes sc-sweep{0%,25%{transform:translateX(-80px) skewX(-18deg)}75%,100%{transform:translateX(110px) skewX(-18deg)}}
.sc .flick{animation:sc-flick 3.2s steps(1) infinite}
@keyframes sc-flick{0%,100%{opacity:1}44%{opacity:.25}48%{opacity:1}51%{opacity:.4}53%{opacity:1}}
.sc .bob{animation:sc-bob 4s ease-in-out infinite alternate}
@keyframes sc-bob{from{transform:translateY(-5px)}to{transform:translateY(5px)}}
.sc .orbit{animation:sc-orbit 12s linear infinite}
@keyframes sc-orbit{from{transform:translateX(-120px)}to{transform:translateX(160px)}}
@media (prefers-reduced-motion: reduce){.sc *{animation:none!important}}`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  // Seeded random, so every copy of a scene looks the same.
  const rnd = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const stars = (n, seed, h = 120) => { const r = rnd(seed); let s = ''; for (let i = 0; i < n; i++) s += `<circle class="${i % 3 ? '' : 'tw'}" style="animation-delay:${(r() * 2).toFixed(2)}s" cx="${(r() * 320).toFixed(1)}" cy="${(r() * h).toFixed(1)}" r="${(0.4 + r() * 0.9).toFixed(2)}" fill="#fff"/>`; return s; };
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
  const rg = (id, stops) => `<radialGradient id="${id}">${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
  const minaret = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}"/><rect x="${x - 3}" y="${y - 7}" width="${w + 6}" height="7"/><path d="M${x - 2} ${y - 7} Q${x + w / 2} ${y - 19} ${x + w + 2} ${y - 7}Z"/>`;
  const dome = (cx, base, rx, h) => `<path d="M${cx - rx} ${base} Q${cx - rx} ${base - h} ${cx} ${base - h - 2} Q${cx + rx} ${base - h} ${cx + rx} ${base}Z"/>`;
  const arches = (x0, n, step, y, fill) => { let s = ''; for (let i = 0; i < n; i++) { const x = x0 + i * step; s += `<path fill="${fill}" d="M${x} ${y + 18} V${y + 6} Q${x + 5} ${y - 1} ${x + 10} ${y + 6} V${y + 18}Z"/>`; } return s; };
  const waves = (y, amp, len) => { let d = `M-40 ${y}`; for (let x = -40; x < 360; x += len) d += ` q${len / 4} ${-amp} ${len / 2} 0 t${len / 2} 0`; return d; };

  const D = {
    registan: (u) => `<defs>${lg(u + 's', [[0, '#26125a'], [0.5, '#c4467a'], [1, '#ffb45e']])}${rg(u + 'g', [[0, '#fff3cf'], [0.3, '#ffd27a', 0.9], [1, '#ff9a5a', 0]])}</defs>
      <rect width="320" height="200" fill="url(#${u}s)"/>
      <g class="kb">
        <g class="rise"><circle cx="160" cy="112" r="78" fill="url(#${u}g)"/><circle cx="160" cy="112" r="24" fill="#fff2cc"/></g>
        <g class="drift" fill="#ffd6bd" opacity=".35"><ellipse cx="60" cy="46" rx="44" ry="5"/><ellipse cx="236" cy="30" rx="58" ry="6"/><ellipse cx="150" cy="62" rx="30" ry="3"/></g>
        <g fill="#1d0f33">
          <rect x="18" y="118" width="92" height="52"/>${dome(64, 112, 20, 22)}<rect x="46" y="110" width="36" height="9"/>
          <rect x="210" y="118" width="92" height="52"/>${dome(256, 112, 20, 22)}<rect x="238" y="110" width="36" height="9"/>
          ${dome(160, 96, 30, 38)}<rect x="122" y="90" width="76" height="80"/>
          ${minaret(9, 70, 9, 100)}${minaret(302, 70, 9, 100)}${minaret(111, 80, 8, 90)}${minaret(201, 80, 8, 90)}
        </g>
        <path fill="#3b1d55" d="M140 170 V122 Q160 98 180 122 V170Z"/>
        ${arches(26, 7, 12, 138, '#341a4c')}${arches(218, 7, 12, 138, '#341a4c')}
        <path class="tw" fill="#ffb45c" opacity=".8" d="M150 170 V136 Q160 124 170 136 V170Z"/>
        <rect y="168" width="320" height="32" fill="#160a28"/>
        <rect x="140" y="170" width="40" height="30" fill="#ffb45c" opacity=".12"/>
      </g>`,
    mountains: (u) => `<defs>${lg(u + 's', [[0, '#0e2347'], [0.55, '#4a6aa0'], [1, '#f4ab8e']])}</defs>
      <rect width="320" height="200" fill="url(#${u}s)"/>
      <g class="kb">
        <circle class="rise" cx="214" cy="120" r="16" fill="#ffe6c8"/>
        <path fill="#a9badb" d="M0 130 C40 105 60 112 90 96 C120 80 140 104 170 92 C200 80 230 70 260 88 C285 100 300 94 320 98 V200 H0Z"/>
        <path fill="#6d84ae" d="M0 146 L45 112 L70 126 L110 90 L150 128 L185 108 L215 128 L255 98 L320 140 V200H0Z"/>
        <path fill="#eef3fb" d="M110 90 L100 100 L106 99 L110 104 L114 98 L120 100Z M255 98 L246 106 L251 105 L255 109 L259 104 L264 106Z M45 112 L38 118 L43 118 L46 121 L50 117Z"/>
        <g class="drift" fill="#e3eaf7" opacity=".45"><ellipse cx="120" cy="140" rx="150" ry="9"/></g>
        <path fill="#3b527e" d="M0 166 C50 140 80 150 120 136 C160 122 200 150 240 140 C270 132 300 145 320 140 V200H0Z"/>
        <g class="drift2" fill="#e3eaf7" opacity=".3"><ellipse cx="200" cy="164" rx="160" ry="8"/></g>
        <path fill="#172442" d="M0 186 C60 166 110 178 160 170 C220 160 270 182 320 172 V200H0Z"/>
      </g>`,
    dunes: (u) => `<defs>${lg(u + 's', [[0, '#060a24'], [0.6, '#272257'], [1, '#7a4f7c']])}${rg(u + 'm', [[0, '#f6eed6', 0.55], [1, '#f6eed6', 0]])}</defs>
      <rect width="320" height="200" fill="url(#${u}s)"/>
      <g class="kb">
        ${stars(46, 7, 110)}
        <circle cx="236" cy="50" r="40" fill="url(#${u}m)"/><circle cx="236" cy="50" r="14" fill="#f6eed6"/>
        <path fill="#6f4255" d="M0 138 Q60 112 130 132 T260 122 T320 120 V200H0Z"/>
        <g class="orbit" fill="#2b1a2e"><path d="M60 126 l3 -6 h5 l2 -3 l2 3 l-1 6 h-1 v4 h-1 v-4 h-6 v4 h-1Z"/><path d="M78 127 l3 -6 h5 l2 -3 l2 3 l-1 6 h-1 v4 h-1 v-4 h-6 v4 h-1Z"/></g>
        <path fill="#b46b45" d="M0 162 Q90 120 170 150 T320 140 V200H0Z"/>
        <path fill="#83492f" d="M170 150 Q240 128 320 140 V200 H210 Q200 172 170 150Z"/>
        <path fill="#dd9158" d="M0 186 Q70 150 150 174 T320 168 V200H0Z"/>
      </g>`,
    city: (u) => {
      const r = rnd(42);
      let b = ''; let w = ''; let refl = '';
      let x = -4;
      while (x < 320) {
        const bw = 18 + Math.floor(r() * 26); const bh = 50 + Math.floor(r() * 80); const top = 168 - bh;
        b += `<rect x="${x}" y="${top}" width="${bw}" height="${bh}" fill="${r() > 0.5 ? '#0e132e' : '#121a3c'}"/>`;
        for (let wy = top + 6; wy < 160; wy += 8) for (let wx = x + 4; wx < x + bw - 4; wx += 6) {
          if (r() > 0.55) { const c = r() > 0.75 ? '#7fe3ff' : '#ffcf73'; w += `<rect class="${r() > 0.85 ? 'tw' : ''}" style="animation-delay:${(r() * 2).toFixed(2)}s" x="${wx}" y="${wy}" width="3" height="4" fill="${c}" opacity=".85"/>`; }
        }
        refl += `<rect x="${x + 4}" y="172" width="${Math.max(2, bw - 8)}" height="${10 + r() * 22}" fill="${r() > 0.7 ? '#7fe3ff' : '#ffcf73'}" opacity=".12"/>`;
        x += bw + 3;
      }
      let rain = '';
      const rr = rnd(9);
      for (let i = 0; i < 60; i++) { const rx = rr() * 330; const ry = rr() * 40; for (let k = -1; k < 6; k++) rain += `<line x1="${rx.toFixed(1)}" y1="${(ry + k * 40).toFixed(1)}" x2="${(rx - 2).toFixed(1)}" y2="${(ry + k * 40 + 9).toFixed(1)}"/>`; }
      return `<defs>${lg(u + 's', [[0, '#05081a'], [1, '#24144d']])}${lg(u + 'r', [[0, '#151a3d'], [1, '#04050d']])}</defs>
      <rect width="320" height="200" fill="url(#${u}s)"/>
      <g class="kb">
        <rect x="196" y="20" width="30" height="148" fill="#141d45"/><rect x="209" y="4" width="3" height="18" fill="#141d45"/><circle class="tw" cx="210.5" cy="4" r="2" fill="#ff5f7a"/>
        ${b}${w}
        <rect class="flick" x="38" y="112" width="54" height="13" rx="3" fill="none" stroke="#ff5fa2" stroke-width="2"/>
        <rect class="flick" style="animation-delay:1.3s" x="250" y="96" width="40" height="11" rx="3" fill="none" stroke="#5ff0ff" stroke-width="2"/>
        <rect y="168" width="320" height="32" fill="url(#${u}r)"/>${refl}
        <rect x="38" y="174" width="54" height="10" fill="#ff5fa2" opacity=".18"/>
      </g>
      <g class="rain" stroke="#a9bcff" stroke-width=".6" opacity=".45">${rain}</g>`;
    },
    sea: (u) => {
      let glints = '';
      for (let i = 0; i < 9; i++) { const w = 46 - i * 4; glints += `<rect class="tw" style="animation-delay:${(i * 0.23).toFixed(2)}s" x="${160 - w / 2}" y="${126 + i * 7}" width="${w}" height="2" rx="1" fill="#ffd9a0"/>`; }
      return `<defs>${lg(u + 's', [[0, '#3a2a70'], [0.6, '#ff7a5a'], [1, '#ffc57c']])}${lg(u + 'w', [[0, '#1d4677'], [1, '#061630']])}</defs>
      <rect width="320" height="200" fill="url(#${u}s)"/>
      <g class="kb">
        <g class="drift" fill="#ffc2a6" opacity=".4"><ellipse cx="80" cy="60" rx="60" ry="6"/><ellipse cx="250" cy="80" rx="50" ry="5"/></g>
        <circle class="rise" cx="160" cy="114" r="24" fill="#fff1c9"/>
        <rect y="120" width="320" height="80" fill="url(#${u}w)"/>
        ${glints}
        <g fill="none" stroke="#6d9bd1" stroke-width="1.4" opacity=".55">
          <path class="wave" d="${waves(146, 4, 40)}"/><path class="wave" style="animation-delay:-2s" d="${waves(166, 5, 52)}"/><path class="wave" style="animation-delay:-3.5s" d="${waves(186, 6, 64)}"/>
        </g>
      </g>`;
    },
    perfume: (u) => `<defs>${rg(u + 'b', [[0, '#5a2d17'], [1, '#0b0604']])}${lg(u + 'g', [[0, '#f6c08a'], [1, '#a2542a']], 1, 0)}<clipPath id="${u}c"><rect x="128" y="78" width="64" height="76" rx="10"/></clipPath></defs>
      <rect width="320" height="200" fill="url(#${u}b)"/>
      <g class="kb">
        <path d="M120 0 L200 0 L250 200 L70 200Z" fill="#ffd2a0" opacity=".07"/>
        <g class="bob" fill="#ffb877" opacity=".35"><circle cx="58" cy="60" r="7"/><circle cx="262" cy="48" r="10"/><circle cx="282" cy="120" r="5"/><circle cx="40" cy="130" r="4"/></g>
        <ellipse cx="160" cy="178" rx="100" ry="14" fill="#1c0e08"/>
        <rect x="90" y="152" width="140" height="22" fill="#3a2013"/><ellipse cx="160" cy="174" rx="70" ry="9" fill="#3a2013"/><ellipse cx="160" cy="152" rx="70" ry="10" fill="#6a3b22"/>
        <rect x="142" y="44" width="36" height="24" rx="4" fill="#26262c"/><rect x="146" y="47" width="4" height="18" rx="2" fill="#5a5a66"/>
        <rect x="150" y="66" width="20" height="14" fill="#c98a50"/>
        <rect x="128" y="78" width="64" height="76" rx="10" fill="url(#${u}g)" opacity=".95"/>
        <rect x="134" y="96" width="52" height="52" rx="6" fill="#e2893b"/>
        <text x="160" y="126" text-anchor="middle" font-family="Georgia,serif" font-size="9" fill="#5a2a12" letter-spacing="2">NOIR</text>
        <g clip-path="url(#${u}c)"><rect class="sweep" x="140" y="70" width="16" height="96" fill="#fff" opacity=".5"/></g>
      </g>`,
    planet: (u) => `<defs>${lg(u + 's', [[0, '#03040c'], [1, '#160d36']])}${lg(u + 'p', [[0, '#7b5cff'], [1, '#ff6a8a']], 1, 1)}<clipPath id="${u}c"><circle cx="170" cy="110" r="50"/></clipPath></defs>
      <rect width="320" height="200" fill="url(#${u}s)"/>
      <g class="kb">
        ${stars(70, 3, 200)}
        <g transform="rotate(-16 170 110)"><path d="M72 110 A98 20 0 0 1 268 110" fill="none" stroke="#f1d6b2" stroke-width="5" opacity=".75"/></g>
        <circle cx="170" cy="110" r="50" fill="url(#${u}p)"/>
        <g clip-path="url(#${u}c)"><rect x="110" y="96" width="130" height="5" fill="#fff" opacity=".12"/><rect x="110" y="116" width="130" height="8" fill="#000" opacity=".1"/><circle cx="196" cy="124" r="52" fill="#03040c" opacity=".55"/></g>
        <g transform="rotate(-16 170 110)"><path d="M72 110 A98 20 0 0 0 268 110" fill="none" stroke="#f1d6b2" stroke-width="5" opacity=".9"/></g>
        <circle class="bob" cx="70" cy="56" r="7" fill="#c9c3e6"/>
      </g>`,
  };

  // Prompts in both languages; prices are examples (the page says so).
  // A real clip replaces a drawing: put the file in landing/video/ and add it to the scene,
  // e.g. video: 'video/registan.mp4' (short, muted, 720p, a few MB at most).
  window.SCENES = [
    { id: 'registan', ru: 'Регистан на закате, камера медленно поднимается над площадью', uz: 'Quyosh botayotganda Registon, kamera maydon ustidan sekin ko‘tariladi', model: 'Seedance 2.5 · 720p', price: 2100 },
    { id: 'city', ru: 'Ташкент-Сити под дождём, неон отражается в лужах', uz: 'Yomg‘ir ostidagi Toshkent Siti, ko‘lmaklarda neon aksi', model: 'HappyWan · 720p', price: 1300 },
    { id: 'perfume', ru: 'Флакон духов на подиуме, блик скользит по стеклу', uz: 'Podiumdagi atir shishasi, shisha bo‘ylab yorug‘lik sirpanadi', model: 'Seedance 2.6 · 1080p', price: 6870 },
    { id: 'mountains', ru: 'Утро в горах Чимгана, туман стекает по склонам', uz: 'Chimyon tog‘larida tong, tuman yonbag‘irlardan pastga oqadi', model: 'Kling · 1080p', price: 4800 },
    { id: 'dunes', ru: 'Ночная пустыня, караван идёт под луной', uz: 'Tungi cho‘l: karvon oy yorug‘ida yo‘lda', model: 'Gemini Omni · 720p', price: 2440 },
    { id: 'sea', ru: 'Закат над морем, волны в замедленной съёмке', uz: 'Dengizda quyosh botmoqda, to‘lqinlar sekin chayqaladi', model: 'Wan 3 · 720p', price: 2260 },
    { id: 'planet', ru: 'Планета с кольцами, камера медленно пролетает мимо', uz: 'Kamera halqali sayyora yonidan sekin uchib o‘tadi', model: 'Muse · 720p', price: 3260 },
  ];
  let n = 0;
  window.sceneSVG = (id) => { const u = `sc${id}${n++}`; return `<svg class="sc" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${D[id](u)}</svg>`; };
  window.fmtSum = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
})();
