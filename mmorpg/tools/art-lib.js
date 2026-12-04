// 🎨 Soyalar Dunyosi — 3D hajmli vektor san'at kutubxonasi (yorug'lik, material, perspektiva, fonlar)
'use strict';

// Kamyoblik palitrasi: fon, nur, bezak metali, qimmatbaho tosh, runa
const RP = [
  { glow: '#a7b0bd', bg1: '#2e3542', bg2: '#07090d', trim: ['#f0f3f7', '#9aa1ab', '#3a404a'], gem: '#8fa3b8', rune: null },
  { glow: '#3b8bff', bg1: '#143c78', bg2: '#040814', trim: ['#f4f8ff', '#8eb4eb', '#2a4166'], gem: '#2f86ff', rune: '#7cc0ff' },
  { glow: '#a54bff', bg1: '#421675', bg2: '#070312', trim: ['#f6eeff', '#b993eb', '#452f69'], gem: '#b154ff', rune: '#d29bff' },
  { glow: '#ffb423', bg1: '#754808', bg2: '#120801', trim: ['#fff8d6', '#f5b52c', '#784606'], gem: '#ff8a1a', rune: '#ffd66b' },
  { glow: '#ff3b4e', bg1: '#750e1e', bg2: '#120204', trim: ['#ffe6e2', '#eb384e', '#5c0712'], gem: '#ff1f45', rune: '#ff7070' },
  { glow: '#18e0d0', bg1: '#0b3e4b', bg2: '#020407', trim: ['#e8fffc', '#38dccf', '#0a3d46'], gem: '#d64bff', rune: '#33f7e6' },
];

function rng(seed) {
  let s = 0;
  for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  s = s || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const f = n => +n.toFixed(1);

// 3D gradientlar va specular/bevel filtrlar
function defs(P, extra = '') {
  const [t0, t1, t2] = P.trim;
  return `<defs>
  <radialGradient id="bg" cx="50%" cy="44%" r="74%"><stop offset="0" stop-color="${P.bg1}"/><stop offset=".65" stop-color="${P.bg2}"/><stop offset="1" stop-color="#020205"/></radialGradient>
  <radialGradient id="halo" cx="50%" cy="48%" r="52%"><stop offset="0" stop-color="${P.glow}" stop-opacity=".62"/><stop offset=".48" stop-color="${P.glow}" stop-opacity=".18"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx="50%" cy="50%" r="72%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".82"/></radialGradient>
  <linearGradient id="steelL" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".35" stop-color="#dce4ef"/><stop offset="1" stop-color="#8b96a8"/></linearGradient>
  <linearGradient id="steelR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9aa5b5"/><stop offset=".5" stop-color="#5a6475"/><stop offset="1" stop-color="#272d38"/></linearGradient>
  <linearGradient id="trim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t0}"/><stop offset=".38" stop-color="${t1}"/><stop offset=".85" stop-color="${t2}"/><stop offset="1" stop-color="${t1}"/></linearGradient>
  <linearGradient id="trimH" x1="0" x2="1"><stop offset="0" stop-color="${t2}"/><stop offset=".35" stop-color="${t0}"/><stop offset=".65" stop-color="${t1}"/><stop offset="1" stop-color="${t2}"/></linearGradient>
  <radialGradient id="gem" cx="32%" cy="28%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".22" stop-color="${P.gem}"/><stop offset=".75" stop-color="${P.bg1}"/><stop offset="1" stop-color="#05030a"/></radialGradient>
  <linearGradient id="wood" x1="0" x2="1"><stop offset="0" stop-color="#402410"/><stop offset=".35" stop-color="#a86f3e"/><stop offset=".7" stop-color="#6b401e"/><stop offset="1" stop-color="#2e1809"/></linearGradient>
  <linearGradient id="leather" x1="0" x2="1"><stop offset="0" stop-color="#38200f"/><stop offset=".4" stop-color="#966134"/><stop offset="1" stop-color="#2a170a"/></linearGradient>
  <linearGradient id="dark" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d263d"/><stop offset=".45" stop-color="#483e63"/><stop offset="1" stop-color="#0e0b16"/></linearGradient>
  <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".82"/><stop offset=".5" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="plinthTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3e3954"/><stop offset=".5" stop-color="#252136"/><stop offset="1" stop-color="#120f1c"/></linearGradient>
  <linearGradient id="plinthSide" x1="0" x2="1"><stop offset="0" stop-color="#100d18"/><stop offset=".3" stop-color="#2a253a"/><stop offset=".7" stop-color="#1c1829"/><stop offset="1" stop-color="#08060d"/></linearGradient>
  <radialGradient id="orb3d" cx="35%" cy="30%" r="70%"><stop offset="0" stop-color="#ffffff"/><stop offset=".3" stop-color="${P.glow}"/><stop offset=".85" stop-color="${P.bg1}"/><stop offset="1" stop-color="#05030a"/></radialGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="1.4"/></filter>
  <filter id="drop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="12" stdDeviation="11" flood-color="#000" flood-opacity=".78"/></filter>
  <filter id="bevel3d" x="-25%" y="-25%" width="150%" height="150%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.5" result="blurA"/>
    <feSpecularLighting in="blurA" surfaceScale="5" specularConstant="0.6" specularExponent="48" lighting-color="#ffffff" result="spec">
      <feDistantLight azimuth="225" elevation="52"/>
    </feSpecularLighting>
    <feComposite in="spec" in2="SourceAlpha" operator="in" result="specClip"/>
    <feComposite in="SourceGraphic" in2="specClip" operator="arithmetic" k1="0" k2="1" k3="0.2" k4="0" result="lit"/>
    <feDropShadow in="lit" dx="0" dy="10" stdDeviation="9" flood-color="#000" flood-opacity=".72"/>
  </filter>
  ${extra}
</defs>`;
}

// 3D perspektiv pol to'ri + kamyoblikka qarab boyib boruvchi hajmli fon
function backdrop(P, r, seed, W = 512, H = 512, cy) {
  const R = rng(seed + 'bg');
  const cx = W / 2; cy = cy ?? H * 0.48;
  let s = `<rect width="${W}" height="${H}" fill="url(#bg)"/>`;
  // 3D perspektiv pol to'ri (chuqurlik hissi)
  const gy = H * 0.72;
  let grid = '';
  for (let i = -5; i <= 5; i++) {
    grid += `<line x1="${f(cx + i * 26)}" y1="${f(gy)}" x2="${f(cx + i * 110)}" y2="${H}"/>`;
  }
  for (let j = 0; j < 5; j++) {
    const yy = gy + Math.pow(j / 4, 1.5) * (H - gy);
    grid += `<line x1="0" y1="${f(yy)}" x2="${W}" y2="${f(yy)}"/>`;
  }
  s += `<g stroke="${P.glow}" stroke-width="1" opacity="${r >= 2 ? 0.14 : 0.08}">${grid}</g>`;
  // Hajmli nur tolalari (god-rays)
  if (r >= 2) {
    let rays = '';
    const n = r >= 5 ? 24 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.1, w = 0.04 + R() * 0.05, L = W;
      rays += `<path d="M${cx},${cy} L${f(cx + Math.cos(a - w) * L)},${f(cy + Math.sin(a - w) * L)} L${f(cx + Math.cos(a + w) * L)},${f(cy + Math.sin(a + w) * L)}Z"/>`;
    }
    s += `<g fill="${P.glow}" opacity="${r >= 5 ? 0.12 : 0.14}">${rays}</g>`;
  }
  // 3D perspektivada egilgan sehrli runa halqasi
  if (r >= 3) {
    const rr = Math.min(W, H) * 0.42;
    let runes = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, x = cx + Math.cos(a) * rr * 0.9, y = cy + Math.sin(a) * rr * 0.9;
      runes += `<g transform="translate(${f(x)},${f(y)}) rotate(${f(a * 57.3 + 90)})"><path d="${RUNES[i % RUNES.length]}"/></g>`;
    }
    s += `<g fill="none" stroke="${P.rune || P.glow}" opacity="${r >= 4 ? .55 : .3}" stroke-width="2">
      <circle cx="${cx}" cy="${cy}" r="${f(rr)}"/><circle cx="${cx}" cy="${cy}" r="${f(rr * 0.8)}" stroke-dasharray="3 7"/>
      <ellipse cx="${cx}" cy="${f(cy + rr * 0.55)}" rx="${f(rr * 0.95)}" ry="${f(rr * 0.28)}" stroke-dasharray="6 4" opacity=".65"/>
      ${r >= 4 ? runes : ''}</g>`;
  }
  // Bo'shliq girdobi + 3D uchuvchi kristall parchalari
  if (r >= 5) {
    let sw = '';
    for (let i = 0; i < 7; i++) {
      const rad = 60 + i * 28, a0 = R() * 6.28, a1 = a0 + 1.6 + R();
      sw += `<path d="M${f(cx + Math.cos(a0) * rad)},${f(cy + Math.sin(a0) * rad * 0.78)} A${rad},${f(rad * 0.78)} 0 0 1 ${f(cx + Math.cos(a1) * rad)},${f(cy + Math.sin(a1) * rad * 0.78)}" stroke="${i % 2 ? '#d64bff' : '#33f7e6'}" stroke-width="${f(2 + R() * 3)}" opacity="${f(0.28 + R() * 0.35)}"/>`;
    }
    let stars = '';
    for (let i = 0; i < 42; i++) stars += `<circle cx="${f(R() * W)}" cy="${f(R() * H)}" r="${f(0.6 + R() * 1.6)}" opacity="${f(0.35 + R() * 0.65)}"/>`;
    s += `<g fill="none" stroke-linecap="round">${sw}</g><g fill="#e6fffd">${stars}</g>`;
  }
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${f(W * 0.44)}" ry="${f(H * 0.44)}" fill="url(#halo)"/>`;
  // Uchuvchi 3D uchqunlar va kristall bo'laklar
  const np = [6, 12, 18, 24, 32, 40][r];
  let pt = '';
  for (let i = 0; i < np; i++) {
    const x = R() * W, y = R() * H, rad = 1 + R() * (r >= 3 ? 3.2 : 2.2);
    if (r >= 3 && i % 5 === 0) {
      pt += `<polygon points="${f(x)},${f(y - rad * 2)} ${f(x + rad * 1.2)},${f(y)} ${f(x)},${f(y + rad * 2)} ${f(x - rad * 1.2)},${f(y)}" opacity="${f(0.4 + R() * 0.5)}"/>`;
    } else {
      pt += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" opacity="${f(0.3 + R() * 0.65)}"/>`;
    }
  }
  s += `<g fill="${r === 0 ? '#c9ced6' : P.glow}" filter="url(#soft)">${pt}</g>`;
  return s;
}

const vignette = (W = 512, H = 512) => `<rect width="${W}" height="${H}" fill="url(#vig)"/>`;

const RUNES = [
  'M-5,-8 L5,-8 M0,-8 L0,8 M-5,2 L5,8',
  'M-6,8 L0,-8 L6,8 M-3,1 L3,1',
  'M-5,-8 L-5,8 L5,0 Z',
  'M0,-8 L6,0 L0,8 L-6,0 Z M0,-3 L0,3',
  'M-6,-6 L6,6 M6,-6 L-6,6 M0,-9 L0,9',
  'M-5,8 L-5,-8 L5,-4 L-5,0 L5,8',
];

const aura = (P, cx, cy, rx, ry, op = 0.6) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${P.glow}" opacity="${op}" filter="url(#blur)"/>`;

// 3D o'yilgan tosh/obsidian poydevor (plinth)
function pedestal(P, cx = 256, cy = 440, w = 150) {
  const rx = w, ry = f(w * 0.2), h = f(w * 0.16);
  return `<g>
    <ellipse cx="${cx}" cy="${f(cy + h + 4)}" rx="${f(rx * 1.15)}" ry="${f(ry * 1.1)}" fill="#000" opacity=".68" filter="url(#blur)"/>
    <path d="M${f(cx - rx)},${cy} L${f(cx - rx * 0.92)},${f(cy + h)} A${f(rx * 0.92)},${f(ry * 0.92)} 0 0 0 ${f(cx + rx * 0.92)},${f(cy + h)} L${f(cx + rx)},${cy} Z" fill="url(#plinthSide)" stroke="#05040a" stroke-width="2"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#plinthTop)" stroke="${P.trim[1]}" stroke-opacity=".55" stroke-width="2"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${f(rx * 0.78)}" ry="${f(ry * 0.75)}" fill="none" stroke="${P.glow}" stroke-opacity=".48" stroke-width="1.5" stroke-dasharray="6 4"/>
    <ellipse cx="${cx}" cy="${f(cy - 2)}" rx="${f(rx * 0.65)}" ry="${f(ry * 0.55)}" fill="${P.glow}" opacity=".28" filter="url(#soft)"/>
  </g>`;
}

// 3D qirrali qimmatbaho tosh
function gem(x, y, rx, ry = rx) {
  return `<g>
    <ellipse cx="${x}" cy="${f(y + 2)}" rx="${f(rx * 1.15)}" ry="${f(ry * 1.15)}" fill="#000" opacity=".45"/>
    <ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#gem)" stroke="#05030a" stroke-width="1.6"/>
    <polygon points="${x},${f(y - ry * 0.7)} ${f(x + rx * 0.65)},${y} ${x},${f(y + ry * 0.7)} ${f(x - rx * 0.65)},${y}" fill="#fff" opacity=".18"/>
    <ellipse cx="${f(x - rx * 0.32)}" cy="${f(y - ry * 0.35)}" rx="${f(rx * 0.28)}" ry="${f(ry * 0.18)}" fill="#fff" opacity=".9"/>
  </g>`;
}

// 3D orbita sferalari (kamyob buyumlar atrofida)
function orbs3d(P, r, cx = 256, cy = 240, rx = 165, ry = 95) {
  if (r < 2) return '';
  const n = Math.min(6, r + 1);
  let s = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${P.glow}" stroke-opacity=".22" stroke-width="1.5" transform="rotate(-14 ${cx} ${cy})"/>`;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    const rad = r >= 4 ? 7 : 5;
    s += `<circle cx="${f(x)}" cy="${f(y)}" r="${rad}" fill="url(#orb3d)" filter="url(#soft)"/>`;
  }
  return s;
}

function svg(W, H, P, body, extraDefs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs(P, extraDefs)}${body}</svg>`;
}

module.exports = { RP, rng, f, defs, backdrop, vignette, aura, pedestal, gem, orbs3d, svg, RUNES };
