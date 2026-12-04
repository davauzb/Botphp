// 👹 Maxluqlar (24 ta) — fonsiz, chapga (qahramonga) qaragan; jangda sprite sifatida ishlatiladi
'use strict';
const { f, rng } = require('./art-lib');

const DEFS = (main, dark, light, eye) => `<defs>
  <linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".5" stop-color="${main}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
  <linearGradient id="mh" x1="0" x2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>
  <radialGradient id="eye" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="${eye}"/><stop offset="1" stop-color="${eye}" stop-opacity="0"/></radialGradient>
  <radialGradient id="bossAura" cx="50%" cy="55%" r="50%"><stop offset="0" stop-color="#ff3b4e" stop-opacity=".5"/><stop offset="1" stop-color="#ff3b4e" stop-opacity="0"/></radialGradient>
  <linearGradient id="bone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#bfa47a"/></linearGradient>
  <linearGradient id="steel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6ebf2"/><stop offset=".5" stop-color="#7d8796"/><stop offset="1" stop-color="#2b313b"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#f2b030"/><stop offset="1" stop-color="#7a4a06"/></linearGradient>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <filter id="blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
  <filter id="rim_old" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="0" stdDeviation="2.5" flood-color="${eye}" flood-opacity=".55"/></filter>
<filter id="rim" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur in="SourceAlpha" stdDeviation="2.5" result="b"/>
    <feSpecularLighting in="b" surfaceScale="5" specularConstant="0.6" specularExponent="48" lighting-color="#ffffff" result="sp"><feDistantLight azimuth="225" elevation="50"/></feSpecularLighting>
    <feComposite in="sp" in2="SourceAlpha" operator="in" result="sc"/>
    <feComposite in="SourceGraphic" in2="sc" operator="arithmetic" k1="0" k2="1" k3="0.18" k4="0" result="lit"/>
    <feDropShadow in="lit" dx="0" dy="10" stdDeviation="9" flood-color="#000" flood-opacity=".75"/>
  </filter>
</defs>`;

const shadow = (w = 170) => `<ellipse cx="256" cy="478" rx="${w}" ry="20" fill="#000" opacity=".5" filter="url(#blur)"/>`;
const eyeGlow = (x, y, r = 8) => `<circle cx="${x}" cy="${y}" r="${r * 2.4}" fill="url(#eye)" opacity=".8"/><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${f(r * 0.6)}" fill="#fff"/>`;
const teeth = (x, y, n, w = 9, h = 12, dir = 1) => Array.from({ length: n }, (_, i) => `<path d="M${x + i * w},${y} l${w / 2},${h * dir} l${w / 2},${-h * dir}Z" fill="#f6efe0"/>`).join('');

// ---------- quruvchilar ----------
function wolf(c) {
  return `${shadow(190)}<g filter="url(#rim)">
    <path d="M400,330 C470,300 500,240 470,200 C480,260 440,300 392,312Z" fill="url(#m)"/>
    <path d="M330,370 L340,470 L370,470 L372,380Z M400,360 L420,468 L450,468 L436,350Z" fill="${c.dark}"/>
    <path d="M200,300 C230,260 320,250 390,270 C440,290 450,350 420,390 C380,420 280,420 230,400 C200,380 190,340 200,300Z" fill="url(#m)"/>
    <path d="M220,330 L214,470 L246,470 L256,380Z M270,380 L266,470 L298,470 L300,390Z" fill="url(#m)"/>
    <path d="M214,470 l-14,0 l4,-10Z M266,470 l-14,0 l4,-10Z" fill="${c.dark}"/>
    <path d="M190,200 C220,170 270,180 290,220 C300,250 290,300 250,320 C220,330 190,320 170,300 L110,290 C90,288 84,270 96,260 L150,240 C160,220 172,206 190,200Z" fill="url(#m)"/>
    <path d="M200,196 L214,140 L238,196Z M236,190 L262,140 L272,206Z" fill="url(#m)" stroke="${c.dark}" stroke-width="3"/>
    <path d="M214,160 L222,190 M258,156 L262,190" stroke="${c.light}" stroke-width="4" opacity=".6"/>
    <path d="M96,262 L150,268 L170,300 L110,290Z" fill="${c.dark}"/>
    <ellipse cx="94" cy="262" rx="11" ry="9" fill="#120c10"/>
    ${teeth(112, 268, 4, 10, 11)}${teeth(116, 290, 3, 10, 9, -1)}
    ${eyeGlow(186, 238, 8)}
    <path d="M168,226 L206,232" stroke="#120c10" stroke-width="5" stroke-linecap="round"/>
    ${Array.from({ length: 7 }, (_, i) => `<path d="M${250 + i * 22},${262 + (i % 2) * 6} l10,-22 l8,24" fill="${c.light}" opacity=".5"/>`).join('')}
  </g>`;
}

function humanoid(c) {
  // c: skin, cloth, head svg, weapon svg, bulk
  const b = c.bulk || 1;
  return `${shadow(150 * b)}<g filter="url(#rim)">
    ${c.back || ''}
    <path d="M${256 - 60 * b},360 L${256 - 70 * b},470 L${256 - 20 * b},470 L256,380 L${256 + 20 * b},470 L${256 + 70 * b},470 L${256 + 60 * b},360Z" fill="${c.legs || c.dark}"/>
    <path d="M${256 - 90 * b},230 C${256 - 100 * b},180 ${256 + 100 * b},180 ${256 + 90 * b},230 L${256 + 70 * b},380 L${256 - 70 * b},380Z" fill="${c.cloth || 'url(#m)'}"/>
    <path d="M${256 - 90 * b},230 C${256 - 130 * b},260 ${256 - 140 * b},320 ${256 - 130 * b},370" stroke="${c.arm || 'url(#m)'}" stroke-width="${f(44 * b)}" stroke-linecap="round" fill="none"/>
    <path d="M${256 + 90 * b},230 C${256 + 130 * b},260 ${256 + 140 * b},320 ${256 + 130 * b},370" stroke="${c.arm || 'url(#m)'}" stroke-width="${f(44 * b)}" stroke-linecap="round" fill="none"/>
    ${c.hands !== false ? `<circle cx="${256 - 130 * b}" cy="378" r="${f(26 * b)}" fill="${c.skin}"/><circle cx="${256 + 130 * b}" cy="378" r="${f(26 * b)}" fill="${c.skin}"/>` : ''}
    ${c.chest || ''}
    ${c.head}
    ${c.weapon || ''}
  </g>`;
}

function serpent(c, heads = 1) {
  let hs = '';
  const pos = heads === 1 ? [[150, 170, 0]] : [[130, 200, -14], [230, 120, 0], [330, 190, 16]];
  for (const [x, y, rot] of pos) {
    hs += `<path d="M${x + 60},${y + 80} C${x + 80},${y + 160} ${x + 140},${y + 200} 256,330" stroke="url(#mh)" stroke-width="${heads === 1 ? 54 : 40}" fill="none" stroke-linecap="round"/>
      <g transform="rotate(${rot} ${x} ${y})">
      <path d="M${x + 70},${y} C${x + 70},${y - 50} ${x + 10},${y - 60} ${x - 40},${y - 30} L${x - 80},${y - 10} C${x - 90},${y + 10} ${x - 70},${y + 20} ${x - 40},${y + 20} C${x},${y + 40} ${x + 60},${y + 50} ${x + 70},${y}Z" fill="url(#m)"/>
      <path d="M${x - 80},${y - 6} L${x - 20},${y + 2} L${x - 40},${y + 20}Z" fill="#200"/>
      ${teeth(x - 72, y - 2, 3, 12, 12)}
      <path d="M${x - 70},${y + 14} q-26,6 -36,22 m36,-22 q-20,14 -24,30" stroke="#ff3b5c" stroke-width="3" fill="none"/>
      ${eyeGlow(x - 14, y - 24, 7)}
      ${heads === 1 && c.hood ? `<path d="M${x + 60},${y - 20} C${x + 140},${y - 80} ${x + 150},${y + 60} ${x + 70},${y + 60}Z" fill="${c.dark}" opacity=".9"/>` : ''}
      </g>`;
  }
  return `${shadow(200)}<g filter="url(#rim)">
    <path d="M256,330 C380,330 420,380 380,420 C330,460 160,470 120,440 C80,410 140,380 220,400" stroke="url(#mh)" stroke-width="${heads === 1 ? 70 : 90}" fill="none" stroke-linecap="round"/>
    <path d="M256,330 C380,330 420,380 380,420 C330,460 160,470 120,440" stroke="${c.light}" stroke-width="6" fill="none" stroke-dasharray="4 16" opacity=".6"/>
    ${hs}
  </g>`;
}

function scorpion(c, king) {
  const legs = [0, 1, 2, 3].map(i => `<path d="M${230 + i * 34},400 l${-20 - i * 4},40 l-14,34" stroke="${c.dark}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `${shadow(210)}<g filter="url(#rim)">
    ${legs}
    <path d="M330,380 C400,370 440,300 420,230 C410,190 370,170 340,190" stroke="url(#m)" stroke-width="40" fill="none" stroke-linecap="round"/>
    ${[0, 1, 2, 3].map(i => `<circle cx="${f(420 - i * 4 - (i > 2 ? 20 : 0))}" cy="${f(330 - i * 40)}" r="4" fill="${c.light}" opacity=".6"/>`).join('')}
    <path d="M340,190 C320,170 300,190 314,214 L330,206Z" fill="url(#bone)"/>
    <path d="M318,206 q-18,-30 6,-46" stroke="#ff3b4e" stroke-width="4" fill="none" filter="url(#glow)"/>
    <ellipse cx="270" cy="390" rx="120" ry="52" fill="url(#m)"/>
    ${[0, 1, 2].map(i => `<path d="M${220 + i * 45},346 q10,44 0,90" stroke="${c.dark}" stroke-width="4" fill="none"/>`).join('')}
    <path d="M170,380 C120,370 90,340 80,300" stroke="url(#m)" stroke-width="26" fill="none" stroke-linecap="round"/>
    <path d="M80,300 C40,290 30,240 60,226 C80,250 90,262 110,262 C110,240 100,220 86,214 C120,214 130,270 96,300Z" fill="url(#m)" stroke="${c.dark}" stroke-width="3"/>
    <path d="M190,410 C140,430 110,420 90,400" stroke="url(#m)" stroke-width="20" fill="none" stroke-linecap="round"/>
    <path d="M90,400 C50,404 40,370 58,354 C70,374 84,380 100,378 C96,362 88,350 80,346 C108,342 116,390 96,406Z" fill="url(#m)" stroke="${c.dark}" stroke-width="3"/>
    ${eyeGlow(170, 360, 6)}${eyeGlow(190, 352, 5)}
    ${king ? `<path d="M176,334 L170,290 L196,316 L214,282 L228,318 L254,292 L246,336Z" fill="url(#gold)" stroke="#5a3404" stroke-width="2"/><circle cx="212" cy="318" r="6" fill="#ff2a4d"/>` : ''}
  </g>`;
}

function dragon(c, big) {
  const s = big ? 1.12 : 0.95;
  return `${shadow(220)}<g filter="url(#rim)" transform="translate(256,300) scale(${s}) translate(-256,-300)">
    <path d="M300,250 C360,120 470,90 500,60 C480,140 470,180 430,230 C470,220 490,240 500,250 C430,260 380,280 330,300Z" fill="url(#mh)" opacity=".95"/>
    <path d="M330,120 L360,250 M400,90 L392,240 M450,80 L420,230" stroke="${c.dark}" stroke-width="5"/>
    <path d="M340,330 C400,330 460,360 470,420 C440,400 410,400 380,410" fill="url(#m)"/>
    <path d="M220,300 C260,260 340,260 370,300 C400,350 380,420 320,440 C260,450 210,420 200,380Z" fill="url(#m)"/>
    <path d="M240,420 L230,470 L270,470 L276,430Z M320,430 L320,470 L360,470 L350,420Z" fill="${c.dark}"/>
    <path d="M226,470 l-12,6 l12,0 M270,470 l12,6" stroke="url(#bone)" stroke-width="4"/>
    <path d="M250,310 C230,250 200,210 170,190" stroke="url(#mh)" stroke-width="56" fill="none" stroke-linecap="round"/>
    ${Array.from({ length: 6 }, (_, i) => `<path d="M${f(258 - i * 15)},${f(300 - i * 20)} l12,-16 l4,20Z" fill="${c.light}"/>`).join('')}
    <path d="M190,160 C150,150 110,160 70,180 L40,200 C40,214 60,220 80,216 L130,214 C140,236 180,240 210,220 C230,200 220,170 190,160Z" fill="url(#m)"/>
    <path d="M40,202 L120,206 L110,222 L80,218Z" fill="#200"/>
    ${teeth(50, 200, 5, 12, 12)}
    <path d="M186,160 C200,120 230,100 260,96 C240,120 226,140 214,170Z M164,158 C170,124 190,100 214,90 C200,116 190,136 186,160Z" fill="url(#bone)"/>
    ${big ? '<path d="M120,170 C120,140 140,120 160,116 C150,136 146,150 146,166Z" fill="url(#bone)"/>' : ''}
    ${eyeGlow(156, 178, 8)}
    <g fill="#ff7a1f" filter="url(#glow)" opacity=".9"><path d="M36,204 C0,196 -10,220 4,236 C10,220 24,214 40,214Z"/></g>
    ${big ? `<g fill="#ffcf5a" filter="url(#glow)"><path d="M20,210 C-40,200 -60,250 -20,270 C-20,240 0,224 30,222Z" opacity=".8"/></g>` : ''}
  </g>`;
}

function blob(c) {
  return `${shadow(200)}<g filter="url(#rim)">
    <path d="M110,470 C80,380 100,260 170,200 C220,160 300,150 350,190 C420,240 440,360 410,470Z" fill="url(#m)"/>
    <path d="M150,470 C150,420 120,400 100,380 M380,470 C390,420 420,400 440,390" stroke="${c.dark}" stroke-width="18" stroke-linecap="round" fill="none"/>
    ${Array.from({ length: 9 }, (_, i) => `<path d="M${130 + i * 30},${210 + (i % 3) * 30} q6,40 -4,70" stroke="${c.light}" stroke-width="7" stroke-linecap="round" opacity=".55" fill="none"/>`).join('')}
    ${eyeGlow(200, 280, 11)}${eyeGlow(270, 270, 9)}
    <path d="M170,350 C210,390 280,390 320,350 C280,370 210,370 170,350Z" fill="#100"/>${teeth(190, 356, 6, 18, 14)}
    <g fill="#9de05a" opacity=".7"><circle cx="330" cy="230" r="10"/><circle cx="350" cy="260" r="6"/><circle cx="140" cy="320" r="8"/></g>
  </g>`;
}

function flame(c, golem) {
  if (golem) {
    return humanoid({ ...c, bulk: 1.25, skin: '#3a2a26', cloth: 'url(#m)', arm: 'url(#mh)', hands: true,
      chest: `<g stroke="#ff8a1f" stroke-width="5" fill="none" filter="url(#glow)"><path d="M200,240 L230,290 L210,330 M300,230 L280,280 L310,340 M250,300 L256,370"/><path d="M120,280 L100,330 M392,280 L410,330"/></g>`,
      head: `<path d="M206,150 C200,100 312,100 306,150 L300,220 L212,220Z" fill="url(#m)"/>${eyeGlow(232, 170, 9)}${eyeGlow(282, 170, 9)}<path d="M226,200 L286,200" stroke="#ff8a1f" stroke-width="6" filter="url(#glow)"/>` });
  }
  return `${shadow(150)}<g filter="url(#glow)">
    <path d="M256,470 C140,470 120,380 160,300 C170,340 190,350 200,340 C180,280 200,200 260,140 C250,200 290,230 300,220 C310,190 300,160 290,140 C360,190 400,280 380,360 C370,420 330,470 256,470Z" fill="url(#m)"/>
    <path d="M256,460 C190,460 180,400 206,350 C220,380 236,380 240,360 C236,320 250,280 270,260 C280,300 320,320 330,370 C340,420 310,460 256,460Z" fill="#ffe27a"/>
    <path d="M216,330 L236,320 M276,320 L296,330" stroke="#3a0a00" stroke-width="6" stroke-linecap="round"/>
    <ellipse cx="226" cy="340" rx="10" ry="8" fill="#3a0a00"/><ellipse cx="286" cy="340" rx="10" ry="8" fill="#3a0a00"/>
    <path d="M226,390 Q256,420 288,390 Q256,404 226,390Z" fill="#3a0a00"/>
  </g>`;
}

function eye(c) {
  const tent = Array.from({ length: 7 }, (_, i) => { const x = 160 + i * 32; return `<path d="M${x},330 C${x - 20},380 ${x + 30},420 ${x + (i % 2 ? -20 : 20)},470" stroke="url(#mh)" stroke-width="${16 - Math.abs(i - 3) * 2}" fill="none" stroke-linecap="round"/>`; }).join('');
  return `${shadow(140)}<g filter="url(#rim)">${tent}
    <circle cx="256" cy="240" r="130" fill="url(#m)"/>
    <ellipse cx="256" cy="244" rx="104" ry="70" fill="#f4ecff"/>
    <circle cx="236" cy="244" r="52" fill="url(#eye)"/><circle cx="236" cy="244" r="38" fill="${c.eye}"/>
    <ellipse cx="236" cy="244" rx="10" ry="34" fill="#000"/><circle cx="220" cy="226" r="9" fill="#fff"/>
    <path d="M152,244 Q256,140 360,244" stroke="${c.dark}" stroke-width="16" fill="none"/>
    <path d="M152,244 Q256,330 360,244" stroke="${c.dark}" stroke-width="10" fill="none"/>
    ${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${-80 + i * 16} 256 240)" d="M256,110 l-6,-24 l12,0Z" fill="${c.light}"/>`).join('')}
  </g>`;
}

function angel(c) {
  return `${shadow(200)}<g filter="url(#rim)">
    ${[-1, 1].map(s => `<path d="M256,240 C${256 + s * 120},120 ${256 + s * 220},110 ${256 + s * 250},60 C${256 + s * 240},180 ${256 + s * 210},260 ${256 + s * 140},330 C${256 + s * 170},280 ${256 + s * 160},300 ${256 + s * 120},340Z" fill="url(#mh)"/>
      ${[0, 1, 2, 3].map(i => `<path d="M${256 + s * (110 + i * 30)},${150 + i * 20} l${s * 30},${110 - i * 10}" stroke="${c.light}" stroke-width="3" opacity=".5"/>`).join('')}`).join('')}
    <path d="M206,250 C200,210 312,210 306,250 L330,470 L182,470Z" fill="#160c22"/>
    <path d="M226,250 L256,330 L286,250" fill="none" stroke="url(#gold)" stroke-width="5"/>
    <path d="M216,180 C210,130 300,130 296,180 C300,220 270,240 256,240 C240,240 212,220 216,180Z" fill="#d9cbe6"/>
    <path d="M212,170 C220,120 296,120 300,170 C280,150 230,150 212,170Z" fill="#1a1022"/>
    ${eyeGlow(240, 186, 6)}${eyeGlow(274, 186, 6)}
    <ellipse cx="256" cy="110" rx="50" ry="12" fill="none" stroke="#8a2a3a" stroke-width="6" stroke-dasharray="14 8" transform="rotate(-10 256 110)"/>
    <path d="M330,300 L380,470" stroke="url(#steel)" stroke-width="10"/><path d="M318,300 L344,296" stroke="url(#gold)" stroke-width="8"/>
  </g>`;
}

function knight(c, lord) {
  const head = lord
    ? `<path d="M196,170 C190,90 322,90 316,170 C316,210 290,240 256,240 C222,240 196,210 196,170Z" fill="url(#bone)"/>
       <ellipse cx="232" cy="176" rx="18" ry="20" fill="#0a0410"/><ellipse cx="282" cy="176" rx="18" ry="20" fill="#0a0410"/>
       ${eyeGlow(232, 178, 7)}${eyeGlow(282, 178, 7)}<path d="M248,206 L256,190 L264,206Z" fill="#0a0410"/>
       <path d="M222,222 L290,222" stroke="#0a0410" stroke-width="3"/>${teeth(226, 214, 7, 9, 9)}
       <path d="M190,120 L200,60 L226,100 L256,40 L286,100 L312,60 L322,120Z" fill="url(#gold)" stroke="#4a2a04" stroke-width="3"/>
       <circle cx="256" cy="96" r="9" fill="#a54bff" filter="url(#glow)"/>
       <path d="M170,190 C170,90 342,90 342,190 L330,250 L182,250Z" fill="none" stroke="#2a1440" stroke-width="18" opacity=".9"/>`
    : `<path d="M200,190 C196,110 316,110 312,190 L306,240 L206,240Z" fill="url(#steel)" stroke="#111" stroke-width="3"/>
       <path d="M206,176 L306,176" stroke="#05030a" stroke-width="16"/>
       <path d="M212,176 L300,176" stroke="${c.eye}" stroke-width="5" filter="url(#glow)"/>
       <path d="M256,110 L256,240" stroke="#2b313b" stroke-width="4"/>
       <path d="M256,112 C270,70 300,60 330,70 C300,80 290,100 280,120Z" fill="${c.eye}" opacity=".9"/>`;
  return humanoid({ ...c, bulk: lord ? 1.15 : 1.05, skin: lord ? '#d9cbe6' : '#2b313b', cloth: lord ? '#1a0e2a' : 'url(#steel)', arm: lord ? '#1a0e2a' : 'url(#steel)',
    back: `<path d="M170,220 C120,320 110,420 120,470 L392,470 C402,420 392,320 342,220Z" fill="${lord ? '#2a1440' : '#20122e'}"/>`,
    chest: lord ? `<g fill="#a54bff" opacity=".7" filter="url(#glow)"><circle cx="256" cy="300" r="14"/></g>` : `<path d="M216,250 L296,250 L280,320 L232,320Z" fill="#20122e" stroke="${c.eye}" stroke-width="2"/>`,
    head,
    weapon: `<path d="M110,390 L70,170" stroke="url(#steel)" stroke-width="16" stroke-linecap="round"/><path d="M90,392 L136,384" stroke="url(#gold)" stroke-width="10" stroke-linecap="round"/>
             <path d="M76,190 L70,170" stroke="${c.eye}" stroke-width="6" filter="url(#glow)"/>` });
}

// ---------- maxluqlar ro'yxati ----------
const M = {
  "Bo'ri": () => wolf({ main: '#4a4f5c', dark: '#1d2028', light: '#8a93a3', eye: '#ffcc33' }),
  "Qor bo'risi": () => wolf({ main: '#c9d6e6', dark: '#6f8299', light: '#ffffff', eye: '#5fd4ff' }),
  'Goblin': () => humanoid({ main: '#5e8f3a', dark: '#2a3f1a', light: '#9bd35e', eye: '#ffd23b', skin: '#6aa040', cloth: '#5a3a1e', arm: 'url(#m)', bulk: 0.85,
    head: `<path d="M180,190 L110,150 L190,220Z M332,190 L402,150 L322,220Z" fill="url(#m)"/>
      <ellipse cx="256" cy="200" rx="80" ry="72" fill="url(#m)"/>${eyeGlow(226, 192, 10)}${eyeGlow(286, 192, 10)}
      <path d="M200,166 L240,180 M312,166 L272,180" stroke="#1a2a10" stroke-width="7" stroke-linecap="round"/>
      <path d="M210,236 Q256,270 302,236 Q256,250 210,236Z" fill="#1a0a06"/>${teeth(222, 238, 6, 12, 11)}
      <path d="M248,208 L240,230 L262,226Z" fill="#3f6a24"/>`,
    weapon: `<path d="M126,376 L80,300" stroke="url(#steel)" stroke-width="10" stroke-linecap="round"/><path d="M118,378 L138,366" stroke="#5a3a1e" stroke-width="10"/>` }),
  "Zaharli o'rgimchak": () => {
    const legs = [0, 1, 2, 3].map(i => [-1, 1].map(s => `<path d="M256,330 L${256 + s * (90 + i * 30)},${230 + i * 30} L${256 + s * (130 + i * 34)},${470 - i * 4}" stroke="url(#mh)" stroke-width="12" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`).join('')).join('');
    return `${shadow(220)}<g filter="url(#rim)">${legs}
      <ellipse cx="300" cy="300" rx="110" ry="90" fill="url(#m)"/>
      <path d="M260,240 C300,260 340,260 370,230 M270,300 C310,320 350,320 390,290" stroke="#ff3b5c" stroke-width="8" fill="none" opacity=".8"/>
      <ellipse cx="200" cy="340" rx="64" ry="54" fill="url(#m)"/>
      ${[[176, 320, 7], [200, 312, 8], [224, 322, 6], [186, 342, 5], [214, 344, 5]].map(([x, y, rr]) => eyeGlow(x, y, rr)).join('')}
      <path d="M170,376 q-10,30 6,40 M210,380 q4,30 -10,40" stroke="url(#bone)" stroke-width="8" fill="none" stroke-linecap="round"/></g>`;
  },
  "O'rmon jodugari": () => humanoid({ main: '#2a5a2a', dark: '#0e200e', light: '#5aa05a', eye: '#9dff5a', skin: '#7fae6a', cloth: '#1a2a1a', arm: '#1a2a1a', bulk: 0.95,
    head: `<path d="M176,190 L256,20 L336,190 Q256,170 176,190Z" fill="#14200f"/><ellipse cx="256" cy="192" rx="110" ry="18" fill="#14200f"/>
      <path d="M226,110 L286,110 L292,130 L220,130Z" fill="url(#gold)"/>
      <path d="M206,196 C206,250 236,276 256,276 C276,276 306,250 306,196Z" fill="#7fae6a"/>
      ${eyeGlow(234, 222, 7)}${eyeGlow(278, 222, 7)}<path d="M256,224 L236,256 L256,252Z" fill="#5a8a46"/>
      <path d="M236,262 Q256,272 276,262" stroke="#1a2a10" stroke-width="3" fill="none"/>
      <path d="M200,200 C180,260 190,300 170,330 M312,200 C330,260 322,300 342,330" stroke="#c9c9c9" stroke-width="10" fill="none" opacity=".8"/>`,
    weapon: `<path d="M120,390 L90,120" stroke="url(#mh)" stroke-width="10" stroke-linecap="round"/><circle cx="88" cy="110" r="22" fill="#9dff5a" filter="url(#glow)" opacity=".9"/>` }),
  'Muz troll': () => humanoid({ main: '#6f8fa8', dark: '#2a3a4c', light: '#bfe0f5', eye: '#5fd4ff', skin: '#7f9fb8', bulk: 1.2,
    head: `<ellipse cx="256" cy="190" rx="70" ry="62" fill="url(#m)"/>${eyeGlow(232, 182, 8)}${eyeGlow(280, 182, 8)}
      <path d="M212,160 L246,172 M300,160 L266,172" stroke="#1a2a3a" stroke-width="8" stroke-linecap="round"/>
      <path d="M220,226 Q256,240 292,226" stroke="#1a2a3a" stroke-width="6" fill="none"/>
      <path d="M226,226 L218,196 L236,224Z M286,226 L294,196 L276,224Z" fill="url(#bone)"/>
      <g fill="#e6fbff"><path d="M200,140 l-6,-30 l18,26Z M312,140 l6,-30 l-18,26Z M256,128 l0,-30 l10,28Z"/></g>`,
    weapon: `<path d="M120,380 L70,200" stroke="url(#mh)" stroke-width="26" stroke-linecap="round"/><circle cx="66" cy="190" r="34" fill="url(#m)"/>` }),
  'Yeti': () => humanoid({ main: '#e6eef5', dark: '#8fa3b8', light: '#ffffff', eye: '#5fd4ff', skin: '#5a6b80', bulk: 1.25,
    chest: Array.from({ length: 10 }, (_, i) => `<path d="M${180 + i * 16},${250 + (i % 3) * 20} l8,30 l8,-30" fill="#ffffff" opacity=".8"/>`).join(''),
    head: `<ellipse cx="256" cy="190" rx="78" ry="70" fill="url(#m)"/><ellipse cx="256" cy="206" rx="48" ry="40" fill="#5a6b80"/>
      ${eyeGlow(238, 196, 7)}${eyeGlow(274, 196, 7)}<path d="M232,226 Q256,246 280,226 Q256,236 232,226Z" fill="#1a0a10"/>${teeth(238, 228, 4, 10, 8)}
      <path d="M190,150 C170,110 190,90 206,100 C200,120 204,140 214,150Z M322,150 C342,110 322,90 306,100 C312,120 308,140 298,150Z" fill="url(#bone)"/>` }),
  'Muz giganti': () => humanoid({ main: '#5fa8d8', dark: '#173a5a', light: '#e6fbff', eye: '#bff3ff', skin: '#8ac6ea', bulk: 1.35, cloth: 'url(#m)',
    chest: `<path d="M190,240 L322,240 L300,330 L212,330Z" fill="#e6fbff" opacity=".5"/><g fill="#e6fbff" filter="url(#glow)"><path d="M140,230 l-20,-50 l36,40Z M372,230 l20,-50 l-36,40Z"/></g>`,
    head: `<path d="M200,200 C196,120 316,120 312,200 L300,240 L212,240Z" fill="url(#m)"/>${eyeGlow(234, 190, 9)}${eyeGlow(278, 190, 9)}
      <path d="M210,220 C220,300 292,300 302,220 C280,240 232,240 210,220Z" fill="#e6fbff"/>
      <path d="M200,140 L214,80 L236,130 L256,60 L276,130 L298,80 L312,140Z" fill="#bff3ff" stroke="#5fa8d8" stroke-width="3" filter="url(#glow)"/>` }),
  'Qum iloni': () => serpent({ main: '#c9a24a', dark: '#5e4416', light: '#ffe2a0', eye: '#ff6a1f', hood: true }),
  'Gidra boshi': () => serpent({ main: '#3f8a4a', dark: '#163a1a', light: '#a6e0a0', eye: '#ffde3b' }),
  'Uch boshli gidra': () => serpent({ main: '#2f7a5a', dark: '#0e2e22', light: '#8fe0b8', eye: '#ff3b4e' }, 3),
  'Mumiyo': () => humanoid({ main: '#d9c9a0', dark: '#7a6a44', light: '#fff4d6', eye: '#5fff9a', skin: '#d9c9a0', cloth: 'url(#m)', bulk: 0.95,
    chest: Array.from({ length: 8 }, (_, i) => `<path d="M${170 + (i % 2) * 10},${236 + i * 18} L${342 - (i % 2) * 10},${248 + i * 18}" stroke="#8a7a54" stroke-width="3"/>`).join(''),
    head: `<ellipse cx="256" cy="190" rx="62" ry="66" fill="url(#m)"/>${Array.from({ length: 7 }, (_, i) => `<path d="M194,${140 + i * 16} L318,${150 + i * 14}" stroke="#8a7a54" stroke-width="3"/>`).join('')}
      <rect x="216" y="176" width="80" height="22" fill="#1a1206"/>${eyeGlow(238, 187, 6)}${eyeGlow(276, 187, 6)}
      <path d="M318,220 C340,260 330,300 350,330" stroke="url(#m)" stroke-width="10" fill="none"/>` }),
  'Chayon': () => scorpion({ main: '#3a2a3a', dark: '#140a14', light: '#8a6a8a', eye: '#ff3b4e' }),
  'Chayon qiroli': () => scorpion({ main: '#6a3a1a', dark: '#2a1206', light: '#d08a4a', eye: '#ffde3b' }, true),
  'Botqoq maxluqi': () => blob({ main: '#4a6a2a', dark: '#1a2a0e', light: '#8ab04a', eye: '#e0ff5a' }),
  'Zombi': () => humanoid({ main: '#5a7a4a', dark: '#22301a', light: '#8aa87a', eye: '#d0ff3a', skin: '#7a9a6a', cloth: '#3a3048', arm: 'url(#m)', bulk: 0.95,
    chest: `<path d="M200,260 L230,300 L210,340 M300,250 L280,320" stroke="#1a1020" stroke-width="5" fill="none"/>`,
    head: `<path d="M196,200 C190,130 320,130 316,200 C316,250 280,268 256,268 C230,268 196,250 196,200Z" fill="url(#m)"/>
      ${eyeGlow(232, 196, 9)}<circle cx="282" cy="196" r="12" fill="#1a1020"/><circle cx="282" cy="196" r="4" fill="#d0ff3a"/>
      <path d="M226,236 L290,240" stroke="#1a1020" stroke-width="6"/>${teeth(232, 236, 5, 11, 9)}
      <path d="M200,170 l20,10 l-6,20" stroke="#3a1010" stroke-width="4" fill="none"/>` }),
  'Olov elementali': () => flame({ main: '#ff6a1f', dark: '#8a1a00', light: '#ffd23b', eye: '#ffe27a' }),
  'Lava golem': () => flame({ main: '#3a2a26', dark: '#120a08', light: '#6a4a40', eye: '#ff8a1f' }, true),
  'Yosh ajdar': () => dragon({ main: '#c22a2a', dark: '#4a0a0e', light: '#ff8a5a', eye: '#ffde3b' }, false),
  'Qadimiy ajdar': () => dragon({ main: '#2a1a3a', dark: '#0a0410', light: '#8a5ac2', eye: '#ff3b1f' }, true),
  'Soya ritsari': () => knight({ main: '#3a3350', dark: '#0e0a18', light: '#8a7ac2', eye: '#a54bff' }),
  "Bo'shliq ko'zi": () => eye({ main: '#2a1a4a', dark: '#0a0418', light: '#7a5ac2', eye: '#d64bff' }),
  'Yiqilgan farishta': () => angel({ main: '#2a1a2a', dark: '#0a040a', light: '#6a4a6a', eye: '#ff3b4e' }),
  'Soyalar Hukmdori': () => knight({ main: '#2a1440', dark: '#0a0410', light: '#7a4ac2', eye: '#a54bff' }, true),
};

const PAL = {}; // har bir maxluq uchun DEFS ranglari
function colorsOf(name) {
  const src = M[name].toString();
  const m = src.match(/main: '([^']+)', dark: '([^']+)', light: '([^']+)', eye: '([^']+)'/);
  return m ? { main: m[1], dark: m[2], light: m[3], eye: m[4] } : { main: '#555', dark: '#222', light: '#999', eye: '#f33' };
}

function render(name, r) {
  if (!M[name]) throw new Error('Maxluq rasmi yo\'q: ' + name);
  const c = colorsOf(name);
  const boss = r >= 3;
  const body = M[name]();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">${DEFS(c.main, c.dark, c.light, c.eye)}
    ${boss ? '<ellipse cx="256" cy="300" rx="250" ry="220" fill="url(#bossAura)"/>' : ''}${body}</svg>`;
}

function list(D) {
  const out = [];
  for (const id in D.LOCATIONS) {
    const l = D.LOCATIONS[id];
    for (const m of l[4]) out.push([m, 0]);
    out.push([l[5], 3]);
  }
  return out;
}

module.exports = { render, list };
