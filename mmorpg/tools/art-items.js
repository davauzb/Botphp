// ⚔️ Qurol-aslaha illyustratsiyalari (25 ta, har biri 6 kamyoblikda)
'use strict';
const { f, gem, aura, rng } = require('./art-lib');

const EXTRA = `
  <linearGradient id="iceL" x1="0" x2="1"><stop offset="0" stop-color="#f2fdff"/><stop offset="1" stop-color="#9fe3ff"/></linearGradient>
  <linearGradient id="iceR" x1="0" x2="1"><stop offset="0" stop-color="#4fb6e8"/><stop offset="1" stop-color="#1b5d8f"/></linearGradient>
  <linearGradient id="boneL" x1="0" x2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#e8d6b4"/></linearGradient>
  <linearGradient id="boneR" x1="0" x2="1"><stop offset="0" stop-color="#bfa47a"/><stop offset="1" stop-color="#6d5634"/></linearGradient>
  <linearGradient id="obsL" x1="0" x2="1"><stop offset="0" stop-color="#6b6584"/><stop offset="1" stop-color="#2a2538"/></linearGradient>
  <linearGradient id="obsR" x1="0" x2="1"><stop offset="0" stop-color="#1c1828"/><stop offset="1" stop-color="#07060b"/></linearGradient>
  <linearGradient id="copper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2a8"/><stop offset=".5" stop-color="#c26a35"/><stop offset="1" stop-color="#5e2a10"/></linearGradient>
  <linearGradient id="ghost" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9fbff" stop-opacity=".95"/><stop offset="1" stop-color="#7fd6ff" stop-opacity=".15"/></linearGradient>
  <linearGradient id="axeG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dfe5ec"/><stop offset=".45" stop-color="#8c96a4"/><stop offset="1" stop-color="#363d48"/></linearGradient>
  <radialGradient id="ruby" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#ff2a4d"/><stop offset="1" stop-color="#2a0008"/></radialGradient>
  <radialGradient id="voidOrb" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#05010c"/><stop offset=".8" stop-color="#5a1fa8"/><stop offset="1" stop-color="#33f7e6" stop-opacity=".2"/></radialGradient>
  <radialGradient id="iris" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000"/><stop offset=".25" stop-color="#110000"/><stop offset=".45" stop-color="#ff3b1f"/><stop offset=".8" stop-color="#ffd23b"/><stop offset="1" stop-color="#7a1300"/></radialGradient>
  <pattern id="chain" width="14" height="12" patternUnits="userSpaceOnUse"><circle cx="7" cy="6" r="5" fill="none" stroke="#c7ced8" stroke-width="2.2"/><circle cx="0" cy="0" r="5" fill="none" stroke="#7d8593" stroke-width="2.2"/><circle cx="14" cy="0" r="5" fill="none" stroke="#7d8593" stroke-width="2.2"/><circle cx="0" cy="12" r="5" fill="none" stroke="#7d8593" stroke-width="2.2"/><circle cx="14" cy="12" r="5" fill="none" stroke="#7d8593" stroke-width="2.2"/></pattern>
  <pattern id="scales" width="26" height="20" patternUnits="userSpaceOnUse"><rect width="26" height="20" fill="#3a0a10"/><path d="M0,0 Q13,22 26,0" fill="#b3202f" stroke="#ff7a5a" stroke-width="1.2"/><path d="M-13,10 Q0,32 13,10 M13,10 Q26,32 39,10" fill="#8a1422" stroke="#ff7a5a" stroke-width="1.2"/></pattern>`;

// Kamyoblik bezaklari: runalar (r>=2), olov tillari (r>=4), bo'shliq yoriqlari (r=5)
function runeLine(P, r, x1, y1, x2, y2, n = 5) {
  if (r < 2) return '';
  let s = '';
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
    const g = ['M-3,-5 L3,-5 L0,5Z', 'M-3,-5 L-3,5 M-3,0 L3,-5 M-3,0 L3,5', 'M0,-5 L4,0 L0,5 L-4,0Z', 'M-4,-5 L4,5 M4,-5 L-4,5'][i % 4];
    s += `<path transform="translate(${f(x)},${f(y)})" d="${g}"/>`;
  }
  return `<g stroke="${P.rune}" fill="none" stroke-width="1.6" filter="url(#glow)">${s}</g>`;
}
function voidCracks(r, seed, cx, cy, spread) {
  if (r < 5) return '';
  const R = rng(seed + 'cr');
  let s = '';
  for (let i = 0; i < 6; i++) {
    let x = cx + (R() - 0.5) * spread, y = cy + (R() - 0.5) * spread, d = `M${f(x)},${f(y)}`;
    for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; d += ` L${f(x)},${f(y)}`; }
    s += `<path d="${d}"/>`;
  }
  return `<g stroke="#33f7e6" stroke-width="1.8" fill="none" filter="url(#glow)" opacity=".9">${s}</g>`;
}
function flames(P, r, seed, cx, cy, w, h) {
  if (r < 4) return '';
  const R = rng(seed + 'fl');
  let s = '';
  for (let i = 0; i < 7; i++) {
    const x = cx + (R() - 0.5) * w, y = cy + (R() - 0.5) * h, hh = 26 + R() * 30;
    s += `<path d="M${f(x)},${f(y)} q-10,-${f(hh * 0.5)} 2,-${f(hh)} q2,${f(hh * 0.45)} 10,${f(hh * 0.55)} q-2,${f(hh * 0.3)} -12,${f(hh * 0.45)}Z"/>`;
  }
  const c = r === 5 ? '#33f7e6' : '#ff5a2a';
  return `<g fill="${c}" opacity=".75" filter="url(#glow)">${s}</g>`;
}

// ---------- qilich ----------
function sword(P, r, o) {
  const L = o.len, w = o.width, tip = o.tip;
  const L1 = o.matL || 'url(#steelL)', R1 = o.matR || 'url(#steelR)';
  const curve = o.curve || 0;
  const left = `M0,${-L} Q${-w / 2 - curve},${-L + tip * 0.6} ${-w / 2},${-L + tip} L${-w / 2},0 L0,0Z`;
  const right = `M0,${-L} Q${w / 2 + curve * 0.4},${-L + tip * 0.6} ${w / 2},${-L + tip} L${w / 2},0 L0,0Z`;
  let rust = '';
  if (o.rust && r <= 2) {
    const R = rng('rust');
    for (let i = 0; i < (r === 0 ? 9 : r === 1 ? 5 : 2); i++)
      rust += `<ellipse cx="${f((R() - 0.5) * w * 0.8)}" cy="${f(-30 - R() * (L - tip - 40))}" rx="${f(3 + R() * 7)}" ry="${f(2 + R() * 5)}"/>`;
    rust = `<g fill="#8a4a1e" opacity=".75">${rust}</g>`;
  }
  return `<g filter="url(#drop)">
    <path d="${left}" fill="${L1}"/><path d="${right}" fill="${R1}"/>
    <path d="${left} ${right}" fill="none" stroke="#0b0a10" stroke-opacity=".55" stroke-width="2"/>
    <path d="M0,${-L + tip + 6} L0,-16" stroke="#000" stroke-opacity=".28" stroke-width="5" stroke-linecap="round"/>
    <path d="M-2,${-L + tip + 8} L-2,-18" stroke="#fff" stroke-opacity=".55" stroke-width="1.4"/>
    ${rust}
    ${runeLine(P, r, 0, -L + tip + 20, 0, -30, 5)}
    ${o.guard || `<path d="M-74,6 Q-46,-16 0,-10 Q46,-16 74,6 Q46,14 0,14 Q-46,14 -74,6Z" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>`}
    ${gem(0, 2, 10)}
    <rect x="-9" y="14" width="18" height="${o.grip || 82}" rx="4" fill="url(#leather)"/>
    ${Array.from({ length: 6 }, (_, i) => `<path d="M-9,${f(20 + i * 13)} L9,${f(28 + i * 13)}" stroke="#2a170a" stroke-width="3"/>`).join('')}
    <circle cx="0" cy="${(o.grip || 82) + 26}" r="15" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
    ${gem(0, (o.grip || 82) + 26, 6)}
  </g>`;
}

const ITEM_ART = {
  rusty_sword: (P, r) => `<g transform="translate(262,262) rotate(42)">${sword(P, r, { len: 250, width: 46, tip: 44, rust: true })}</g>`,

  hunter_bow: (P, r) => `<g transform="translate(256,256) rotate(-18)" filter="url(#drop)">
    <path d="M-30,-190 Q120,0 -30,190" fill="none" stroke="url(#wood)" stroke-width="20" stroke-linecap="round"/>
    <path d="M-30,-190 Q120,0 -30,190" fill="none" stroke="#fff" stroke-opacity=".2" stroke-width="4" transform="translate(-4,0)"/>
    <path d="M-26,-60 Q14,0 -26,60" fill="none" stroke="url(#trim)" stroke-width="24"/>
    <path d="M-37,-195 L-46,-218 L-26,-198Z M-37,195 L-46,218 L-26,198Z" fill="url(#trim)"/>
    <path d="M-36,-192 L-96,0 L-36,192" fill="none" stroke="#efe6d0" stroke-width="2.5"/>
    <line x1="-104" y1="0" x2="118" y2="0" stroke="#8a5a33" stroke-width="7"/><line x1="-104" y1="-2" x2="118" y2="-2" stroke="#c99a66" stroke-width="2"/>
    <path d="M150,0 L114,-13 L120,0 L114,13Z" fill="url(#steelL)" stroke="#000" stroke-opacity=".45" stroke-width="1.5"/>
    <path d="M-100,0 L-128,-16 L-116,0 L-128,16Z M-84,0 L-110,-16 L-98,0 L-110,16Z" fill="${r >= 2 ? P.glow : '#d84a3a'}"/>
    ${runeLine(P, r, 40, -110, 40, 110, 6)}
  </g>`,

  frost_blade: (P, r) => `<g transform="translate(258,262) rotate(38)">
    ${sword(P, r, { len: 260, width: 52, tip: 70, matL: 'url(#iceL)', matR: 'url(#iceR)' })}
    <g fill="#dff8ff" opacity=".9" filter="url(#glow)"><path d="M-30,-120 l-14,-6 l12,-6Z M30,-170 l16,-4 l-12,-8Z M-28,-210 l-12,-10 l14,0Z M28,-80 l16,2 l-12,-10Z"/></g>
  </g>`,

  storm_spear: (P, r) => `<g transform="translate(256,256) rotate(40)" filter="url(#drop)">
    <rect x="-7" y="-150" width="14" height="380" rx="6" fill="url(#wood)"/>
    ${[0, 1, 2].map(i => `<rect x="-9" y="${-60 + i * 110}" width="18" height="14" rx="3" fill="url(#trim)"/>`).join('')}
    <path d="M0,-260 Q-34,-200 -22,-150 L22,-150 Q34,-200 0,-260Z" fill="url(#steelL)"/>
    <path d="M0,-260 Q34,-200 22,-150 L0,-150Z" fill="url(#steelR)"/>
    <path d="M-34,-150 L34,-150 L20,-136 L-20,-136Z" fill="url(#trim)"/>
    ${gem(0, -143, 6)}
    <g stroke="#e9ff8a" stroke-width="3.5" fill="none" filter="url(#glow)" stroke-linejoin="round">
      <path d="M-40,-240 L-62,-200 L-44,-196 L-70,-150"/><path d="M40,-200 L64,-170 L46,-160 L74,-118"/>${r >= 3 ? '<path d="M-30,-110 L-56,-80 L-36,-74 L-62,-30"/>' : ''}
    </g>
    ${runeLine(P, r, 0, -20, 0, 200, 5)}
  </g>`,

  blood_axe: (P, r) => `<g transform="translate(236,270) rotate(24) scale(1.08)" filter="url(#drop)">
    <rect x="-10" y="-200" width="20" height="410" rx="8" fill="url(#wood)"/>
    ${Array.from({ length: 6 }, (_, i) => `<path d="M-10,${100 + i * 15} L10,${108 + i * 15}" stroke="#2a170a" stroke-width="3.5"/>`).join('')}
    <path d="M10,-178 C64,-196 132,-186 168,-140 C150,-96 150,-36 172,6 C122,-2 66,-22 10,-44Z" fill="url(#axeG)" stroke="#0b0a10" stroke-opacity=".7" stroke-width="2.5"/>
    <path d="M168,-140 C150,-96 150,-36 172,6" fill="none" stroke="#f4f8fc" stroke-width="7" stroke-linecap="round"/>
    <path d="M156,-132 C140,-94 140,-40 158,-6" fill="none" stroke="#000" stroke-opacity=".25" stroke-width="5"/>
    <path d="M-10,-160 C-54,-158 -78,-130 -84,-104 C-62,-96 -40,-80 -10,-70Z" fill="url(#axeG)" stroke="#0b0a10" stroke-opacity=".7" stroke-width="2.5"/>
    <rect x="-18" y="-186" width="36" height="150" rx="7" fill="url(#trim)" stroke="#000" stroke-opacity=".45" stroke-width="2"/>
    ${gem(0, -110, 10)}
    <g fill="#b10d2a"><path d="M150,-20 q8,26 0,46 q-10,-16 0,-46Z"/><path d="M128,-6 q6,18 0,30 q-8,-10 0,-30Z"/><path d="M162,-110 c10,4 12,14 6,22 c-8,-6 -10,-14 -6,-22Z" opacity=".85"/></g>
    ${runeLine(P, r, 60, -150, 60, -50, 4)}
  </g>`,

  shadow_scythe: (P, r) => `<g transform="translate(270,262) rotate(-14)" filter="url(#drop)">
    <path d="M-10,-220 Q-20,0 10,230" stroke="url(#dark)" stroke-width="16" fill="none" stroke-linecap="round"/>
    <path d="M-12,-210 Q-160,-250 -220,-110 Q-150,-190 -14,-170Z" fill="url(#obsL)"/>
    <path d="M-14,-170 Q-150,-190 -220,-110 Q-120,-160 -14,-150Z" fill="url(#obsR)"/>
    <path d="M-12,-210 Q-160,-250 -220,-110" fill="none" stroke="${P.glow}" stroke-width="2.5" filter="url(#glow)"/>
    <path d="M-30,-232 L30,-232 L22,-196 L-22,-196Z" fill="url(#trim)"/>${gem(0, -214, 8)}
    <g fill="${P.glow}" opacity=".18" filter="url(#blur)"><ellipse cx="-110" cy="-170" rx="90" ry="40"/></g>
    ${runeLine(P, r, -2, -150, 8, 150, 6)}
  </g>`,

  dragon_fang: (P, r) => `<g transform="translate(258,262) rotate(38)">
    ${sword(P, r, { len: 280, width: 64, tip: 120, curve: 26, matL: 'url(#boneL)', matR: 'url(#boneR)', grip: 90,
      guard: `<path d="M-90,10 Q-70,-30 -40,-18 Q-20,-34 0,-14 Q20,-34 40,-18 Q70,-30 90,10 Q40,20 0,16 Q-40,20 -90,10Z" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
      <path d="M-88,10 l-14,-18 l20,6Z M88,10 l14,-18 l-20,6Z" fill="url(#trim)"/>` })}
    <g fill="#ff6a1f" filter="url(#glow)" opacity=".9"><circle cx="-26" cy="-200" r="3"/><circle cx="20" cy="-140" r="2.5"/><circle cx="-14" cy="-90" r="2"/><circle cx="30" cy="-240" r="2"/></g>
    <path d="M-20,-60 L-24,-200" stroke="#ff4d1f" stroke-width="2" opacity=".55" filter="url(#glow)"/>
  </g>`,

  void_staff: (P, r) => `<g transform="translate(256,262) rotate(22)" filter="url(#drop)">
    <path d="M0,-130 C-14,-60 14,0 -6,60 C-20,120 8,170 0,230" stroke="url(#wood)" stroke-width="18" fill="none" stroke-linecap="round"/>
    <path d="M-6,-120 C-60,-150 -60,-220 -20,-250 M6,-120 C60,-150 60,-220 20,-250 M0,-126 L0,-150" stroke="url(#trim)" stroke-width="9" fill="none" stroke-linecap="round"/>
    <circle cx="0" cy="-200" r="46" fill="url(#voidOrb)"/>
    <ellipse cx="0" cy="-200" rx="66" ry="16" fill="none" stroke="#33f7e6" stroke-width="3" opacity=".8" filter="url(#glow)" transform="rotate(-18 0 -200)"/>
    <ellipse cx="0" cy="-200" rx="56" ry="12" fill="none" stroke="#d64bff" stroke-width="2" opacity=".7" transform="rotate(-18 0 -200)"/>
    <circle cx="0" cy="-200" r="18" fill="#000"/>
    ${runeLine(P, r, -4, -70, 4, 160, 6)}
  </g>`,

  // ---------- zirhlar ----------
  leather_vest: (P, r) => torso(P, r, 'url(#leather)', `
      <path d="M-104,-40 L104,30 M-104,30 L104,-40" stroke="url(#trimH)" stroke-width="14" opacity=".9"/>
      ${gem(0, -5, 10)}
      <path d="M-86,-110 Q0,-80 86,-110" stroke="#2a170a" stroke-width="3" fill="none" stroke-dasharray="6 5"/>
      <path d="M-88,118 Q0,138 88,118" stroke="#f0c48a" stroke-width="2" fill="none" stroke-dasharray="6 5" opacity=".7"/>`),

  chain_mail: (P, r) => torso(P, r, 'url(#chain)', `
      <path d="M-110,-128 Q-60,-150 -40,-150 Q0,-118 40,-150 Q60,-150 110,-128" stroke="url(#trim)" stroke-width="12" fill="none"/>
      <rect x="-96" y="96" width="192" height="18" rx="6" fill="url(#trim)"/>${gem(0, 105, 8)}`, '#5d6472'),

  frost_plate: (P, r) => torso(P, r, 'url(#iceR)', `
      <path d="M-80,-120 Q0,-90 80,-120 L72,60 Q0,90 -72,60Z" fill="url(#iceL)" opacity=".9"/>
      <path d="M0,-100 L0,70" stroke="#1b5d8f" stroke-width="4"/>
      <ellipse cx="-118" cy="-118" rx="44" ry="30" fill="url(#iceL)" stroke="#1b5d8f" stroke-width="3"/>
      <ellipse cx="118" cy="-118" rx="44" ry="30" fill="url(#iceL)" stroke="#1b5d8f" stroke-width="3"/>
      <g fill="#e6fbff" filter="url(#glow)"><path d="M-140,-140 l-10,-30 l18,24Z M140,-140 l10,-30 l-18,24Z M-118,-146 l0,-34 l10,30Z M118,-146 l0,-34 l-10,30Z"/></g>
      ${gem(0, -40, 12)}`),

  shadow_cloak: (P, r) => `<g transform="translate(256,270)" filter="url(#drop)">
    <path d="M-60,-170 Q0,-230 60,-170 Q110,-60 150,170 Q60,140 0,180 Q-60,140 -150,170 Q-110,-60 -60,-170Z" fill="url(#dark)"/>
    <path d="M-60,-170 Q0,-230 60,-170 Q70,-110 0,-90 Q-70,-110 -60,-170Z" fill="#06040a"/>
    <path d="M-60,-170 Q0,-230 60,-170" fill="none" stroke="url(#trim)" stroke-width="6"/>
    <g fill="${P.glow}" filter="url(#glow)"><ellipse cx="-18" cy="-140" rx="8" ry="4"/><ellipse cx="18" cy="-140" rx="8" ry="4"/></g>
    <path d="M-40,-80 L0,-40 L40,-80" fill="none" stroke="url(#trim)" stroke-width="7"/>${gem(0, -44, 10)}
    <path d="M-150,170 Q-120,150 -100,176 Q-70,150 -40,178 M40,178 Q70,150 100,176 Q120,150 150,170" stroke="#3b3350" stroke-width="4" fill="none"/>
    <g fill="#3b3350" opacity=".7" filter="url(#blur)"><circle cx="-140" cy="170" r="30"/><circle cx="140" cy="170" r="30"/></g>
  </g>`,

  dragon_scale: (P, r) => torso(P, r, 'url(#scales)', `
      <path d="M-110,-128 Q-60,-150 -40,-150 Q0,-118 40,-150 Q60,-150 110,-128" stroke="url(#trim)" stroke-width="12" fill="none"/>
      <ellipse cx="-120" cy="-116" rx="46" ry="32" fill="url(#scales)" stroke="url(#trim)" stroke-width="5"/>
      <ellipse cx="120" cy="-116" rx="46" ry="32" fill="url(#scales)" stroke="url(#trim)" stroke-width="5"/>
      <path d="M-150,-130 l-20,-36 l34,22Z M-124,-144 l-6,-40 l20,34Z M150,-130 l20,-36 l-34,22Z M124,-144 l6,-40 l-20,34Z" fill="url(#boneL)"/>
      ${gem(0, -20, 14)}`),

  // ---------- dubulg'alar ----------
  iron_cap: (P, r) => helm(P, r, `
      <path d="M-10,-20 L10,-20 L8,110 L-8,110Z" fill="url(#steelR)" stroke="#000" stroke-opacity=".4"/>
      ${[-120, -80, 80, 120].map(x => `<circle cx="${x}" cy="40" r="5" fill="url(#trim)"/>`).join('')}`),

  horned_helm: (P, r) => helm(P, r, `
      <path d="M-118,-10 C-210,-30 -220,-150 -170,-200 C-180,-130 -150,-80 -100,-60Z" fill="url(#boneL)" stroke="#6d5634" stroke-width="3"/>
      <path d="M118,-10 C210,-30 220,-150 170,-200 C180,-130 150,-80 100,-60Z" fill="url(#boneL)" stroke="#6d5634" stroke-width="3"/>
      <path d="M-60,40 L60,40 L44,130 L14,110 L0,140 L-14,110 L-44,130Z" fill="url(#steelR)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
      <path d="M-40,62 L-10,62 M10,62 L40,62" stroke="#000" stroke-width="8" stroke-linecap="round"/>`),

  crown_of_ash: (P, r) => `<g transform="translate(256,290)" filter="url(#drop)">
    <g fill="#4b4456" opacity=".65" filter="url(#blur)"><circle cx="-60" cy="-150" r="40"/><circle cx="40" cy="-180" r="50"/><circle cx="90" cy="-130" r="34"/></g>
    <path d="M-150,40 L-160,-90 L-100,-30 L-60,-140 L-20,-40 L0,-170 L20,-40 L60,-140 L100,-30 L160,-90 L150,40Z" fill="url(#dark)" stroke="url(#trim)" stroke-width="6" stroke-linejoin="round"/>
    <rect x="-156" y="20" width="312" height="44" rx="8" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
    ${gem(0, 42, 14)}${gem(-90, 42, 9)}${gem(90, 42, 9)}${gem(0, -130, 9)}${gem(-60, -110, 7)}${gem(60, -110, 7)}
    <g fill="#ff7a2a" filter="url(#glow)"><circle cx="-110" cy="-60" r="3"/><circle cx="40" cy="-90" r="2.5"/><circle cx="120" cy="-40" r="2"/><circle cx="-20" cy="-200" r="2.5"/></g>
    <path d="M-150,40 L-160,-90 L-100,-30 L-60,-140 L-20,-40 L0,-170" fill="none" stroke="#ff5a1f" stroke-width="2" opacity=".5" filter="url(#glow)"/>
  </g>`,

  // ---------- etiklar ----------
  wanderer_boots: (P, r) => boot(P, r, 'url(#leather)', `
      ${Array.from({ length: 5 }, (_, i) => `<path d="M-36,${-150 + i * 26} L-4,${-140 + i * 26} M-36,${-140 + i * 26} L-4,${-150 + i * 26}" stroke="#e8d2a6" stroke-width="3"/>`).join('')}`),

  wind_boots: (P, r) => boot(P, r, 'url(#steelR)', `
      <g fill="#f4f8ff" stroke="#9fb3cf" stroke-width="2">
        <path d="M30,-110 C90,-170 160,-170 190,-150 C150,-140 120,-120 104,-100 C140,-104 160,-90 170,-76 C120,-80 80,-74 34,-70Z"/>
        <path d="M60,-104 L150,-150 M60,-90 L130,-100" fill="none"/></g>
      <g fill="none" stroke="#bff3ff" stroke-width="3" opacity=".8" filter="url(#glow)"><path d="M-160,60 Q-90,30 -40,60"/><path d="M-170,100 Q-100,70 -30,100"/></g>`),

  phantom_steps: (P, r) => `<g opacity=".92">${boot(P, r, 'url(#ghost)', `
      <g fill="#bff3ff" opacity=".6" filter="url(#blur)"><circle cx="-60" cy="110" r="30"/><circle cx="60" cy="120" r="26"/></g>
      <g fill="#e9fbff" filter="url(#glow)"><circle cx="-30" cy="-60" r="4"/><circle cx="-10" cy="-60" r="4"/></g>`)}</g>`,

  // ---------- tumorlar ----------
  wolf_tooth: (P, r) => amulet(P, r, `
    <path d="M-20,-40 Q-30,60 10,120 Q20,50 20,-40Z" fill="url(#boneL)" stroke="#6d5634" stroke-width="3"/>
    <path d="M-10,-30 Q-14,40 6,96" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none"/>
    <rect x="-24" y="-52" width="48" height="16" rx="5" fill="url(#trim)"/>
    ${[-60, -40, 40, 60].map((x, i) => `<circle cx="${x}" cy="${-70 - (i % 2) * 6}" r="8" fill="${i % 2 ? '#8a5a33' : 'url(#trim)'}"/>`).join('')}`, '#6b4426'),

  moon_amulet: (P, r) => amulet(P, r, `
    <path d="M20,-50 A80,80 0 0 0 20,110 A100,100 0 0 1 20,-50Z" fill="url(#steelL)" stroke="#5a6578" stroke-width="3" filter="url(#glow)"/>
    <circle cx="44" cy="30" r="5" fill="#fff" filter="url(#glow)"/><circle cx="70" cy="-10" r="3" fill="#fff"/><circle cx="66" cy="70" r="3" fill="#fff"/>
    ${gem(-34, 30, 14)}`),

  eye_of_abyss: (P, r) => amulet(P, r, `
    <circle cx="0" cy="30" r="78" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="3"/>
    <circle cx="0" cy="30" r="64" fill="#140808"/>
    <path d="M-56,30 Q0,-22 56,30 Q0,82 -56,30Z" fill="#fff4d6"/>
    <circle cx="0" cy="30" r="26" fill="url(#iris)" filter="url(#glow)"/>
    <ellipse cx="0" cy="30" rx="5" ry="20" fill="#000"/>
    <circle cx="-8" cy="20" r="5" fill="#fff" opacity=".9"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path transform="rotate(${i * 45} 0 30)" d="M0,-40 l6,-12 l-6,4 l-6,-4Z" fill="url(#trim)"/>`).join('')}`),

  // ---------- uzuklar ----------
  copper_ring: (P, r) => ring(P, r, 'url(#copper)', gem(0, -64, 12)),
  ruby_ring: (P, r) => ring(P, r, 'url(#trim)', `
    <path d="M-34,-60 L-24,-92 L24,-92 L34,-60 L24,-46 L-24,-46Z" fill="url(#trim)" stroke="#000" stroke-opacity=".5" stroke-width="2"/>
    <ellipse cx="0" cy="-80" rx="30" ry="26" fill="url(#ruby)" stroke="#2a0008" stroke-width="2" filter="url(#glow)"/>
    <path d="M-14,-92 L0,-100 L14,-92 L0,-80Z" fill="#fff" opacity=".55"/>`),
  ring_of_fate: (P, r) => `${ring(P, r, 'url(#trim)', `
    <circle cx="0" cy="-74" r="26" fill="#0b0716" stroke="url(#trim)" stroke-width="6"/>
    <g fill="none" stroke="${P.rune || '#ffd66b'}" stroke-width="2" filter="url(#glow)"><circle cx="0" cy="-74" r="16"/><path d="M0,-90 L0,-58 M-16,-74 L16,-74 M-11,-85 L11,-63 M11,-85 L-11,-63"/></g>`)}
    <g transform="translate(256,250)" fill="none" stroke="${P.rune || '#ffd66b'}" stroke-width="1.6" opacity=".75" filter="url(#glow)">
      <ellipse rx="190" ry="60" transform="rotate(-14)" stroke-dasharray="2 9"/><ellipse rx="170" ry="48" transform="rotate(10)"/></g>`,
};

function torso(P, r, fill, inner, stroke = '#120c08') {
  return `<g transform="translate(256,266)" filter="url(#drop)">
    <path d="M-110,-130 Q-60,-152 -40,-150 Q0,-118 40,-150 Q60,-152 110,-130 L124,-60 Q104,-36 98,40 L92,132 Q0,154 -92,132 L-98,40 Q-104,-36 -124,-60Z" fill="${fill}" stroke="${stroke}" stroke-width="4"/>
    <path d="M-110,-130 Q-60,-152 -40,-150 Q0,-118 40,-150 Q60,-152 110,-130 L124,-60 Q104,-36 98,40 L92,132 Q0,154 -92,132 L-98,40 Q-104,-36 -124,-60Z" fill="url(#shine)" opacity=".18"/>
    ${inner}
    ${runeLine(P, r, -70, 70, 70, 70, 7)}
    ${voidCracks(r, 'torso', 0, 0, 160)}
  </g>${flames(P, r, 'torso', 256, 160, 260, 40)}`;
}
function helm(P, r, inner) {
  return `<g transform="translate(256,280)" filter="url(#drop)">
    <path d="M-130,40 Q-140,-160 0,-170 Q140,-160 130,40 Q0,70 -130,40Z" fill="url(#steelR)" stroke="#000" stroke-opacity=".5" stroke-width="3"/>
    <path d="M-110,20 Q-120,-140 0,-150 Q-60,-120 -70,20Z" fill="url(#steelL)" opacity=".9"/>
    <path d="M-136,30 Q0,72 136,30 L136,56 Q0,96 -136,56Z" fill="url(#trim)" stroke="#000" stroke-opacity=".4" stroke-width="2"/>
    <path d="M0,-168 L0,20" stroke="url(#trim)" stroke-width="16"/>${gem(0, -60, 11)}
    ${inner}
    ${runeLine(P, r, -80, -20, 80, -20, 6)}
    ${voidCracks(r, 'helm', 0, -60, 150)}
  </g>${flames(P, r, 'helm', 256, 120, 220, 40)}`;
}
function boot(P, r, fill, inner) {
  return `<g transform="translate(250,300)" filter="url(#drop)">
    <path d="M-50,-190 L40,-190 L44,30 Q140,40 160,90 Q160,120 120,124 L-60,124 Q-80,120 -76,80Z" fill="${fill}" stroke="#120c08" stroke-width="4" stroke-linejoin="round"/>
    <path d="M-50,-190 L40,-190 L38,-160 L-50,-160Z" fill="url(#trim)"/>
    <path d="M-76,104 L160,104 L160,116 Q160,124 120,124 L-60,124 Q-76,124 -76,110Z" fill="#1b120a"/>
    <path d="M44,30 Q140,40 160,90" fill="none" stroke="url(#trim)" stroke-width="8"/>
    ${gem(-4, -175, 8)}
    ${inner}
    ${runeLine(P, r, -30, -110, -30, 60, 5)}
    ${voidCracks(r, 'boot', 0, 0, 140)}
  </g>${flames(P, r, 'boot', 250, 410, 240, 20)}`;
}
function amulet(P, r, pendant, cord) {
  const chain = cord ? `<path d="M-150,-200 Q-100,-60 -30,-60 M150,-200 Q100,-60 30,-60" stroke="${cord}" stroke-width="7" fill="none"/>`
    : Array.from({ length: 22 }, (_, i) => { const t = i / 21, x = -150 + 300 * t, y = -200 + 150 * Math.sin(Math.PI * t); return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="7" ry="4.5" fill="none" stroke="url(#trim)" stroke-width="3" transform="rotate(${f((t - 0.5) * 120)} ${f(x)} ${f(y)})"/>`; }).join('');
  return `<g transform="translate(256,270)" filter="url(#drop)">${chain}${pendant}${voidCracks(r, 'am', 0, 30, 120)}</g>${flames(P, r, 'am', 256, 330, 200, 30)}`;
}
function ring(P, r, band, top) {
  return `<g transform="translate(256,300)" filter="url(#drop)">
    <ellipse cx="0" cy="0" rx="110" ry="84" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="40"/>
    <ellipse cx="0" cy="0" rx="110" ry="84" fill="none" stroke="${band}" stroke-width="32"/>
    <ellipse cx="0" cy="-6" rx="110" ry="80" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="4"/>
    ${runeLine(P, r, -90, 40, 90, 40, 6)}
    ${top}
  </g>${flames(P, r, 'ring', 256, 300, 260, 60)}`;
}

module.exports = { ITEM_ART, ITEM_EXTRA: EXTRA, aura };
