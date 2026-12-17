// 3D modellar: o'yinchi qahramoni, jonivorlar, ism yorliqlari.
import * as THREE from 'three';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, flatShading: true, ...opts });
const smooth = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...opts });

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function eye(r = 0.08) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(r, 14, 10), smooth(0xffffff)));
  const pupil = mesh(new THREE.SphereGeometry(r * 0.6, 12, 8), smooth(0x141414), 0, 0, r * 0.55);
  g.add(pupil);
  const shine = mesh(new THREE.SphereGeometry(r * 0.2, 8, 6), smooth(0xffffff, { emissive: 0xffffff }), r * 0.2, r * 0.25, r * 0.95);
  g.add(shine);
  return g;
}

function legs(group, color, positions, r = 0.08, h = 0.35) {
  const out = [];
  for (const [x, z] of positions) {
    const pivot = new THREE.Group();
    pivot.position.set(x, h, z);
    pivot.add(mesh(new THREE.CylinderGeometry(r, r * 0.8, h, 6), mat(color), 0, -h / 2, 0));
    group.add(pivot);
    out.push(pivot);
  }
  return out;
}

// ───────────── Jonivorlar ─────────────

function buildChaqmoqcha() {
  const g = new THREE.Group();
  const yellow = mat(0xffcf33), dark = mat(0x3a2a10);
  const body = mesh(new THREE.SphereGeometry(0.42, 10, 8), yellow, 0, 0.62, 0);
  body.scale.set(0.85, 0.8, 1.15);
  g.add(body);
  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.42);
  head.add(mesh(new THREE.SphereGeometry(0.34, 10, 8), yellow));
  const snout = mesh(new THREE.ConeGeometry(0.14, 0.32, 6), mat(0xfff0b0), 0, -0.07, 0.38);
  snout.rotation.x = Math.PI / 2;
  head.add(snout);
  head.add(mesh(new THREE.SphereGeometry(0.05, 8, 6), dark, 0, -0.06, 0.55));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.12, 0.38, 4), yellow, s * 0.18, 0.33, -0.02);
    ear.rotation.z = -s * 0.3;
    head.add(ear);
    const tip = mesh(new THREE.ConeGeometry(0.06, 0.14, 4), mat(0x1d4ed8, { emissive: 0x1d4ed8, emissiveIntensity: 0.6 }), s * 0.245, 0.48, -0.02);
    tip.rotation.z = -s * 0.3;
    head.add(tip);
    const e = eye(0.075); e.position.set(s * 0.14, 0.05, 0.27); head.add(e);
  }
  g.add(head);
  const L = legs(g, 0xe8b820, [[-0.18, 0.25], [0.18, 0.25], [-0.18, -0.25], [0.18, -0.25]], 0.07, 0.38);
  // yashin dum
  const tail = new THREE.Group();
  tail.position.set(0, 0.75, -0.45);
  const glow = mat(0xfff27a, { emissive: 0xffd000, emissiveIntensity: 1.4 });
  const segs = [[0, 0.15, -0.1, 0.6], [0.12, 0.4, -0.2, -0.6], [0, 0.65, -0.3, 0.6]];
  for (const [x, y, z, rz] of segs) {
    const b = mesh(new THREE.BoxGeometry(0.12, 0.32, 0.1), glow, x, y, z);
    b.rotation.z = rz;
    tail.add(b);
  }
  g.add(tail);
  return { g, body, head, legs: L, tail };
}

function buildOlovxon() {
  const g = new THREE.Group();
  const red = mat(0xe8532b), belly = mat(0xffb36b);
  const body = mesh(new THREE.CapsuleGeometry(0.3, 0.6, 4, 8), red, 0, 0.55, 0);
  body.rotation.x = Math.PI / 2;
  g.add(body);
  g.add(mesh(new THREE.SphereGeometry(0.26, 8, 6), belly, 0, 0.42, 0.12));
  const head = new THREE.Group();
  head.position.set(0, 0.8, 0.6);
  const skull = mesh(new THREE.SphereGeometry(0.3, 10, 8), red);
  skull.scale.set(1, 0.85, 1.2);
  head.add(skull);
  for (const s of [-1, 1]) {
    const e = eye(0.08); e.position.set(s * 0.15, 0.1, 0.22); head.add(e);
  }
  g.add(head);
  // vulqon
  const volcano = mesh(new THREE.ConeGeometry(0.28, 0.4, 7, 1, true), mat(0x4a3a35), 0, 1.0, -0.1);
  g.add(volcano);
  const lava = mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(0xffa21a, { emissive: 0xff5500, emissiveIntensity: 2 }), 0, 1.2, -0.1);
  g.add(lava);
  // dum
  const tail = new THREE.Group();
  tail.position.set(0, 0.55, -0.55);
  const t = mesh(new THREE.ConeGeometry(0.18, 0.9, 6), red, 0, 0, -0.4);
  t.rotation.x = -Math.PI / 2;
  tail.add(t);
  const flame = mesh(new THREE.OctahedronGeometry(0.14), mat(0xffd34d, { emissive: 0xff7a00, emissiveIntensity: 2 }), 0, 0.05, -0.9);
  tail.add(flame);
  g.add(tail);
  const L = legs(g, 0xc4421f, [[-0.25, 0.3], [0.25, 0.3], [-0.25, -0.3], [0.25, -0.3]], 0.08, 0.32);
  return { g, body, head, legs: L, tail, lava, flame };
}

function buildShalola() {
  const g = new THREE.Group();
  const water = new THREE.MeshStandardMaterial({
    color: 0x4fb6ff, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.78, flatShading: false,
  });
  const body = mesh(new THREE.SphereGeometry(0.5, 20, 14), water, 0, 0.5, 0);
  body.scale.set(1, 0.78, 1);
  g.add(body);
  const core = mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(0xc8f4ff, { emissive: 0x5fd8ff, emissiveIntensity: 1.5 }), 0, 0.5, 0);
  g.add(core);
  const head = new THREE.Group();
  head.position.set(0, 0.78, 0.18);
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.14, 12, 10), water, s * 0.2, 0.08, 0));
    const e = eye(0.09); e.position.set(s * 0.2, 0.12, 0.08); head.add(e);
  }
  const mouth = mesh(new THREE.TorusGeometry(0.12, 0.02, 6, 12, Math.PI), smooth(0x1b5d8a), 0, -0.1, 0.33);
  mouth.rotation.z = Math.PI;
  head.add(mouth);
  g.add(head);
  const L = legs(g, 0x3a9be0, [[-0.35, 0.2], [0.35, 0.2], [-0.32, -0.25], [0.32, -0.25]], 0.09, 0.22);
  return { g, body, head, legs: L, core };
}

function buildYaproqvoy() {
  const g = new THREE.Group();
  const skin = mat(0x8fd45e);
  const shell = mesh(new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x6b5a2e), 0, 0.32, 0);
  shell.scale.set(1, 0.85, 1.1);
  g.add(shell);
  const rim = mesh(new THREE.TorusGeometry(0.6, 0.06, 6, 16), mat(0x4f8a2c), 0, 0.33, 0);
  rim.rotation.x = Math.PI / 2;
  rim.scale.set(1, 1.1, 1);
  g.add(rim);
  const head = new THREE.Group();
  head.position.set(0, 0.45, 0.72);
  head.add(mesh(new THREE.SphereGeometry(0.24, 10, 8), skin));
  for (const s of [-1, 1]) {
    const e = eye(0.065); e.position.set(s * 0.11, 0.07, 0.17); head.add(e);
  }
  g.add(head);
  // kosadagi daraxt
  const tree = new THREE.Group();
  tree.position.set(0, 0.8, -0.05);
  tree.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.35, 6), mat(0x6b4423), 0, 0.1, 0));
  tree.add(mesh(new THREE.IcosahedronGeometry(0.3, 0), mat(0x3fae3f), 0, 0.42, 0));
  tree.add(mesh(new THREE.IcosahedronGeometry(0.18, 0), mat(0x5ccc4a), 0.15, 0.55, 0.05));
  g.add(tree);
  const L = legs(g, 0x7cc24e, [[-0.4, 0.35], [0.4, 0.35], [-0.4, -0.35], [0.4, -0.35]], 0.11, 0.25);
  return { g, body: shell, head, legs: L, tree };
}

const BUILDERS = {
  chaqmoqcha: buildChaqmoqcha, olovxon: buildOlovxon, shalola: buildShalola, yaproqvoy: buildYaproqvoy,
};

export function createCreature(species) {
  const parts = BUILDERS[species]();
  const root = new THREE.Group();
  root.add(parts.g);
  const seed = Math.random() * 10;
  root.userData = {
    species, parts, lunge: 0,
    update(t, moving) {
      const tt = t + seed;
      const speed = moving ? 12 : 2.2;
      parts.g.position.y = moving ? Math.abs(Math.sin(tt * speed * 0.5)) * 0.12 : Math.sin(tt * 2) * 0.03;
      parts.legs.forEach((l, i) => { l.rotation.x = moving ? Math.sin(tt * speed + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI : 0)) * 0.6 : 0; });
      parts.head.rotation.y = moving ? 0 : Math.sin(tt * 0.7) * 0.3;
      if (parts.tail) parts.tail.rotation.y = Math.sin(tt * 4) * 0.35;
      if (parts.lava) parts.lava.scale.setScalar(1 + Math.sin(tt * 6) * 0.15);
      if (parts.flame) { parts.flame.rotation.y = tt * 5; parts.flame.scale.setScalar(1 + Math.sin(tt * 9) * 0.2); }
      if (parts.core) parts.core.rotation.set(tt, tt * 1.3, 0);
      if (parts.tree) parts.tree.rotation.z = Math.sin(tt * 1.5) * 0.08;
      // jangdagi hamla harakati
      root.userData.lunge *= 0.88;
      parts.g.position.z = Math.sin(root.userData.lunge * Math.PI) * 0.8;
    },
  };
  return root;
}

// ───────────── O'yinchi ─────────────

function hashColor(str) {
  let h = 0;
  for (const ch of str) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return new THREE.Color().setHSL((h % 360) / 360, 0.6, 0.5);
}

export function createPlayer(name) {
  const root = new THREE.Group();
  const g = new THREE.Group();
  root.add(g);
  const cloth = mat(hashColor(name));
  const skin = mat(0xf2c29b);
  const pants = mat(0x2f3b55);
  g.add(mesh(new THREE.CapsuleGeometry(0.32, 0.5, 4, 8), cloth, 0, 1.15, 0));
  const head = new THREE.Group();
  head.position.set(0, 1.85, 0);
  head.add(mesh(new THREE.SphereGeometry(0.3, 14, 10), skin));
  for (const s of [-1, 1]) {
    const e = eye(0.06); e.position.set(s * 0.11, 0.03, 0.25); head.add(e);
  }
  // shlyapa (ovchi shlyapasi)
  const hatMat = mat(0x6b4a2b);
  head.add(mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 12), hatMat, 0, 0.2, 0));
  head.add(mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.3, 10), hatMat, 0, 0.35, 0));
  head.add(mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.06, 10), cloth, 0, 0.25, 0));
  g.add(head);
  // ryukzak
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.5, 0.22), mat(0x8b5a2b), 0, 1.2, -0.35));
  const limbs = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.42, 1.45, 0);
    arm.add(mesh(new THREE.CapsuleGeometry(0.09, 0.45, 3, 6), cloth, 0, -0.28, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), skin, 0, -0.6, 0));
    g.add(arm);
    const leg = new THREE.Group();
    leg.position.set(s * 0.16, 0.75, 0);
    leg.add(mesh(new THREE.CapsuleGeometry(0.11, 0.45, 3, 6), pants, 0, -0.33, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.2, 0.12, 0.3), mat(0x3b2a1a), 0, -0.68, 0.05));
    g.add(leg);
    limbs.push({ arm, leg, s });
  }
  root.userData = {
    update(t, moving, running, airborne) {
      const sp = running ? 14 : 9;
      for (const { arm, leg, s } of limbs) {
        const a = moving ? Math.sin(t * sp) * (running ? 0.9 : 0.6) * s : 0;
        leg.rotation.x = airborne ? -0.5 * s : a;
        arm.rotation.x = airborne ? -1.2 : -a;
      }
      g.position.y = moving && !airborne ? Math.abs(Math.sin(t * sp)) * 0.08 : 0;
    },
  };
  return root;
}

// ───────────── Yorliqlar ─────────────

export function makeLabel(text, { color = '#ffffff', bg = 'rgba(10,20,35,0.6)', scale = 1 } = {}) {
  const canvas = document.createElement('canvas');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sprite.renderOrder = 10;
  sprite.userData.set = (txt) => {
    const ctx = canvas.getContext('2d');
    const font = 'bold 34px system-ui, sans-serif';
    ctx.font = font;
    const lines = String(txt).split('\n');
    const w = Math.min(900, Math.max(...lines.map((l) => ctx.measureText(l).width)) + 40);
    const h = lines.length * 44 + 18;
    canvas.width = w; canvas.height = h;
    ctx.font = font;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 18);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    lines.forEach((l, i) => ctx.fillText(l, w / 2, 9 + 22 + i * 44));
    tex.needsUpdate = true;
    const k = 0.0065 * scale;
    sprite.scale.set(w * k, h * k, 1);
  };
  sprite.userData.set(text);
  return sprite;
}
