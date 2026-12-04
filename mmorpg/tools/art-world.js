// 🌍 Joylar (6), qahramonlar (4), sandiqlar (4), qobiliyat emblemalari (25)
'use strict';
const { RP, rng, f, backdrop, vignette, pedestal, gem, svg } = require('./art-lib');

// ---------- JOYLAR (768×432, jang foni) ----------
function ridge(R, W, base, amp, step, jag) {
  let d = `M0,${base}`;
  for (let x = 0; x <= W + step; x += step) d += ` L${x},${f(base - amp * (0.4 + R() * 0.6) * (jag ? (x / step) % 2 : 1))}`;
  return d + ` L${W},432 L0,432Z`;
}
function pines(R, n, y0, h, color, W = 768) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const x = R() * W, hh = h * (0.6 + R() * 0.6), w = hh * 0.32;
    s += `<path d="M${f(x)},${f(y0 - hh)} L${f(x - w * 0.5)},${f(y0 - hh * 0.55)} L${f(x - w * 0.3)},${f(y0 - hh * 0.55)} L${f(x - w)},${f(y0)} L${f(x + w)},${f(y0)} L${f(x + w * 0.3)},${f(y0 - hh * 0.55)} L${f(x + w * 0.5)},${f(y0 - hh * 0.55)}Z"/>`;
  }
  return `<g fill="${color}">${s}</g>`;
}
function dots(R, n, color, y0 = 0, y1 = 432, rmax = 2, W = 768) {
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${f(R() * W)}" cy="${f(y0 + R() * (y1 - y0))}" r="${f(0.6 + R() * rmax)}" opacity="${f(0.3 + R() * 0.7)}"/>`;
  return `<g fill="${color}">${s}</g>`;
}
const SKY = (a, b, c) => `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".6" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>
  <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
  <radialGradient id="sun" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fff6d0"/><stop offset="1" stop-color="#fff6d0" stop-opacity="0"/></radialGradient>
  <linearGradient id="lava" x1="0" x2="1"><stop offset="0" stop-color="#ff3a00"/><stop offset=".5" stop-color="#ffcf3a"/><stop offset="1" stop-color="#ff3a00"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="blur"><feGaussianBlur stdDeviation="8"/></filter></defs><rect width="768" height="432" fill="url(#sky)"/>`;

const LOC = {
  orman: R => `${SKY('#071624', '#0f2f3a', '#1a3f3a')}
    <circle cx="590" cy="90" r="90" fill="url(#sun)" opacity=".6"/><circle cx="590" cy="90" r="34" fill="#f4f7e6"/>
    ${dots(R, 60, '#e6fff4', 0, 200, 1.2)}
    <path d="${ridge(R, 768, 250, 70, 48)}" fill="#14363a"/>
    ${pines(R, 26, 300, 150, '#0f2a2c')}
    <rect y="230" width="768" height="90" fill="url(#fog)"/>
    ${pines(R, 18, 360, 210, '#0a1d1e')}
    <path d="M0,350 Q200,330 384,348 T768,344 L768,432 L0,432Z" fill="#0b1712"/>
    ${pines(R, 6, 380, 300, '#050c0b')}
    ${dots(R, 26, '#d6ff6a', 220, 380, 2.2)}`,
  tog: R => `${SKY('#a9cbe6', '#4f7fa8', '#1b2f4a')}
    <path d="M0,240 L120,90 L200,170 L320,40 L430,180 L520,80 L640,190 L768,110 L768,432 L0,432Z" fill="#6f8fb0"/>
    <path d="M120,90 L150,130 L130,128 L100,116Z M320,40 L360,100 L336,92 L310,104 L290,84Z M520,80 L556,126 L530,118 L500,110Z M768,110 L730,150 L700,140Z" fill="#f4fbff"/>
    <path d="${ridge(R, 768, 290, 90, 64, true)}" fill="#3f5f80"/>
    <rect y="230" width="768" height="90" fill="url(#fog)"/>
    <path d="M0,340 Q200,320 384,338 T768,334 L768,432 L0,432Z" fill="#dbe9f5"/>
    <path d="M0,360 Q200,350 384,362 T768,356 L768,432 L0,432Z" fill="#b6cbe0"/>
    ${pines(R, 8, 350, 120, '#2a4058')}
    ${dots(R, 120, '#ffffff', 0, 432, 2)}`,
  chol: R => `${SKY('#3a0a12', '#a8321e', '#f08a3a')}
    <circle cx="380" cy="250" r="150" fill="url(#sun)" opacity=".55"/><circle cx="380" cy="250" r="70" fill="#ffd27a"/>
    <path d="M0,290 Q160,230 320,280 T640,260 T768,270 L768,432 L0,432Z" fill="#a8401e"/>
    <g fill="#5a1a10"><rect x="120" y="190" width="22" height="110"/><rect x="160" y="210" width="22" height="90"/><rect x="110" y="180" width="82" height="14"/><rect x="560" y="200" width="20" height="100"/><path d="M590,300 L590,230 L600,220 L610,300Z"/></g>
    <path d="M0,330 Q200,290 400,330 T768,320 L768,432 L0,432Z" fill="#7a2a14"/>
    <path d="M0,360 Q240,340 420,360 T768,352 L768,432 L0,432Z" fill="#4a160c"/>
    <g fill="#2a0a06"><path d="M660,360 v-60 a10,10 0 0 1 20,0 v60Z M640,330 v-20 a8,8 0 0 1 16,0 v20Z M684,320 v-24 a8,8 0 0 1 16,0 v24Z"/></g>
    ${dots(R, 30, '#ffd27a', 220, 360, 1.5)}`,
  botqoq: R => `${SKY('#0b1a10', '#1f3a1a', '#3f5a1a')}
    <circle cx="200" cy="100" r="80" fill="#c8ff6a" opacity=".15" filter="url(#blur)"/>
    <path d="${ridge(R, 768, 260, 50, 40)}" fill="#1a2e14"/>
    ${[90, 250, 470, 650].map((x, i) => `<path d="M${x},360 C${x - 10},300 ${x + 10},240 ${x - 20},180 M${x - 6},260 C${x - 50},230 ${x - 60},200 ${x - 80},190 M${x - 10},220 C${x + 30},190 ${x + 50},170 ${x + 70},170" stroke="#0a140a" stroke-width="${14 - i}" fill="none" stroke-linecap="round"/>`).join('')}
    <rect y="200" width="768" height="140" fill="url(#fog)"/>
    <path d="M0,330 Q200,320 384,334 T768,328 L768,432 L0,432Z" fill="#1f3a22"/>
    <path d="M0,350 L768,350 L768,432 L0,432Z" fill="#2f5a2a" opacity=".55"/>
    <g fill="none" stroke="#9de05a" stroke-width="2" opacity=".5">${Array.from({ length: 9 }, () => `<circle cx="${f(R() * 768)}" cy="${f(360 + R() * 60)}" r="${f(4 + R() * 8)}"/>`).join('')}</g>
    ${dots(R, 30, '#c8ff6a', 160, 360, 2)}`,
  vulqon: R => `${SKY('#1a0404', '#4a0a06', '#8a1a0a')}
    <path d="M160,330 L330,90 L380,80 L440,90 L620,330Z" fill="#2a0a08"/>
    <path d="M330,90 L380,80 L440,90 L420,100 L350,100Z" fill="#ff5a1a" filter="url(#glow)"/>
    <path d="M380,96 C370,160 400,220 360,330 M396,96 C420,160 400,240 450,330" stroke="url(#lava)" stroke-width="10" fill="none" filter="url(#glow)"/>
    <g fill="#3a1a16" opacity=".85" filter="url(#blur)"><circle cx="360" cy="40" r="50"/><circle cx="420" cy="20" r="60"/><circle cx="470" cy="50" r="40"/></g>
    <path d="${ridge(R, 768, 320, 60, 56, true)}" fill="#1a0604"/>
    <path d="M0,370 Q200,356 384,372 T768,366 L768,432 L0,432Z" fill="#120403"/>
    <path d="M0,396 Q180,384 360,398 T768,392" stroke="url(#lava)" stroke-width="12" fill="none" filter="url(#glow)"/>
    ${dots(R, 50, '#ff8a3a', 0, 360, 2)}`,
  soyalar: R => `${SKY('#05020c', '#1a0a3a', '#3a1a6a')}
    ${dots(R, 120, '#e6dcff', 0, 260, 1.4)}
    <g fill="none" stroke-linecap="round">${Array.from({ length: 6 }, (_, i) => `<path d="M${200 + i * 20},${120 + i * 6} A${180 - i * 20},${70 - i * 6} 0 1 1 ${560 - i * 20},${130 - i * 4}" stroke="${i % 2 ? '#d64bff' : '#7a5aff'}" stroke-width="${3 + i}" opacity=".35"/>`).join('')}</g>
    <circle cx="384" cy="120" r="30" fill="#000"/><circle cx="384" cy="120" r="34" fill="none" stroke="#d64bff" stroke-width="3" filter="url(#glow)"/>
    <g fill="#0e0620"><path d="M120,170 l60,0 l-20,40 l-24,0Z"/><path d="M600,140 l80,0 l-30,50 l-30,0Z"/><path d="M500,220 l40,0 l-14,26 l-14,0Z"/></g>
    <g fill="#0a0418"><path d="M300,330 L300,220 L320,200 L340,220 L340,250 L370,250 L370,180 L384,150 L398,180 L398,250 L430,250 L430,220 L450,200 L470,220 L470,330Z"/></g>
    <g fill="#d64bff" filter="url(#glow)"><rect x="378" y="200" width="12" height="18"/><rect x="314" y="240" width="8" height="12"/><rect x="452" y="240" width="8" height="12"/></g>
    <path d="M0,340 Q200,326 384,342 T768,336 L768,432 L0,432Z" fill="#120826"/>
    <g stroke="#a54bff" stroke-width="2" fill="none" filter="url(#glow)" opacity=".7"><path d="M80,380 l40,10 l30,-6 l40,14"/><path d="M480,400 l30,-8 l40,10 l50,-4"/></g>`,
};

// ---------- QAHRAMONLAR ----------
const HERO = {
  olov: { c: '#ff6a2a', d: '#6a1a06', fx: `<g fill="#ff8a2a" filter="url(#glow)" opacity=".9"><path d="M120,330 C100,280 130,250 140,220 C150,260 170,270 166,300 C180,290 184,270 180,250 C210,290 200,340 170,360Z"/></g>` },
  suv: { c: '#3fb6ff', d: '#0a3a6a', fx: `<g fill="none" stroke="#bff3ff" stroke-width="5" filter="url(#glow)"><path d="M110,330 C80,290 120,240 160,250 C190,260 180,300 150,296 C130,294 134,272 150,272"/></g>` },
  shamol: { c: '#b6f06a', d: '#2a4a0a', fx: `<g stroke="#f4ff9a" stroke-width="5" fill="none" filter="url(#glow)" stroke-linejoin="round"><path d="M150,200 L120,260 L150,262 L110,330"/></g>` },
  soya: { c: '#9d6bff', d: '#1a0a3a', fx: `<g fill="#6a3ac2" opacity=".75" filter="url(#blur)"><circle cx="140" cy="280" r="40"/><circle cx="110" cy="320" r="30"/></g>` },
};
function hero(el) {
  const h = HERO[el], P = { ...RP[2], glow: h.c, bg1: h.d, bg2: '#05030a' };
  return svg(512, 512, P, `${backdrop(P, 1, 'hero' + el)}
    <g filter="url(#drop)">
      <path d="M96,512 C110,400 170,330 256,320 C342,330 402,400 416,512Z" fill="url(#dark)"/>
      <path d="M150,512 C170,430 210,380 256,376 C302,380 342,430 362,512Z" fill="${h.c}" opacity=".25"/>
      <path d="M168,250 C160,140 220,90 256,88 C292,90 352,140 344,250 C340,300 300,340 256,344 C212,340 172,300 168,250Z" fill="url(#dark)"/>
      <path d="M196,250 C196,180 230,150 256,150 C282,150 316,180 316,250 C316,290 290,320 256,322 C222,320 196,290 196,250Z" fill="#0a0710"/>
      <path d="M208,262 C214,236 236,226 256,226 C276,226 298,236 304,262 C298,300 276,316 256,316 C236,316 214,300 208,262Z" fill="#d9b48a" opacity=".22"/>
      <g fill="${h.c}" filter="url(#glow)"><ellipse cx="232" cy="250" rx="11" ry="5"/><ellipse cx="280" cy="250" rx="11" ry="5"/></g>
      <path d="M168,250 C160,140 220,90 256,88 C292,90 352,140 344,250" fill="none" stroke="url(#trim)" stroke-width="5"/>
      <path d="M226,372 L256,410 L286,372" fill="none" stroke="url(#trim)" stroke-width="6"/>${gem(256, 410, 10)}
      <path d="M150,512 C130,440 130,380 150,350 C160,340 176,346 176,360 C176,400 180,450 196,512Z" fill="url(#dark)"/>
      <ellipse cx="146" cy="330" rx="30" ry="34" fill="#c9a07a"/>
      <g fill="none" stroke="${h.c}" stroke-width="3" filter="url(#glow)"><circle cx="146" cy="330" r="14"/><path d="M146,312 L146,348 M128,330 L164,330"/></g>
      ${h.fx}
    </g>${vignette()}`);
}

// ---------- SANDIQLAR ----------
const CHEST = {
  wood: { body: 'url(#wood)', band: '#4a4f5c', r: 0 },
  silver: { body: 'url(#steelR)', band: 'url(#trim)', r: 1 },
  crystal: { body: '#1a4a7a', band: 'url(#trim)', r: 2, crystal: true },
  royal: { body: '#6a0e1b', band: 'url(#trim)', r: 3, royal: true },
};
function chest(id, r) {
  const c = CHEST[id], P = RP[r];
  return svg(512, 512, P, `${backdrop(P, r, 'chest' + id)}${pedestal(P, 256, 430, 170)}
    <g filter="url(#bevel3d)" transform="translate(256,296)">
      <path d="M-150,-10 L150,-10 L140,120 L-140,120Z" fill="${c.body}" stroke="#120c08" stroke-width="4"/>
      ${c.crystal ? '<g fill="#7fd6ff" opacity=".7"><path d="M-120,0 L-90,-10 L-100,100Z M60,0 L100,-10 L90,100Z"/></g>' : ''}
      ${c.royal ? '<path d="M-150,30 L150,30" stroke="#ffd66b" stroke-width="3" stroke-dasharray="10 6"/>' : ''}
      <path d="M-160,-10 C-160,-120 160,-120 160,-10Z" fill="${c.body}" stroke="#120c08" stroke-width="4" transform="rotate(-8 -160 -10)"/>
      <g transform="rotate(-8 -160 -10)" fill="${P.glow}" opacity=".9" filter="url(#glow)"><path d="M-150,-14 L150,-14 L150,-4 L-150,-4Z"/></g>
      <path d="M-60,-12 L-200,-260 L-100,-260 L-10,-20Z M60,-12 L200,-260 L100,-260 L10,-20Z" fill="${P.glow}" opacity=".18" filter="url(#blur)"/>
      ${[-110, 110].map(x => `<rect x="${x - 14}" y="-10" width="28" height="130" fill="${c.band}"/>`).join('')}
      <rect x="-154" y="100" width="308" height="22" fill="${c.band}"/>
      <rect x="-26" y="-6" width="52" height="52" rx="8" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
      ${gem(0, 20, 12)}
      ${c.royal ? `<path d="M-40,-118 L-50,-150 L-24,-132 L0,-160 L24,-132 L50,-150 L40,-118Z" fill="url(#trim)" transform="rotate(-8 -160 -10)"/>` : ''}
    </g>${vignette()}`);
}

// ---------- QOBILIYAT EMBLEMALARI (768×432) ----------
const EC = { olov: '#ff6a2a', suv: '#3fb6ff', shamol: '#c6f56a', soya: '#a56bff', any: '#e6dcc0' };
const MOTIF = {
  olov_uchqun: c => `<path d="M0,-90 L18,-18 L90,0 L18,18 L0,90 L-18,18 L-90,0 L-18,-18Z" fill="${c}"/><circle r="18" fill="#fff"/>`,
  qizil_yurak: c => `<path d="M0,70 C-90,10 -90,-60 -40,-66 C-16,-68 -4,-50 0,-36 C4,-50 16,-68 40,-66 C90,-60 90,10 0,70Z" fill="#e0203a"/><path d="M-4,-40 C-20,-80 10,-90 0,-120 C30,-90 30,-60 10,-40Z" fill="${c}"/>`,
  vulqon: c => `<path d="M-100,70 L-30,-30 L30,-30 L100,70Z" fill="#3a1410"/><path d="M-30,-30 C-40,-70 -10,-110 0,-130 C10,-100 40,-80 30,-30Z" fill="${c}"/><path d="M-10,-30 L-20,60 M10,-30 L24,60" stroke="#ffcf3a" stroke-width="6"/>`,
  feniks: c => `<path d="M0,-20 C-60,-100 -140,-60 -150,-10 C-110,-40 -80,-20 -60,10 C-100,10 -110,40 -100,60 C-60,30 -30,40 0,60 C30,40 60,30 100,60 C110,40 100,10 60,10 C80,-20 110,-40 150,-10 C140,-60 60,-100 0,-20Z" fill="${c}"/><path d="M0,-20 L-14,-60 L0,-50 L14,-60Z M0,60 L-20,110 L0,96 L20,110Z" fill="#ffd23b"/>`,
  quyosh: c => `${Array.from({ length: 16 }, (_, i) => `<path transform="rotate(${i * 22.5})" d="M-8,-70 L0,-120 L8,-70Z" fill="${c}"/>`).join('')}<circle r="66" fill="#000"/><circle r="66" fill="none" stroke="${c}" stroke-width="6"/>`,
  tomchi: c => `<path d="M0,-100 C40,-40 70,0 70,30 C70,72 38,96 0,96 C-38,96 -70,72 -70,30 C-70,0 -40,-40 0,-100Z" fill="${c}"/><path d="M-30,20 C-30,50 -10,66 10,66" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/>`,
  muz_nafas: c => `<g stroke="${c}" stroke-width="10" stroke-linecap="round">${[0, 60, 120].map(a => `<path transform="rotate(${a})" d="M0,-100 L0,100 M-24,-76 L0,-56 L24,-76 M-24,76 L0,56 L24,76"/>`).join('')}</g>`,
  okean: c => `<path d="M-110,40 C-60,-20 -10,60 40,0 C80,-50 20,-100 -20,-70 C-50,-46 -20,-10 10,-26" stroke="${c}" stroke-width="16" fill="none" stroke-linecap="round"/><path d="M-120,80 C-60,50 -20,100 40,70 C80,50 100,70 120,80" stroke="#bff3ff" stroke-width="8" fill="none"/>`,
  vaqt_muzi: c => `<path d="M-60,-100 L60,-100 L0,0 L60,100 L-60,100 L0,0Z" fill="none" stroke="${c}" stroke-width="10" stroke-linejoin="round"/><path d="M-36,-80 L36,-80 L0,-20Z M-30,90 L30,90 L0,50Z" fill="#e6fbff"/><path d="M-80,-100 L80,-100 M-80,100 L80,100" stroke="#bff3ff" stroke-width="12" stroke-linecap="round"/>`,
  leviafan: c => `<path d="M-120,60 C-100,-60 0,-110 60,-60 C90,-34 80,0 50,0 C20,0 10,-30 30,-40" stroke="${c}" stroke-width="28" fill="none" stroke-linecap="round"/><circle cx="58" cy="-70" r="8" fill="#ffde3b"/><path d="M-140,80 Q-100,60 -60,80 T20,80 T100,80" stroke="#bff3ff" stroke-width="8" fill="none"/>`,
  tez_qadam: c => `<path d="M-40,60 C-60,0 -30,-60 20,-70 C40,-40 30,0 50,30 C70,50 60,70 30,70Z" fill="${c}"/><path d="M-70,-30 L-140,-30 M-60,0 L-150,0 M-60,30 L-130,30" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/>`,
  chaqmoq: c => `<path d="M20,-110 L-50,10 L-6,10 L-30,110 L50,-20 L8,-20Z" fill="${c}"/>`,
  boron: c => `${[0, 1, 2].map(i => `<path transform="rotate(${i * 120})" d="M0,0 C40,-20 60,-70 20,-100 C60,-90 90,-40 60,0" stroke="${c}" stroke-width="12" fill="none" stroke-linecap="round"/>`).join('')}<circle r="18" fill="#fff"/>`,
  osmon_hukmi: c => `<path d="M-90,-30 C-110,-30 -110,-70 -80,-74 C-76,-110 -20,-110 -10,-80 C10,-100 60,-90 60,-60 C100,-60 100,-30 70,-30Z" fill="#e6e6f0"/><path d="M0,-30 L-24,30 L4,30 L-14,100 L40,10 L12,10 L28,-30Z" fill="${c}"/>`,
  taqdir: c => `<path d="M-120,-20 C-40,-60 40,20 120,-20" stroke="#ffd66b" stroke-width="5" fill="none"/><g fill="none" stroke="${c}" stroke-width="10"><circle cx="-30" cy="60" r="22"/><circle cx="30" cy="60" r="22"/><path d="M-16,42 L40,-60 M16,42 L-40,-60"/></g>`,
  soya_qadam: c => `${[[-50, 40, -10], [10, -10, 8], [60, -60, -6]].map(([x, y, a]) => `<g transform="translate(${x},${y}) rotate(${a})"><ellipse rx="22" ry="34" fill="${c}"/><g fill="${c}">${[0, 1, 2, 3].map(i => `<circle cx="${-15 + i * 10}" cy="-44" r="6"/>`).join('')}</g></g>`).join('')}`,
  qon_sorish: c => `<path d="M-90,-40 Q0,20 90,-40 Q0,-10 -90,-40Z" fill="#1a0006"/><path d="M-50,-28 L-38,40 L-26,-22Z M50,-28 L38,40 L26,-22Z" fill="#fffaf0"/><path d="M-38,50 C-48,70 -38,90 -28,80 C-22,70 -30,60 -38,50Z" fill="#e0203a"/><circle cx="0" cy="-80" r="40" fill="none" stroke="${c}" stroke-width="6"/>`,
  soya_yeyuvchi: c => `<path d="M-100,0 C-80,-90 80,-90 100,0 C80,90 -80,90 -100,0Z" fill="#05020a" stroke="${c}" stroke-width="6"/><g fill="#fffaf0">${Array.from({ length: 7 }, (_, i) => `<path d="M${-72 + i * 24},-30 l12,30 l12,-30Z M${-72 + i * 24},34 l12,-30 l12,30Z"/>`).join('')}</g>`,
  soya_klon: c => `${[-60, 0, 60].map((x, i) => `<g transform="translate(${x},0)" opacity="${[0.45, 1, 0.45][i]}"><circle cy="-60" r="26" fill="${c}"/><path d="M-40,90 C-40,0 -20,-30 0,-30 C20,-30 40,0 40,90Z" fill="${c}"/></g>`).join('')}`,
  qora_tuynuk: c => `<ellipse rx="130" ry="34" fill="none" stroke="${c}" stroke-width="10" transform="rotate(-14)"/><circle r="56" fill="#000"/><circle r="60" fill="none" stroke="#ffde9a" stroke-width="3"/><ellipse rx="130" ry="34" fill="none" stroke="#ffde9a" stroke-width="3" transform="rotate(-14)" stroke-dasharray="80 400"/>`,
  xudo_lanati: c => `<path d="M-70,10 L-80,-70 L-40,-30 L0,-90 L40,-30 L80,-70 L70,10Z" fill="#ffd66b"/><g fill="none" stroke="${c}" stroke-width="8">${Array.from({ length: 6 }, (_, i) => `<ellipse cx="${-100 + i * 40}" cy="40" rx="20" ry="12" transform="rotate(${i % 2 ? 90 : 0} ${-100 + i * 40} 40)"/>`).join('')}</g>`,
  temir_teri: c => `<path d="M0,-110 L90,-70 C90,20 50,80 0,110 C-50,80 -90,20 -90,-70Z" fill="#7d8796" stroke="${c}" stroke-width="8"/><path d="M0,-110 L0,110 M-90,-20 L90,-20" stroke="#4b5563" stroke-width="6"/>${[[-50, -60], [50, -60], [-40, 40], [40, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8" fill="#e6ebf2"/>`).join('')}`,
  oltin_qol: c => `<path d="M-60,100 L-60,0 C-60,-20 -40,-20 -40,0 L-40,-60 C-40,-80 -16,-80 -16,-60 L-16,-80 C-16,-100 8,-100 8,-80 L8,-60 C8,-80 32,-80 32,-60 L32,-20 C40,-40 66,-34 56,-10 L30,60 L30,100Z" fill="${c}"/><circle cx="70" cy="-80" r="30" fill="#ffd66b" stroke="#8a560a" stroke-width="4"/><text x="70" y="-70" font-size="30" text-anchor="middle" fill="#8a560a" font-family="serif">$</text>`,
  ruh_chaqirish: c => `${[[-60, 10, 0.6], [0, -20, 1], [60, 10, 0.6]].map(([x, y, o]) => `<g transform="translate(${x},${y})" opacity="${o}"><path d="M-30,70 C-30,-30 -24,-60 0,-60 C24,-60 30,-30 30,70 L18,56 L6,70 L-6,56 L-18,70Z" fill="${c}"/><circle cx="-10" cy="-24" r="6" fill="#05020a"/><circle cx="10" cy="-24" r="6" fill="#05020a"/></g>`).join('')}`,
  abadiy_uyqu: c => `<path d="M0,-10 C-40,-90 -140,-80 -120,-10 C-100,30 -40,20 0,0 C40,20 100,30 120,-10 C140,-80 40,-90 0,-10Z" fill="${c}"/><path d="M0,0 C-30,40 -80,80 -60,100 C-30,90 -10,50 0,10 C10,50 30,90 60,100 C80,80 30,40 0,0Z" fill="${c}" opacity=".7"/><path d="M0,-30 L0,40" stroke="#05020a" stroke-width="10" stroke-linecap="round"/><circle cx="-60" cy="-40" r="12" fill="#fff" opacity=".7"/><circle cx="60" cy="-40" r="12" fill="#fff" opacity=".7"/>`,
};
function ability(id, D) {
  const a = D.ABILITIES[id], r = a[2], el = a[1], c = EC[el], P = RP[r];
  if (!MOTIF[id]) throw new Error('Qobiliyat motivi yo\'q: ' + id);
  return svg(768, 432, P, `${backdrop(P, r, 'ab' + id, 768, 432, 210)}
    <g transform="translate(384,210)">
      <circle r="150" fill="${c}" opacity=".12" filter="url(#blur)"/>
      <circle r="132" fill="none" stroke="${c}" stroke-width="2" opacity=".55"/>
      <circle r="118" fill="#05030a" opacity=".55"/>
      <ellipse cx="0" cy="0" rx="144" ry="62" fill="none" stroke="${c}" stroke-width="1.5" opacity=".35" transform="rotate(-12)"/><circle r="118" fill="none" stroke="url(#trim)" stroke-width="6" filter="url(#bevel3d)"/>
      ${Array.from({ length: 24 }, (_, i) => `<path transform="rotate(${i * 15})" d="M0,-126 L0,-${i % 2 ? 132 : 140}" stroke="${c}" stroke-width="2" opacity=".7"/>`).join('')}
      <g filter="url(#glow)" transform="scale(.82)">${MOTIF[id](c)}</g>
    </g>${vignette(768, 432)}`);
}

function list(D) {
  const out = [];
  for (const id in D.LOCATIONS) out.push(['loc', id, 0]);
  for (const id in D.ELEMENTS) out.push(['hero', id, 0]);
  for (const id in D.CHESTS) out.push(['chest', id, id === 'royal' ? 3 : id === 'crystal' ? 2 : 0]);
  for (const id in D.ABILITIES) out.push(['abil', id, D.ABILITIES[id][2]]);
  return out;
}
function render(kind, id, r, D) {
  if (kind === 'loc') return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 768 432" width="768" height="432">${LOC[id](rng('loc' + id))}</svg>`;
  if (kind === 'hero') return hero(id);
  if (kind === 'chest') return chest(id, r);
  if (kind === 'abil') return ability(id, D);
  throw new Error(kind);
}
module.exports = { list, render };
