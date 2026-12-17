// Protsedural teksturalar: hammasi kod bilan, tashqi rasm fayllarisiz yaratiladi.
// Har bir sirt uchun: rang xaritasi (map) va bo'rtiq xaritasi (normalMap). Barchasi chokssiz takrorlanadi.
import * as THREE from 'three';

// ───────────── Shovqin (noise) ─────────────

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chokssiz (davriy) qiymat shovqini: davr = period katak */
function makeNoise(period, seed) {
  const r = rng(seed);
  const g = new Float32Array(period * period);
  for (let i = 0; i < g.length; i++) g[i] = r();
  const at = (x, y) => g[((y % period + period) % period) * period + ((x % period + period) % period)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** fbm: bir necha oktava shovqin, 0..1, kvadrat [0,1)² ichida chokssiz */
function fbm(base, octaves = 4, seed = 1, sx = 1, sy = 1) {
  const ns = [];
  for (let o = 0; o < octaves; o++) ns.push(makeNoise(base * 2 ** o, seed + o * 17));
  return (u, v) => {
    let s = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < octaves; o++) {
      const f = base * 2 ** o;
      s += ns[o](u * f * sx, v * f * sy) * amp;
      tot += amp; amp *= 0.5;
    }
    return s / tot;
  };
}

/** Voronoi (katakchalar): [d1, d2, id] — tangacha, plitalar uchun */
function voronoi(cells, seed, jitter = 0.85) {
  const r = rng(seed);
  const pts = [];
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    pts.push([(x + 0.5 + (r() - 0.5) * jitter) / cells, (y + 0.5 + (r() - 0.5) * jitter) / cells, r()]);
  }
  return (u, v) => {
    let d1 = 9, d2 = 9, id = 0;
    const cx = Math.floor(u * cells), cy = Math.floor(v * cells);
    for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
      const gx = ((cx + ox) % cells + cells) % cells, gy = ((cy + oy) % cells + cells) % cells;
      const p = pts[gy * cells + gx];
      let dx = p[0] - u, dy = p[1] - v;
      dx -= Math.round(dx); dy -= Math.round(dy);
      const d = Math.hypot(dx, dy);
      if (d < d1) { d2 = d1; d1 = d; id = p[2]; } else if (d < d2) d2 = d;
    }
    return [d1 * cells, d2 * cells, id];
  };
}

// ───────────── Kanvasga chizish ─────────────

function canvasFrom(size, fn) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [r, g, b, h = 0.5, a = 1] = fn(x / size, y / size);
    const i = (y * size + x) * 4;
    d[i] = r * 255; d[i + 1] = g * 255; d[i + 2] = b * 255; d[i + 3] = a * 255;
    height[y * size + x] = h;
  }
  ctx.putImageData(img, 0, 0);
  return { canvas: c, height, size };
}

function normalFromHeight(height, size, strength) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
    const dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * size + x) * 4;
    img.data[i] = (-dx / len * 0.5 + 0.5) * 255;
    img.data[i + 1] = (dy / len * 0.5 + 0.5) * 255;
    img.data[i + 2] = (1 / len * 0.5 + 0.5) * 255;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function toTex(canvas, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (k) => [k, k, k];

// ───────────── Sirtlar ─────────────
// Ko'pchiligi oq-kulrang «detal» teksturasi: rangini material.color beradi.

const RECIPES = {
  // Yer qatlamlari (rangli)
  grass: { size: 256, normal: 1.2, fn: () => {
    const n = fbm(4, 5, 11), s = fbm(32, 2, 12);
    return (u, v) => {
      const a = n(u, v), b = s(u, v);
      const col = mixc([0.16, 0.32, 0.07], [0.36, 0.52, 0.14], a);
      const blade = b > 0.62 ? 0.12 : b < 0.35 ? -0.06 : 0;
      return [clamp01(col[0] + blade * 0.6), clamp01(col[1] + blade), clamp01(col[2] + blade * 0.3), a * 0.6 + b * 0.4];
    };
  } },
  dirt: { size: 256, normal: 2.5, fn: () => {
    const n = fbm(6, 5, 21), pv = voronoi(18, 22, 0.9);
    return (u, v) => {
      const a = n(u, v);
      const [d1] = pv(u, v);
      const pebble = d1 < 0.28 ? (0.28 - d1) * 1.8 : 0;
      const col = mixc([0.3, 0.21, 0.13], [0.48, 0.36, 0.23], a);
      return [clamp01(col[0] + pebble * 0.5), clamp01(col[1] + pebble * 0.45), clamp01(col[2] + pebble * 0.4), a * 0.5 + pebble];
    };
  } },
  rock: { size: 256, normal: 4, fn: () => {
    const n = fbm(4, 6, 31), cr = fbm(8, 4, 32);
    return (u, v) => {
      const a = n(u, v);
      const ridge = 1 - Math.abs(cr(u, v) * 2 - 1);
      const crack = ridge > 0.9 ? (ridge - 0.9) * 6 : 0;
      const k = 0.36 + a * 0.32 - crack * 0.25;
      return [k * 1.02, k, k * 0.95, a - crack * 0.4];
    };
  } },
  sand: { size: 256, normal: 1.2, fn: () => {
    const n = fbm(8, 5, 41), r = fbm(3, 3, 42);
    return (u, v) => {
      const a = n(u, v), w = Math.sin((u + r(u, v) * 0.3) * Math.PI * 24) * 0.5 + 0.5;
      const k = 0.85 + a * 0.15 + w * 0.03;
      return [0.78 * k, 0.68 * k, 0.48 * k, a * 0.4 + w * 0.3];
    };
  } },
  snow: { size: 128, normal: 1, fn: () => {
    const n = fbm(6, 4, 51);
    return (u, v) => { const a = n(u, v); const k = 0.88 + a * 0.12; return [k * 0.95, k * 0.97, k, a]; };
  } },

  // Detal teksturalari (oq-kulrang)
  bark: { size: 256, normal: 5, fn: () => {
    const n = fbm(4, 5, 61, 6, 0.5), m = fbm(8, 3, 62);
    return (u, v) => {
      const a = n(u, v), groove = Math.pow(1 - Math.abs(Math.sin((u * 10 + a * 1.6) * Math.PI)), 3);
      const k = 0.55 + a * 0.35 - groove * 0.35 + m(u, v) * 0.1;
      return [...shade(k), a * 0.5 - groove * 0.6];
    };
  } },
  stone: { size: 256, normal: 3.5, fn: () => {
    const n = fbm(5, 5, 71), vc = voronoi(5, 72, 0.7);
    return (u, v) => {
      const a = n(u, v); const [d1, d2] = vc(u, v);
      const edge = clamp01((d2 - d1) * 3);
      const k = 0.6 + a * 0.35 - (1 - edge) * 0.25;
      return [...shade(k), a * 0.4 + edge * 0.6];
    };
  } },
  plaster: { size: 256, normal: 1.5, fn: () => {
    const n = fbm(3, 5, 81), s = fbm(24, 2, 82);
    return (u, v) => { const a = n(u, v), b = s(u, v); const k = 0.84 + a * 0.12 + (b - 0.5) * 0.06; return [...shade(k), a * 0.3 + b * 0.7]; };
  } },
  wood: { size: 256, normal: 2.5, fn: () => {
    const n = fbm(3, 4, 91, 0.6, 8);
    return (u, v) => {
      const plank = Math.floor(v * 5), local = (v * 5) % 1;
      const gap = local < 0.05 || local > 0.95 ? 1 : 0;
      const grain = n(u + plank * 0.37, v) * 0.5 + Math.sin((u * 40 + n(u, v) * 6 + plank * 3) ) * 0.08;
      const k = gap ? 0.25 : 0.62 + grain * 0.35 + (plank % 2) * 0.04;
      return [...shade(k), gap ? 0 : 0.6 + grain * 0.3];
    };
  } },
  roof: { size: 256, normal: 4, fn: () => {
    const n = fbm(6, 4, 101);
    return (u, v) => {
      const rows = 8, row = Math.floor(v * rows), lv = (v * rows) % 1;
      const off = row % 2 ? 0.5 / 6 : 0;
      const col = ((u + off) * 6) % 1;
      const tileEdge = Math.min(col, 1 - col) < 0.04 ? 1 : 0;
      const bottom = lv;  // har bir cherepitsa pastga qalinlashadi
      const k = 0.55 + n(u, v) * 0.3 + bottom * 0.15 - tileEdge * 0.3 - (lv > 0.92 ? 0.3 : 0);
      return [...shade(k), bottom * 0.8 - tileEdge * 0.5];
    };
  } },
  metal: { size: 128, normal: 1, fn: () => {
    const n = fbm(8, 4, 111);
    return (u, v) => { const a = n(u, v); return [...shade(0.7 + a * 0.3), a]; };
  } },
  fur: { size: 256, normal: 2.5, fn: () => {
    const n = fbm(16, 3, 121, 0.25, 4), m = fbm(4, 3, 122);
    return (u, v) => { const a = n(u, v), b = m(u, v); const k = 0.72 + a * 0.3 + (b - 0.5) * 0.12; return [...shade(k), a]; };
  } },
  scales: { size: 256, normal: 4, fn: () => {
    const vc = voronoi(14, 131, 0.5), n = fbm(4, 3, 132);
    return (u, v) => {
      const [d1, d2] = vc(u, v);
      const dome = clamp01(1 - d1 * 1.6);
      const edge = clamp01((d2 - d1) * 4);
      const k = 0.62 + dome * 0.3 + n(u, v) * 0.12 - (1 - edge) * 0.2;
      return [...shade(k), dome * edge];
    };
  } },
  skin: { size: 128, normal: 0.8, fn: () => {
    const n = fbm(6, 4, 141);
    return (u, v) => { const a = n(u, v); return [...shade(0.9 + a * 0.1), a]; };
  } },
  frogskin: { size: 256, normal: 1.5, fn: () => {
    const vc = voronoi(7, 151, 0.9), n = fbm(5, 4, 152);
    return (u, v) => {
      const [d1, , id] = vc(u, v);
      const spot = id > 0.55 && d1 < 0.32 ? 1 : 0;
      const k = 0.85 + n(u, v) * 0.15 - spot * 0.38;
      return [k * (spot ? 0.75 : 1), k * (spot ? 0.85 : 1), k, n(u, v) * 0.5 + spot * 0.2];
    };
  } },
  cloth: { size: 128, normal: 1.6, fn: () => {
    const n = fbm(4, 3, 161);
    return (u, v) => {
      const w = (Math.sin(u * Math.PI * 64) * Math.sin(v * Math.PI * 64)) * 0.5 + 0.5;
      const k = 0.78 + w * 0.12 + n(u, v) * 0.1;
      return [...shade(k), w];
    };
  } },
  leather: { size: 128, normal: 1.8, fn: () => {
    const n = fbm(10, 4, 171), c = fbm(3, 3, 172);
    return (u, v) => { const a = n(u, v); const k = 0.72 + a * 0.2 + (c(u, v) - 0.5) * 0.15; return [...shade(k), a]; };
  } },
  shell: { size: 256, normal: 5, fn: () => {
    const vc = voronoi(4, 181, 0.55), n = fbm(6, 4, 182);
    return (u, v) => {
      const [d1, d2] = vc(u, v);
      const groove = clamp01((d2 - d1) * 2.5);
      const rings = Math.sin(d1 * 28) * 0.06;
      const k = 0.5 + groove * 0.35 + rings + n(u, v) * 0.12;
      return [...shade(k), groove + rings];
    };
  } },
  lava: { size: 256, normal: 3, fn: () => {
    const cr = fbm(5, 5, 191);
    return (u, v) => {
      const r = 1 - Math.abs(cr(u, v) * 2 - 1);
      const glow = Math.pow(clamp01((r - 0.82) * 5.5), 1.5);
      return [glow, glow * 0.45, glow * 0.08, 1 - glow];
    };
  } },
};

const cache = new Map();
/** @returns {{map: THREE.Texture, normal: THREE.Texture}} */
export function surface(name) {
  if (cache.has(name)) return cache.get(name);
  const rec = RECIPES[name];
  if (!rec) throw new Error('Noma\'lum sirt: ' + name);
  const { canvas, height, size } = canvasFrom(rec.size, rec.fn());
  const res = { map: toTex(canvas, true), normal: toTex(normalFromHeight(height, size, rec.normal), false) };
  cache.set(name, res);
  return res;
}

/** Takrorlanishi boshqacha nusxa (rasm bitta, faqat repeat farq qiladi) */
export function surfaceRepeat(name, rx, ry = rx) {
  const s = surface(name);
  const map = s.map.clone(), normal = s.normal.clone();
  map.repeat.set(rx, ry); normal.repeat.set(rx, ry);
  map.needsUpdate = normal.needsUpdate = true;
  return { map, normal };
}

// ───────────── Shaffof teksturalar (barg, igna, bulut) ─────────────

function drawCanvas(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  return toTex(c, true);
}

let leafTex = null;
/** Barglar to'plami (alfa kanalli) — daraxt shoxlari uchun */
export function leaves() {
  if (leafTex) return leafTex;
  const r = rng(201);
  leafTex = drawCanvas(256, (ctx, S) => {
    for (let i = 0; i < 85; i++) {
      const x = S / 2 + (r() - 0.5) * S * 0.85, y = S / 2 + (r() - 0.5) * S * 0.85;
      if (Math.hypot(x - S / 2, y - S / 2) > S * 0.46) continue;
      const len = 16 + r() * 18, wid = len * 0.45, ang = r() * Math.PI * 2;
      ctx.save();
      ctx.translate(x, y); ctx.rotate(ang);
      const l = 28 + r() * 22, g = 48 + r() * 30, b = 14 + r() * 14;
      const grad = ctx.createLinearGradient(-wid, 0, wid, 0);
      grad.addColorStop(0, `rgb(${l * 0.7},${g * 1.6},${b})`);
      grad.addColorStop(1, `rgb(${l * 1.4},${g * 2.4},${b * 1.6})`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -len); ctx.quadraticCurveTo(wid, 0, 0, len); ctx.quadraticCurveTo(-wid, 0, 0, -len);
      ctx.fill();
      ctx.strokeStyle = `rgba(20,40,10,0.35)`; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -len); ctx.lineTo(0, len); ctx.stroke();
      ctx.restore();
    }
  });
  return leafTex;
}

let needleTex = null;
/** Qarag'ay ignalari bilan shox (alfa) */
export function needles() {
  if (needleTex) return needleTex;
  const r = rng(211);
  needleTex = drawCanvas(256, (ctx, S) => {
    ctx.strokeStyle = 'rgb(70,48,28)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(4, S / 2); ctx.lineTo(S - 8, S / 2); ctx.stroke();
    for (let i = 0; i < 420; i++) {
      const t = r();
      const x = 6 + t * (S - 20), spread = (1 - t * 0.7) * S * 0.42;
      const side = r() < 0.5 ? -1 : 1;
      const len = spread * (0.4 + r() * 0.6);
      const g = 70 + r() * 50;
      ctx.strokeStyle = `rgb(${20 + r() * 20},${g},${30 + r() * 20})`;
      ctx.lineWidth = 1.6 + r();
      ctx.beginPath();
      ctx.moveTo(x, S / 2);
      ctx.lineTo(x + len * 0.35, S / 2 + side * len);
      ctx.stroke();
    }
  });
  return needleTex;
}

let cloudTex = null;
/** Yumshoq bulut parchasi (alfa) */
export function cloudPuff() {
  if (cloudTex) return cloudTex;
  const n = fbm(4, 5, 221);
  const { canvas } = canvasFrom(128, () => (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    const a = clamp01((1 - d) * 1.6) * clamp01(n(u, v) * 1.8 - 0.25);
    return [1, 1, 1, 0.5, a];
  });
  cloudTex = toTex(canvas, true);
  cloudTex.wrapS = cloudTex.wrapT = THREE.ClampToEdgeWrapping;
  return cloudTex;
}

let irisTex = null;
/** Ko'z qorachig'i (rangli halqa) */
export function iris() {
  if (irisTex) return irisTex;
  irisTex = drawCanvas(64, (ctx, S) => {
    const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
    g.addColorStop(0, '#000'); g.addColorStop(0.32, '#000'); g.addColorStop(0.36, '#ffffff');
    g.addColorStop(0.75, '#bbbbbb'); g.addColorStop(0.95, '#555555'); g.addColorStop(1, '#222');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
  });
  irisTex.wrapS = irisTex.wrapT = THREE.ClampToEdgeWrapping;
  return irisTex;
}
