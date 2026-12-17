// Vizual effektlar: materiallar (realistik PBR yoki anime toon), kontur chiziqlar, post-processing.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { surface, surfaceRepeat } from './textures.js';

// ───────────── Grafika uslubi ─────────────
// 'real' — PBR materiallar, teksturalar, atmosfera osmoni (standart)
// 'anime' — toon yoritish va kontur chiziqlar
export const STYLE = (() => {
  try { return localStorage.getItem('afsona_style') === 'anime' ? 'anime' : 'real'; } catch { return 'real'; }
})();
export const REAL = STYLE === 'real';
export function setStyle(s) {
  try { localStorage.setItem('afsona_style', s); } catch { /* saqlab bo'lmaydi */ }
}

// 4 bosqichli yorug'lik — anime uslubidagi «cel shading»
const gradient = (() => {
  const data = new Uint8Array([70, 140, 210, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

// Sirt turlari bo'yicha standart g'adir-budurlik
const ROUGH = {
  bark: 0.95, stone: 0.9, rock: 0.92, plaster: 0.92, wood: 0.8, roof: 0.75, metal: 0.45,
  fur: 0.85, scales: 0.5, skin: 0.6, frogskin: 0.25, cloth: 0.95, leather: 0.65, shell: 0.55,
};
const PHYSICAL_KEYS = ['clearcoat', 'clearcoatRoughness', 'sheen', 'sheenColor', 'sheenRoughness', 'transmission', 'thickness', 'ior', 'iridescence'];
const PBR_KEYS = ['roughness', 'metalness', 'envMapIntensity', ...PHYSICAL_KEYS];

const cache = new Map();
/**
 * Material yaratadi. opts.surface — protsedural tekstura (bark, stone, fur...),
 * opts.repeat — takrorlanish, opts.normalScale — bo'rtiq kuchi, opts.unique — keshlanmasin.
 */
export function mat(color, opts = {}) {
  const { surface: surf, repeat, normalScale = 1, unique, ...rest } = opts;
  const simple = !unique && Object.values(rest).every((v) => v == null || typeof v !== 'object');
  const key = simple ? JSON.stringify([color?.isColor ? color.getHexString() : color, surf, repeat, normalScale, rest]) : null;
  if (key && cache.has(key)) return cache.get(key);

  let m;
  if (REAL) {
    const physical = PHYSICAL_KEYS.some((k) => k in rest);
    const P = physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    m = new P({ color, roughness: ROUGH[surf] ?? 0.75, metalness: 0, ...rest });
  } else {
    const clean = { ...rest };
    for (const k of PBR_KEYS) delete clean[k];
    m = new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...clean });
  }
  if (surf) {
    const t = repeat ? surfaceRepeat(surf, ...(Array.isArray(repeat) ? repeat : [repeat])) : surface(surf);
    m.map = t.map;
    if (REAL) { m.normalMap = t.normal; m.normalScale.set(normalScale, normalScale); }
  }
  if (key) cache.set(key, m);
  return m;
}
/** Eski nom bilan moslik */
export const toon = mat;

const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1626, side: THREE.BackSide });
/**
 * «Inverted hull» kontur: har bir mesh orqasida biroz kattaroq qora nusxa.
 * Shaffof va porlovchi qismlarga qo'yilmaydi.
 */
export function addOutline(root, thickness = 0.035) {
  if (REAL) { root.userData.setOutline = () => {}; return root; }
  const meshes = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.isOutline || o.userData.noOutline) return;
    const m = o.material;
    if (m.transparent || (m.emissiveIntensity > 0.9 && m.emissive?.getHex())) return;
    meshes.push(o);
  });
  const outlines = [];
  for (const o of meshes) {
    o.geometry.computeBoundingSphere();
    const r = o.geometry.boundingSphere.radius || 1;
    if (r < 0.07) continue; // juda mayda qismlar (ko'z qorachig'i va h.k.)
    const line = new THREE.Mesh(o.geometry, outlineMat);
    line.userData.isOutline = true;
    line.scale.setScalar(1 + Math.min(thickness / r, 0.14));
    line.castShadow = false;
    o.add(line);
    outlines.push(line);
  }
  root.userData.setOutline = (v) => { for (const l of outlines) l.visible = v; };
  return root;
}

// Yakuniy rang korreksiyasi: biroz kontrast, to'yinganlik va vinyetka
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.12 }, uVignette: { value: 0.32 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uSat, uVignette; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = max(mix(vec3(l), c.rgb, uSat), 0.0);
      vec2 d = vUv - 0.5;
      c.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = c;
    }`,
};

/** Post-processing: render (MSAA) → bloom → rang korreksiyasi → tone mapping */
export function createComposer(renderer, scene, camera, { lowQuality = false } = {}) {
  const pr = renderer.getPixelRatio();
  const target = new THREE.WebGLRenderTarget(innerWidth * pr, innerHeight * pr, {
    type: THREE.HalfFloatType, samples: lowQuality ? 2 : 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const k = lowQuality ? 0.35 : 0.5;
  const bloom = REAL
    ? new UnrealBloomPass(new THREE.Vector2(innerWidth * k, innerHeight * k), 0.32, 0.6, 1.15)
    : new UnrealBloomPass(new THREE.Vector2(innerWidth * k, innerHeight * k), 0.5, 0.45, 1.05);
  composer.addPass(bloom);
  if (REAL) composer.addPass(new ShaderPass(GradeShader));
  composer.addPass(new OutputPass());
  return {
    composer,
    bloom,
    setSize(w, h) { composer.setSize(w, h); bloom.setSize(w * k, h * k); },
    render() { composer.render(); },
  };
}

// Relyef balandligi — shared/game.js dagi heightAt() ning GLSL nusxasi (maysa va suv uchun)
export const GLSL_HEIGHT = /* glsl */`
  float heightAt(vec2 p) {
    float x = p.x, z = p.y;
    float h = sin(x * 0.02) * 6.0 + cos(z * 0.025) * 5.0 + sin((x + z) * 0.05) * 2.0
      + sin(x * 0.11 + 1.3) * cos(z * 0.09) * 0.8;
    h += 14.0 * exp(-((x - 90.0) * (x - 90.0) + (z + 70.0) * (z + 70.0)) / 1500.0);
    h += 10.0 * exp(-((x + 100.0) * (x + 100.0) + (z - 80.0) * (z - 80.0)) / 1200.0);
    float d = length(p);
    h *= smoothstep(VILLAGE_R - 2.0, 48.0, d);
    float edge = max(0.0, d - (WORLD_R - 45.0));
    h += edge * edge * 0.035;
    return h;
  }
`;
