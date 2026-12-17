// Afsonaland — o'yin mantig'i (server yadrosi).
// Node.js serverida ham, brauzerdagi yakka rejimda ham ishlaydi.

import {
  SPECIES, SPECIES_IDS, WORLD_R, WATER_Y, FOUNTAIN, VILLAGE_R,
  makeCreature, recalc, calcDamage, heightAt, xpNeeded, wildLevelAt, speciesForPlace,
} from './game.js';

const WILD_COUNT = 40;
const TEAM_MAX = 6;

/**
 * @param {object} opts
 * @param {() => object} [opts.load]  saqlangan o'yinchilarni o'qish
 * @param {(data: object) => void} [opts.save]  o'yinchilarni saqlash
 * @param {number} [opts.bots]  yakka rejim uchun bot-ovchilar soni
 */
export function createGame({ load = () => ({}), save = () => {}, bots = 0 } = {}) {
  let saved = {};
  try { saved = load() || {}; } catch { saved = {}; }
  let saveTimer = null;
  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { save(saved); } catch (e) { console.error('Saqlashda xato:', e); } }, 1000);
  }
  function persist(p) {
    saved[p.key] = { name: p.name, team: p.team, storage: p.storage, active: p.active, x: p.x, z: p.z };
    scheduleSave();
  }

  // ───────────── Dunyo holati ─────────────

  const players = new Map();   // id → player
  const wild = new Map();      // id → wild creature
  let nextId = 1;

  function randomLandPoint(minR, maxR) {
    for (let i = 0; i < 50; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = minR + Math.random() * (maxR - minR);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (heightAt(x, z) > WATER_Y + 0.4) return { x, z };
    }
    return { x: minR, z: 0 };
  }

  function spawnWild() {
    const { x, z } = randomLandPoint(VILLAGE_R + 10, WORLD_R - 30);
    const species = speciesForPlace(x, z);
    const id = 'w' + nextId++;
    wild.set(id, {
      id, species, level: wildLevelAt(x, z), x, z, ry: Math.random() * 6.28,
      homeX: x, homeZ: z, tx: x, tz: z, busyBy: null, idle: Math.random() * 3,
    });
  }
  for (let i = 0; i < WILD_COUNT; i++) spawnWild();

  function updateWild(dt) {
    for (const w of wild.values()) {
      if (w.busyBy) continue;
      const dx = w.tx - w.x, dz = w.tz - w.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.3) {
        w.idle -= dt;
        w.moving = false;
        if (w.idle <= 0) {
          for (let i = 0; i < 10; i++) {
            const tx = w.homeX + (Math.random() - 0.5) * 30, tz = w.homeZ + (Math.random() - 0.5) * 30;
            if (heightAt(tx, tz) > WATER_Y + 0.4 && Math.hypot(tx, tz) > VILLAGE_R + 4 && Math.hypot(tx, tz) < WORLD_R - 25) {
              w.tx = tx; w.tz = tz; break;
            }
          }
          w.idle = 2 + Math.random() * 5;
        }
      } else {
        const step = Math.min(d, 1.6 * dt);
        w.x += dx / d * step; w.z += dz / d * step;
        w.ry = Math.atan2(dx, dz);
        w.moving = true;
      }
    }
  }

  // ───────────── Yordamchilar ─────────────

  const send = (p, msg) => p.send(msg);
  function broadcast(msg) {
    for (const p of players.values()) if (p.joined) p.send(msg);
  }
  const sys = (text) => broadcast({ t: 'chat', sys: true, text });
  const sendTeam = (p) => send(p, { t: 'team', team: p.team, active: p.active, storage: p.storage.length });
  const cname = (c) => SPECIES[c.species].name;
  const alive = (p) => p.team.findIndex((c) => c.hp > 0);
  const effText = (m) => (m > 1 ? ' — juda samarali!' : m < 1 ? ' — samarasi kam...' : '');

  // ───────────── Jang ─────────────

  function battleView(p, log, events, result) {
    const b = p.battle;
    return { t: 'battle', wildId: b?.wildId, enemy: b?.enemy, active: p.active, team: p.team, log, events, result };
  }

  function endBattle(p, result) {
    const b = p.battle;
    const w = wild.get(b.wildId);
    if (w) {
      if (result === 'win' || result === 'caught') {
        wild.delete(w.id);
        setTimeout(spawnWild, 15000);
      } else {
        w.busyBy = null;
      }
    }
    p.battle = null;
    persist(p);
  }

  function gainXp(c, amount, log) {
    c.xp += amount;
    log.push(`✨ ${cname(c)} +${amount} tajriba oldi`);
    while (c.xp >= xpNeeded(c.level)) {
      c.xp -= xpNeeded(c.level);
      c.level++;
      const oldMax = c.maxHp;
      recalc(c);
      c.hp = Math.min(c.maxHp, c.hp + (c.maxHp - oldMax));
      log.push(`🎉 ${cname(c)} ${c.level}-darajaga ko'tarildi!`);
    }
  }

  function startBattle(p, wildId) {
    if (p.battle) return;
    const w = wild.get(String(wildId));
    if (!w || w.busyBy) return send(p, { t: 'toast', text: 'Bu jonivor band' });
    if (Math.hypot(w.x - p.x, w.z - p.z) > 7) return send(p, { t: 'toast', text: 'Juda uzoqda' });
    const idx = alive(p);
    if (idx < 0) return send(p, { t: 'toast', text: "Jonivorlaringiz charchagan. Favvoraga borib davolang!" });
    if (p.team[p.active].hp <= 0) p.active = idx;
    w.busyBy = p.id;
    p.battle = { wildId: w.id, enemy: makeCreature(w.species, w.level) };
    send(p, battleView(p, [`Yovvoyi ${SPECIES[w.species].name} (Lv ${w.level}) paydo bo'ldi!`], [], null));
  }

  function battleAction(p, msg) {
    const b = p.battle;
    if (!b) return;
    const enemy = b.enemy;
    const log = [];
    const events = [];
    let result = null;

    const enemyTurn = () => {
      const mine = p.team[p.active];
      if (enemy.hp <= 0 || mine.hp <= 0) return;
      const sk = SPECIES[enemy.species].skills[Math.random() < 0.55 ? 1 : 0];
      const r = calcDamage(enemy, mine, sk);
      mine.hp = Math.max(0, mine.hp - r.dmg);
      log.push(`Yovvoyi ${cname(enemy)} «${sk.name}» ishlatdi: −${r.dmg}${effText(r.mult)}`);
      events.push({ who: 'enemy', dmg: r.dmg, type: sk.type });
    };
    const playerTurn = (sk) => {
      const mine = p.team[p.active];
      if (mine.hp <= 0 || enemy.hp <= 0) return;
      const r = calcDamage(mine, enemy, sk);
      enemy.hp = Math.max(0, enemy.hp - r.dmg);
      log.push(`${cname(mine)} «${sk.name}» ishlatdi: −${r.dmg}${effText(r.mult)}`);
      events.push({ who: 'player', dmg: r.dmg, type: sk.type });
    };

    switch (msg.action) {
      case 'attack': {
        const mine = p.team[p.active];
        const sk = SPECIES[mine.species].skills[msg.skill | 0];
        if (!sk) return;
        if (mine.spd >= enemy.spd) { playerTurn(sk); enemyTurn(); } else { enemyTurn(); playerTurn(sk); }
        break;
      }
      case 'catch': {
        const chance = 0.15 + 0.7 * (1 - enemy.hp / enemy.maxHp);
        events.push({ who: 'catch' });
        if (Math.random() < chance) {
          const c = enemy;
          c.xp = 0;
          if (p.team.length < TEAM_MAX) {
            p.team.push(c);
            log.push(`🔮 Ajoyib! ${cname(c)} jamoangizga qo'shildi!`);
          } else {
            p.storage.push(c);
            log.push(`🔮 ${cname(c)} tutildi va omborga yuborildi (jamoa to'la).`);
          }
          result = 'caught';
        } else {
          log.push(`🔮 Afsun sharidan chiqib ketdi! (imkoniyat ${Math.round(chance * 100)}%)`);
          enemyTurn();
        }
        break;
      }
      case 'run': {
        if (Math.random() < 0.85) {
          log.push('🏃 Muvaffaqiyatli qochdingiz.');
          result = 'run';
        } else {
          log.push("🏃 Qochib bo'lmadi!");
          enemyTurn();
        }
        break;
      }
      case 'switch': {
        const i = msg.index | 0;
        if (i === p.active || !p.team[i] || p.team[i].hp <= 0) return;
        p.active = i;
        log.push(`🔄 ${cname(p.team[i])} jangga chiqdi!`);
        enemyTurn();
        break;
      }
      default:
        return;
    }

    if (!result && enemy.hp <= 0) {
      log.push(`🏆 Yovvoyi ${cname(enemy)} yengildi!`);
      gainXp(p.team[p.active], enemy.level * 8 + 5, log);
      result = 'win';
    }
    if (!result && p.team[p.active].hp <= 0) {
      log.push(`💫 ${cname(p.team[p.active])} hushidan ketdi!`);
      const next = alive(p);
      if (next >= 0) {
        p.active = next;
        log.push(`🔄 ${cname(p.team[next])} jangga chiqdi!`);
      } else {
        log.push('😵 Barcha jonivorlaringiz charchadi... Qishloqqa qaytarildingiz.');
        for (const c of p.team) c.hp = c.maxHp;
        p.x = FOUNTAIN.x + 4; p.z = FOUNTAIN.z + 4;
        send(p, { t: 'teleport', x: p.x, z: p.z });
        result = 'lose';
      }
    }

    send(p, battleView(p, log, events, result));
    if (result) {
      endBattle(p, result);
      sendTeam(p);
    }
  }

  // ───────────── Xabarlar ─────────────

  function handleJoin(p, msg) {
    if (p.joined) return;
    const name = String(msg.name || '').trim().replace(/\s+/g, ' ');
    if (!/^[\p{L}\p{N}_ .-]{2,16}$/u.test(name)) {
      return send(p, { t: 'error', text: "Ism 2–16 ta harf yoki raqamdan iborat bo'lsin" });
    }
    const key = name.toLowerCase();
    for (const o of players.values()) {
      if (o.joined && o.key === key) return send(p, { t: 'error', text: 'Bu ismli o\'yinchi hozir o\'yinda' });
    }
    const s = saved[key];
    p.key = key;
    p.name = s?.name || name;
    if (s) {
      p.team = s.team; p.storage = s.storage || []; p.active = s.active || 0;
      p.x = s.x ?? 3; p.z = s.z ?? 5;
      for (const c of p.team) recalc(c);
    } else {
      const starter = SPECIES_IDS.includes(msg.starter) ? msg.starter : 'chaqmoqcha';
      p.team = [makeCreature(starter, 5)];
      p.storage = []; p.active = 0;
      p.x = 3 + Math.random() * 4; p.z = 5 + Math.random() * 4;
    }
    p.y = heightAt(p.x, p.z);
    p.joined = true;
    persist(p);
    send(p, { t: 'welcome', time: Date.now(), id: p.id, name: p.name, x: p.x, z: p.z, team: p.team, active: p.active, storage: p.storage.length, returning: !!s });
    sys(`👋 ${p.name} dunyoga kirdi`);
  }

  function handleMessage(p, msg) {
    if (msg.t === 'join') return handleJoin(p, msg);
    if (!p.joined) return;
    switch (msg.t) {
      case 'move': {
        if (p.battle) return;
        const { x, y, z, ry } = msg;
        if (![x, y, z, ry].every(Number.isFinite)) return;
        if (Math.hypot(x - p.x, z - p.z) > 20 || Math.hypot(x, z) > WORLD_R) {
          return send(p, { t: 'teleport', x: p.x, z: p.z });
        }
        p.x = x; p.y = y; p.z = z; p.ry = ry; p.moving = !!msg.moving;
        break;
      }
      case 'chat': {
        const text = String(msg.text || '').trim().slice(0, 200);
        const now = Date.now();
        if (!text || now - (p.lastChat || 0) < 700) return;
        p.lastChat = now;
        broadcast({ t: 'chat', id: p.id, name: p.name, text });
        break;
      }
      case 'set_active': {
        const i = msg.index | 0;
        if (p.battle || !p.team[i]) return;
        p.active = i;
        sendTeam(p);
        break;
      }
      case 'heal': {
        if (Math.hypot(p.x - FOUNTAIN.x, p.z - FOUNTAIN.z) > 8) return;
        for (const c of p.team) c.hp = c.maxHp;
        sendTeam(p);
        send(p, { t: 'toast', text: '💖 Barcha jonivorlaringiz sog\'aydi!' });
        persist(p);
        break;
      }
      case 'battle_start': return startBattle(p, msg.wildId);
      case 'battle_action': return battleAction(p, msg);
    }
  }


  // ───────────── Bot-ovchilar (yakka rejim uchun) ─────────────

  const BOT_NAMES = ['Aziza', 'Jasur', 'Malika', 'Bobur', 'Nodira', 'Sardor', 'Lola', 'Temur'];
  const BOT_LINES = [
    'Salom hammaga! 👋', 'Kim Olovxon tutdi? 🔥', "Ko'l bo'yida Shalolalar ko'p ekan 💧",
    'Chaqmoqcham 8-darajaga chiqdi! ⚡', "Kim birga o'ynaydi?", 'Favvora yonida uchrashamiz 💖',
    "Tepalikda kuchli Olovxonlar bor, ehtiyot bo'linglar", "Yaproqvoy sekin, lekin juda qattiq 🌿",
    'Kechasi shu\'lalar chiqarkan, qanday chiroyli ✨', 'Quyosh botishini ko\'rdinglarmi? 🌅',
  ];
  function addBot(name) {
    const { x, z } = randomLandPoint(6, 40);
    const p = {
      id: nextId++, send: () => {}, joined: true, bot: true, key: 'bot:' + name, name,
      x, y: heightAt(x, z), z, ry: 0, moving: false,
      team: [makeCreature(SPECIES_IDS[Math.floor(Math.random() * SPECIES_IDS.length)], 5 + Math.floor(Math.random() * 6))],
      storage: [], active: 0, battle: null, tx: x, tz: z, idle: Math.random() * 4,
      nextChat: Date.now() + 8000 + Math.random() * 50000,
    };
    players.set(p.id, p);
  }
  function updateBots(dt) {
    const now = Date.now();
    for (const p of players.values()) {
      if (!p.bot) continue;
      const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
      if (d < 0.5) {
        p.moving = false;
        p.idle -= dt;
        if (p.idle <= 0) {
          const t = randomLandPoint(8, 75);
          p.tx = t.x; p.tz = t.z; p.idle = 2 + Math.random() * 6;
        }
      } else {
        const step = Math.min(d, 4.5 * dt);
        p.x += dx / d * step; p.z += dz / d * step;
        p.y = heightAt(p.x, p.z);
        p.ry = Math.atan2(dx, dz);
        p.moving = true;
      }
      if (now > p.nextChat) {
        p.nextChat = now + 45000 + Math.random() * 90000;
        broadcast({ t: 'chat', id: p.id, name: p.name, text: BOT_LINES[Math.floor(Math.random() * BOT_LINES.length)] });
      }
    }
  }
  for (let i = 0; i < Math.min(bots, BOT_NAMES.length); i++) addBot(BOT_NAMES[i]);

  // ───────────── Ulanishlar ─────────────

  /** Yangi o'yinchi ulanishi. sendFn — o'yinchiga xabar (obyekt) yuboradi. */
  function connect(sendFn) {
    const p = {
      id: nextId++, send: sendFn, joined: false, name: '', x: 0, y: 0, z: 0, ry: 0, moving: false,
      team: [], storage: [], active: 0, battle: null,
    };
    players.set(p.id, p);
    return {
      message(msg) {
        if (msg && typeof msg === 'object') handleMessage(p, msg);
      },
      close() {
        players.delete(p.id);
        if (!p.joined) return;
        if (p.battle) {
          const w = wild.get(p.battle.wildId);
          if (w) w.busyBy = null;
          p.battle = null;
        }
        persist(p);
        sys(`🚪 ${p.name} o'yindan chiqdi`);
      },
    };
  }

  // ───────────── Tik (10 marta/soniya) ─────────────

  let last = Date.now();
  let timer = null;
  function tick() {
    const now = Date.now();
    updateWild((now - last) / 1000);
    updateBots((now - last) / 1000);
    last = now;
    const state = {
      t: 'state',
      players: [...players.values()].filter((p) => p.joined).map((p) => ({
        id: p.id, name: p.name, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), ry: +p.ry.toFixed(2),
        moving: p.moving, sp: p.team[p.active]?.species, battle: !!p.battle,
      })),
      wild: [...wild.values()].map((w) => ({
        id: w.id, s: w.species, l: w.level, x: +w.x.toFixed(2), z: +w.z.toFixed(2), ry: +w.ry.toFixed(2),
        m: !!w.moving, b: !!w.busyBy,
      })),
    };
    broadcast(state);
  }

  return {
    connect,
    start() { if (!timer) timer = setInterval(tick, 100); },
    stop() { clearInterval(timer); timer = null; },
  };
}
