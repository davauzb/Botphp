// Afsonaland — mijoz (brauzer) qismi.
import * as THREE from 'three';
import { SPECIES, SPECIES_IDS, TYPES, heightAt, WATER_Y, WORLD_R, FOUNTAIN, xpNeeded, dayPhase } from '../../shared/game.js';
import { createGame } from '../../shared/core.js';
import { buildWorld, resolveCollisions } from './world.js';
import { createCreature, createPlayer, makeLabel } from './models.js';
import { createSky } from './sky.js';
import { createGrass } from './grass.js';
import { createComposer, STYLE, setStyle } from './fx.js';

const $ = (id) => document.getElementById(id);

// ───────────── Render ─────────────

// Telefon/planshet (sensorli ekran) ekanini aniqlash
const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
if (isTouch) document.body.classList.add('touch');

const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: false }); // silliqlash composer'da (MSAA)
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2)); // telefonda tezroq ishlashi uchun
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping; // ranglarni to'yingan saqlaydi
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
scene.userData.renderer = renderer; // osmon atrof-muhit xaritasi uchun
const camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1500);
const world = buildWorld(scene, { lowQuality: isTouch });
const sky = createSky(scene, { lowQuality: isTouch });
const grass = createGrass(scene, { lowQuality: isTouch });
const post = createComposer(renderer, scene, camera, { lowQuality: isTouch });

// Qahramon yonidagi fonus — tunda atrofni yoritadi
const torch = new THREE.PointLight(0xffc27a, 0, 16, 1.4);
scene.add(torch);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  post.setSize(innerWidth, innerHeight);
  sky.resize();
});

// Kun/tun vaqti serverga moslanadi (hamma bir xil vaqtni ko'radi)
let timeOffset = 0;
let timeOverride = new URLSearchParams(location.search).has('vaqt') ? Number(new URLSearchParams(location.search).get('vaqt')) : null;

// ───────────── Yordamchilar ─────────────

const lerpAngle = (a, b, k) => {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * Math.min(1, k);
};
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
function toast(text) {
  const d = el('div', null, text);
  $('toast').append(d);
  setTimeout(() => d.remove(), 3200);
}
const hpColor = (r) => (r > 0.5 ? '#4ade80' : r > 0.2 ? '#facc15' : '#f87171');
function wrap(text, n = 26) {
  const words = text.split(' ');
  const lines = [''];
  for (const w of words) {
    if ((lines.at(-1) + ' ' + w).trim().length > n && lines.at(-1)) lines.push('');
    lines[lines.length - 1] = (lines.at(-1) + ' ' + w).trim();
  }
  return lines.slice(0, 4).join('\n');
}

// Server bo'lmasa (masalan, sahifa alohida ochilganda) o'yin brauzerning o'zida ishlaydi — «yakka rejim».
const OFFLINE = !!window.AFSONA_OFFLINE || new URLSearchParams(location.search).has('offline') || location.protocol === 'file:';
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* saqlab bo'lmaydi */ } },
};


// ───────────── Kirish oynasi ─────────────

let starter = 'chaqmoqcha';
for (const id of SPECIES_IDS) {
  const s = SPECIES[id];
  const card = el('div', 'starter' + (id === starter ? ' sel' : ''));
  card.append(el('div', 'em', s.emoji), el('b', null, s.name));
  const badge = el('span', 'type', TYPES[s.type].name);
  badge.style.background = TYPES[s.type].color;
  card.append(badge, el('small', null, s.desc));
  card.onclick = () => {
    starter = id;
    document.querySelectorAll('.starter').forEach((c) => c.classList.remove('sel'));
    card.classList.add('sel');
  };
  $('starters').append(card);
}
$('nameInput').value = store.get('afsona_name') || '';
// Grafika uslubi: tanlansa saqlanadi va sahifa qayta yuklanadi
for (const b of document.querySelectorAll('#styleToggle button')) {
  b.classList.toggle('on', b.dataset.style === STYLE);
  b.onclick = () => { if (b.dataset.style !== STYLE) { setStyle(b.dataset.style); location.reload(); } };
}
if (OFFLINE) $('modeNote').textContent = "🎮 Yakka rejim: o'yin brauzeringizda ishlaydi, boshqa ovchilar — botlar.";
$('playBtn').onclick = join;
$('nameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });

// ───────────── Tarmoq ─────────────

let conn = null;     // { send(msg), ready }
let myId = null;
let offline = OFFLINE;
const net = (msg) => conn?.send(msg);

function connectLocal() {
  const game = createGame({
    load: () => JSON.parse(store.get('afsona_save') || '{}'),
    save: (data) => store.set('afsona_save', JSON.stringify(data)),
    bots: 5,
  });
  game.start();
  // Haqiqiy tarmoqdagidek: xabarlar nusxalanadi va keyingi «tik»da yetkaziladi
  const client = game.connect((msg) => { const copy = structuredClone(msg); queueMicrotask(() => handle(copy)); });
  offline = true;
  conn = { ready: true, send: (msg) => { const copy = structuredClone(msg); queueMicrotask(() => client.message(copy)); } };
}

function connectServer(onReady) {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  let opened = false;
  conn = { ready: false, send: (msg) => { if (ws.readyState === 1) ws.send(JSON.stringify(msg)); } };
  ws.onopen = () => { opened = true; conn.ready = true; onReady(); };
  ws.onmessage = (e) => handle(JSON.parse(e.data));
  ws.onclose = () => {
    if (myId) { toast('⚠️ Server bilan aloqa uzildi. Sahifani yangilang.'); conn = null; return; }
    if (!opened) {
      // server topilmadi — yakka rejimga o'tamiz
      toast("Server topilmadi — yakka rejimda o'ynaysiz");
      connectLocal();
      onReady();
    }
  };
}

function join() {
  const name = $('nameInput').value.trim();
  if (name.length < 2) { $('loginError').textContent = 'Ismingizni yozing (kamida 2 harf)'; return; }
  store.set('afsona_name', name);
  if (isTouch && !document.fullscreenElement) {
    document.documentElement.requestFullscreen?.()
      .then(() => screen.orientation?.lock?.('landscape'))
      .catch(() => {});
  }
  $('loginError').textContent = '';
  const send = () => net({ t: 'join', name, starter });
  if (conn?.ready) return send();
  if (offline) { connectLocal(); return send(); }
  connectServer(send);
}

function handle(msg) {
  switch (msg.t) {
    case 'welcome': return onWelcome(msg);
    case 'error': $('loginError').textContent = msg.text; return;
    case 'state': return onState(msg);
    case 'chat': return onChat(msg);
    case 'team': me.team = msg.team; me.active = msg.active; me.storage = msg.storage; renderTeam(); ensurePet(); return;
    case 'toast': return toast(msg.text);
    case 'teleport': me.pos.set(msg.x, heightAt(msg.x, msg.z), msg.z); me.vy = 0; return;
    case 'battle': return onBattle(msg);
  }
}

// ───────────── O'yinchi ─────────────

const me = {
  name: '', pos: new THREE.Vector3(), vy: 0, ry: 0, onGround: true, moving: false,
  model: null, label: null, bubble: null, pet: null, petSpecies: null,
  team: [], active: 0, storage: 0,
};
const others = new Map();
const wilds = new Map();

function attachLabels(holder, name, height) {
  holder.label = makeLabel(name);
  holder.label.position.y = height;
  holder.model.add(holder.label);
  holder.bubble = makeLabel('', { bg: 'rgba(255,255,255,0.92)', color: '#13213a' });
  holder.bubble.position.y = height + 0.9;
  holder.bubble.visible = false;
  holder.model.add(holder.bubble);
}

function showBubble(holder, text) {
  holder.bubble.userData.set(wrap(text));
  holder.bubble.visible = true;
  clearTimeout(holder.bubbleTimer);
  holder.bubbleTimer = setTimeout(() => { holder.bubble.visible = false; }, 6000);
}

// Yakka rejimda kun vaqtini qo'lda almashtirish tugmasi (serverda vaqtni server boshqaradi)
const TIMES = [[null, '🕐', 'Haqiqiy vaqt'], [0.04, '🌅', 'Tong'], [0.3, '☀️', 'Kun'], [0.66, '🌇', 'Shom'], [0.85, '🌙', 'Tun']];
let timeIdx = 0;
$('btnTime').addEventListener('click', () => {
  timeIdx = (timeIdx + 1) % TIMES.length;
  const [v, icon, label] = TIMES[timeIdx];
  timeOverride = v;
  $('btnTime').textContent = icon;
  toast(`${icon} ${label}`);
});

function onWelcome(msg) {
  myId = msg.id;
  $('btnTime').hidden = !offline;
  if (msg.time) timeOffset = msg.time - Date.now();
  me.name = msg.name;
  me.team = msg.team; me.active = msg.active; me.storage = msg.storage;
  me.pos.set(msg.x, heightAt(msg.x, msg.z), msg.z);
  me.model = createPlayer(me.name);
  attachLabels(me, me.name, 2.75);
  scene.add(me.model);
  ensurePet();
  $('login').hidden = true;
  $('hud').hidden = false;
  camYaw = Math.atan2(me.pos.x, me.pos.z);
  renderTeam();
  toast(msg.returning ? `Qaytganingiz bilan, ${me.name}! 🎉` : `Xush kelibsiz, ${me.name}! Yovvoyi jonivorlarni qidiring 🌿`);
}

function ensurePet() {
  const sp = me.team[me.active]?.species;
  if (!me.model || sp === me.petSpecies) return;
  const old = me.pet;
  me.pet = createCreature(sp);
  me.pet.scale.setScalar(0.9);
  me.pet.position.copy(old ? old.position : me.pos);
  if (old) scene.remove(old);
  scene.add(me.pet);
  me.petSpecies = sp;
}

function followPet(pet, owner, ownerRy, dt, t) {
  const tx = owner.x - Math.sin(ownerRy) * 1.6 + Math.cos(ownerRy) * 1.3;
  const tz = owner.z - Math.cos(ownerRy) * 1.6 - Math.sin(ownerRy) * 1.3;
  moveCreatureTo(pet, tx, tz, dt, t, 5);
}

function moveCreatureTo(model, tx, tz, dt, t, speed, faceX, faceZ) {
  const p = model.position;
  const dx = tx - p.x, dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d > 30) { p.x = tx; p.z = tz; }
  const moving = d > 0.25;
  if (moving) {
    const k = Math.min(1, dt * speed);
    p.x += dx * k; p.z += dz * k;
  }
  const faceAng = faceX != null ? Math.atan2(faceX - p.x, faceZ - p.z) : moving ? Math.atan2(dx, dz) : model.rotation.y;
  model.rotation.y = lerpAngle(model.rotation.y, faceAng, dt * 8);
  p.y = Math.max(heightAt(p.x, p.z), WATER_Y - 0.3);
  model.userData.update(t, moving);
}

// ───────────── Boshqa o'yinchilar va yovvoyi jonivorlar ─────────────

function onState(msg) {
  const seen = new Set();
  let count = 0;
  for (const p of msg.players) {
    count++;
    if (p.id === myId) continue;
    seen.add(p.id);
    let o = others.get(p.id);
    if (!o) {
      o = { model: createPlayer(p.name), target: new THREE.Vector3(p.x, p.y, p.z), ry: p.ry, pet: null, petSpecies: null, name: p.name, battle: false };
      o.model.position.copy(o.target);
      attachLabels(o, p.name, 2.75);
      scene.add(o.model);
      others.set(p.id, o);
    }
    o.target.set(p.x, p.y, p.z);
    o.ry = p.ry;
    o.moving = p.moving;
    if (o.battle !== p.battle) {
      o.battle = p.battle;
      o.label.userData.set(p.battle ? `⚔️ ${p.name}` : p.name);
    }
    if (p.sp && p.sp !== o.petSpecies) {
      if (o.pet) scene.remove(o.pet);
      o.pet = createCreature(p.sp);
      o.pet.scale.setScalar(0.9);
      o.pet.position.copy(o.target);
      scene.add(o.pet);
      o.petSpecies = p.sp;
    }
  }
  for (const [id, o] of others) {
    if (!seen.has(id)) {
      scene.remove(o.model);
      if (o.pet) scene.remove(o.pet);
      others.delete(id);
    }
  }
  $('online').textContent = `👥 ${count} onlayn`;

  const seenW = new Set();
  for (const w of msg.wild) {
    seenW.add(w.id);
    let o = wilds.get(w.id);
    if (!o) {
      const s = SPECIES[w.s];
      o = { model: createCreature(w.s), species: w.s, level: w.l, tx: w.x, tz: w.z };
      o.model.position.set(w.x, heightAt(w.x, w.z), w.z);
      o.model.rotation.y = w.ry;
      o.label = makeLabel(`${s.emoji} ${s.name} · Lv ${w.l}`, { scale: 0.8 });
      o.label.position.y = 1.9;
      o.model.add(o.label);
      scene.add(o.model);
      wilds.set(w.id, o);
    }
    o.tx = w.x; o.tz = w.z; o.moving = w.m; o.busy = w.b;
  }
  for (const [id, o] of wilds) {
    if (!seenW.has(id)) {
      burst(o.model.position.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xffffff);
      scene.remove(o.model);
      wilds.delete(id);
    }
  }
}

// ───────────── Chat ─────────────

function onChat(msg) {
  const line = el('div', msg.sys ? 'sys' : null);
  if (msg.sys) line.textContent = msg.text;
  else line.append(el('b', null, msg.name + ': '), document.createTextNode(msg.text));
  const log = $('chatLog');
  log.append(line);
  while (log.children.length > 60) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
  if (isTouch && !document.body.classList.contains('chatOpen') && !msg.sys) $('btnChat').classList.add('unread');
  if (!msg.sys) {
    const holder = msg.id === myId ? me : others.get(msg.id);
    if (holder) showBubble(holder, msg.text);
  }
}

$('chatInput').addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    const text = e.target.value.trim();
    if (text) net({ t: 'chat', text });
    e.target.value = '';
    e.target.blur();
  } else if (e.key === 'Escape') e.target.blur();
});

// ───────────── Jamoa paneli ─────────────

function renderTeam() {
  const box = $('team');
  box.innerHTML = '';
  me.team.forEach((c, i) => {
    const s = SPECIES[c.species];
    const row = el('div', 'mon' + (i === me.active ? ' active' : '') + (c.hp <= 0 ? ' fainted' : ''));
    const info = el('div', 'info');
    const top = el('div', 'row');
    top.append(el('span', null, s.name), el('span', null, `Lv ${c.level}`));
    const hp = el('div', 'hpbar');
    const hpFill = el('div');
    hpFill.style.width = `${(c.hp / c.maxHp) * 100}%`;
    hpFill.style.background = hpColor(c.hp / c.maxHp);
    hp.append(hpFill);
    const xp = el('div', 'xpbar');
    const xpFill = el('div');
    xpFill.style.width = `${(c.xp / xpNeeded(c.level)) * 100}%`;
    xp.append(xpFill);
    const small = el('div', 'row');
    small.style.fontSize = '11px';
    small.style.opacity = '.7';
    small.append(el('span', null, TYPES[s.type].name), el('span', null, `${c.hp}/${c.maxHp} HP`));
    info.append(top, hp, xp, small);
    row.append(el('div', 'em', s.emoji), info);
    row.onclick = () => { if (!battle) net({ t: 'set_active', index: i }); };
    row.title = 'Bosing — shu jonivorni yoningizga chiqarish';
    box.append(row);
  });
  $('storageInfo').textContent = me.storage ? `· omborda ${me.storage}` : '';
}

// ───────────── Effektlar ─────────────

const effects = [];
function burst(pos, color) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.2), transparent: true, opacity: 0.9, depthWrite: false }));
  m.position.copy(pos);
  scene.add(m);
  effects.push({ life: 0, dur: 0.5, update(k) { m.scale.setScalar(1 + k * 3); m.material.opacity = 0.9 * (1 - k); }, dispose() { scene.remove(m); } });
}
function throwOrb(from, to, onDone) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.25, 16, 12), new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x7c3aed, emissiveIntensity: 1.5 }));
  scene.add(m);
  effects.push({
    life: 0, dur: 0.55,
    update(k) { m.position.lerpVectors(from, to, k); m.position.y += Math.sin(k * Math.PI) * 2.5; },
    dispose() { scene.remove(m); onDone?.(); },
  });
}
const typeColor = (type) => new THREE.Color(TYPES[type]?.color || '#ffffff');

// ───────────── Jang ─────────────

let battle = null;

function onBattle(msg) {
  const firstTime = !battle;
  if (firstTime) {
    const w = wilds.get(msg.wildId);
    if (!w) return;
    battle = { wildId: msg.wildId, wild: w, busy: false };
    const dx = w.model.position.x - me.pos.x, dz = w.model.position.z - me.pos.z;
    battle.dir = new THREE.Vector2(dx, dz).normalize();
    battle.camYaw = Math.atan2(battle.dir.x, battle.dir.y) - Math.PI / 2; // o'zimizniki chapda, dushman o'ngda
    $('battle').hidden = false;
    $('prompt').hidden = true;
    document.body.classList.add('inBattle');
    w.label.visible = false;
    $('bLog').innerHTML = '';
  }
  me.team = msg.team;
  me.active = msg.active;
  battle.enemy = msg.enemy;
  ensurePet();

  const steps = msg.events || [];
  battle.busy = true;
  renderActions();
  steps.forEach((ev, i) => setTimeout(() => playEvent(ev), i * 550));
  msg.log.forEach((line, i) => setTimeout(() => {
    const d = el('div', null, line);
    $('bLog').append(d);
    $('bLog').scrollTop = 1e6;
  }, i * 400));
  const delay = Math.max(steps.length * 550, msg.log.length * 400) + 150;
  setTimeout(() => {
    updateBars(msg);
    renderTeam();
    if (msg.result) {
      setTimeout(closeBattle, 1700);
    } else {
      battle.busy = false;
      renderActions();
    }
  }, delay);
}

function playEvent(ev) {
  const wild = battle?.wild.model;
  if (!wild || !me.pet) return;
  if (ev.who === 'player') {
    me.pet.userData.lunge = 1;
    setTimeout(() => burst(wild.position.clone().add(new THREE.Vector3(0, 0.7, 0)), typeColor(ev.type)), 200);
  } else if (ev.who === 'enemy') {
    wild.userData.lunge = 1;
    setTimeout(() => burst(me.pet.position.clone().add(new THREE.Vector3(0, 0.7, 0)), typeColor(ev.type)), 200);
  } else if (ev.who === 'catch') {
    throwOrb(me.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), wild.position.clone().add(new THREE.Vector3(0, 0.6, 0)),
      () => burst(wild.position.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xa855f7));
  }
}

function updateBars(msg) {
  const e = msg.enemy, m = msg.team[msg.active];
  const set = (bar, text, name, c, prefix) => {
    const r = Math.max(0, c.hp / c.maxHp);
    $(bar).style.width = `${r * 100}%`;
    $(bar).style.background = hpColor(r);
    $(text).textContent = `${c.hp} / ${c.maxHp} HP`;
    const s = SPECIES[c.species];
    $(name).textContent = `${prefix}${s.emoji} ${s.name} · Lv ${c.level} · ${TYPES[s.type].name}`;
  };
  if (e) set('bEnemyHp', 'bEnemyHpText', 'bEnemyName', e, 'Yovvoyi ');
  if (m) set('bMineHp', 'bMineHpText', 'bMineName', m, '');
}

function renderActions(mode = 'main') {
  const box = $('bActions');
  box.innerHTML = '';
  if (!battle) return;
  const mine = me.team[me.active];
  const disabled = battle.busy;
  if (!battle.barsInit) { updateBars({ enemy: battle.enemy, team: me.team, active: me.active }); battle.barsInit = true; }
  if (mode === 'switch') {
    me.team.forEach((c, i) => {
      const s = SPECIES[c.species];
      const b = el('button', null, `${s.emoji} ${s.name} Lv${c.level}`);
      b.append(el('small', null, `${c.hp}/${c.maxHp} HP`));
      b.disabled = disabled || c.hp <= 0 || i === me.active;
      b.onclick = () => { net({ t: 'battle_action', action: 'switch', index: i }); battle.busy = true; renderActions(); };
      box.append(b);
    });
    const back = el('button', 'run', '⬅️ Orqaga');
    back.onclick = () => renderActions();
    box.append(back);
    return;
  }
  SPECIES[mine.species].skills.forEach((sk, i) => {
    const b = el('button', null, `${sk.type === 'oddiy' ? '👊' : SPECIES[mine.species].emoji} ${sk.name}`);
    b.append(el('small', null, `${TYPES[sk.type].name} · kuch ${sk.power}`));
    b.style.borderLeft = `4px solid ${TYPES[sk.type].color}`;
    b.disabled = disabled;
    b.onclick = () => act({ action: 'attack', skill: i });
    box.append(b);
  });
  const c = el('button', 'catch', '🔮 Tutish');
  c.append(el('small', null, 'Sog\'ligi kam bo\'lsa — oson'));
  c.disabled = disabled;
  c.onclick = () => act({ action: 'catch' });
  const sw = el('button', null, '🔄 Almashtirish');
  sw.disabled = disabled || me.team.filter((x) => x.hp > 0).length < 2;
  sw.onclick = () => renderActions('switch');
  const run = el('button', 'run', '🏃 Qochish');
  run.disabled = disabled;
  run.onclick = () => act({ action: 'run' });
  box.append(c, sw, run);
}

function act(a) {
  if (!battle || battle.busy) return;
  battle.busy = true;
  renderActions();
  net({ t: 'battle_action', ...a });
}

function closeBattle() {
  battle = null;
  $('battle').hidden = true;
  document.body.classList.remove('inBattle');
  renderTeam();
}

// ───────────── Boshqaruv ─────────────

const keys = {};
let camYaw = 0, camPitch = 0.38, camDist = 10;

addEventListener('keydown', (e) => {
  if (document.activeElement?.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (!myId) return;
  if (e.code === 'Enter') { e.preventDefault(); $('chatInput').focus(); }
  if (e.code === 'KeyE') interact();
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

const cv = $('game');
// Kamera: sichqoncha yoki barmoq bilan tortish, ikki barmoq bilan yaqinlashtirish
const pointers = new Map();
let pinchDist = 0;
const pinchNow = () => {
  const [a, b] = [...pointers.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};
cv.addEventListener('pointerdown', (e) => {
  cv.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 2) pinchDist = pinchNow();
});
const endPointer = (e) => { pointers.delete(e.pointerId); };
cv.addEventListener('pointerup', endPointer);
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (battle) return;
  if (pointers.size >= 2) {
    const d = pinchNow();
    camDist = Math.min(22, Math.max(4, camDist - (d - pinchDist) * 0.03));
    pinchDist = d;
    return;
  }
  const k = e.pointerType === 'touch' ? 1.4 : 1;
  camYaw -= dx * 0.006 * k;
  camPitch = Math.min(1.25, Math.max(0.05, camPitch + dy * 0.004 * k));
});
cv.addEventListener('wheel', (e) => { camDist = Math.min(22, Math.max(4, camDist + e.deltaY * 0.01)); }, { passive: true });
cv.addEventListener('contextmenu', (e) => e.preventDefault());

// ───────────── Telefon boshqaruvi ─────────────

const joy = { x: 0, y: 0, id: null };
let jumpPressed = false;
{
  const base = $('joy'), knob = $('joyKnob');
  const R = 50;
  const move = (e) => {
    const r = base.getBoundingClientRect();
    let x = e.clientX - (r.left + r.width / 2), y = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(x, y);
    if (d > R) { x = x / d * R; y = y / d * R; }
    joy.x = x / R; joy.y = y / R;
    knob.style.transform = `translate(${x}px, ${y}px)`;
  };
  const end = (e) => {
    if (e.pointerId !== joy.id) return;
    joy.id = null; joy.x = 0; joy.y = 0;
    knob.style.transform = '';
    base.classList.remove('on');
  };
  base.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joy.id = e.pointerId;
    base.setPointerCapture(e.pointerId);
    base.classList.add('on');
    move(e);
  });
  base.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) move(e); });
  base.addEventListener('pointerup', end);
  base.addEventListener('pointercancel', end);

  const hold = (btn, on, off) => {
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); btn.classList.add('down'); on(); });
    const up = () => { btn.classList.remove('down'); off?.(); };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('pointerleave', up);
  };
  hold($('btnJump'), () => { jumpPressed = true; }, () => { jumpPressed = false; });
  hold($('btnAction'), () => interact());
  $('btnChat').addEventListener('click', () => {
    const open = document.body.classList.toggle('chatOpen');
    $('btnChat').classList.remove('unread');
    if (open) $('chatLog').scrollTop = 1e6;
  });
  $('prompt').addEventListener('click', () => interact());
  if (isTouch) $('chatInput').placeholder = 'Xabar yozing...';
  if (isTouch) $('help').textContent = "Chap — joystik (oxirigacha bossangiz yuguradi) · O'ng tomonni torting — kamera · Ikki barmoq — yaqinlashtirish";
}

function nearFountain() {
  return Math.hypot(me.pos.x - FOUNTAIN.x, me.pos.z - FOUNTAIN.z) < 7;
}
function nearestWild() {
  let best = null, bd = 5.5;
  for (const [id, w] of wilds) {
    if (w.busy) continue;
    const d = Math.hypot(w.model.position.x - me.pos.x, w.model.position.z - me.pos.z);
    if (d < bd) { bd = d; best = { id, w }; }
  }
  return best;
}
function interact() {
  if (battle) return;
  if (nearFountain()) return net({ t: 'heal' });
  const n = nearestWild();
  if (n) net({ t: 'battle_start', wildId: n.id });
}

function updatePrompt() {
  const p = $('prompt');
  if (battle) { p.hidden = true; return; }
  let text = null;
  const btn = $('btnAction');
  if (nearFountain()) text = 'Jonivorlarni davolash 💖';
  else {
    const n = nearestWild();
    if (n) {
      const s = SPECIES[n.w.species];
      text = `${s.emoji} ${s.name} (Lv ${n.w.level}) bilan jang qilish`;
    }
  }
  btn.classList.toggle('ready', !!text);
  btn.textContent = !text ? '✋' : nearFountain() ? '💖' : '⚔️';
  if (!text) { p.hidden = true; return; }
  if (p.dataset.text !== text) {
    p.innerHTML = '';
    p.append(el('kbd', null, isTouch ? '👆' : 'E'), document.createTextNode(text));
    p.dataset.text = text;
  }
  p.hidden = false;
}

// ───────────── Kadr yangilanishi ─────────────

function updateMe(dt, t) {
  let moving = false;
  const joyMag = Math.hypot(joy.x, joy.y);
  const running = keys.ShiftLeft || keys.ShiftRight || joyMag > 0.92;
  if (!battle) {
    let fwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    let str = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    if (joyMag > 0.15) { fwd = -joy.y; str = joy.x; }
    const sy = Math.sin(camYaw), cy = Math.cos(camYaw);
    let mx = -sy * fwd + cy * str, mz = -cy * fwd - sy * str;
    const len = Math.hypot(mx, mz);
    if (len > 0) {
      moving = true;
      mx /= len; mz /= len;
      const speed = running ? 11 : joyMag > 0.15 ? 6 * Math.max(0.45, joyMag / 0.92) : 6;
      const nx = me.pos.x + mx * speed * dt, nz = me.pos.z + mz * speed * dt;
      if (heightAt(nx, nz) > WATER_Y - 1.3 && Math.hypot(nx, nz) < WORLD_R - 6) {
        me.pos.x = nx; me.pos.z = nz;
      }
      me.ry = lerpAngle(me.ry, Math.atan2(mx, mz), dt * 12);
    }
    resolveCollisions(me.pos, world.colliders);
    if ((keys.Space || jumpPressed) && me.onGround) { me.vy = 8.5; me.onGround = false; }
  } else {
    // jangda qahramon jonivorining orqasida, kameradan nariroqda turadi
    const w = battle.wild.model.position;
    const px = -battle.dir.y, pz = battle.dir.x; // perpendikulyar
    const sx = Math.sin(battle.camYaw), sz = Math.cos(battle.camYaw);
    const away = px * sx + pz * sz > 0 ? -1 : 1;
    const tx = w.x - battle.dir.x * 7 + px * away * 1.8, tz = w.z - battle.dir.y * 7 + pz * away * 1.8;
    if (heightAt(tx, tz) > WATER_Y - 1.3) {
      const k = Math.min(1, dt * 4);
      me.pos.x += (tx - me.pos.x) * k; me.pos.z += (tz - me.pos.z) * k;
    }
    me.ry = lerpAngle(me.ry, Math.atan2(w.x - me.pos.x, w.z - me.pos.z), dt * 6);
  }
  me.vy -= 24 * dt;
  me.pos.y += me.vy * dt;
  const ground = heightAt(me.pos.x, me.pos.z);
  if (me.pos.y <= ground) { me.pos.y = ground; me.vy = 0; me.onGround = true; }
  me.moving = moving;
  me.model.position.copy(me.pos);
  me.model.rotation.y = me.ry;
  me.model.userData.update(t, moving, running, !me.onGround);

  if (me.pet) {
    if (battle) {
      const w = battle.wild.model.position;
      const tx = w.x - battle.dir.x * 4.2, tz = w.z - battle.dir.y * 4.2;
      moveCreatureTo(me.pet, tx, tz, dt, t, 6, w.x, w.z);
    } else {
      followPet(me.pet, me.pos, me.ry, dt, t);
    }
  }
}

function updateOthers(dt, t) {
  const k = Math.min(1, dt * 10);
  for (const o of others.values()) {
    o.model.position.lerp(o.target, k);
    o.model.rotation.y = lerpAngle(o.model.rotation.y, o.ry, k);
    o.model.userData.update(t, o.moving, false, o.target.y > heightAt(o.target.x, o.target.z) + 0.3);
    if (o.pet) followPet(o.pet, o.model.position, o.model.rotation.y, dt, t);
  }
}

function updateWilds(dt, t) {
  for (const w of wilds.values()) {
    const fighting = battle && battle.wild === w;
    if (fighting && me.pet) {
      moveCreatureTo(w.model, w.model.position.x, w.model.position.z, dt, t, 4, me.pet.position.x, me.pet.position.z);
    } else {
      const p = w.model.position;
      const d = Math.hypot(w.tx - p.x, w.tz - p.z);
      if (d > 30) { p.x = w.tx; p.z = w.tz; }
      p.x += (w.tx - p.x) * Math.min(1, dt * 6);
      p.z += (w.tz - p.z) * Math.min(1, dt * 6);
      if (d > 0.02) w.model.rotation.y = lerpAngle(w.model.rotation.y, Math.atan2(w.tx - p.x, w.tz - p.z), dt * 6);
      p.y = Math.max(heightAt(p.x, p.z), WATER_Y - 0.3);
      w.model.userData.update(t, w.moving);
    }
    const d2 = w.model.position.distanceToSquared(me.pos);
    w.model.visible = fighting || d2 < 120 * 120;   // uzoqdagilar chizilmaydi
    w.model.userData.setOutline?.(d2 < 50 * 50);    // kontur faqat yaqinda
    w.label.visible = !fighting && d2 < 45 * 45;
  }
}

const camTarget = new THREE.Vector3();
const bigColliders = world.colliders.filter((c) => c.r > 1.5);
const camWanted = new THREE.Vector3();
function updateCamera(dt) {
  let yaw = camYaw, pitch = camPitch, dist = camDist;
  if (battle && me.pet) {
    const w = battle.wild.model.position;
    camTarget.set((w.x + me.pet.position.x) / 2, (w.y + me.pet.position.y) / 2 + 1, (w.z + me.pet.position.z) / 2);
    yaw = battle.camYaw; pitch = 0.3; dist = 9.5;
    camTarget.y -= innerHeight < 500 ? 1.6 : 0.6; // jonivorlar panel ustida, ekranning yuqori qismida ko'rinsin
  } else {
    camTarget.set(me.pos.x, me.pos.y + 1.7, me.pos.z);
  }
  camWanted.set(
    camTarget.x + Math.sin(yaw) * Math.cos(pitch) * dist,
    camTarget.y + Math.sin(pitch) * dist,
    camTarget.z + Math.cos(yaw) * Math.cos(pitch) * dist,
  );
  // kamera uy va favvora ichiga kirib qolmasin: to'siqqa yetganda yaqinlashadi
  for (let k = 1; k <= 12; k++) {
    const f = k / 12;
    const px = camTarget.x + (camWanted.x - camTarget.x) * f, pz = camTarget.z + (camWanted.z - camTarget.z) * f;
    const py = camTarget.y + (camWanted.y - camTarget.y) * f;
    if (py < 7.5 && bigColliders.some((c) => Math.hypot(px - c.x, pz - c.z) < c.r + 0.4)) {
      const g = Math.max(0.15, (k - 1) / 12);
      camWanted.set(camTarget.x + (camWanted.x - camTarget.x) * g, camTarget.y + (camWanted.y - camTarget.y) * g, camTarget.z + (camWanted.z - camTarget.z) * g);
      break;
    }
  }
  const ground = heightAt(camWanted.x, camWanted.z) + 0.8;
  if (camWanted.y < ground) camWanted.y = ground;
  camera.position.lerp(camWanted, 1 - Math.exp(-dt * 10));
  camera.lookAt(camTarget);
}

// ───────────── Minixarita ─────────────

const mm = $('minimap');
const mctx = mm.getContext('2d');
const mmBase = document.createElement('canvas');
mmBase.width = mm.width; mmBase.height = mm.height;
(() => {
  const ctx = mmBase.getContext('2d');
  const img = ctx.createImageData(mm.width, mm.height);
  for (let py = 0; py < mm.height; py++) {
    for (let px = 0; px < mm.width; px++) {
      const x = (px / mm.width * 2 - 1) * WORLD_R, z = (py / mm.height * 2 - 1) * WORLD_R;
      const h = heightAt(x, z);
      let c = h < WATER_Y ? [47, 140, 210] : h < WATER_Y + 0.8 ? [220, 200, 143] : h < 7 ? [95, 172, 70] : h < 15 ? [70, 140, 56] : h < 24 ? [139, 133, 120] : [240, 244, 250];
      if (Math.hypot(x, z) < 20) c = [205, 185, 140];
      const i = (py * mm.width + px) * 4;
      img.data.set([...c, 255], i);
    }
  }
  ctx.putImageData(img, 0, 0);
})();
const toMap = (x, z) => [(x / WORLD_R + 1) / 2 * mm.width, (z / WORLD_R + 1) / 2 * mm.height];

function drawMinimap() {
  const W = mm.width;
  mctx.save();
  mctx.clearRect(0, 0, W, W);
  mctx.beginPath();
  mctx.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2);
  mctx.clip();
  mctx.drawImage(mmBase, 0, 0);
  const dot = (x, z, color, r = 2.5) => {
    const [px, py] = toMap(x, z);
    mctx.fillStyle = color;
    mctx.beginPath(); mctx.arc(px, py, r, 0, Math.PI * 2); mctx.fill();
  };
  for (const w of wilds.values()) dot(w.model.position.x, w.model.position.z, TYPES[SPECIES[w.species].type].color, 2);
  for (const o of others.values()) dot(o.model.position.x, o.model.position.z, '#60a5fa', 3.5);
  dot(FOUNTAIN.x, FOUNTAIN.z, '#ff7fc8', 3.5);
  // men — o'qcha
  const [px, py] = toMap(me.pos.x, me.pos.z);
  mctx.translate(px, py);
  mctx.rotate(-me.ry + Math.PI);
  mctx.fillStyle = '#fff';
  mctx.strokeStyle = '#000';
  mctx.beginPath(); mctx.moveTo(0, -6); mctx.lineTo(4.5, 5); mctx.lineTo(-4.5, 5); mctx.closePath();
  mctx.fill(); mctx.stroke();
  mctx.restore();
}

// ───────────── Asosiy sikl ─────────────

const FOUNTAIN_POS = new THREE.Vector3(FOUNTAIN.x, 0, FOUNTAIN.z);
const FAR_AWAY = new THREE.Vector3(1e4, 0, 1e4);
const timer = new THREE.Timer();
timer.connect(document);
let lastSend = 0, lastSent = '';
function loop(now) {
  requestAnimationFrame(loop);
  timer.update(now);
  const dt = Math.min(timer.getDelta(), 0.05);
  const t = timer.getElapsed();

  if (myId && me.model) {
    updateMe(dt, t);
    updateOthers(dt, t);
    updateWilds(dt, t);
    updateCamera(dt);
    updatePrompt();
    drawMinimap();
    if (t - lastSend > 0.1) {
      lastSend = t;
      const payload = JSON.stringify({ t: 'move', x: +me.pos.x.toFixed(2), y: +me.pos.y.toFixed(2), z: +me.pos.z.toFixed(2), ry: +me.ry.toFixed(2), moving: me.moving });
      if (payload !== lastSent && !battle) { net(JSON.parse(payload)); lastSent = payload; }
    }
  } else {
    // kirish ekrani orqasida dunyo aylanadi
    const a = t * 0.06;
    camera.position.set(Math.sin(a) * 38, 16, Math.cos(a) * 38);
    camera.lookAt(0, 2, 0);
    updateWilds(dt, t);
  }

  // ── Kun/tun, yorug'lik, suv, maysa ──
  const phase = timeOverride ?? dayPhase(Date.now() + timeOffset);
  const center = me.model ? me.pos : FOUNTAIN_POS;
  const st = sky.update(phase, camera, center, t);
  const sunDir = sky.sun.position.clone().sub(center).normalize();
  world.update(t, dt, st, sunDir, scene.fog);
  grass.update(t, center, me.model ? me.pos : FAR_AWAY, 0.3 + 0.7 * st.day + 0.12 * st.sunset, scene.fog);
  if (me.model) {
    torch.position.set(me.pos.x, me.pos.y + 2.6, me.pos.z);
    torch.intensity = THREE.MathUtils.smoothstep(st.night, 0.3, 0.8) * 14;
  }

  for (let i = effects.length - 1; i >= 0; i--) {
    const f = effects[i];
    f.life += dt;
    const k = Math.min(1, f.life / f.dur);
    f.update(k);
    if (k >= 1) { f.dispose(); effects.splice(i, 1); }
  }
  post.render();
}
requestAnimationFrame(loop);

// Sinov va kelajakdagi kengaytmalar uchun
window.afsona = {
  me, wilds, others,
  /** Vaqtni qo'lda o'rnatish (0 = tong, 0.35 = tush, 0.7 = shom, 0.85 = yarim tun); null — haqiqiy vaqt */
  setTime(p) { timeOverride = p; },
  setCamera(dist, pitch, yaw) { camDist = dist; if (pitch != null) camPitch = pitch; if (yaw != null) camYaw = yaw; },
};
