// Server va brauzer uchun umumiy o'yin qoidalari: dunyo relyefi, maxluqlar, jang formulalari.

export const WORLD_R = 190;     // dunyo radiusi
export const WATER_Y = -4;      // suv sathi
export const FOUNTAIN = { x: 0, z: 0, r: 3 };          // davolovchi favvora (qishloq markazi)
export const VILLAGE_R = 22;                           // qishloq radiusi (maxluqlar kirmaydi)

export const HOUSES = [
  { x: 13, z: -9, w: 6, d: 5, h: 3.2, color: 0xf3e2c0, roof: 0xc0503a },
  { x: -13, z: -9, w: 5.5, d: 5, h: 3, color: 0xe9d8b8, roof: 0x3f6fb5 },
  { x: 14, z: 11, w: 6.5, d: 5, h: 3.4, color: 0xf6ead2, roof: 0x5b8f3c },
  { x: -14, z: 11, w: 5, d: 5, h: 3, color: 0xefdcc0, roof: 0xb56b2f },
  { x: 0, z: -17, w: 8, d: 5.5, h: 3.8, color: 0xfaf0dc, roof: 0x8a3fa8 },
];

export const TYPES = {
  oddiy: { name: 'Oddiy', color: '#b9b9b9' },
  chaqmoq: { name: 'Chaqmoq', color: '#ffd23f' },
  olov: { name: 'Olov', color: '#ff6b35' },
  suv: { name: 'Suv', color: '#3fa9f5' },
  osimlik: { name: "O'simlik", color: '#5cc45c' },
};

const CHART = {
  chaqmoq: { suv: 2, osimlik: 0.5, chaqmoq: 0.5 },
  suv: { olov: 2, osimlik: 0.5, suv: 0.5 },
  olov: { osimlik: 2, suv: 0.5, olov: 0.5 },
  osimlik: { suv: 2, olov: 0.5, osimlik: 0.5 },
};

export function typeMult(attackType, defType) {
  return CHART[attackType]?.[defType] ?? 1;
}

export const SPECIES = {
  chaqmoqcha: {
    name: 'Chaqmoqcha', type: 'chaqmoq', emoji: '⚡',
    desc: "Dumi yashin bilan yonadigan chaqqon tulkicha",
    base: { hp: 42, atk: 13, def: 9, spd: 15 },
    skills: [
      { name: 'Tirnash', type: 'oddiy', power: 40 },
      { name: 'Yashin zarbasi', type: 'chaqmoq', power: 65 },
    ],
  },
  olovxon: {
    name: 'Olovxon', type: 'olov', emoji: '🔥',
    desc: "Yelkasida kichik vulqon bor kaltakesak",
    base: { hp: 46, atk: 15, def: 10, spd: 11 },
    skills: [
      { name: 'Tishlash', type: 'oddiy', power: 40 },
      { name: 'Lava tupurish', type: 'olov', power: 65 },
    ],
  },
  shalola: {
    name: 'Shalola', type: 'suv', emoji: '💧',
    desc: "Shishadek tiniq tanali suv baqasi",
    base: { hp: 50, atk: 12, def: 12, spd: 10 },
    skills: [
      { name: 'Urilish', type: 'oddiy', power: 40 },
      { name: 'Suv oqimi', type: 'suv', power: 65 },
    ],
  },
  yaproqvoy: {
    name: 'Yaproqvoy', type: 'osimlik', emoji: '🌿',
    desc: "Kosasida daraxt o'sadigan toshbaqa",
    base: { hp: 56, atk: 11, def: 14, spd: 7 },
    skills: [
      { name: 'Bosish', type: 'oddiy', power: 40 },
      { name: "Yaproq bo'roni", type: 'osimlik', power: 65 },
    ],
  },
};
export const SPECIES_IDS = Object.keys(SPECIES);

export function recalc(c) {
  const b = SPECIES[c.species].base;
  const L = c.level;
  c.maxHp = Math.floor(b.hp * 0.5 + b.hp * 0.08 * L);
  c.atk = Math.floor(b.atk * (1 + (L - 1) * 0.1));
  c.def = Math.floor(b.def * (1 + (L - 1) * 0.1));
  c.spd = Math.floor(b.spd * (1 + (L - 1) * 0.1));
  return c;
}

let uidCounter = 0;
export function makeCreature(species, level) {
  const c = {
    uid: Date.now().toString(36) + (uidCounter++).toString(36) + Math.random().toString(36).slice(2, 6),
    species, level, xp: 0,
  };
  recalc(c);
  c.hp = c.maxHp;
  return c;
}

export const xpNeeded = (level) => level * 20;

export function calcDamage(attacker, defender, skill) {
  const mult = typeMult(skill.type, SPECIES[defender.species].type);
  const stab = skill.type === SPECIES[attacker.species].type ? 1.2 : 1;
  const base = ((2 * attacker.level / 5 + 2) * skill.power * attacker.atk / defender.def) / 25 + 2;
  const dmg = Math.max(1, Math.floor(base * mult * stab * (0.85 + Math.random() * 0.15)));
  return { dmg, mult };
}

// ── Relyef ──
function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function heightAt(x, z) {
  let h = Math.sin(x * 0.02) * 6 + Math.cos(z * 0.025) * 5
    + Math.sin((x + z) * 0.05) * 2
    + Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09) * 0.8;
  // tepaliklar
  h += 14 * Math.exp(-((x - 90) ** 2 + (z + 70) ** 2) / 1500);
  h += 10 * Math.exp(-((x + 100) ** 2 + (z - 80) ** 2) / 1200);
  const d = Math.hypot(x, z);
  h *= smoothstep(VILLAGE_R - 2, 48, d);          // qishloq tekis
  const edge = Math.max(0, d - (WORLD_R - 45));    // chekkada tog'lar
  h += edge * edge * 0.035;
  return h;
}

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function wildLevelAt(x, z) {
  return Math.min(30, 2 + Math.floor(Math.hypot(x, z) / 35) + Math.floor(Math.random() * 3));
}

/** Joyiga qarab maxluq turini tanlaydi: suv bo'yida baqa, tepalikda kaltakesak va h.k. */
export function speciesForPlace(x, z) {
  const h = heightAt(x, z);
  const r = Math.random();
  if (h < WATER_Y + 2.5) return r < 0.6 ? 'shalola' : SPECIES_IDS[Math.floor(Math.random() * 4)];
  if (h > 7) return r < 0.55 ? 'olovxon' : SPECIES_IDS[Math.floor(Math.random() * 4)];
  if (r < 0.35) return 'yaproqvoy';
  if (r < 0.7) return 'chaqmoqcha';
  return SPECIES_IDS[Math.floor(Math.random() * 4)];
}

// ── Kun va tun ──
export const DAY_LENGTH = 600; // to'liq sutka, soniya (10 daqiqa: ~7 daq kun, ~3 daq tun)

/** 0..1 — sutkaning qaysi qismi (0 = tong) */
export function dayPhase(ms) {
  return ((ms / 1000) % DAY_LENGTH) / DAY_LENGTH;
}
