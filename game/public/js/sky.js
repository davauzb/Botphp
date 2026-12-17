// Osmon: kun va tun tsikli, quyosh va oy, yulduzlar, shu'lalar (tunda) va gul changlari (kunduzi).
import * as THREE from 'three';
import { WORLD_R, VILLAGE_R } from '../../shared/game.js';
import { GLSL_HEIGHT } from './fx.js';

const C = (h) => new THREE.Color(h);
const DAY_TOP = C(0x1f6fe0), DAY_HORIZON = C(0xa9d8ff);
const NIGHT_TOP = C(0x060a1c), NIGHT_HORIZON = C(0x1a2244);
const SUNSET = C(0xff9a5c), SUN_WARM = C(0xfff1d6), SUN_ORANGE = C(0xff8a3d);
const tmp = new THREE.Color();

export function createSky(scene, { lowQuality = false } = {}) {
  // ── Osmon gumbazi ──
  const skyU = {
    uTop: { value: DAY_TOP.clone() },
    uHorizon: { value: DAY_HORIZON.clone() },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: SUN_WARM.clone() },
    uNight: { value: 0 },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(900, 32, 16),
    new THREE.ShaderMaterial({
      uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */`
        uniform vec3 uTop, uHorizon, uSunDir, uSunColor; uniform float uNight;
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 col = mix(uHorizon, uTop, smoothstep(-0.02, 0.6, h));
          col = mix(col, uHorizon * 0.55, smoothstep(0.0, -0.35, h));
          float sd = max(dot(dir, uSunDir), 0.0);
          col += uSunColor * (pow(sd, 8.0) * 0.35 + pow(sd, 1200.0) * 6.0);   // quyosh nuri + gardishi
          float md = max(dot(dir, -uSunDir), 0.0);
          col += vec3(0.9, 0.93, 1.0) * pow(md, 2500.0) * 3.0 * uNight;       // oy
          col += vec3(0.25, 0.3, 0.5) * pow(md, 30.0) * 0.25 * uNight;
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  sky.renderOrder = -10;
  scene.add(sky);
  scene.fog = new THREE.Fog(DAY_HORIZON.clone(), 120, 420);

  // ── Yulduzlar ──
  const starCount = 1600;
  const sp = new Float32Array(starCount * 3), sr = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const u = Math.random() * Math.PI * 2, v = Math.acos(1 - Math.random() * 1.05);
    sp.set([Math.sin(v) * Math.cos(u) * 850, Math.cos(v) * 850, Math.sin(v) * Math.sin(u) * 850], i * 3);
    sr[i] = Math.random();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('aRand', new THREE.BufferAttribute(sr, 1));
  const starU = { uNight: { value: 0 }, uTime: { value: 0 } };
  const stars = new THREE.Points(starGeo, new THREE.ShaderMaterial({
    uniforms: starU, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aRand; uniform float uTime; varying float vA;
      void main() {
        vA = 0.55 + 0.45 * sin(uTime * (1.0 + aRand * 3.0) + aRand * 40.0);
        gl_PointSize = 1.2 + aRand * 2.3;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uNight; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * 1.4, (1.0 - d * 2.0) * vA * uNight);
      }`,
  }));
  stars.renderOrder = -9;
  scene.add(stars);

  // ── Yorug'lik ──
  const hemi = new THREE.HemisphereLight(0xdff1ff, 0x4a6a32, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.4);
  sun.castShadow = true;
  const ss = lowQuality ? 1024 : 2048;
  sun.shadow.mapSize.set(ss, ss);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 220 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  // ── Shu'lalar (tunda) / gul changlari (kunduzi) ──
  const ffCount = lowQuality ? 140 : 320;
  const AREA = 70;
  const fo = new Float32Array(ffCount * 3), fr = new Float32Array(ffCount * 2);
  for (let i = 0; i < ffCount; i++) {
    fo.set([Math.random() * AREA, Math.random(), Math.random() * AREA], i * 3);
    fr.set([Math.random(), Math.random()], i * 2);
  }
  const ffGeo = new THREE.BufferGeometry();
  ffGeo.setAttribute('position', new THREE.BufferAttribute(fo, 3));
  ffGeo.setAttribute('aRand', new THREE.BufferAttribute(fr, 2));
  ffGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const ffU = { uTime: { value: 0 }, uNight: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uScale: { value: innerHeight / 2 } };
  const fireflies = new THREE.Points(ffGeo, new THREE.ShaderMaterial({
    uniforms: ffU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    defines: { WORLD_R: WORLD_R.toFixed(1), VILLAGE_R: VILLAGE_R.toFixed(1), AREA: AREA.toFixed(1) },
    vertexShader: GLSL_HEIGHT + /* glsl */`
      attribute vec2 aRand; uniform float uTime, uNight, uScale; uniform vec3 uCenter;
      varying float vA;
      void main() {
        vec2 local = mod(position.xz - uCenter.xz + AREA * 0.5, AREA) - AREA * 0.5;
        local += vec2(sin(uTime * 0.6 + aRand.x * 20.0), cos(uTime * 0.5 + aRand.y * 20.0)) * 1.5;
        vec2 wp = uCenter.xz + local;
        float y = heightAt(wp) + 0.6 + position.y * mix(1.5, 3.5, uNight) + sin(uTime * 1.3 + aRand.x * 9.0) * 0.4;
        vec4 mv = modelViewMatrix * vec4(wp.x, y, wp.y, 1.0);
        float edge = 1.0 - smoothstep(AREA * 0.35, AREA * 0.5, length(local));
        float blink = mix(0.6, 0.5 + 0.5 * sin(uTime * (2.0 + aRand.y * 3.0) + aRand.x * 30.0), uNight);
        vA = edge * blink * mix(0.45, 1.0, uNight);
        gl_PointSize = mix(0.05, 0.16, uNight) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uNight; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        vec3 col = mix(vec3(1.0, 0.98, 0.85), vec3(1.6, 2.6, 0.7), uNight);   // tunda yorqin (bloom)
        gl_FragColor = vec4(col, (1.0 - d * 2.0) * vA);
      }`,
  }));
  fireflies.frustumCulled = false;
  scene.add(fireflies);

  const sunDir = new THREE.Vector3();
  const state = { day: 1, night: 0, sunset: 0 };

  return {
    sun, state,
    resize() { ffU.uScale.value = innerHeight / 2; },
    /**
     * @param {number} phase 0..1 (0 = tong, ~0.35 = tush, 0.7 = shom)
     */
    update(phase, camera, center, t) {
      const a = phase < 0.7 ? Math.PI * (phase / 0.7) : Math.PI + Math.PI * ((phase - 0.7) / 0.3);
      sunDir.set(Math.cos(a) * 0.85, Math.sin(a), 0.4).normalize();
      const elev = sunDir.y;
      const day = THREE.MathUtils.smoothstep(elev, -0.15, 0.22);
      const night = 1 - day;
      const sunset = (1 - THREE.MathUtils.smoothstep(Math.abs(elev), 0.0, 0.3)) * (elev > -0.25 ? 1 : 0);
      Object.assign(state, { day, night, sunset });

      skyU.uTop.value.copy(NIGHT_TOP).lerp(DAY_TOP, day);
      skyU.uHorizon.value.copy(NIGHT_HORIZON).lerp(DAY_HORIZON, day).lerp(SUNSET, sunset * 0.75);
      skyU.uSunColor.value.copy(SUN_WARM).lerp(SUN_ORANGE, sunset);
      skyU.uSunDir.value.copy(sunDir);
      skyU.uNight.value = night;
      scene.fog.color.copy(skyU.uHorizon.value);

      // quyosh kunduzi, oy kechasi — ikkalasi ham ufqda so'nadi, sakrash bo'lmaydi
      if (elev >= 0) {
        sun.position.copy(center).addScaledVector(sunDir, 90);
        sun.color.copy(SUN_WARM).lerp(SUN_ORANGE, sunset * 0.8);
        sun.intensity = 2.2 * THREE.MathUtils.smoothstep(elev, 0.0, 0.18);
      } else {
        sun.position.copy(center).addScaledVector(sunDir, -90);
        sun.color.set(0x8fa8ff);
        sun.intensity = 0.6 * THREE.MathUtils.smoothstep(-elev, 0.0, 0.18);
      }
      sun.target.position.copy(center);
      hemi.intensity = 0.35 + 0.55 * day;
      hemi.color.copy(tmp.set(0x5566aa)).lerp(C(0xdff1ff), day);
      hemi.groundColor.copy(tmp.set(0x1a2230)).lerp(C(0x4a6a32), day);

      sky.position.copy(camera.position);
      stars.position.copy(camera.position);
      stars.rotation.y = t * 0.003;
      starU.uNight.value = THREE.MathUtils.smoothstep(night, 0.35, 0.95);
      starU.uTime.value = t;
      ffU.uTime.value = t;
      ffU.uNight.value = THREE.MathUtils.smoothstep(night, 0.3, 0.8);
      ffU.uCenter.value.copy(center);
      return state;
    },
  };
}
