// Ochiq dunyo: relyef, suv, o'rmon, qishloq, favvora, fonuslar, bulutlar.
// Osmon, yorug'lik va kun/tun — sky.js da.
import * as THREE from 'three';
import { heightAt, WORLD_R, WATER_Y, FOUNTAIN, HOUSES, VILLAGE_R, mulberry32 } from '../../shared/game.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { toon, mat, addOutline, GLSL_HEIGHT, REAL } from './fx.js';
import { surface, leaves, needles } from './textures.js';

export function buildWorld(scene, { lowQuality = false } = {}) {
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
  if (REAL) geo.setAttribute('aSplat', splatWeights(geo));
  const terrain = new THREE.Mesh(geo, REAL ? terrainMaterial() : toon(0xffffff, { vertexColors: true }));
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
      defines: { WORLD_R: WORLD_R.toFixed(1), VILLAGE_R: VILLAGE_R.toFixed(1), WATER_Y: WATER_Y.toFixed(1), ...(REAL ? { REAL: 1 } : {}) },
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
        #ifdef REAL
          // mayda to'lqinchalar (ko'p qatlamli) va Fresnel aks
          n = normalize(n + vec3(
            sin(p.x * 3.1 + p.y * 1.7 + t * 3.1) * 0.025 + sin(p.x * 7.3 - p.y * 4.1 + t * 4.7) * 0.012,
            0.0,
            cos(p.y * 2.9 - p.x * 1.3 + t * 2.7) * 0.025 + cos(p.y * 6.7 + p.x * 3.9 + t * 5.3) * 0.012));
          float fres = 0.02 + 0.98 * pow(1.0 - max(dot(v, n), 0.0), 5.0);
          vec3 shallow = vec3(0.09, 0.32, 0.30), deep = vec3(0.01, 0.06, 0.12);
          vec3 col = mix(shallow, deep, smoothstep(0.0, 5.0, depth));
          vec3 refl = mix(uSky * 1.05, uSky * 0.6, clamp(reflect(-v, n).y, 0.0, 1.0));
          col = mix(col, refl, clamp(fres * 1.4, 0.0, 0.85));
          float spec = pow(max(dot(reflect(-uSunDir, n), v), 0.0), 600.0) * 18.0 + pow(max(dot(reflect(-uSunDir, n), v), 0.0), 60.0) * 0.25;
          col += vec3(1.0, 0.93, 0.8) * spec * step(0.0, uSunDir.y);
          col *= uLight;
          float foamLine = 0.12 + sin(t * 1.6 + p.x * 0.3 + p.y * 0.2) * 0.05;
          float foamNoise = 0.6 + 0.4 * sin(p.x * 4.0 + t) * sin(p.y * 3.7 - t * 1.3);
          float foam = (1.0 - smoothstep(foamLine - 0.08, foamLine, depth)) * foamNoise;
          col = mix(col, vec3(0.85, 0.9, 0.92) * max(uLight, 0.3), foam * 0.6);
          float alpha = mix(0.35, 0.92, smoothstep(0.0, 2.5, depth));
          alpha = max(alpha, fres);
        #else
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
        #endif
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
  // realistik rejimda yo'llar relyef shaderida tuproq bo'lib chiziladi, maydon — tosh yotqizilgan
  const pathMat = REAL ? mat(0xc9bba0, { surface: 'stone', repeat: 3, normalScale: 1.2 }) : toon(0xcbb487);
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(8.5, 40), pathMat);
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.y = 0.03;
  plaza.receiveShadow = true;
  scene.add(plaza);
  const ring = new THREE.Mesh(new THREE.RingGeometry(8.5, 9.1, 40), REAL ? mat(0x8a8276, { surface: 'stone', repeat: 6 }) : toon(0xa8926a));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  scene.add(ring);
  for (let a = 0; a < (REAL ? 0 : 4); a++) {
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
    const walls = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, h.d), REAL ? mat(new THREE.Color(h.color).lerp(new THREE.Color(0xe8dcc4), 0.55), { surface: 'plaster', repeat: [h.w / 3, h.h / 3] }) : toon(h.color));
    walls.position.y = h.h / 2;
    const beamMat = REAL ? mat(0x5a3f28, { surface: 'wood', repeat: [0.3, 1] }) : toon(0x6b4a2b);
    if (REAL) {
      // tosh poydevor va gorizontal to'sinlar
      const base = new THREE.Mesh(new THREE.BoxGeometry(h.w + 0.3, 0.6, h.d + 0.3), mat(0x8c857a, { surface: 'stone', repeat: [h.w / 2, 0.4] }));
      base.position.y = 0.3;
      g.add(base);
      for (const y of [0.62, h.h - 0.12]) {
        const bw = new THREE.Mesh(new THREE.BoxGeometry(h.w + 0.06, 0.24, h.d + 0.06), beamMat);
        bw.position.y = y;
        g.add(bw);
      }
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.3, h.h, 0.3), beamMat);
      beam.position.set(sx * (h.w / 2 - 0.1), h.h / 2, sz * (h.d / 2 - 0.1));
      g.add(beam);
    }
    const diag = Math.hypot(h.w, h.d);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(diag / 2 + 0.6, 2.4, 4, 1), REAL ? mat(new THREE.Color(h.roof).multiplyScalar(0.8), { surface: 'roof', repeat: [4, 2], normalScale: 1.5 }) : toon(h.roof));
    roof.position.y = h.h + 1.2;
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(h.w / diag * 1.41, 1, h.d / diag * 1.41);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.9, 0.1), REAL ? mat(0x6b4423, { surface: 'wood', repeat: [1, 1] }) : toon(0x6b4423));
    door.position.set(0, 0.95, h.d / 2 + 0.03);
    const winMat = REAL
      ? mat(0x40505a, { emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.05, metalness: 0.1, clearcoat: 1, unique: true })
      : toon(0xbfe6ff, { emissive: 0xffb347, emissiveIntensity: 0 });
    nightGlow.push([winMat, 2.2]);
    for (const s of [-1, 1]) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.1), winMat);
      win.position.set(s * h.w * 0.3, h.h * 0.6, h.d / 2 + 0.03);
      win.userData.noOutline = true;
      g.add(win);
      if (REAL) {
        // deraza romi va tokcha
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.08), beamMat);
        frame.position.set(s * h.w * 0.3, h.h * 0.6, h.d / 2 + 0.01);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.8, 0.14), beamMat);
        cross.position.set(s * h.w * 0.3, h.h * 0.6, h.d / 2 + 0.04);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.08, 0.28), beamMat);
        sill.position.set(s * h.w * 0.3, h.h * 0.6 - 0.5, h.d / 2 + 0.1);
        g.add(frame, cross, sill);
      }
    }
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.4, 0.5), REAL ? mat(0x8a7a6e, { surface: 'stone', repeat: [0.4, 1] }) : toon(0x8a6a5a));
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
  const lanternMat = REAL
    ? mat(0x8a7350, { emissive: 0xffa53a, emissiveIntensity: 0.2, roughness: 0.15, clearcoat: 1, unique: true })
    : toon(0xffe2a0, { emissive: 0xffa53a, emissiveIntensity: 0.2 });
  const ironMat = REAL ? mat(0x2a2a2e, { surface: 'metal', metalness: 0.85, roughness: 0.45 }) : toon(0x3a3340);
  nightGlow.push([lanternMat, REAL ? 2.2 : 3.2]);
  for (let i = 0; i < 8; i++) {
    const ang = i * Math.PI / 4 + Math.PI / 8;
    const x = Math.sin(ang) * 10.5, z = Math.cos(ang) * 10.5;
    const lamp = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3, REAL ? 12 : 6), ironMat);
    pole.position.y = 1.5;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.35, 4), ironMat);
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
  const stone = REAL ? mat(0xb5ad9e, { surface: 'stone', repeat: [4, 1] }) : toon(0xbdb6a8);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.8, REAL ? 40 : 20), stone);
  basin.position.y = 0.4;
  const fWater = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, REAL ? 0.06 : 0.1, REAL ? 40 : 24), REAL
    ? mat(0x1d6a78, { emissive: 0x0c6f86, emissiveIntensity: 0.35, roughness: 0.04, metalness: 0.2, clearcoat: 1 })
    : toon(0x6fe6ff, { emissive: 0x1aa6c9, emissiveIntensity: 0.45 }));
  fWater.position.y = REAL ? 0.8 : 0.75;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 2.2, REAL ? 16 : 8), REAL ? mat(0xb5ad9e, { surface: 'stone', repeat: [1, 1] }) : stone);
  pillar.position.y = 1.5;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6), REAL
    ? mat(0xff9fd8, { emissive: 0xff4fa8, emissiveIntensity: 1.1, roughness: 0.08, clearcoat: 1, iridescence: 0.6 })
    : toon(0xff8fd0, { emissive: 0xff4fa8, emissiveIntensity: 1.5 }));
  crystal.position.y = 3.4;
  const light = new THREE.PointLight(0xff7fc8, 12, 14, 1.6);
  light.position.y = 3.4;
  fountain.add(basin, fWater, pillar, crystal, light);
  addOutline(fountain, 0.04);
  fountain.traverse((o) => { if (o.isMesh && !o.userData.isOutline) { o.castShadow = true; o.receiveShadow = true; } });
  fWater.castShadow = fWater.receiveShadow = false; // tekis suv yuzasida soya chiziqlari chiqmasin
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
  if (REAL) {
    // bargli daraxt: po'stloqli tana + shoxlar + barg «kartalari» to'plami
    const place = (t) => { dummy.position.set(t.x, t.y - 0.1, t.z); dummy.scale.setScalar(t.s); dummy.rotation.y = t.rot; };
    const foliage = (tex) => mat(0xffffff, {
      map: tex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.92, envMapIntensity: 0.4, alphaToCoverage: !lowQuality,
      shadowSide: THREE.DoubleSide, unique: true,
    });
    const leafMat = foliage(leaves()), needleMat = foliage(needles());
    const barkMat = mat(0x6e5a48, { surface: 'bark', repeat: [2, 3], normalScale: 1.5 });
    const cards = lowQuality ? 0.5 : 1;
    makeInst(roundTrunk(), barkMat, rounds, place);
    makeInst(roundCrown(rand, cards), leafMat, rounds, place, { tint: leafTint(0x9ab878) });
    makeInst(pineTrunk(), barkMat, pines, place);
    makeInst(pineCrown(rand, cards), needleMat, pines, place, { tint: leafTint(0xc8e090) });
  } else {
  makeInst(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 6), toon(0x7a4e2b), trees, (t) => { dummy.position.set(t.x, t.y + 1.2 * t.s, t.z); dummy.scale.setScalar(t.s); dummy.rotation.y = t.rot; });
  makeInst(new THREE.IcosahedronGeometry(1.7, 1), toon(0xffffff), rounds, (t) => { dummy.position.set(t.x, t.y + 3.3 * t.s, t.z); dummy.scale.set(t.s, t.s * 0.9, t.s); }, { tint: leafTint(0x3c9a36) });
  makeInst(new THREE.IcosahedronGeometry(1.1, 1), toon(0xffffff), rounds, (t) => { dummy.position.set(t.x + 0.6 * t.s, t.y + 4.2 * t.s, t.z + 0.3 * t.s); dummy.scale.setScalar(t.s); }, { tint: leafTint(0x5cbf45) });
  makeInst(new THREE.ConeGeometry(1.6, 2.6, 8), toon(0xffffff), pines, (t) => { dummy.position.set(t.x, t.y + 3 * t.s, t.z); dummy.scale.setScalar(t.s); }, { tint: leafTint(0x2a7038) });
  makeInst(new THREE.ConeGeometry(1.15, 2.1, 8), toon(0xffffff), pines, (t) => { dummy.position.set(t.x, t.y + 4.4 * t.s, t.z); dummy.scale.setScalar(t.s); }, { tint: leafTint(0x3a8a45) });
  }
  for (const t of trees) colliders.push({ x: t.x, z: t.z, r: 0.45 * t.s });

  // ── Toshlar ──
  const rocks = [];
  for (let i = 0; i < 400 && rocks.length < 160; i++) {
    const a = rand() * 6.28, r = VILLAGE_R + 5 + rand() * (WORLD_R - VILLAGE_R);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = heightAt(x, z);
    if (y < WATER_Y - 1) continue;
    rocks.push({ x, y, z, s: 0.4 + rand() * 1.4, rot: rand() * 6.28 });
  }
  if (REAL) {
    const rockMat = mat(0xffffff, { surface: 'stone', vertexColors: true, normalScale: 1.4, roughness: 0.92 });
    for (let v = 0; v < 3; v++) {
      makeInst(rockGeometry(v * 17.3 + 3), rockMat, rocks.filter((_, i) => i % 3 === v), (t) => {
        dummy.position.set(t.x, t.y + 0.05 * t.s, t.z); dummy.rotation.set(0, t.rot, 0); dummy.scale.set(t.s, t.s * 0.85, t.s * 1.1);
      });
    }
  } else {
  makeInst(new THREE.DodecahedronGeometry(1, 0), toon(0x9a958a), rocks, (t) => {
    dummy.position.set(t.x, t.y + 0.2 * t.s, t.z); dummy.rotation.set(t.rot, t.rot * 2, 0); dummy.scale.set(t.s, t.s * 0.7, t.s);
  });
  }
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
  if (REAL) {
    const fl = flowers.map((f) => ({ ...f, rot: rand() * 6.28, s: 0.7 + rand() * 0.6, c: palette[Math.floor(rand() * palette.length)] }));
    const putF = (f) => { dummy.position.set(f.x, f.y - 0.05, f.z); dummy.rotation.set(0, f.rot, 0); dummy.scale.setScalar(f.s); };
    makeInst(flowerStems(), mat(0x3f6b22, { roughness: 0.8, side: THREE.DoubleSide }), fl, putF, { shadow: false });
    makeInst(flowerHeads(), mat(0xffffff, { vertexColors: true, roughness: 0.55, sheen: 1, sheenColor: 0xffffff, side: THREE.DoubleSide }), fl, putF, { shadow: false, tint: (f) => f.c });
  } else {
  makeInst(new THREE.IcosahedronGeometry(0.13, 0), toon(0xffffff), flowers, (f) => { dummy.position.set(f.x, f.y + 0.45, f.z); dummy.scale.setScalar(1); }, { shadow: false, tint: () => palette[Math.floor(rand() * palette.length)] });
  }

  // ── Bulutlar ──
  const cloudMat = toon(0xffffff, { transparent: true, opacity: 0.95 });
  const clouds = [];
  for (let i = 0; i < (REAL ? 0 : 28); i++) {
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

// ═════════════ Realistik rejim uchun yordamchilar ═════════════

// Oddiy 3D qiymat shovqini (toshlar shakli va mox uchun)
function hash3(x, y, z) {
  const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return h - Math.floor(h);
}
function vnoise3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t) => t * t * (3 - 2 * t);
  const u = s(xf), v = s(yf), w = s(zf);
  const L = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
    L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v), w);
}
const fbm3 = (x, y, z, oct = 4) => {
  let a = 0, amp = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { a += vnoise3(x * f, y * f, z * f) * amp; f *= 2.03; amp *= 0.5; }
  return a;
};
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Relyef qatlamlari og'irligi: (qum, tuproq, qoya, qor); qolgani — o't */
function splatWeights(geo) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const w = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const slope = 1 - nor.getY(i);
    const n = fbm3(x * 0.04, 0, z * 0.04, 3);
    const snow = smooth(21, 26, y + n * 4);
    const rock = Math.max(smooth(0.18, 0.34, slope + (n - 0.5) * 0.1), smooth(15, 21, y + n * 5)) * (1 - snow);
    const sand = (1 - smooth(WATER_Y + 0.4, WATER_Y + 1.8, y + n * 0.8)) * (1 - rock);
    const dirt = smooth(0.66, 0.76, n) * 0.8 * (1 - rock) * (1 - sand) * (1 - snow);
    w.set([sand, dirt, rock, snow], i * 4);
  }
  return new THREE.BufferAttribute(w, 4);
}

/** Relyef materiali: 5 ta tekstura vertex og'irliklari bo'yicha aralashtiriladi, yo'llar shaderda chiziladi */
function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  const T = (n) => surface(n);
  const uni = {
    tGrass: { value: T('grass').map }, tDirt: { value: T('dirt').map }, tRock: { value: T('rock').map },
    tSand: { value: T('sand').map }, tSnow: { value: T('snow').map },
    nGrass: { value: T('grass').normal }, nDirt: { value: T('dirt').normal }, nRock: { value: T('rock').normal },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.defines = { ...sh.defines, VILLAGE_R: VILLAGE_R.toFixed(1) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSplat; varying vec4 vSplat; varying vec3 vTW; varying vec3 vNW;')
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vSplat = aSplat;
        vTW = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vNW = normalize(mat3(modelMatrix) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        uniform sampler2D tGrass, tDirt, tRock, tSand, tSnow, nGrass, nDirt, nRock;
        varying vec4 vSplat; varying vec3 vTW; varying vec3 vNW;
        // ikki xil o'lchamda o'qish — takrorlanish sezilmasin
        vec4 tex2(sampler2D t, vec2 uv) { return mix(texture2D(t, uv), texture2D(t, uv * 0.29 + 0.37), 0.4); }
        float roadMask(vec2 p) {
          float d = length(p);
          float r = min(abs(p.x - p.y), abs(p.x + p.y)) * 0.7071;
          r += sin(d * 0.55) * 0.25 + sin(d * 1.7 + p.x) * 0.1;
          float road = (1.0 - smoothstep(1.2, 2.0, r)) * (1.0 - smoothstep(VILLAGE_R + 3.0, VILLAGE_R + 8.0, d));
          return max(road, 1.0 - smoothstep(9.2, 10.5, d));
        }`)
      .replace('#include <map_fragment>', /* glsl */`
        vec2 tuv = vTW.xz * 0.21;
        vec4 w = vSplat;
        float road = roadMask(vTW.xz);
        w.y = max(w.y, road * 0.95); w.x *= 1.0 - road; w.z *= 1.0 - road;
        float wg = clamp(1.0 - w.x - w.y - w.z - w.w, 0.0, 1.0);
        // qoya — uch tomonlama (triplanar) proyeksiya: tik yonbag'irda cho'zilmaydi
        vec3 bw = pow(abs(normalize(vNW)), vec3(4.0)); bw /= bw.x + bw.y + bw.z;
        vec3 rp = vTW * 0.12;
        vec4 cR = texture2D(tRock, rp.zy) * bw.x + texture2D(tRock, rp.xz) * bw.y + texture2D(tRock, rp.xy) * bw.z;
        cR = mix(cR, texture2D(tRock, rp.zy * 0.31) * bw.x + texture2D(tRock, rp.xz * 0.31) * bw.y + texture2D(tRock, rp.xy * 0.31) * bw.z, 0.4);
        vec3 nR = texture2D(nRock, rp.zy).xyz * bw.x + texture2D(nRock, rp.xz).xyz * bw.y + texture2D(nRock, rp.xy).xyz * bw.z;
        vec4 cG = tex2(tGrass, tuv), cD = tex2(tDirt, tuv), cS = tex2(tSand, tuv), cN = texture2D(tSnow, tuv);
        // balandlikka qarab keskin chegara (tosh yoriqlariga tuproq, o't orasiga qum)
        vec4 hw = vec4(w.x * (0.6 + cS.g), w.y * (0.5 + cD.r * 1.5), w.z * (0.6 + cR.r * 1.2), w.w * (0.8 + cN.r));
        float hg = wg * (0.6 + cG.g * 1.2);
        float mx = max(max(max(hw.x, hw.y), max(hw.z, hw.w)), hg) - 0.18;
        hw = max(hw - mx, 0.0); hg = max(hg - mx, 0.0);
        float sum = hw.x + hw.y + hw.z + hw.w + hg + 1e-4;
        vec3 tcol = (cG.rgb * hg + cS.rgb * hw.x + cD.rgb * hw.y + cR.rgb * hw.z + cN.rgb * hw.w) / sum;
        float macro = texture2D(tGrass, vTW.xz * 0.011).g * 2.2;
        tcol *= 0.78 + macro * 0.35;
        diffuseColor.rgb *= tcol;
        float tRough = (0.93 * hg + 0.97 * hw.x + 0.95 * hw.y + 0.82 * hw.z + 0.55 * hw.w) / sum;
        vec3 tN = (texture2D(nGrass, tuv).xyz * hg + texture2D(nDirt, tuv).xyz * (hw.x + hw.y) + nR * hw.z + vec3(0.5, 0.5, 1.0) * hw.w) / sum;
      `)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tRough;')
      .replace('#include <normal_fragment_maps>', /* glsl */`
        vec3 nt = tN * 2.0 - 1.0;
        nt.xy *= 1.1;
        vec3 Nw = normalize(vNW);
        vec3 Tw = normalize(vec3(1.0, 0.0, 0.0) - Nw * Nw.x);
        vec3 Bw = cross(Tw, Nw);
        normal = normalize((viewMatrix * vec4(normalize(Tw * nt.x + Bw * nt.y + Nw * nt.z), 0.0)).xyz);
      `);
  };
  return m;
}

/** Karta (to'rtburchak) qo'shish: markaz, ikki yo'nalish vektori, normal */
function pushCard(arr, c, a, b, n, u0 = 0, u1 = 1) {
  const base = arr.pos.length / 3;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [i, j] of corners) {
    arr.pos.push(c.x + a.x * i + b.x * j, c.y + a.y * i + b.y * j, c.z + a.z * i + b.z * j);
    arr.nor.push(n.x, n.y, n.z);
    arr.uv.push(i < 0 ? u0 : u1, j < 0 ? 0 : 1);
  }
  arr.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}
function cardGeometry(arr) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(arr.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(arr.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(arr.uv, 2));
  g.setIndex(arr.idx);
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function branch(from, to, r0, r1, seg = 6) {
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(r1, r0, dir.length(), seg, 1, true);
  g.translate(0, dir.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.normalize()));
  g.translate(from.x, from.y, from.z);
  return g;
}

function roundTrunk() {
  const parts = [
    branch(V(0, -0.3, 0), V(0.1, 3.0, 0), 0.36, 0.2, 10),
    branch(V(0.05, 1.9, 0), V(1.0, 3.3, 0.3), 0.14, 0.06),
    branch(V(0.08, 2.2, 0), V(-0.8, 3.5, -0.5), 0.13, 0.05),
    branch(V(0.1, 2.6, 0), V(0.2, 3.9, 0.9), 0.12, 0.05),
  ];
  // tana tagidagi kengayish (ildiz)
  const root = new THREE.CylinderGeometry(0.36, 0.55, 0.5, 10, 1, true);
  root.translate(0, -0.05, 0);
  parts.push(root);
  return mergeGeometries(parts.map((p) => p.toNonIndexed()));
}

function roundCrown(rand, k = 1) {
  const arr = { pos: [], nor: [], uv: [], idx: [] };
  const clumps = [[0, 3.9, 0, 1.7], [0.9, 3.6, 0.4, 1.25], [-0.8, 3.8, -0.5, 1.2], [0.2, 4.7, 0.6, 1.1], [-0.2, 3.1, 0.6, 1.0]];
  const center = V(0, 3.9, 0);
  for (const [cx, cy, cz, r] of clumps) {
    const n = Math.round(14 * r * k);
    for (let i = 0; i < n; i++) {
      const d = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
      const c = V(cx, cy, cz).addScaledVector(d, r * (0.45 + rand() * 0.5));
      const a = V(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1).normalize();
      const b = d.clone().cross(a).normalize();
      a.crossVectors(b, d).normalize();
      const sz = 0.7 + rand() * 0.35;
      // normal toj markazidan tashqariga — yumshoq, hajmli yoritish
      const nrm = c.clone().sub(center).normalize().lerp(V(0, 1, 0), 0.25).normalize();
      pushCard(arr, c, a.multiplyScalar(sz), b.multiplyScalar(sz), nrm);
    }
  }
  return cardGeometry(arr);
}

function pineTrunk() {
  return mergeGeometries([
    branch(V(0, -0.3, 0), V(0, 6.4, 0), 0.32, 0.05, 10),
    (() => { const r = new THREE.CylinderGeometry(0.32, 0.5, 0.4, 10, 1, true); r.translate(0, -0.1, 0); return r.toNonIndexed(); })(),
  ].map((g) => (g.index ? g.toNonIndexed() : g)));
}

function pineCrown(rand, k = 1) {
  const arr = { pos: [], nor: [], uv: [], idx: [] };
  const tiers = 8;
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1);
    const y = 1.5 + f * 4.6;
    const len = 2.3 * (1 - f * 0.78);
    const n = Math.max(4, Math.round((9 - t * 0.6) * k));
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + t * 0.7 + rand() * 0.4;
      const out = V(Math.cos(ang), -0.32 - rand() * 0.15, Math.sin(ang)).normalize();
      const side = V(-Math.sin(ang), 0, Math.cos(ang));
      // shox biroz aylantirilgan — yon tomondan ham ko'rinadi
      const roll = (i % 2 ? 1 : -1) * (0.35 + rand() * 0.3);
      const across = side.clone().multiplyScalar(Math.cos(roll)).add(V(0, Math.sin(roll), 0)).multiplyScalar(len * 0.42);
      const c = V(0, y, 0).addScaledVector(out, len * 0.5);
      const nrm = V(Math.cos(ang), 0.8, Math.sin(ang)).normalize();
      pushCard(arr, c, out.clone().multiplyScalar(len * 0.5), across, nrm);
    }
  }
  // tepadagi uchli qism
  pushCard(arr, V(0, 6.5, 0), V(0, 0.5, 0), V(0.3, 0, 0), V(0, 1, 0));
  pushCard(arr, V(0, 6.5, 0), V(0, 0.5, 0), V(0, 0, 0.3), V(0, 1, 0));
  return cardGeometry(arr);
}

/** Notekis tosh: shovqin bilan o'zgartirilgan sfera, tepasida mox */
function rockGeometry(seed) {
  let g = new THREE.IcosahedronGeometry(1, 3);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm3(x * 1.2 + seed, y * 1.2, z * 1.2 - seed, 4);
    const k = 0.75 + n * 0.6;
    x *= k; y *= k * 0.75; z *= k;
    // tekis kesilgan qirralar
    const facet = Math.round(fbm3(x * 2.5 + seed, y * 2.5, z * 2.5) * 3) / 3;
    x += x * facet * 0.08; z += z * facet * 0.08;
    if (y < -0.2) y = -0.2 + (y + 0.2) * 0.3;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const nor = g.attributes.normal;
  const uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    uv.set([(x + z) * 0.6, (y + (x - z) * 0.4) * 0.6], i * 2);
    const moss = smooth(0.45, 0.85, nor.getY(i)) * smooth(0.35, 0.6, fbm3(x * 3 + seed, y * 3, z * 3));
    const tone = 0.5 + fbm3(x * 2, y * 2 + seed, z * 2) * 0.25;
    col.set([tone * (1 - moss) + 0.2 * moss, tone * 0.98 * (1 - moss) + 0.3 * moss, tone * 0.92 * (1 - moss) + 0.1 * moss], i * 3);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function flowerStems() {
  const arr = { pos: [], nor: [], uv: [], idx: [] };
  pushCard(arr, V(0, 0.25, 0), V(0, 0.25, 0), V(0.012, 0, 0), V(0, 0, 1));
  pushCard(arr, V(0, 0.25, 0), V(0, 0.25, 0), V(0, 0, 0.012), V(1, 0, 0));
  // ikki barg
  pushCard(arr, V(0.06, 0.12, 0), V(0.06, 0.03, 0), V(0, 0, 0.025), V(0, 1, 0));
  pushCard(arr, V(-0.05, 0.2, 0.02), V(-0.05, 0.03, 0.01), V(0, 0, 0.022), V(0, 1, 0));
  return cardGeometry(arr);
}

function flowerHeads() {
  const parts = [];
  for (let i = 0; i < 6; i++) {
    const pet = new THREE.SphereGeometry(0.05, 6, 4);
    pet.scale(1.1, 0.25, 0.55);
    pet.translate(0.055, 0, 0);
    pet.rotateZ(0.25);
    pet.rotateY((i / 6) * Math.PI * 2);
    parts.push(pet);
  }
  const center = new THREE.SphereGeometry(0.03, 8, 6);
  center.scale(1, 0.6, 1);
  center.translate(0, 0.012, 0);
  const g = mergeGeometries([...parts, center].map((x) => x.toNonIndexed()));
  // gulbarglar oq (rang instance'dan), o'rtasi sariq
  const n = g.attributes.position.count, centerStart = n - center.toNonIndexed().attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(i >= centerStart ? [1.4, 0.9, 0.1] : [1, 1, 1], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.translate(0, 0.5, 0);
  return g;
}
