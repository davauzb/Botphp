// Vizual effektlar: toon (anime uslubidagi) materiallar, kontur chiziqlar, porlash (bloom).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// 4 bosqichli yorug'lik — Genshin uslubidagi «cel shading»
const gradient = (() => {
  const data = new Uint8Array([70, 140, 210, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
})();

const cache = new Map();
/** Toon material (bir xil rangdagilar qayta ishlatiladi) */
export function toon(color, opts = {}) {
  const key = Object.keys(opts).length ? null : (color?.isColor ? color.getHexString() : String(color));
  if (key && cache.has(key)) return cache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradient, ...opts });
  if (key) cache.set(key, m);
  return m;
}

const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1626, side: THREE.BackSide });
/**
 * «Inverted hull» kontur: har bir mesh orqasida biroz kattaroq qora nusxa.
 * Shaffof va porlovchi qismlarga qo'yilmaydi.
 */
export function addOutline(root, thickness = 0.035) {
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

/** Post-processing: render → bloom → tone mapping */
export function createComposer(renderer, scene, camera, { lowQuality = false } = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const size = new THREE.Vector2(innerWidth, innerHeight).multiplyScalar(lowQuality ? 0.35 : 0.5);
  const bloom = new UnrealBloomPass(size, 0.5, 0.45, 1.05);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return {
    composer,
    bloom,
    setSize(w, h) { composer.setSize(w, h); bloom.setSize(w * (lowQuality ? 0.35 : 0.5), h * (lowQuality ? 0.35 : 0.5)); },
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
