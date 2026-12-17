// Afsonaland — multiplayer server (HTTP + WebSocket).
// Ishga tushirish: npm start  →  http://localhost:3000

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createGame } from '../shared/core.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = path.join(ROOT, 'data', 'players.json');

// ───────────── Statik fayllar ─────────────

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
};
const STATIC = [
  ['/shared/', path.join(ROOT, 'shared')],
  ['/lib/three/', path.join(ROOT, 'node_modules', 'three', 'build')],
  ['/lib/three-addons/', path.join(ROOT, 'node_modules', 'three', 'examples', 'jsm')],
  ['/', path.join(ROOT, 'public')],
];

const server = http.createServer((req, res) => {
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { url = '/'; }
  if (url === '/') url = '/index.html';
  for (const [prefix, dir] of STATIC) {
    if (!url.startsWith(prefix)) continue;
    const file = path.resolve(dir, url.slice(prefix.length));
    if (!file.startsWith(dir + path.sep)) break;
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end('Topilmadi'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
    return;
  }
  res.writeHead(404); res.end('Topilmadi');
});


// ───────────── O'yin ─────────────

const game = createGame({
  load: () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')),
  save: (data) => {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(data));
  },
});
game.start();

// ───────────── WebSocket ─────────────

const encoded = new WeakMap(); // bir xil xabarni har o'yinchi uchun qayta JSON qilmaslik
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
wss.on('connection', (ws) => {
  const conn = game.connect((msg) => {
    if (ws.readyState !== 1) return;
    let s = encoded.get(msg);
    if (!s) { s = JSON.stringify(msg); encoded.set(msg, s); }
    ws.send(s);
  });
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return; }
    conn.message(msg);
  });
  ws.on('close', () => conn.close());
});

server.listen(PORT, () => {
  console.log(`🌍 Afsonaland serveri ishga tushdi: http://localhost:${PORT}`);
});
