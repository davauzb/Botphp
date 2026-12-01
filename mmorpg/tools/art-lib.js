// 🎨 Soyalar Dunyosi — vektor san'at kutubxonasi (umumiy yordamchilar, palitra, fonlar)
'use strict';

// Kamyoblik palitrasi: fon, nur, bezak metali, qimmatbaho tosh, runa
const RP = [
  { glow: '#a7b0bd', bg1: '#2b313c', bg2: '#0a0c10', trim: ['#e3e6ea', '#9aa1ab', '#4b5059'], gem: '#8fa3b8', rune: null },
  { glow: '#3b8bff', bg1: '#123468', bg2: '#060b18', trim: ['#eef4ff', '#9db6dc', '#3f5478'], gem: '#2f86ff', rune: '#7cc0ff' },
  { glow: '#a54bff', bg1: '#3a1466', bg2: '#0a0515', trim: ['#f3e9ff', '#b799e0', '#55407a'], gem: '#b154ff', rune: '#d29bff' },
  { glow: '#ffb423', bg1: '#6a4208', bg2: '#150b02', trim: ['#fff6cf', '#f5b52c', '#8c560a'], gem: '#ff8a1a', rune: '#ffd66b' },
  { glow: '#ff3b4e', bg1: '#6a0e1b', bg2: '#150305', trim: ['#ffe0dc', '#e8394d', '#6b0915'], gem: '#ff1f45', rune: '#ff7070' },
  { glow: '#18e0d0', bg1: '#0a3540', bg2: '#020507', trim: ['#e0fffb', '#38dccf', '#0c4750'], gem: '#d64bff', rune: '#33f7e6' },
];

// Takrorlanadigan tasodif (har bir rasm o'z urug'i bilan)
function rng(seed) {
  let s = 0;
  for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  s = s || 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const f = n => +n.toFixed(1);

// Umumiy gradientlar va filtrlar (har bir faylda alohida)
function defs(P, extra = '') {
  const [t0, t1, t2] = P.trim;
  return `<defs>
  <radialGradient id="bg" cx="50%" cy="46%" r="72%"><stop offset="0" stop-color="${P.bg1}"/><stop offset="1" stop-color="${P.bg2}"/></radialGradient>
  <radialGradient id="halo" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${P.glow}" stop-opacity=".55"/><stop offset=".55" stop-color="${P.glow}" stop-opacity=".12"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>
  <radialGradient id="vig" cx="50%" cy="50%" r="72%"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
  <linearGradient id="steelL" x1="0" x2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c3ccd8"/></linearGradient>
  <linearGradient id="steelR" x1="0" x2="1"><stop offset="0" stop-color="#8d97a6"/><stop offset="1" stop-color="#4c5563"/></linearGradient>
  <linearGradient id="trim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${t0}"/><stop offset=".45" stop-color="${t1}"/><stop offset="1" stop-color="${t2}"/></linearGradient>
  <linearGradient id="trimH" x1="0" x2="1"><stop offset="0" stop-color="${t2}"/><stop offset=".5" stop-color="${t0}"/><stop offset="1" stop-color="${t2}"/></linearGradient>
  <radialGradient id="gem" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="${P.gem}"/><stop offset="1" stop-color="#05030a"/></radialGradient>
  <linearGradient id="wood" x1="0" x2="1"><stop offset="0" stop-color="#5a351b"/><stop offset=".4" stop-color="#9a6436"/><stop offset="1" stop-color="#3d220f"/></linearGradient>
  <linearGradient id="leather" x1="0" x2="1"><stop offset="0" stop-color="#4a2d17"/><stop offset=".45" stop-color="#8d5a30"/><stop offset="1" stop-color="#3a220f"/></linearGradient>
  <linearGradient id="dark" x1="0" x2="1"><stop offset="0" stop-color="#1b1724"/><stop offset=".5" stop-color="#3b3350"/><stop offset="1" stop-color="#110e18"/></linearGradient>
  <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".7"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10"/></filter>
  <filter id="soft"><feGaussianBlur stdDeviation="1.4"/></filter>
  <filter id="drop" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="10" flood-color="#000" flood-opacity=".65"/></filter>
  ${extra}
</defs>`;
}

// Kamyoblikka qarab boyib boruvchi fon
function backdrop(P, r, seed, W = 512, H = 512, cy) {
  const R = rng(seed + 'bg');
  const cx = W / 2; cy = cy ?? H * 0.48;
  let s = `<rect width="${W}" height="${H}" fill="url(#bg)"/>`;
  // nur tolalari
  if (r >= 3) {
    let rays = '';
    const n = r >= 5 ? 22 : 16;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R() * 0.1, w = 0.05 + R() * 0.05, L = W;
      rays += `<path d="M${cx},${cy} L${f(cx + Math.cos(a - w) * L)},${f(cy + Math.sin(a - w) * L)} L${f(cx + Math.cos(a + w) * L)},${f(cy + Math.sin(a + w) * L)}Z"/>`;
    }
    s += `<g fill="${P.glow}" opacity="${r >= 5 ? 0.1 : 0.13}">${rays}</g>`;
  }
  // sehrli doira
  if (r >= 4) {
    const rr = Math.min(W, H) * 0.42;
    let runes = '';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, x = cx + Math.cos(a) * rr * 0.9, y = cy + Math.sin(a) * rr * 0.9;
      runes += `<g transform="translate(${f(x)},${f(y)}) rotate(${f(a * 57.3 + 90)})"><path d="${RUNES[i % RUNES.length]}"/></g>`;
    }
    s += `<g fill="none" stroke="${P.rune}" opacity=".55" stroke-width="2">
      <circle cx="${cx}" cy="${cy}" r="${f(rr)}"/><circle cx="${cx}" cy="${cy}" r="${f(rr * 0.8)}" stroke-dasharray="3 7"/>
      <circle cx="${cx}" cy="${cy}" r="${f(rr * 1.02)}" stroke-width="1" opacity=".6"/>${runes}</g>`;
  }
  // bo'shliq girdobi
  if (r >= 5) {
    let sw = '';
    for (let i = 0; i < 7; i++) {
      const rad = 60 + i * 28, a0 = R() * 6.28, a1 = a0 + 1.6 + R();
      sw += `<path d="M${f(cx + Math.cos(a0) * rad)},${f(cy + Math.sin(a0) * rad * 0.8)} A${rad},${f(rad * 0.8)} 0 0 1 ${f(cx + Math.cos(a1) * rad)},${f(cy + Math.sin(a1) * rad * 0.8)}" stroke="${i % 2 ? '#d64bff' : '#33f7e6'}" stroke-width="${f(2 + R() * 3)}" opacity="${f(0.25 + R() * 0.3)}"/>`;
    }
    let stars = '';
    for (let i = 0; i < 40; i++) stars += `<circle cx="${f(R() * W)}" cy="${f(R() * H)}" r="${f(0.6 + R() * 1.6)}" opacity="${f(0.3 + R() * 0.7)}"/>`;
    s += `<g fill="none" stroke-linecap="round">${sw}</g><g fill="#e6fffd">${stars}</g>`;
  }
  s += `<ellipse cx="${cx}" cy="${cy}" rx="${f(W * 0.42)}" ry="${f(H * 0.42)}" fill="url(#halo)"/>`;
  // uchqunlar
  const np = [4, 10, 16, 22, 30, 38][r];
  let pt = '';
  for (let i = 0; i < np; i++) {
    const x = R() * W, y = R() * H, rad = 0.8 + R() * (r >= 3 ? 3 : 2);
    pt += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" opacity="${f(0.25 + R() * 0.6)}"/>`;
  }
  s += `<g fill="${r === 0 ? '#c9ced6' : P.glow}" filter="url(#soft)">${pt}</g>`;
  return s;
}

const vignette = (W = 512, H = 512) => `<rect width="${W}" height="${H}" fill="url(#vig)"/>`;

// Kichik runa belgilari (sehrli doira uchun)
const RUNES = [
  'M-5,-8 L5,-8 M0,-8 L0,8 M-5,2 L5,8',
  'M-6,8 L0,-8 L6,8 M-3,1 L3,1',
  'M-5,-8 L-5,8 L5,0 Z',
  'M0,-8 L6,0 L0,8 L-6,0 Z M0,-3 L0,3',
  'M-6,-6 L6,6 M6,-6 L-6,6 M0,-9 L0,9',
  'M-5,8 L-5,-8 L5,-4 L-5,0 L5,8',
];

// Ichki porlash (nur halqasi) — buyum ortida
const aura = (P, cx, cy, rx, ry, op = 0.6) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${P.glow}" opacity="${op}" filter="url(#blur)"/>`;

// Pastdagi soya / poydevor
const pedestal = (P, cx = 256, cy = 440, w = 150) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${w}" ry="${f(w * 0.16)}" fill="#000" opacity=".55" filter="url(#blur)"/>
   <ellipse cx="${cx}" cy="${cy - 2}" rx="${f(w * 0.75)}" ry="${f(w * 0.08)}" fill="${P.glow}" opacity=".35" filter="url(#soft)"/>`;

// Qimmatbaho tosh
const gem = (x, y, rx, ry = rx) =>
  `<g><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#gem)" stroke="#000" stroke-opacity=".5" stroke-width="1.5"/>
   <ellipse cx="${f(x - rx * 0.3)}" cy="${f(y - ry * 0.35)}" rx="${f(rx * 0.3)}" ry="${f(ry * 0.2)}" fill="#fff" opacity=".85"/></g>`;

function svg(W, H, P, body, extraDefs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs(P, extraDefs)}${body}</svg>`;
}

module.exports = { RP, rng, f, defs, backdrop, vignette, aura, pedestal, gem, svg, RUNES };
