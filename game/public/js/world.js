// Ochiq dunyo: relyef, suv, o'rmon, qishloq, favvora, bulutlar, osmon.
import * as THREE from 'three';
import { heightAt, WORLD_R, WATER_Y, FOUNTAIN, HOUSES, VILLAGE_R, mulberry32 } from '/shared/game.js';

const mat = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: true, ...opts });

export function buildWorld(scene, { shadowSize = 2048 } = {}) {
  const colliders = [];   // {x, z, r}
  const animated = [];

  // ── Osmon ──
  const skyGeo = new THREE.SphereGeometry(900, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { top: { value: new THREE.Color(0x3d8be0) }, bottom: { value: new THREE.Color(0xcfe9ff) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 bottom; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.1,0.,1.); gl_FragColor = vec4(mix(bottom, top, h),1.); }',
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));
  scene.fog = new THREE.Fog(0xcfe9ff, 90, 330);

  // ── Yorug'lik ──
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5a7a3a, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const sc = sun.shadow.camera;
  sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 200;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ── Relyef ──
  const size = WORLD_R * 2 + 80;
  const seg = 230;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const rnd = mulberry32(7);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
    const n = rnd() * 0.06;
    if (y < WATER_Y + 0.8) c.setHex(0xdcc78f);
    else if (y < 7) c.setRGB(0.36 + n, 0.68 + n, 0.27);
    else if (y < 15) c.setRGB(0.27 + n, 0.55 + n, 0.22);
    else if (y < 24) c.setHex(0x8b8578).offsetHSL(0, 0, n);
    else c.setHex(0xf4f7fb);
    if (Math.hypot(x, z) < VILLAGE_R - 4) c.setRGB(0.45 + n, 0.72 + n, 0.33);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ── Suv ──
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    new THREE.MeshStandardMaterial({ color: 0x2f9be0, transparent: true, opacity: 0.72, roughness: 0.08, metalness: 0.2 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  water.receiveShadow = true;
  scene.add(water);
  animated.push((t) => { water.position.y = WATER_Y + Math.sin(t * 0.8) * 0.08; });

  // ── Qishloq yo'llari ──
  const pathMat = mat(0xcbb487, { flatShading: false });
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(8.5, 40), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  scene.add(plaza);
  for (let a = 0; a < 4; a++) {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(3, VILLAGE_R + 6), pathMat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = a * Math.PI / 2 + Math.PI / 4;
    const ang = a * Math.PI / 2 + Math.PI / 4;
    road.position.set(Math.sin(ang) * (VILLAGE_R + 6) / 2, 0.02, Math.cos(ang) * (VILLAGE_R + 6) / 2);
    road.receiveShadow = true;
    scene.add(road);
  }

  // ── Uylar ──
  for (const h of HOUSES) {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, h.d), mat(h.color));
    walls.position.y = h.h / 2;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(h.w, h.d) / 2 + 0.6, 2.4, 4), mat(h.roof));
    roof.position.y = h.h + 1.2;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(h.w / Math.hypot(h.w, h.d) * 1.41, 1, h.d / Math.hypot(h.w, h.d) * 1.41);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.1), mat(0x6b4423));
    door.position.set(0, 0.95, h.d / 2 + 0.03);
    const winMat = mat(0xbfe6ff, { emissive: 0x335577, emissiveIntensity: 0.4 });
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.1), winMat);
      win.position.set(s * h.w * 0.3, h.h * 0.6, h.d / 2 + 0.03);
      g.add(win);
    }
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), mat(0x8a6a5a));
    chimney.position.set(h.w * 0.25, h.h + 1.4, -h.d * 0.15);
    g.add(walls, roof, door, chimney);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(h.x, 0, h.z);
    g.rotation.y = Math.atan2(FOUNTAIN.x - h.x, FOUNTAIN.z - h.z); // eshik favvoraga qaraydi
    scene.add(g);
    colliders.push({ x: h.x, z: h.z, r: Math.max(h.w, h.d) / 2 + 0.5 });
  }

  // ── Davolovchi favvora ──
  const fountain = new THREE.Group();
  const stone = mat(0xbdb6a8);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.8, 16), stone);
  basin.position.y = 0.4;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 24), new THREE.MeshStandardMaterial({ color: 0x6fe6ff, emissive: 0x1aa6c9, emissiveIntensity: 0.6, transparent: true, opacity: 0.85 }));
  fWater.position.y = 0.75;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 8), stone);
  pillar.position.y = 1.5;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), new THREE.MeshStandardMaterial({ color: 0xff8fd0, emissive: 0xff4fa8, emissiveIntensity: 1.6, flatShading: true }));
  crystal.position.y = 3.4;
  const light = new THREE.PointLight(0xff7fc8, 25, 18, 1.6);
  light.position.y = 3.4;
  fountain.add(basin, fWater, pillar, crystal, light);
  fountain.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  fountain.position.set(FOUNTAIN.x, 0, FOUNTAIN.z);
  scene.add(fountain);
  colliders.push({ x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r + 0.4 });
  animated.push((t) => {
    crystal.rotation.y = t * 1.2;
    crystal.position.y = 3.4 + Math.sin(t * 2) * 0.2;
    light.intensity = 22 + Math.sin(t * 3) * 6;
  });

  // ── O'rmon (instanced) ──
  const rand = mulberry32(12345);
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 900; i++) {
    const a = rand() * Math.PI * 2, r = VILLAGE_R + 8 + Math.sqrt(rand()) * (WORLD_R - VILLAGE_R + 20);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = heightAt(x, z);
    if (y < WATER_Y + 1 || y > 22) continue;
    // o'rmonlar to'da-to'da bo'lsin
    const density = Math.sin(x * 0.03 + 1) * Math.cos(z * 0.035) + 0.3;
    if (rand() > density) continue;
    trees.push({ x, y, z, s: 0.8 + rand() * 0.8, pine: y > 9 || rand() < 0.3, rot: rand() * 6.28 });
  }
  const dummy = new THREE.Object3D();
  const pines = trees.filter((t) => t.pine), rounds = trees.filter((t) => !t.pine);
  const makeInst = (geo, material, list, fn) => {
    const im = new THREE.InstancedMesh(geo, material, list.length);
    list.forEach((t, i) => { fn(t); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.castShadow = true; im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  const trunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.4, 6);
  const trunkMat = mat(0x6b4423);
  makeInst(trunkGeo, trunkMat, trees, (t) => { dummy.position.set(t.x, t.y + 1.2 * t.s, t.z); dummy.scale.setScalar(t.s); dummy.rotation.set(0, t.rot, 0); });
  makeInst(new THREE.IcosahedronGeometry(1.7, 0), mat(0x3f9e3a), rounds, (t) => { dummy.position.set(t.x, t.y + 3.3 * t.s, t.z); dummy.scale.set(t.s, t.s * 0.95, t.s); });
  makeInst(new THREE.IcosahedronGeometry(1.1, 0), mat(0x56b847), rounds, (t) => { dummy.position.set(t.x + 0.6 * t.s, t.y + 4.2 * t.s, t.z + 0.3 * t.s); dummy.scale.setScalar(t.s); });
  makeInst(new THREE.ConeGeometry(1.6, 2.6, 7), mat(0x2f7a3b), pines, (t) => { dummy.position.set(t.x, t.y + 3 * t.s, t.z); dummy.scale.setScalar(t.s); });
  makeInst(new THREE.ConeGeometry(1.15, 2.1, 7), mat(0x3a8c45), pines, (t) => { dummy.position.set(t.x, t.y + 4.4 * t.s, t.z); dummy.scale.setScalar(t.s); });
  for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });

  // ── Toshlar ──
  const rocks = [];
  for (let i = 0; i < 400 && rocks.length < 160; i++) {
    const a = rand() * 6.28, r = VILLAGE_R + 5 + rand() * (WORLD_R - VILLAGE_R);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
    if (y < WATER_Y - 1) continue;
    rocks.push({ x, y, z, s: 0.4 + rand() * 1.4, rot: rand() * 6.28 });
  }
  makeInst(new THREE.DodecahedronGeometry(1, 0), mat(0x9a958a), rocks, (t) => {
    dummy.position.set(t.x, t.y + 0.2 * t.s, t.z); dummy.rotation.set(t.rot, t.rot * 2, 0); dummy.scale.set(t.s, t.s * 0.7, t.s);
  });
  for (const t of rocks) if (t.s > 0.8) colliders.push({ x: t.x, z: t.z, r: t.s * 0.8 });

  // ── Gullar ──
  const flowers = [];
  for (let i = 0; i < 3000 && flowers.length < 900; i++) {
    const a = rand() * 6.28, r = 6 + rand() * (WORLD_R - 20);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
    if (y < WATER_Y + 1 || y > 10 || Math.hypot(x, z) < VILLAGE_R + 2) continue;
    flowers.push({ x, y, z });
  }
  const fl = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.12, 0), mat(0xffffff, { emissive: 0x222222 }), flowers.length);
  const palette = [0xff6b8b, 0xffd23f, 0xffffff, 0xb57bff, 0xff9f43, 0x6fd3ff].map((h) => new THREE.Color(h));
  flowers.forEach((f, i) => {
    dummy.position.set(f.x, f.y + 0.25, f.z); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
    fl.setMatrixAt(i, dummy.matrix);
    fl.setColorAt(i, palette[Math.floor(rand() * palette.length)]);
  });
  scene.add(fl);

  // ── Bulutlar ──
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 28; i++) {
    const cg = new THREE.Group();
    const n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + rand() * 3, 1), cloudMat);
      m.position.set(k * 3.5 - n * 1.7, rand() * 2, rand() * 3);
      cg.add(m);
    }
    cg.position.set((rand() - 0.5) * 500, 70 + rand() * 30, (rand() - 0.5) * 500);
    scene.add(cg);
    clouds.push(cg);
  }
  animated.push((t, dt) => {
    for (const cl of clouds) {
      cl.position.x += dt * 2;
      if (cl.position.x > 260) cl.position.x = -260;
    }
  });

  return {
    sun, colliders,
    update(t, dt) { for (const f of animated) f(t, dt); },
  };
}

/** Kolliziya: o'yinchini to'siqlardan itarib chiqaradi */
export function resolveCollisions(pos, colliders, radius = 0.45) {
  for (const c of colliders) {
    const dx = pos.x - c.x, dz = pos.z - c.z;
    const min = c.r + radius;
    if (Math.abs(dx) > min || Math.abs(dz) > min) continue;
    const d = Math.hypot(dx, dz);
    if (d < min && d > 1e-4) {
      pos.x = c.x + dx / d * min;
      pos.z = c.z + dz / d * min;
    }
  }
}
