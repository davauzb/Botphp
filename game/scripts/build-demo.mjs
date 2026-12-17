// O'yinni bitta mustaqil HTML faylga yig'adi (yakka rejim, serversiz).
// Ishga tushirish: npm run build:demo  →  dist/afsonaland.html
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => path.join(ROOT, 'public', f);

const { outputFiles } = await build({
  entryPoints: [pub('js/main.js')],
  bundle: true, format: 'esm', minify: true, write: false, target: 'es2020',
  legalComments: 'none',
});
const js = outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(pub('style.css'), 'utf8');
let html = fs.readFileSync(pub('index.html'), 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('index.html da topilmadi: ' + from);
  html = html.replace(from, () => to);
};
swap('<link rel="stylesheet" href="/style.css">', `<style>${css}</style>`);
html = html.replace(/\s*<script type="importmap">.*?<\/script>/s, '');
swap('<script type="module" src="/js/main.js"></script>',
  `<script>window.AFSONA_OFFLINE = true;</script>\n  <script type="module">${js}</script>`);

fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
const out = path.join(ROOT, 'dist', 'afsonaland.html');
fs.writeFileSync(out, html);
console.log(`✅ ${path.relative(ROOT, out)} — ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
