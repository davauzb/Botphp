// Ochiq dunyo: relyef, suv, o'rmon, qishloq, favvora, fonuslar, bulutlar.
// Osmon, yorug'lik va kun/tun — sky.js da.
import * as THREE from 'three';
import { heightAt, WORLD_R, WATER_Y, FOUNTAIN, HOUSES, VILLAGE_R, mulberry32 } from '../../shared/game.js';
import { toon, addOutline, GLSL_HEIGHT } from './fx.js';

export function buildWorld(scene) {
  const colliders = [];   // {x, z, r}
  const animated = [];
  const nightGlow = [];   // tunda yonadigan materiallar: [material, maxIntensity]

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
    const n = rnd() * 0.05;
    if (y < WATER_Y + 0.8) c.setRGB(0.78 + n, 0.66 + n, 0.42);
    else if (y < 7) c.setRGB(0.22 + n, 0.55 + n, 0.12);
    else if (y < 15) c.setRGB(0.13 + n, 0.4 + n, 0.1);
    else if (y < 24) c.setRGB(0.42 + n, 0.4 + n, 0.36);
    else c.setRGB(0.92, 0.95, 1.0);
    const d = Math.hypot(x, z);
    if (d < VILLAGE_R - 4) c.setRGB(0.3 + n, 0.6 + n, 0.16);
    colors.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, toon(0xffffff, { vertexColors: true }));
  terrain.receiveShadow = true;
  scene.add(terrain);

  // ── Suv: chuqurlikka qarab rang, qirg'oqda ko'pik, to'lqinlar va quyosh aksi ──
  const waterU = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uLight: { value: 1 },
    uSky: { value: new THREE.Color(0xcde8ff) },
    uFogColor: { value: new THREE.Color() }, uFogNear: { value: 90 }, uFogFar: { value: 330 },
  };
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size, 1, 1),
    new THREE.ShaderMaterial({
      uniforms: waterU, transparent: true, depthWrite: false,
      defines: { WORLD_R: WORLD_R.toFixed(1), VILLAGE_R: VILLAGE_R.toFixed(1), WATER_Y: WATER_Y.toFixed(1) },
      vertexShader: /* glsl */`
        varying vec3 vWorld; varying float vFog;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vWorld = w.xyz;
          vec4 mv = viewMatrix * w;
          vFog = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: GLSL_HEIGHT + /* glsl */`
        uniform float uTime, uLight; uniform vec3 uSunDir, uSky, uFogColor; uniform float uFogNear, uFogFar;
        varying vec3 vWorld; varying float vFog;
        void main() {
          vec2 p = vWorld.xz;
          float depth = WATER_Y - heightAt(p);
          if (depth < -0.3) discard;
          float t = uTime;
          vec3 n = normalize(vec3(
            cos(p.x * 0.35 + t * 1.1) * 0.06 + cos(p.x * 1.3 + p.y * 0.7 + t * 2.0) * 0.03,
            1.0,
            sin(p.y * 0.3 + t * 0.9) * 0.06 + sin(p.y * 1.1 - p.x * 0.6 + t * 1.7) * 0.03));
          vec3 v = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(v, n), 0.0), 3.0);
          vec3 shallow = vec3(0.05, 0.62, 0.66), deep = vec3(0.01, 0.16, 0.42);
          vec3 col = mix(shallow, deep, smoothstep(0.0, 4.5, depth));
          col = mix(col, uSky, fres * 0.3);
          // toon uslubidagi yaltiroq dog'lar
          float spec = pow(max(dot(reflect(-uSunDir, n), v), 0.0), 120.0);
          col += vec3(1.0, 0.95, 0.8) * step(0.35, spec) * 2.2 * step(0.0, uSunDir.y);
          col *= uLight;
          // qirg'oqdagi ko'pik
          float foamLine = 0.16 + sin(t * 1.6 + p.x * 0.3 + p.y * 0.2) * 0.07;
          float foam = 1.0 - smoothstep(foamLine - 0.06, foamLine, depth);
          col = mix(col, vec3(0.95, 0.98, 1.0) * max(uLight, 0.35), foam * 0.85);
          float alpha = mix(0.55, 0.88, smoothstep(0.0, 3.0, depth));
          alpha = max(alpha, foam * 0.9);
          col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, vFog));
          gl_FragColor = vec4(col, alpha);
          #include <colorspace_fragment>
        }`,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = WATER_Y;
  water.renderOrder = 1;
  scene.add(water);
  animated.push((t) => { water.position.y = WATER_Y + Math.sin(t * 0.8) * 0.06; });

  // ── Qishloq yo'llari ──
  const pathMat = toon(0xcbb487);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(8.5, 40), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  scene.add(plaza);
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.1, 40), toon(0xa8926a));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  scene.add(ring);
  for (let a = 0; a < 4; a++) {
    const ang = a * Math.PI / 2 + Math.PI / 4;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(3, VILLAGE_R + 6), pathMat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = ang;
    road.position.set(Math.sin(ang) * (VILLAGE_R + 6) / 2, 0.02, Math.cos(ang) * (VILLAGE_R + 6) / 2);
    road.receiveShadow = true;
    scene.add(road);
  }

  // ── Uylar (eshigi favvoraga qaragan) ──
  for (const h of HOUSES) {
    const g = new THREE.Group();
    const walls = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, h.d), toon(h.color));
    walls.position.y = h.h / 2;
    const beamMat = toon(0x6b4a2b);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, h.h, 0.3), beamMat);
      beam.position.set(sx * (h.w / 2 - 0.1), h.h / 2, sz * (h.d / 2 - 0.1));
      g.add(beam);
    }
    const diag = Math.hypot(h.w, h.d);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(diag / 2 + 0.6, 2.4, 4), toon(h.roof));
    roof.position.y = h.h + 1.2;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(h.w / diag * 1.41, 1, h.d / diag * 1.41);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.1), toon(0x6b4423));
    door.position.set(0, 0.95, h.d / 2 + 0.03);
    const winMat = toon(0xbfe6ff, { emissive: 0xffb347, emissiveIntensity: 0 });
    nightGlow.push([winMat, 2.2]);
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.1), winMat);
      win.position.set(s * h.w * 0.3, h.h * 0.6, h.d / 2 + 0.03);
      win.userData.noOutline = true;
      g.add(win);
    }
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), toon(0x8a6a5a));
    chimney.position.set(h.w * 0.25, h.h + 1.4, -h.d * 0.15);
    g.add(walls, roof, door, chimney);
    addOutline(g, 0.05);
    g.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(h.x, 0, h.z);
    g.rotation.y = Math.atan2(FOUNTAIN.x - h.x, FOUNTAIN.z - h.z);
    scene.add(g);
    colliders.push({ x: h.x, z: h.z, r: Math.max(h.w, h.d) / 2 + 0.5 });
  }

  // ── Fonuslar (tunda yonadi) ──
  const lanternMat = toon(0xffe2a0, { emissive: 0xffa53a, emissiveIntensity: 0.2 });
  nightGlow.push([lanternMat, 3.2]);
  for (let i = 0; i < 8; i++) {
    const ang = i * Math.PI / 4 + Math.PI / 8;
    const x = Math.sin(ang) * 10.5, z = Math.cos(ang) * 10.5;
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3, 6), toon(0x3a3340));
    pole.position.y = 1.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.35, 4), toon(0x3a3340));
    cap.position.y = 3.45;
    cap.rotation.y = Math.PI / 4;
    const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.42), lanternMat);
    lantern.position.y = 3.05;
    lantern.userData.noOutline = true;
    lamp.add(pole, cap, lantern);
    addOutline(lamp, 0.03);
    lamp.traverse((o) => { if (o.isMesh && !o.userData.isOutline) o.castShadow = true; });
    lamp.position.set(x, 0, z);
    scene.add(lamp);
    colliders.push({ x, z, r: 0.3 });
  }
  const villageLight = new THREE.PointLight(0xffb060, 0, 30, 1.2);
  villageLight.position.set(0, 5, 0);
  scene.add(villageLight);

  // ── Davolovchi favvora ──
  const fountain = new THREE.Group();
  const stone = toon(0xbdb6a8);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.8, 20), stone);
  basin.position.y = 0.4;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.1, 24), toon(0x6fe6ff, { emissive: 0x1aa6c9, emissiveIntensity: 0.45 }));
  fWater.position.y = 0.75;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, 8), stone);
  pillar.position.y = 1.5;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), toon(0xff8fd0, { emissive: 0xff4fa8, emissiveIntensity: 1.5 }));
  crystal.position.y = 3.4;
  const light = new THREE.PointLight(0xff7fc8, 12, 14, 1.6);
  light.position.y = 3.4;
  fountain.add(basin, fWater, pillar, crystal, light);
  addOutline(fountain, 0.04);
  fountain.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = true; o.receiveShadow = true; } });
  fountain.position.set(FOUNTAIN.x, 0, FOUNTAIN.z);
  scene.add(fountain);
  colliders.push({ x: FOUNTAIN.x, z: FOUNTAIN.z, r: FOUNTAIN.r + 0.4 });
  // favvora atrofida aylanib uchadigan uchqunlar
  const sparkGeo = new THREE.BufferGeometry();
  const sparkN = 40;
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkN * 3), 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: new THREE.Color(1.8, 0.9, 1.6), size: 0.12, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sparks.frustumCulled = false;
  scene.add(sparks);
  animated.push((t) => {
    crystal.rotation.y = t * 1.2;
    crystal.position.y = 3.4 + Math.sin(t * 2) * 0.2;
    light.intensity = 10 + Math.sin(t * 3) * 3;
    const a = sparkGeo.attributes.position;
    for (let i = 0; i < sparkN; i++) {
      const k = (t * 0.25 + i / sparkN) % 1;
      const ang = i * 2.4 + t * 0.8;
      const r = 0.8 + k * 1.6;
      a.setXYZ(i, Math.cos(ang) * r, 1 + k * 3.5, Math.sin(ang) * r);
    }
    a.needsUpdate = true;
  });

  // ── O'rmon (instanced) ──
  const rand = mulberry32(12345);
  const trees = [];
  for (let i = 0; i < 2600 && trees.length < 900; i++) {
    const a = rand() * Math.PI * 2, r = VILLAGE_R + 8 + Math.sqrt(rand()) * (WORLD_R - VILLAGE_R + 20);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const y = heightAt(x, z);
    if (y < WATER_Y + 1 || y > 22) continue;
    const density = Math.sin(x * 0.03 + 1) * Math.cos(z * 0.035) + 0.3;
    if (rand() > density) continue;
    trees.push({ x, y, z, s: 0.8 + rand() * 0.8, pine: y > 9 || rand() < 0.3, rot: rand() * 6.28, hue: rand() });
  }
  const dummy = new THREE.Object3D();
  const pines = trees.filter((t) => t.pine), rounds = trees.filter((t) => !t.pine);
  const makeInst = (g, material, list, fn, { shadow = true, tint } = {}) => {
    const im = new THREE.InstancedMesh(g, material, list.length);
    list.forEach((t, i) => {
      dummy.rotation.set(0, 0, 0);
      fn(t);
      dummy.updateMatrix();
      im.setMatrixAt(i, dummy.matrix);
      if (tint) im.setColorAt(i, tint(t));
    });
    im.castShadow = shadow; im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  const leafTint = (base) => (t) => new THREE.Color(base).offsetHSL((t.hue - 0.5) * 0.06, 0, (t.hue - 0.5) * 0.1);
  makeInst(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 6), toon(0x7a4e2b), trees, (t) => { dummy.position.set(t.x, t.y + 1.2 * t.s, t.z); dummy.scale.setScalar(t.s); dummy.rotation.y = t.rot; });
  makeInst(new THREE.IcosahedronGeometry(1.7, 1), toon(0xffffff), rounds, (t) => { dummy.position.set(t.x, t.y + 3.3 * t.s, t.z); dummy.scale.set(t.s, t.s * 0.9, t.s); }, { tint: leafTint(0x3c9a36) });
  makeInst(new THREE.IcosahedronGeometry(1.1, 1), toon(0xffffff), rounds, (t) => { dummy.position.set(t.x + 0.6 * t.s, t.y + 4.2 * t.s, t.z + 0.3 * t.s); dummy.scale.setScalar(t.s); }, { tint: leafTint(0x5cbf45) });
  makeInst(new THREE.ConeGeometry(1.6, 2.6, 8), toon(0xffffff), pines, (t) => { dummy.position.set(t.x, t.y + 3 * t.s, t.z); dummy.scale.setScalar(t.s); }, { tint: leafTint(0x2a7038) });
  makeInst(new THREE.ConeGeometry(1.15, 2.1, 8), toon(0xffffff), pines, (t) => { dummy.position.set(t.x, t.y + 4.4 * t.s, t.z); dummy.scale.setScalar(t.s); }, { tint: leafTint(0x3a8a45) });
  for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });

  // ── Toshlar ──
  const rocks = [];
  for (let i = 0; i < 400 && rocks.length < 160; i++) {
    const a = rand() * 6.28, r = VILLAGE_R + 5 + rand() * (WORLD_R - VILLAGE_R);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
    if (y < WATER_Y - 1) continue;
    rocks.push({ x, y, z, s: 0.4 + rand() * 1.4, rot: rand() * 6.28 });
  }
  makeInst(new THREE.DodecahedronGeometry(1, 0), toon(0x9a958a), rocks, (t) => {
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
  const palette = [0xff6b8b, 0xffd23f, 0xffffff, 0xb57bff, 0xff9f43, 0x6fd3ff].map((h) => new THREE.Color(h));
  makeInst(new THREE.IcosahedronGeometry(0.13, 0), toon(0xffffff), flowers, (f) => { dummy.position.set(f.x, f.y + 0.45, f.z); dummy.scale.setScalar(1); }, { shadow: false, tint: () => palette[Math.floor(rand() * palette.length)] });

  // ── Bulutlar ──
  const cloudMat = toon(0xffffff, { transparent: true, opacity: 0.95 });
  const clouds = [];
  for (let i = 0; i < 28; i++) {
    const cg = new THREE.Group();
    const n = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(3 + rand() * 3, 2), cloudMat);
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
    colliders,
    /** @param {{day:number, night:number}} sky  @param {THREE.Vector3} sunDir */
    update(t, dt, sky, sunDir, fog) {
      for (const f of animated) f(t, dt);
      waterU.uTime.value = t;
      waterU.uSunDir.value.copy(sunDir);
      waterU.uLight.value = 0.3 + 0.7 * sky.day;
      waterU.uSky.value.copy(fog.color);
      waterU.uFogColor.value.copy(fog.color);
      waterU.uFogNear.value = fog.near;
      waterU.uFogFar.value = fog.far;
      const glow = THREE.MathUtils.smoothstep(sky.night, 0.25, 0.7);
      for (const [m, max] of nightGlow) m.emissiveIntensity = 0.15 + glow * max;
      villageLight.intensity = glow * 12;
      cloudMat.color.setRGB(0.35 + 0.65 * sky.day, 0.38 + 0.62 * sky.day, 0.5 + 0.5 * sky.day);
    },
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
