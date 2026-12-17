// Realistik uslubdagi modellar: batafsil odam (tizza, tirsak, qo'l, yuz) va jonivorlar
// (mo'yna, tangacha, nam teri, kosa plastinkalari). Barcha jonivorlar — o'yinning o'z original mavjudotlari.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat } from './fx.js';
import { iris, leaves, surface } from './textures.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Ikki nuqta orasidagi kapsula (oyoq-qo'l bo'laklari uchun) */
function limb(r0, r1, len, material, seg = 14) {
  const g = new THREE.CylinderGeometry(r0, r1, len, seg, 1);
  g.translate(0, -len / 2, 0);
  const grp = new THREE.Group();
  grp.add(mesh(g, material));
  grp.add(mesh(new THREE.SphereGeometry(r0, seg, 10), material));
  grp.add(mesh(new THREE.SphereGeometry(r1, seg, 10), material, 0, -len, 0));
  return grp;
}

/** Lathe (aylanma) shakl: [radius, balandlik] juftlari */
function lathe(points, material, seg = 28) {
  return mesh(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg), material);
}

// ───────────── Ko'z: oqi, rangli qorachiq (tekstura), yaltiroq shox parda ─────────────

const scleraMat = () => mat(0xf4f1ea, { roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
function irisMat(color) {
  return mat(color, { map: iris(), roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.02, unique: true });
}
function irisCap(r, ang = 0.62) {
  const g = new THREE.SphereGeometry(r * 1.004, 24, 8, 0, Math.PI * 2, 0, ang);
  g.rotateX(Math.PI / 2);
  // qorachiq teksturasi — markazdan radial
  const p = g.attributes.position, uv = g.attributes.uv;
  const R = r * Math.sin(ang);
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / R * 0.5 + 0.5, p.getY(i) / R * 0.5 + 0.5);
  return g;
}
export function realEye(r, color = 0x5a3a1a) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(r, 20, 14), scleraMat()));
  g.add(mesh(irisCap(r), irisMat(color)));
  return g;
}

// ───────────── Oyoqlar (son + tizza + panja) ─────────────

function realLegs(group, material, positions, { r = 0.08, upper = 0.2, lower = 0.2, paw = null, pawMat } = {}) {
  const out = [];
  for (const [x, z, front] of positions) {
    const hip = new THREE.Group();
    hip.position.set(x, upper + lower + r * 0.6, z);
    hip.add(limb(r * 1.25, r * 0.9, upper, material));
    const knee = new THREE.Group();
    knee.position.y = -upper;
    knee.add(limb(r * 0.85, r * 0.65, lower, material));
    const p = mesh(paw ?? new THREE.SphereGeometry(r * 0.95, 14, 10), pawMat ?? material, 0, -lower - r * 0.2, r * 0.35);
    p.scale.set(1, 0.55, 1.35);
    knee.add(p);
    hip.add(knee);
    hip.userData.knee = knee;
    hip.userData.front = front;
    group.add(hip);
    out.push(hip);
  }
  return out;
}

// ───────────── Jonivorlar ─────────────

/** Chaqmoqcha — chaqmoq tulkichasi: sariq mo'yna, ko'k yaltiroq quloq uchlari, zigzag dum */
function buildChaqmoqcha() {
  const g = new THREE.Group();
  const fur = mat(0xf0b419, { surface: 'fur', repeat: [1.5, 1.5], normalScale: 0.35, sheen: 1, sheenColor: 0xfff2b0, sheenRoughness: 0.45, roughness: 0.82 });
  const cream = mat(0xfbe7b0, { surface: 'fur', repeat: [1.5, 1.5], normalScale: 0.35, sheen: 1, sheenColor: 0xffffff, sheenRoughness: 0.5, roughness: 0.85 });
  const dark = mat(0x2a1d10, { surface: 'fur', roughness: 0.7 });
  const nose = mat(0x1a1210, { roughness: 0.2, clearcoat: 1 });
  const spark = mat(0x8fd8ff, { emissive: 0x2a8cff, emissiveIntensity: 0.9, roughness: 0.3 });

  const body = mesh(new THREE.CapsuleGeometry(0.3, 0.42, 10, 24), fur, 0, 0.64, -0.02);
  body.rotation.x = Math.PI / 2;
  body.scale.set(0.95, 1, 0.92);
  g.add(body);
  // ko'krakdagi oq mo'yna
  const chest = mesh(new THREE.SphereGeometry(0.26, 20, 14), cream, 0, 0.66, 0.26);
  chest.scale.set(0.95, 1.05, 0.8);
  g.add(chest);
  // yelkadagi chaqmoq chiziqlari
  for (const z of [-0.12, 0.08]) {
    const stripe = mesh(new THREE.TorusGeometry(0.305, 0.022, 6, 24, Math.PI * 0.8), spark, 0, 0.64, z);
    stripe.rotation.z = Math.PI * 0.1;
    stripe.scale.set(0.98, 0.95, 1);
    g.add(stripe);
  }

  const head = new THREE.Group();
  head.position.set(0, 1.0, 0.4);
  const skull = mesh(new THREE.SphereGeometry(0.27, 24, 18), fur);
  skull.scale.set(1.05, 0.95, 1);
  head.add(skull);
  // tumshuq
  const muzzle = mesh(new THREE.CapsuleGeometry(0.1, 0.16, 8, 16), cream, 0, -0.08, 0.24);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.scale.set(1.15, 0.9, 1);
  head.add(muzzle);
  head.add(mesh(new THREE.SphereGeometry(0.045, 12, 8), nose, 0, -0.05, 0.42));
  // yonoqdagi mo'yna
  for (const s of [-1, 1]) {
    const cheek = mesh(new THREE.ConeGeometry(0.1, 0.22, 10), cream, s * 0.24, -0.08, 0.05);
    cheek.rotation.z = s * 1.9;
    head.add(cheek);
    // quloq: tashqi mo'yna, ichki to'q, uchi yaltiroq
    const ear = new THREE.Group();
    ear.position.set(s * 0.16, 0.2, -0.04);
    ear.rotation.set(-0.15, 0, -s * 0.32);
    const outer = mesh(new THREE.ConeGeometry(0.11, 0.42, 16), fur, 0, 0.2, 0);
    outer.scale.set(1, 1, 0.55);
    const inner = mesh(new THREE.ConeGeometry(0.075, 0.32, 12), dark, 0, 0.17, 0.035);
    inner.scale.set(1, 1, 0.4);
    const tip = mesh(new THREE.ConeGeometry(0.052, 0.13, 12), spark, 0, 0.36, 0);
    tip.scale.set(1, 1, 0.6);
    ear.add(outer, inner, tip);
    head.add(ear);
    const e = realEye(0.058, 0x3a2410);
    e.position.set(s * 0.12, 0.04, 0.215);
    e.rotation.y = s * 0.28;
    head.add(e);
  }
  g.add(head);

  const L = realLegs(g, fur, [[-0.15, 0.22, 1], [0.15, 0.22, 1], [-0.16, -0.25, 0], [0.16, -0.25, 0]], { r: 0.065, upper: 0.18, lower: 0.18, pawMat: cream });

  // dum: bir necha bo'lakli momiq zigzag, uchi chaqmoqdek yonadi
  const tail = new THREE.Group();
  tail.position.set(0, 0.74, -0.42);
  const pts = [V(0, 0, 0), V(0.05, 0.18, -0.16), V(-0.1, 0.36, -0.24), V(0.08, 0.56, -0.34), V(0, 0.78, -0.42)];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const len = a.distanceTo(b);
    const r = 0.07 + i * 0.028;
    const seg = mesh(new THREE.CapsuleGeometry(r, len, 8, 16), i === pts.length - 2 ? spark : fur);
    seg.position.copy(a).add(b).multiplyScalar(0.5);
    seg.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    tail.add(seg);
  }
  g.add(tail);
  return { g, body, head, legs: L, tail };
}

/** Olovxon — olov kaltakesagi: tangachali teri, yorilgan lava chiziqlari, orqasida vulqon */
function buildOlovxon() {
  const g = new THREE.Group();
  const lavaTex = surface('lava').map;
  const scales = mat(0xb83a1c, {
    surface: 'scales', repeat: [4, 3], normalScale: 1.2, roughness: 0.48, clearcoat: 0.4, clearcoatRoughness: 0.4,
    emissive: 0xff5a00, emissiveMap: lavaTex, emissiveIntensity: 1.4, unique: true,
  });
  const belly = mat(0xe8a060, { surface: 'leather', repeat: [2, 2], roughness: 0.6 });
  const rock = mat(0x3d3230, { surface: 'rock', repeat: [1, 1], normalScale: 2, roughness: 0.95 });
  const lavaMat = mat(0xffb030, { emissive: 0xff5a00, emissiveIntensity: 2.2, roughness: 0.4 });
  const claw = mat(0x2a2220, { roughness: 0.3, clearcoat: 1 });

  const body = mesh(new THREE.CapsuleGeometry(0.28, 0.62, 10, 24), scales, 0, 0.55, 0);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1.1, 1, 0.85);
  g.add(body);
  const bellyM = mesh(new THREE.CapsuleGeometry(0.22, 0.5, 8, 20), belly, 0, 0.47, 0.02);
  bellyM.rotation.x = Math.PI / 2;
  bellyM.scale.set(1.05, 1, 0.7);
  g.add(bellyM);
  // orqadagi tikanlar
  for (let i = 0; i < 6; i++) {
    const sp = mesh(new THREE.ConeGeometry(0.05, 0.16, 8), rock, 0, 0.82 - Math.abs(i - 2.5) * 0.01, 0.35 - i * 0.14);
    sp.rotation.x = -0.4;
    g.add(sp);
  }

  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.6);
  const skull = mesh(new THREE.SphereGeometry(0.24, 24, 18), scales);
  skull.scale.set(1.05, 0.8, 1.25);
  head.add(skull);
  const snout = mesh(new THREE.CapsuleGeometry(0.13, 0.2, 8, 16), scales, 0, -0.05, 0.24);
  snout.rotation.x = Math.PI / 2;
  snout.scale.set(1.1, 0.75, 1);
  head.add(snout);
  const jaw = mesh(new THREE.CapsuleGeometry(0.1, 0.18, 8, 16), belly, 0, -0.12, 0.2);
  jaw.rotation.x = Math.PI / 2;
  jaw.scale.set(1.15, 0.6, 1);
  head.add(jaw);
  for (const s of [-1, 1]) {
    const e = realEye(0.06, 0xffa000);
    e.position.set(s * 0.15, 0.08, 0.14);
    e.rotation.y = s * 0.55;
    head.add(e);
    // qosh — tosh qirrasi
    const brow = mesh(new THREE.CapsuleGeometry(0.03, 0.1, 4, 8), rock, s * 0.15, 0.15, 0.15);
    brow.rotation.set(0, s * 0.5, Math.PI / 2 + s * 0.3);
    head.add(brow);
    head.add(mesh(new THREE.SphereGeometry(0.018, 8, 6), claw, s * 0.06, 0.0, 0.45));
  }
  g.add(head);

  // vulqon orqada
  const volcano = mesh(new THREE.CylinderGeometry(0.1, 0.3, 0.32, 20, 3, true), rock, 0, 0.92, -0.08);
  g.add(volcano);
  const lava = mesh(new THREE.SphereGeometry(0.11, 16, 10), lavaMat, 0, 1.06, -0.08);
  lava.scale.y = 0.6;
  g.add(lava);

  const tail = new THREE.Group();
  tail.position.set(0, 0.55, -0.55);
  const tailG = new THREE.ConeGeometry(0.2, 1.0, 20, 4);
  tailG.rotateX(-Math.PI / 2);
  tailG.translate(0, 0, -0.42);
  const t = mesh(tailG, scales);
  t.scale.y = 0.8;
  tail.add(t);
  // dum uchidagi olov: bir-birining ichidagi yorqin konuslar
  const flame = new THREE.Group();
  flame.position.set(0, 0.06, -0.95);
  const fl = (c, e, r, h, y) => {
    const m = mesh(new THREE.ConeGeometry(r, h, 12), mat(0x000000, { emissive: e, emissiveIntensity: 3, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }), 0, y, 0);
    m.castShadow = false;
    return m;
  };
  flame.add(fl(0xff5010, 0xff3a00, 0.13, 0.4, 0.12), fl(0xffd040, 0xffa000, 0.08, 0.28, 0.08));
  tail.add(flame);
  g.add(tail);

  const L = realLegs(g, scales, [[-0.27, 0.28, 1], [0.27, 0.28, 1], [-0.27, -0.28, 0], [0.27, -0.28, 0]], { r: 0.07, upper: 0.15, lower: 0.15, pawMat: claw });
  for (const l of L) l.rotation.z = (l.position.x > 0 ? 1 : -1) * 0.25;
  return { g, body, head, legs: L, tail, lava, flame };
}

/** Shalola — suv qurbaqasi: yaltiroq nam teri, ichida porlovchi yadro */
function buildShalola() {
  const g = new THREE.Group();
  const skin = mat(0x2f8fd8, { surface: 'frogskin', repeat: [2, 2], roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.9, unique: true });
  const bellyMat = mat(0xd8f0ff, { surface: 'skin', roughness: 0.3, clearcoat: 0.6 });
  const body = mesh(new THREE.SphereGeometry(0.48, 32, 24), skin, 0, 0.5, 0);
  body.scale.set(1, 0.74, 1.05);
  g.add(body);
  const belly = mesh(new THREE.SphereGeometry(0.4, 28, 20), bellyMat, 0, 0.42, 0.12);
  belly.scale.set(0.95, 0.65, 0.95);
  g.add(belly);
  const core = mesh(new THREE.IcosahedronGeometry(0.14, 1), mat(0xc8f4ff, { emissive: 0x5fd8ff, emissiveIntensity: 1.8, roughness: 0.1 }), 0, 0.55, -0.05);
  g.add(core);
  const head = new THREE.Group();
  head.position.set(0, 0.74, 0.16);
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.15, 24, 18), skin, s * 0.2, 0.06, 0));
    const e = realEye(0.105, 0x1a3a50);
    e.position.set(s * 0.2, 0.1, 0.06);
    e.rotation.y = s * 0.35;
    head.add(e);
    // burun teshiklari
    head.add(mesh(new THREE.SphereGeometry(0.015, 8, 6), mat(0x0b2a40, { roughness: 0.3 }), s * 0.05, -0.04, 0.4));
  }
  const mouth = mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 24, Math.PI * 0.7), mat(0x0b2a40, { roughness: 0.4 }), 0, 0.02, 0.24);
  mouth.rotation.set(-0.35, 0, Math.PI + Math.PI * 0.15);
  head.add(mouth);
  // tepasidagi suv tomchisi shaklidagi «toj»
  const drop = mesh(new THREE.SphereGeometry(0.08, 16, 12), mat(0x9fe2ff, { emissive: 0x2aa8ff, emissiveIntensity: 0.6, roughness: 0.05, clearcoat: 1 }), 0, 0.22, -0.08);
  drop.scale.set(1, 1.6, 1);
  head.add(drop);
  g.add(head);
  const L = realLegs(g, skin, [[-0.3, 0.2, 1], [0.3, 0.2, 1], [-0.34, -0.24, 0], [0.34, -0.24, 0]], { r: 0.075, upper: 0.12, lower: 0.12, pawMat: skin });
  for (const l of L) l.rotation.z = (l.position.x > 0 ? 1 : -1) * 0.35;
  return { g, body, head, legs: L, core };
}

/** Yaproqvoy — o'rmon toshbaqasi: plastinkali kosa, tangachali teri, kosasida kichik daraxt */
function buildYaproqvoy() {
  const g = new THREE.Group();
  const skin = mat(0x7da64a, { surface: 'scales', repeat: [3, 3], normalScale: 1, roughness: 0.6 });
  const shellMat = mat(0x6a5530, { surface: 'shell', repeat: [2, 1], normalScale: 1.4, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const rimMat = mat(0x4f6a2a, { surface: 'leather', repeat: [6, 1], roughness: 0.7 });
  const shell = mesh(new THREE.SphereGeometry(0.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), shellMat, 0, 0.32, 0);
  shell.scale.set(1, 0.8, 1.12);
  g.add(shell);
  const rim = mesh(new THREE.TorusGeometry(0.6, 0.07, 10, 40), rimMat, 0, 0.33, 0);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1.12, 1);
  g.add(rim);
  const plastron = mesh(new THREE.CylinderGeometry(0.58, 0.52, 0.1, 32), mat(0xc9b27a, { surface: 'leather', roughness: 0.7 }), 0, 0.27, 0);
  plastron.scale.z = 1.12;
  g.add(plastron);

  const head = new THREE.Group();
  head.position.set(0, 0.42, 0.74);
  const neck = mesh(new THREE.CapsuleGeometry(0.12, 0.2, 8, 16), skin, 0, -0.04, -0.16);
  neck.rotation.x = Math.PI / 2 - 0.4;
  head.add(neck);
  const skull = mesh(new THREE.SphereGeometry(0.2, 24, 18), skin);
  skull.scale.set(1, 0.85, 1.2);
  head.add(skull);
  const beak = mesh(new THREE.ConeGeometry(0.1, 0.12, 16), mat(0x3a3220, { roughness: 0.35, clearcoat: 0.6 }), 0, -0.05, 0.22);
  beak.rotation.x = Math.PI / 2 + 0.4;
  beak.scale.set(1.3, 1, 0.6);
  head.add(beak);
  for (const s of [-1, 1]) {
    const e = realEye(0.05, 0x2a1a08);
    e.position.set(s * 0.12, 0.06, 0.14);
    e.rotation.y = s * 0.5;
    head.add(e);
  }
  g.add(head);

  // kosadagi daraxt: po'stloqli tana va barg kartalari
  const tree = new THREE.Group();
  tree.position.set(0, 0.74, -0.05);
  tree.add(mesh(new THREE.CylinderGeometry(0.035, 0.07, 0.42, 10), mat(0x6e5a48, { surface: 'bark', repeat: [1, 1] }), 0, 0.12, 0));
  const leafMat = mat(0xb5d890, { map: leaves(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7, unique: true });
  const r = mulberry(3);
  for (let i = 0; i < 16; i++) {
    const d = V(r() * 2 - 1, r() * 1.4 - 0.4, r() * 2 - 1).normalize();
    const card = mesh(new THREE.PlaneGeometry(0.34, 0.34), leafMat, d.x * 0.18, 0.42 + d.y * 0.14, d.z * 0.18);
    card.rotation.set(r() * 3, r() * 3, r() * 3);
    tree.add(card);
  }
  g.add(tree);
  const L = realLegs(g, skin, [[-0.42, 0.36, 1], [0.42, 0.36, 1], [-0.42, -0.36, 0], [0.42, -0.36, 0]], { r: 0.095, upper: 0.1, lower: 0.12 });
  for (const l of L) l.rotation.z = (l.position.x > 0 ? 1 : -1) * 0.3;
  return { g, body: shell, head, legs: L, tree };
}

function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const REAL_BUILDERS = {
  chaqmoqcha: buildChaqmoqcha, olovxon: buildOlovxon, shalola: buildShalola, yaproqvoy: buildYaproqvoy,
};

// ───────────── Odam (o'yinchi) ─────────────

export function buildRealPlayer(clothColor) {
  const g = new THREE.Group();
  const shirt = mat(clothColor, { surface: 'cloth', repeat: [3, 3], sheen: 0.6, sheenColor: 0xffffff, sheenRoughness: 0.8, roughness: 0.92, unique: true });
  const vest = mat(0x5a4632, { surface: 'leather', repeat: [2, 2], roughness: 0.62, clearcoat: 0.15, side: THREE.DoubleSide });
  const pants = mat(0x2c3547, { surface: 'cloth', repeat: [4, 4], roughness: 0.95 });
  const skin = mat(0xe8b896, { surface: 'skin', repeat: [2, 2], roughness: 0.55, sheen: 0.4, sheenColor: 0xffd8c8, sheenRoughness: 0.6 });
  const leather = mat(0x4a3220, { surface: 'leather', repeat: [1, 1], roughness: 0.5, clearcoat: 0.3 });
  const hair = mat(0x2a1c12, { surface: 'fur', repeat: [4, 4], roughness: 0.55, sheen: 1, sheenColor: 0x806040, sheenRoughness: 0.35 });
  const metal = mat(0xc8a060, { metalness: 1, roughness: 0.3 });

  // tana: bel ingichka, ko'krak keng (aylanma profil)
  const torso = lathe([[0.001, 0.9], [0.2, 0.92], [0.215, 1.02], [0.2, 1.12], [0.225, 1.3], [0.245, 1.44], [0.21, 1.53], [0.1, 1.58], [0.001, 1.59]], shirt);
  torso.scale.set(1, 1, 0.72);
  g.add(torso);
  // kamzul (jilet) — ko'ylak ustidan
  const vestM = mesh(new THREE.LatheGeometry([[0.226, 1.05], [0.235, 1.2], [0.255, 1.42], [0.22, 1.52]].map(([r, y]) => new THREE.Vector2(r, y)), 28, Math.PI * 0.22, Math.PI * 1.56), vest);
  vestM.scale.set(1, 1, 0.74);
  g.add(vestM);
  // kamar va to'qa
  const belt = mesh(new THREE.TorusGeometry(0.205, 0.035, 8, 32), leather, 0, 0.97, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.73, 1);
  g.add(belt);
  g.add(mesh(new RoundedBoxGeometry(0.08, 0.06, 0.02, 2, 0.01), metal, 0, 0.97, 0.155));
  // tos (tos qismi shim bilan)
  const hips = mesh(new THREE.SphereGeometry(0.2, 24, 14), pants, 0, 0.9, 0);
  hips.scale.set(1.05, 0.6, 0.75);
  g.add(hips);

  // bo'yin va bosh
  g.add(mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 16), skin, 0, 1.63, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.8, 0.01);
  const skull = mesh(new THREE.SphereGeometry(0.135, 32, 24), skin);
  skull.scale.set(0.95, 1.12, 1.05);
  head.add(skull);
  const jaw = mesh(new THREE.SphereGeometry(0.11, 24, 16), skin, 0, -0.07, 0.025);
  jaw.scale.set(0.85, 0.8, 0.95);
  head.add(jaw);
  const nose = mesh(new THREE.ConeGeometry(0.022, 0.06, 12), skin, 0, -0.01, 0.145);
  nose.rotation.x = -0.25;
  nose.scale.set(1, 1, 0.8);
  head.add(nose);
  const lip = mat(0xb87a6a, { roughness: 0.4 });
  const mouth = mesh(new THREE.CapsuleGeometry(0.011, 0.04, 4, 8), lip, 0, -0.075, 0.122);
  mouth.rotation.z = Math.PI / 2;
  head.add(mouth);
  for (const s of [-1, 1]) {
    const e = realEye(0.019, 0x4a6a8a);
    e.position.set(s * 0.045, 0.02, 0.112);
    head.add(e);
    const brow = mesh(new THREE.CapsuleGeometry(0.007, 0.035, 4, 8), hair, s * 0.047, 0.052, 0.125);
    brow.rotation.z = Math.PI / 2 + s * 0.12;
    head.add(brow);
    const ear = mesh(new THREE.SphereGeometry(0.03, 12, 10), skin, s * 0.128, 0, -0.005);
    ear.scale.set(0.45, 1, 0.75);
    head.add(ear);
  }
  // soch: boshning orqa va tepa qismini qoplaydi
  const hairCap = mesh(new THREE.SphereGeometry(0.145, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), hair, 0, 0.012, -0.01);
  hairCap.scale.set(0.97, 1.1, 1.08);
  hairCap.rotation.x = -0.32;
  head.add(hairCap);
  // ovchi shlyapasi (charm)
  const hat = new THREE.Group();
  hat.position.set(0, 0.12, -0.01);
  hat.rotation.x = -0.08;
  hat.add(mesh(new THREE.CylinderGeometry(0.27, 0.28, 0.018, 40), leather, 0, 0, 0));
  hat.add(lathe([[0.15, 0], [0.155, 0.08], [0.135, 0.15], [0.08, 0.17], [0.001, 0.165]], leather, 32));
  const band = mesh(new THREE.CylinderGeometry(0.156, 0.156, 0.035, 32, 1, true), mat(clothColor, { roughness: 0.8 }), 0, 0.03, 0);
  hat.add(band);
  head.add(hat);
  g.add(head);

  // ryukzak
  const pack = mesh(new RoundedBoxGeometry(0.34, 0.42, 0.18, 3, 0.05), leather, 0, 1.24, -0.24);
  g.add(pack);
  g.add(mesh(new RoundedBoxGeometry(0.26, 0.14, 0.06, 2, 0.02), vest, 0, 1.12, -0.34));
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 14), mat(0x7a6a50, { surface: 'cloth', roughness: 0.95 }), 0, 1.49, -0.24).rotateZ(Math.PI / 2));
  for (const s of [-1, 1]) {
    const strap = mesh(new THREE.TorusGeometry(0.16, 0.014, 6, 20, Math.PI), leather, s * 0.12, 1.34, -0.04);
    strap.rotation.set(0, Math.PI / 2, 0);
    strap.scale.set(1.3, 1.2, 1);
    g.add(strap);
  }

  const limbs = [];
  for (const s of [-1, 1]) {
    // qo'l: yelka → tirsak → bilak → kaft
    const arm = new THREE.Group();
    arm.position.set(s * 0.26, 1.49, 0);
    arm.rotation.z = s * 0.08;
    arm.add(mesh(new THREE.SphereGeometry(0.068, 16, 12), shirt, 0, -0.01, 0));
    arm.add(limb(0.068, 0.056, 0.27, shirt));
    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    elbow.add(limb(0.054, 0.042, 0.24, skin));
    const cuff = mesh(new THREE.CylinderGeometry(0.06, 0.058, 0.05, 16), shirt, 0, -0.02, 0);
    elbow.add(cuff);
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    const palm = mesh(new RoundedBoxGeometry(0.075, 0.09, 0.035, 2, 0.015), skin, 0, -0.035, 0);
    const fingers = mesh(new RoundedBoxGeometry(0.07, 0.07, 0.03, 2, 0.013), skin, 0, -0.095, 0.01);
    fingers.rotation.x = 0.35;
    const thumb = mesh(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), skin, -s * 0.04, -0.04, 0.02);
    thumb.rotation.z = s * 0.6;
    hand.add(palm, fingers, thumb);
    elbow.add(hand);
    arm.add(elbow);
    g.add(arm);
    // oyoq: son → tizza → boldir → etik
    const leg = new THREE.Group();
    leg.position.set(s * 0.1, 0.9, 0);
    leg.add(limb(0.095, 0.075, 0.42, pants));
    const knee = new THREE.Group();
    knee.position.y = -0.43;
    knee.add(limb(0.072, 0.058, 0.36, pants));
    const boot = new THREE.Group();
    boot.position.y = -0.36;
    boot.add(mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.16, 16), leather, 0, 0.0, 0));
    const foot = mesh(new RoundedBoxGeometry(0.11, 0.08, 0.24, 2, 0.035), leather, 0, -0.07, 0.05);
    boot.add(foot);
    knee.add(boot);
    leg.add(knee);
    g.add(leg);
    limbs.push({ arm, elbow, leg, knee, s });
  }
  return { g, head, limbs };
}
