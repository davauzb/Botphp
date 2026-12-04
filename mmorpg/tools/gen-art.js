#!/usr/bin/env node
// 🎨 Barcha o'yin rasmlarini 3D hajmli uslubda yaratish: node tools/gen-art.js
// Natija: assets/art/*.svg va assets/art/manifest.json (PHP shu manifest orqali rasmni topadi)
'use strict';
const fs = require('fs');
const path = require('path');
const { RP, backdrop, vignette, pedestal, orbs3d, svg } = require('./art-lib');
const { ITEM_ART, ITEM_EXTRA } = require('./art-items');
let MON = {}, WORLD = {};
try { MON = require('./art-monsters'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
try { WORLD = require('./art-world'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }

const OUT = path.join(__dirname, '..', 'assets', 'art');
const DATA = process.env.ART_DATA_JSON
  ? JSON.parse(fs.readFileSync(process.env.ART_DATA_JSON, 'utf8'))
  : JSON.parse(require('child_process').execFileSync('php', ['-r', `
  define('ROOT', '${path.join(__dirname, '..')}'); require ROOT . '/src/data.php';
  echo json_encode(['ITEMS'=>ITEMS,'ABILITIES'=>ABILITIES,'LOCATIONS'=>LOCATIONS,'ELEMENTS'=>ELEMENTS,'CHESTS'=>CHESTS,'MONSTER_ART'=>MONSTER_ART], JSON_UNESCAPED_UNICODE);`]).toString());

const slug = s => s.toLowerCase().replace(/[ʻʼ'`’]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const manifest = {};
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (f.endsWith('.svg')) fs.unlinkSync(path.join(OUT, f));
let count = 0, bytes = 0;
function put(kind, id, r, content) {
  const file = `${kind}_${slug(id)}_${r}.svg`;
  const min = content.replace(/\n\s*/g, ' ').replace(/>\s+</g, '><');
  fs.writeFileSync(path.join(OUT, file), min);
  manifest[`${kind}|${id}|${r}`] = file;
  count++; bytes += min.length;
}

// Qurol-aslaha: 25 × 6 (3D bevel + specular yorug'lik + 3D orbita sferalari)
for (const id of Object.keys(DATA.ITEMS)) {
  if (!ITEM_ART[id]) throw new Error('Rasm yo\'q: ' + id);
  for (let r = 0; r <= 5; r++) {
    const P = RP[r];
    put('item', id, r, svg(512, 512, P,
      backdrop(P, r, id + r) +
      pedestal(P) +
      `<g filter="url(#bevel3d)">${ITEM_ART[id](P, r)}</g>` +
      orbs3d(P, r, 256, 240, 175, 105) +
      vignette(), ITEM_EXTRA));
  }
}
if (MON.render) for (const [name, r] of MON.list(DATA)) put('mon', name, r, MON.render(name, r));
if (WORLD.render) for (const [kind, id, r] of WORLD.list(DATA)) put(kind, id, r, WORLD.render(kind, id, r, DATA));

fs.writeFileSync(path.join(OUT, 'manifest.json'), JSON.stringify(manifest));
console.log(`✅ ${count} ta 3D rasm, ${(bytes / 1024).toFixed(0)} KB`);
