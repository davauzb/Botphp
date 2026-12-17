// Shamolda tebranadigan maysalar. O'yinchi atrofidagi kvadratda minglab o't GPU'da chiziladi,
// o'yinchi yurganda maysa «to'ri» u bilan birga siljiydi (har bir o't joyida qoladi).
import * as THREE from 'three';
import { WORLD_R, VILLAGE_R, WATER_Y } from '../../shared/game.js';
import { GLSL_HEIGHT, REAL } from './fx.js';

export function createGrass(scene, { lowQuality = false } = {}) {
  const AREA = lowQuality ? 56 : 84;
  const COUNT = (lowQuality ? 16000 : 52000) * (REAL ? 1.6 : 1);

  const blade = new THREE.PlaneGeometry(REAL ? 0.085 : 0.16, 1, 1, 3);
  blade.translate(0, 0.5, 0);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = blade.index;
  geo.attributes.position = blade.attributes.position;
  geo.attributes.uv = blade.attributes.uv;
  const offs = new Float32Array(COUNT * 2), rnd = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    offs.set([Math.random() * AREA, Math.random() * AREA], i * 2);
    rnd.set([Math.random(), Math.random(), Math.random()], i * 3);
  }
  geo.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offs, 2));
  geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(rnd, 3));
  geo.instanceCount = COUNT;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);

  const uniforms = {
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector3() },
    uPlayer: { value: new THREE.Vector3() },
    uLight: { value: 1 },
    uFogColor: { value: new THREE.Color() },
    uFogNear: { value: 90 },
    uFogFar: { value: 330 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    defines: { ...(REAL ? { REAL: 1 } : {}), WORLD_R: WORLD_R.toFixed(1), VILLAGE_R: VILLAGE_R.toFixed(1), WATER_Y: WATER_Y.toFixed(1), AREA: AREA.toFixed(1) },
    vertexShader: GLSL_HEIGHT + /* glsl */`
      attribute vec2 aOffset; attribute vec3 aRand;
      uniform float uTime; uniform vec3 uCenter, uPlayer;
      varying float vH; varying float vShade; varying float vFog;
      void main() {
        vec2 local = mod(aOffset - uCenter.xz + AREA * 0.5, AREA) - AREA * 0.5;
        vec2 wp = uCenter.xz + local;
        float h = heightAt(wp);
        float d = length(wp);
        // qayerda o't o'smaydi: suv/qum, qoyalar, qishloq maydoni va yo'llari
        float keep = step(WATER_Y + 1.0, h) * step(h, 14.0) * step(9.5, d);
        float road = min(abs(wp.x - wp.y), abs(wp.x + wp.y)) * 0.7071;
        keep *= 1.0 - (1.0 - step(2.2, road)) * step(d, VILLAGE_R + 8.0);
        float fade = 1.0 - smoothstep(AREA * 0.32, AREA * 0.5, length(local));
        float s = (0.3 + aRand.x * 0.5) * keep * fade;
      #ifdef REAL
        s *= 0.75;
      #endif

        vec3 p = position;
        p.x *= (1.0 - uv.y * 0.9) * (0.8 + aRand.z * 0.6);
        p.y *= s;
        float ang = aRand.y * 6.2831;
        p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
        // shamol
        float bend = uv.y * uv.y;
        float wind = sin(uTime * 1.7 + wp.x * 0.12 + wp.y * 0.08) * 0.28 + sin(uTime * 3.3 + wp.x * 0.6 + aRand.x * 6.0) * 0.07;
        p.x += wind * bend * s;
        p.z += wind * 0.45 * bend * s;
        // o'yinchi o'tni bosib o'tadi
        vec2 away = wp - uPlayer.xz;
        float push = (1.0 - smoothstep(0.0, 1.4, length(away))) * bend * s;
        p.xz += normalize(away + 0.0001) * push * 0.6;
        p.y -= push * 0.3;

        vec4 world = vec4(wp.x + p.x, h - 0.12 + p.y, wp.y + p.z, 1.0);
        vec4 mv = viewMatrix * world;
        gl_Position = projectionMatrix * mv;
        vH = uv.y;
        vShade = 0.85 + aRand.z * 0.3;
      #ifdef REAL
        // tabiiy rang farqi: ba'zi o'tlar sarg'ish, ba'zilari to'q
        vShade *= 0.8 + 0.4 * fract(sin(dot(floor(wp * 0.15), vec2(12.9, 78.2))) * 43758.5);
      #endif
        vFog = -mv.z;
      }`,
    fragmentShader: /* glsl */`
      uniform float uLight; uniform vec3 uFogColor; uniform float uFogNear, uFogFar;
      varying float vH; varying float vShade; varying float vFog;
      void main() {
      #ifdef REAL
        // pastki qismi soyada (AO), uchi quyoshda tiniq (o't bargidan yorug'lik o'tadi)
        vec3 base = vec3(0.025, 0.07, 0.015), mid = vec3(0.13, 0.25, 0.05), tip = vec3(0.3, 0.44, 0.11);
        vec3 col = mix(base, mid, smoothstep(0.0, 0.45, vH));
        col = mix(col, tip, smoothstep(0.45, 1.0, vH));
        col *= vShade * uLight;
      #else
        vec3 base = vec3(0.07, 0.26, 0.05), tip = vec3(0.36, 0.66, 0.16);
        vec3 col = mix(base, tip, smoothstep(0.0, 1.0, vH)) * vShade * uLight;
      #endif
        col = mix(col, uFogColor, smoothstep(uFogNear, uFogFar, vFog));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.receiveShadow = false;
  scene.add(mesh);

  return {
    update(t, center, player, light, fog) {
      uniforms.uTime.value = t;
      uniforms.uCenter.value.copy(center);
      uniforms.uPlayer.value.copy(player);
      uniforms.uLight.value = light;
      uniforms.uFogColor.value.copy(fog.color);
      uniforms.uFogNear.value = fog.near;
      uniforms.uFogFar.value = fog.far;
    },
  };
}
