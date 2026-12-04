/* 🏰 Soyalar Jangi — 5v5 MOBA (botlar bilan), real vaqt, canvas
   Boshqaruv: chap tomonda joystik · ⚔️ hujum (ushlab turing) · 1/2/3 skill: tortib nishonga oling, qo'yib yuboring (tegib qo'ysangiz — avto-nishon)
   ✨ Sakrash · 🏠 Uyga qaytish. Klaviatura: WASD, J hujum, Q/E/R skill, F sakrash, B uyga */
(function () {
  const ECOL = { olov: '#ff6a2a', suv: '#3fb6ff', shamol: '#b6f06a', soya: '#9d6bff' };
  const TEAMC = ['#3fa9ff', '#ff4d5e'];
  const MW = 2400, MH = 2400;
  const BASE = [{ x: 230, y: 2170 }, { x: 2170, y: 230 }];
  const TOP = [[230, 2170], [260, 1500], [300, 600], [420, 330], [900, 280], [1700, 260], [2170, 230]];
  const MID = [[230, 2170], [700, 1700], [1200, 1200], [1700, 700], [2170, 230]];
  const BOT = TOP.map(([x, y]) => [2400 - y, 2400 - x]);
  const LANES = [TOP, MID, BOT].map(l => l.map(([x, y]) => ({ x, y })));
  const LANE_NAME = ['Yuqori', "O'rta", 'Pastki'];
  // Elementga qarab skillar: [turi, masofa, kenglik/radius, ko'paytma, effekt, cd, mana]
  const SK = {
    olov: [
      { n: 'Olov shari', t: 'line', r: 560, w: 46, m: 1.7, fx: 'burn', cd: 6, mana: 60, sp: 900 },
      { n: 'Alanga maydoni', t: 'circle', r: 480, w: 150, m: 1.4, fx: 'burn', cd: 9, mana: 80, delay: 0.35 },
      { n: 'Meteor', t: 'circle', r: 640, w: 230, m: 3.2, fx: 'stun', cd: 32, mana: 120, delay: 1.0, ult: 1 },
    ],
    suv: [
      { n: 'Muz nayzasi', t: 'line', r: 600, w: 40, m: 1.5, fx: 'slow', cd: 6, mana: 60, sp: 1000 },
      { n: 'Muz portlashi', t: 'self', r: 0, w: 210, m: 1.3, fx: 'stun', cd: 10, mana: 80 },
      { n: 'Bo\'ron', t: 'zone', r: 620, w: 260, m: 0.55, fx: 'slow', cd: 34, mana: 120, dur: 4, ult: 1 },
    ],
    shamol: [
      { n: 'Chaqmoq nuri', t: 'beam', r: 620, w: 36, m: 1.7, fx: '', cd: 6, mana: 60 },
      { n: 'Zanjirli chaqmoq', t: 'chain', r: 460, w: 0, m: 1.25, fx: 'stun', cd: 9, mana: 80, jumps: 3 },
      { n: 'Momaqaldiroq', t: 'storm', r: 0, w: 340, m: 1.4, fx: '', cd: 32, mana: 120, hits: 7, ult: 1 },
    ],
    soya: [
      { n: 'Soya sakrashi', t: 'dash', r: 320, w: 70, m: 1.5, fx: '', cd: 7, mana: 60 },
      { n: 'Soya portlashi', t: 'self', r: 0, w: 190, m: 1.6, fx: 'slow', cd: 9, mana: 80 },
      { n: 'Qatl', t: 'assassin', r: 520, w: 0, m: 3.6, fx: 'execute', cd: 30, mana: 120, ult: 1 },
    ],
  };
  const ITEMS = [
    { n: 'Jangchi qilichi', c: 300, atk: 18 }, { n: 'Charm etik', c: 320, spd: 30 }, { n: 'Temir zirh', c: 380, def: 22 },
    { n: 'Hayot yuragi', c: 520, hp: 320 }, { n: 'Qon tig\'i', c: 760, atk: 30, ls: 12 }, { n: 'Qal\'a qalqoni', c: 900, def: 40, hp: 300 },
    { n: 'Halokat bolta', c: 1150, atk: 55 }, { n: 'Abadiy tumor', c: 1300, hp: 650, def: 20 },
  ];
  const ANN = ['', '', 'Ikki karra!', 'Uch karra!', 'To\'rt karra!', 'Besh karra!'];
  const rnd = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const snd = n => { try { window.Sfx && Sfx.play(n); } catch (e) {} };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function laneLen(l) { let s = 0; for (let i = 1; i < l.length; i++) s += D(l[i - 1], l[i]); return s; }
  function lanePoint(l, t) { let L = laneLen(l) * t; for (let i = 1; i < l.length; i++) { const d = D(l[i - 1], l[i]); if (L <= d) { const k = L / d; return { x: l[i - 1].x + (l[i].x - l[i - 1].x) * k, y: l[i - 1].y + (l[i].y - l[i - 1].y) * k }; } L -= d; } return { ...l[l.length - 1] }; }

  function start(data, opt) {
    const root = opt.root;
    const host = document.createElement('div');
    host.className = 'moba';
    host.innerHTML = `
      <canvas id="m-cv"></canvas>
      <div class="m-top"><div class="m-score"><b class="b">0</b><span id="m-time">0:00</span><b class="r">0</b></div><div class="m-kda" id="m-kda">0/0/0 · 🪙 0</div></div>
      <canvas id="m-map" width="120" height="120"></canvas>
      <div class="m-feed" id="m-feed"></div>
      <div class="m-ann" id="m-ann"></div>
      <div class="m-me"><div class="m-lv" id="m-lv">1</div><div class="m-bars"><div class="f-bar hp"><i id="m-hp"></i><span id="m-hpt"></span></div><div class="f-bar mp"><i id="m-mp"></i></div><div class="f-bar xp"><i id="m-xp"></i></div></div></div>
      <div class="m-dead hidden" id="m-dead"><b>💀 Halok bo'ldingiz</b><span id="m-dt">5</span><small>Qayta tirilish...</small></div>
      <div class="m-joy hidden" id="m-joy"><i></i></div>
      <div class="m-btns">
        <button class="mb s1" data-s="0"><span class="ic">1</span><i class="cd"></i><em></em></button>
        <button class="mb s2" data-s="1"><span class="ic">2</span><i class="cd"></i><em></em></button>
        <button class="mb s3" data-s="2"><span class="ic">💥</span><i class="cd"></i><em></em></button>
        <button class="mb atk" data-a="1">⚔️</button>
        <button class="mb sp fl" data-f="1">✨<i class="cd"></i><em></em></button>
        <button class="mb sp rc" data-r="1">🏠</button>
      </div>
      <button class="m-exit" id="m-exit">⏸</button>
      <div class="m-toast" id="m-toast"></div>
      <div class="m-end hidden" id="m-end"></div>`;
    document.body.appendChild(host);
    const cv = host.querySelector('#m-cv'), ctx = cv.getContext('2d');
    const mapCv = host.querySelector('#m-map'), mctx = mapCv.getContext('2d');
    let W = 0, H = 0, Z = 1, dpr = Math.min(2, window.devicePixelRatio || 1);
    function resize() { W = window.innerWidth; H = window.innerHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; Z = clamp(Math.min(W, H * 0.75) / 560, 0.55, 1.5); }
    resize(); window.addEventListener('resize', resize);

    // ---------- yer ----------
    const ground = document.createElement('canvas'); ground.width = 1200; ground.height = 1200;
    (function paint() {
      const g = ground.getContext('2d'), s = 0.5;
      const gr = g.createLinearGradient(0, 0, 1200, 1200); gr.addColorStop(0, '#1d3a24'); gr.addColorStop(1, '#22402a');
      g.fillStyle = gr; g.fillRect(0, 0, 1200, 1200);
      for (let i = 0; i < 500; i++) { g.globalAlpha = 0.15 + rnd() * 0.2; g.fillStyle = rnd() < 0.5 ? '#2c5233' : '#163020'; g.beginPath(); g.ellipse(rnd() * 1200, rnd() * 1200, 8 + rnd() * 40, 5 + rnd() * 25, rnd() * 3, 0, Math.PI * 2); g.fill(); }
      g.globalAlpha = 1;
      // daryo (teskari diagonal)
      g.strokeStyle = '#1b4a6a'; g.lineWidth = 70; g.lineCap = 'round'; g.beginPath(); g.moveTo(80, 80); g.quadraticCurveTo(600, 560, 1120, 1120); g.stroke();
      g.strokeStyle = 'rgba(120,200,255,.25)'; g.lineWidth = 40; g.stroke();
      // yo'laklar
      LANES.forEach(l => { g.strokeStyle = '#6b5a3a'; g.lineWidth = 80; g.lineJoin = 'round'; g.beginPath(); l.forEach((p, i) => i ? g.lineTo(p.x * s, p.y * s) : g.moveTo(p.x * s, p.y * s)); g.stroke(); g.strokeStyle = '#8a7650'; g.lineWidth = 56; g.stroke(); });
      for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(rnd() * 1200, rnd() * 1200, 2, 2); }
      // bazalar
      BASE.forEach((b, t) => { const c = g.createRadialGradient(b.x * s, b.y * s, 10, b.x * s, b.y * s, 160); c.addColorStop(0, t ? 'rgba(255,80,90,.45)' : 'rgba(60,160,255,.45)'); c.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = c; g.beginPath(); g.arc(b.x * s, b.y * s, 170, 0, Math.PI * 2); g.fill(); g.fillStyle = '#4a4f5c'; g.beginPath(); g.arc(b.x * s, b.y * s, 110, 0, Math.PI * 2); g.fill(); g.strokeStyle = TEAMC[t]; g.lineWidth = 4; g.stroke(); });
    })();
    const trees = [];
    for (let i = 0; i < 140; i++) {
      const x = 100 + rnd() * 2200, y = 100 + rnd() * 2200;
      const near = LANES.some(l => l.some((p, k) => k && distSeg({ x, y }, l[k - 1], p) < 130)) || BASE.some(b => D(b, { x, y }) < 420) || Math.abs(x - y) < 120;
      if (!near) trees.push({ x, y, s: 0.8 + rnd() * 0.5, k: rnd() < 0.7 ? 'tree' : 'rock' });
    }
    function distSeg(p, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy; const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / l, 0, 1); return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t); }

    // ---------- birliklar ----------
    const pics = {}; const pic = src => { if (!src) return null; if (pics[src]) return pics[src]; const im = new Image(); im.ok = false; im.onload = () => im.ok = true; im.src = src; return pics[src] = im; };
    const U = []; let uid = 1;
    const add = o => { o.id = uid++; o.dead = false; o.hitBy = {}; o.stun = 0; o.slowT = 0; o.burn = null; o.flash = 0; U.push(o); return o; };
    const LV_XP = l => 120 + l * 90;
    function mkHero(team, name, element, level, isPlayer, lane, base) {
      const ranged = element === 'suv' || element === 'shamol';
      const L = level;
      const h = add({ kind: 'hero', team, name, element, isPlayer, lane, x: BASE[team].x + (rnd() - 0.5) * 80, y: BASE[team].y + (rnd() - 0.5) * 80,
        r: 22, lv: 1, xp: 0, gold: 300, items: [], kills: 0, deaths: 0, assists: 0, respawnT: 0, streak: 0,
        hpMax: base.hp * 1.9, hp: base.hp * 1.9, atk: base.atk, def: base.def, spd: base.spd, ls: 0, mana: 400, manaMax: 400,
        range: ranged ? 300 : 105, ranged, atkCd: 0, atkSpd: ranged ? 0.95 : 0.8, cds: [0, 0, 0], flashCd: 0, recall: 0, face: team ? -1 : 1, st: 'idle', t: 0, run: 0,
        ai: { state: 'lane', lane, think: 0, wp: 1, target: null, retreat: false }, mult: 1 + (L - 1) * 0.03 });
      return h;
    }
    const me0 = data.me;
    const pBase = { hp: 1100 + me0.hp_max * 1.6, atk: 55 + me0.atk * 1.1, def: 20 + me0.def * 0.8, spd: 225 + Math.min(40, me0.spd * 0.5) };
    const botBase = lv => ({ hp: 1100 + (100 + lv * 20) * 1.7, atk: 55 + (12 + lv * 3) * 1.3, def: 20 + (5 + lv * 2) * 0.9, spd: 220 });
    const player = mkHero(0, me0.name, me0.element || 'soya', me0.level, true, 1, pBase);
    player.fx = me0.fx || {};
    const laneAssign = [0, 2, 1, 'jungle'];
    data.allies.forEach((a, i) => mkHero(0, a.name, a.element, a.level, false, laneAssign[i], botBase(a.level)));
    data.enemies.forEach((e, i) => mkHero(1, e.name, e.element, e.level, false, [0, 1, 2, 'jungle', 1][i], botBase(e.level * 1.12)));
    // minoralar
    [0, 1].forEach(team => LANES.forEach((l, li) => [0.17, 0.33].forEach((t, k) => {
      const p = lanePoint(l, team ? 1 - t : t);
      add({ kind: 'tower', team, lane: li, inner: k === 0, x: p.x, y: p.y, r: 38, hpMax: 4600, hp: 4600, atk: 200, def: 60, range: 320, atkCd: 0, atkSpd: 1.1, heat: 0, force: null, forceT: 0 });
    })));
    const crystals = [0, 1].map(team => add({ kind: 'crystal', team, x: BASE[team].x + (team ? -70 : 70), y: BASE[team].y + (team ? 70 : -70), r: 48, hpMax: 7000, hp: 7000, atk: 0, def: 50, range: 0 }));
    // o'rmon
    const SPR = data.sprites || {};
    const camps = [
      { x: 620, y: 1320, n: "Bo'ri", c: 2 }, { x: 1080, y: 640, n: 'Lava golem', c: 1 },
      { x: 1080, y: 1780, n: 'Muz troll', c: 1 }, { x: 1760, y: 1320, n: 'Yeti', c: 2 },
      { x: 650, y: 650, n: 'Muz giganti', c: 1, boss: 'gold' }, { x: 1750, y: 1750, n: 'Qadimiy ajdar', c: 1, boss: 'push' },
    ];
    camps.forEach(c => { c.respawn = 0; spawnCamp(c); });
    function spawnCamp(c) {
      c.units = [];
      for (let i = 0; i < c.c; i++) {
        const big = !!c.boss, hp = big ? 6000 : 1100;
        c.units.push(add({ kind: 'jungle', team: 2, camp: c, name: c.n, x: c.x + i * 50 - (c.c - 1) * 25, y: c.y, hx: c.x + i * 50, hy: c.y, r: big ? 50 : 30,
          hpMax: hp, hp, atk: big ? 120 : 55, def: big ? 40 : 15, range: big ? 130 : 80, atkCd: 0, atkSpd: 1.2, spd: 160, boss: big, pic: pic(SPR[c.n]), aggro: null, face: -1, size: big ? 170 : 95 }));
      }
    }

    let time = 0, waveT = 5, waveN = 0, over = false, score = [0, 0], firstBlood = false, buff = [0, 0];
    const proj = [], fx = [], zones = [], pend = [], floats = [];
    let shake = 0;

    // ---------- yordamchilar ----------
    const alive = u => u && !u.dead && u.hp > 0;
      function targetable(u) { if (u.kind !== 'crystal') return true; return U.some(t => t.kind === 'tower' && t.team === u.team && t.inner && t.dead); }
    function enemiesNear(u, R, f) { return U.filter(v => v !== u && alive(v) && v.team !== u.team && targetable(v) && (u.team !== 2 && v.team !== 2 || u.team === 2 || (v.kind === 'jungle' && u.kind === 'hero')) && D(u, v) <= R + v.r && (!f || f(v))); }
    function nearest(u, list) { let b = null, bd = 1e9; for (const v of list) { const d = D(u, v); if (d < bd) { bd = d; b = v; } } return b; }
    function float(x, y, t, c, big) { floats.push({ x, y, t: 0, text: t, c, big }); }
    function ann(t, c) { const a = host.querySelector('#m-ann'); a.textContent = t; a.style.color = c || '#ffe08a'; a.classList.remove('show'); void a.offsetWidth; a.classList.add('show'); }
    function feed(html) { const f = host.querySelector('#m-feed'); const d = document.createElement('div'); d.innerHTML = html; f.prepend(d); setTimeout(() => d.remove(), 6000); while (f.children.length > 4) f.lastChild.remove(); }
    function toast(t) { const el = host.querySelector('#m-toast'); el.textContent = t; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
    const statAtk = u => u.atk * (u.kind === 'hero' ? (1 + (u.lv - 1) * 0.07) * u.mult : 1) * (u.kind === 'minion' && buff[u.team] > time ? 1.5 : 1);
    const statDef = u => u.def * (u.kind === 'hero' ? (1 + (u.lv - 1) * 0.05) : 1);
    const statSpd = u => (u.spd || 0) * (u.slowT > 0 ? 0.55 : 1) * (u.recall ? 0 : 1);

    // ---------- zarar ----------
    function damage(src, tgt, mult, o = {}) {
      if (!alive(tgt) || tgt.inv > 0) return 0;
      let d = statAtk(src) * mult * (100 / (100 + statDef(tgt) * (1 - (o.pierce || 0)))) * (0.92 + rnd() * 0.16);
      let crit = false;
      if (src.kind === 'hero' && !o.noCrit && rnd() < 0.1 + (src.isPlayer ? (player.fx.crit || 0) / 100 : 0)) { d *= 1.6; crit = true; }
      if (src.kind === 'tower' && tgt.kind === 'hero') { d *= 1 + src.heat * 0.3; src.heat = Math.min(4, src.heat + 1); }
      if (src.kind === 'hero' && tgt.kind === 'tower') d *= 0.8;
      if (o.execute && tgt.hp < tgt.hpMax * 0.3) d *= 1.6;
      d = Math.max(1, Math.round(d));
      tgt.hp -= d; tgt.flash = 0.12;
      if (tgt.recall) { tgt.recall = 0; if (tgt.isPlayer) toast('🏠 Qaytish bekor qilindi'); }
      if (src.kind === 'hero') {
        tgt.hitBy[src.id] = time;
        if (src.ls) src.hp = Math.min(src.hpMax, src.hp + d * src.ls / 100);
        if (src.isPlayer && player.fx.lifesteal) src.hp = Math.min(src.hpMax, src.hp + d * player.fx.lifesteal / 100);
        if (tgt.kind === 'hero') U.forEach(t => { if (t.kind === 'tower' && alive(t) && t.team === tgt.team && D(t, src) < t.range + 20) { t.force = src; t.forceT = 2.5; } });
      }
      if (tgt.kind === 'jungle' && src.kind === 'hero') tgt.aggro = src;
      if (src.isPlayer || tgt.isPlayer || (D(tgt, player) < 700 && (src.kind === 'hero' || tgt.kind === 'hero'))) {
        float(tgt.x, tgt.y - (tgt.kind === 'hero' ? 80 : 60), (crit ? '💥' : '') + d, tgt.isPlayer ? '#ff5b6b' : crit ? '#ffd84d' : o.color || '#fff', crit);
        if (src.isPlayer) snd(crit ? 'crit' : 'hit'); else if (tgt.isPlayer) snd('hurt');
      }
      if (o.fx === 'burn') tgt.burn = { t: 3, dps: statAtk(src) * 0.12, src };
      if (o.fx === 'slow') tgt.slowT = 2;
      if (o.fx === 'stun' && tgt.kind !== 'tower' && tgt.kind !== 'crystal') tgt.stun = tgt.kind === 'hero' ? 0.8 : 1.2;
      if (tgt.hp <= 0) die(tgt, src);
      return d;
    }
    function shareXp(team, x, y, amt) { const hs = U.filter(h => h.kind === 'hero' && h.team === team && alive(h) && Math.hypot(h.x - x, h.y - y) < 700); hs.forEach(h => gainXp(h, amt / Math.max(1, hs.length * 0.7))); }
    function gainXp(h, a) { h.xp += a; while (h.lv < 15 && h.xp >= LV_XP(h.lv)) { h.xp -= LV_XP(h.lv); h.lv++; const k = h.hp / h.hpMax; h.hpMax = Math.round(h.hpMax * 1.07); h.hp = h.hpMax * k + h.hpMax * 0.1; if (h.isPlayer) { snd('levelup'); float(h.x, h.y - 120, '⭐ ' + h.lv + '-daraja', '#ffd84d', true); } } }
    function gainGold(h, g) { h.gold += g; if (h.isPlayer) float(h.x + 20, h.y - 100, '+' + Math.round(g) + ' 🪙', '#ffcf3a'); autoBuy(h); }
    function autoBuy(h) {
      const it = ITEMS[h.items.length];
      if (!it || h.gold < it.c) return;
      h.gold -= it.c; h.items.push(it.n);
      if (it.atk) h.atk += it.atk; if (it.def) h.def += it.def; if (it.spd) h.spd += it.spd; if (it.ls) h.ls += it.ls;
      if (it.hp) { h.hpMax += it.hp; h.hp += it.hp; }
      if (h.isPlayer) { toast('🛒 ' + it.n + ' sotib olindi'); snd('coin'); }
    }
    function die(u, killer) {
      u.dead = true; u.hp = 0;
      const kh = killer && killer.kind === 'hero' ? killer : null;
      if (u.kind === 'minion') {
        if (kh) gainGold(kh, 32);
        if (killer) shareXp(killer.team === 2 ? 1 - u.team : killer.team, u.x, u.y, 32);
        else shareXp(1 - u.team, u.x, u.y, 32);
      } else if (u.kind === 'hero') {
        u.deaths++; u.streak = 0; u.respawnT = 6 + u.lv * 1.8 + Math.min(20, time / 60); u.recall = 0;
        if (u.isPlayer) snd('lose');
        const killTeam = 1 - u.team;
        score[killTeam]++;
        const assists = Object.entries(u.hitBy).filter(([id, t]) => time - t < 10).map(([id]) => U.find(h => h.id == id)).filter(h => h && h !== kh && h.team === killTeam);
        assists.forEach(a => { a.assists++; gainGold(a, 90); gainXp(a, 60); });
        if (kh) {
          kh.kills++; kh.streak++; gainGold(kh, 260 + (u.streak >= 3 ? 100 : 0)); gainXp(kh, 140 + u.lv * 25);
          let t = '';
          if (!firstBlood) { firstBlood = true; t = '🩸 Birinchi qon!'; }
          else if (kh.streak >= 2) t = '🔥 ' + (ANN[Math.min(5, kh.streak)] || 'To\'xtatib bo\'lmaydi!');
          if (t) { ann(t, TEAMC[kh.team]); snd(kh.team === 0 ? 'gem' : 'warn'); }
        }
        feed(`<b style="color:${TEAMC[killTeam]}">${esc(kh ? kh.name : 'Minora')}</b> ⚔️ <b style="color:${TEAMC[u.team]}">${esc(u.name)}</b>`);
        if (kh && kh.isPlayer) { snd('win'); shake = 6; }
      } else if (u.kind === 'tower') {
        U.forEach(h => { if (h.kind === 'hero' && h.team !== u.team) gainGold(h, 150); });
        ann((u.team === 0 ? '⚠️ Bizning minora qulatildi!' : '🏰 Dushman minorasi qulatildi!'), u.team === 0 ? '#ff5b6b' : '#7cc0ff');
        snd('slam'); shake = 10;
        feed(`🏰 <b style="color:${TEAMC[u.team]}">${LANE_NAME[u.lane]} minora</b> qulatildi`);
      } else if (u.kind === 'crystal') {
        end(u.team === 1);
      } else if (u.kind === 'jungle') {
        if (kh) { gainGold(kh, u.boss ? 120 : 60); gainXp(kh, u.boss ? 260 : 70); }
        const c = u.camp;
        if (c.units.every(x => x.dead)) {
          c.respawn = c.boss ? 90 : 45;
          if (c.boss && kh) {
            if (c.boss === 'gold') { U.forEach(h => { if (h.kind === 'hero' && h.team === kh.team) gainGold(h, 300); }); ann('👑 ' + (kh.team ? 'Dushman' : 'Jamoamiz') + ' Qo\'riqchini yengdi! +300 🪙', TEAMC[kh.team]); }
            else { buff[kh.team] = time + 90; ann('🐉 ' + (kh.team ? 'Dushman askarlari' : 'Askarlarimiz') + ' kuchaydi!', TEAMC[kh.team]); }
            snd('roar');
          }
        }
      }
    }

    // ---------- skillar ----------
    function castSkill(h, i, aim) {
      const s = SK[h.element][i];
      if (h.cds[i] > 0 || h.mana < s.mana || h.stun > 0 || !alive(h)) return false;
      h.cds[i] = s.cd * (h.isPlayer && player.fx.skill ? 0.92 : 1); h.mana -= s.mana; h.recall = 0;
      const mult = s.m * (1 + (h.isPlayer ? (player.fx.skill || 0) / 100 : 0));
      let dir = aim && aim.dx != null ? aim : null;
      let pt = aim && aim.x != null ? aim : null;
      if (!dir && pt) { const l = Math.hypot(pt.x - h.x, pt.y - h.y) || 1; dir = { dx: (pt.x - h.x) / l, dy: (pt.y - h.y) / l }; }
      if (!dir) dir = { dx: h.face, dy: 0 };
      if (!pt) pt = { x: h.x + dir.dx * s.r * 0.8, y: h.y + dir.dy * s.r * 0.8 };
      const dd = Math.hypot(pt.x - h.x, pt.y - h.y); if (dd > s.r) { pt = { x: h.x + (pt.x - h.x) / dd * s.r, y: h.y + (pt.y - h.y) / dd * s.r }; }
      h.face = dir.dx >= 0 ? 1 : -1; h.st = 'atk'; h.t = 0;
      const col = ECOL[h.element], near = D(h, player) < 900;
      if (near) snd(s.ult ? 'ult' : { olov: 'fire', suv: 'ice', shamol: 'zap', soya: 'shadow' }[h.element]);
      if (h.isPlayer || (s.ult && D(h, player) < 550)) ann((h.isPlayer ? '' : h.name + ': ') + s.n, col);
      if (s.t === 'line') proj.push({ x: h.x, y: h.y - 30, vx: dir.dx * s.sp, vy: dir.dy * s.sp, team: h.team, src: h, left: s.r, w: s.w, mult, fx: s.fx, color: col, hit: new Set(), skill: true });
      else if (s.t === 'circle') { pend.push({ x: pt.x, y: pt.y, r: s.w, t: s.delay, td: s.delay, src: h, mult, fx: s.fx, color: col, big: !!s.ult }); }
      else if (s.t === 'self') { fx.push({ k: 'ring', x: h.x, y: h.y, r: s.w, t: 0, len: 0.45, c: col }); enemiesNear(h, s.w).forEach(v => damage(h, v, mult, { fx: s.fx, color: col })); }
      else if (s.t === 'zone') zones.push({ x: pt.x, y: pt.y, r: s.w, t: s.dur, tick: 0, src: h, mult, fx: s.fx, color: col });
      else if (s.t === 'beam') {
        fx.push({ k: 'beam', x: h.x, y: h.y - 30, x2: h.x + dir.dx * s.r, y2: h.y - 30 + dir.dy * s.r, t: 0, len: 0.3, c: col });
        U.forEach(v => { if (alive(v) && v.team !== h.team && targetable(v) && distSeg(v, h, { x: h.x + dir.dx * s.r, y: h.y + dir.dy * s.r }) < s.w + v.r) damage(h, v, mult, { color: col }); });
      } else if (s.t === 'chain') {
        let cur = h, hit = new Set();
        for (let j = 0; j < s.jumps; j++) {
          const nx = nearest(cur, enemiesNear(cur, j ? 300 : s.r, v => !hit.has(v)));
          if (!nx) break; hit.add(nx);
          fx.push({ k: 'bolt', x: cur.x, y: cur.y - 30, x2: nx.x, y2: nx.y - 30, t: 0, len: 0.25, c: col });
          damage(h, nx, mult * (1 - j * 0.15), { fx: j === 0 ? s.fx : '', color: col }); cur = nx;
        }
      } else if (s.t === 'storm') {
        for (let j = 0; j < s.hits; j++) setTimeout(() => { if (!alive(h)) return; const es = enemiesNear(h, s.w); const v = es[Math.floor(rnd() * es.length)]; if (v) { fx.push({ k: 'bolt', x: v.x, y: v.y - 500, x2: v.x, y2: v.y - 20, t: 0, len: 0.25, c: '#f4ff9a' }); damage(h, v, mult, { color: '#eaff9a' }); if (near) snd('zap'); } }, j * 260);
      } else if (s.t === 'dash') {
        const fx0 = h.x, fy0 = h.y, L = s.r; h.x = clamp(h.x + dir.dx * L, 30, MW - 30); h.y = clamp(h.y + dir.dy * L, 30, MH - 30); h.inv = 0.3;
        fx.push({ k: 'trail', x: fx0, y: fy0, x2: h.x, y2: h.y, t: 0, len: 0.4, c: col });
        U.forEach(v => { if (alive(v) && v.team !== h.team && targetable(v) && distSeg(v, { x: fx0, y: fy0 }, h) < s.w + v.r) damage(h, v, mult, { color: col }); });
      } else if (s.t === 'assassin') {
        const tgt = nearest(pt, enemiesNear(h, s.r, v => v.kind === 'hero')) || nearest(h, enemiesNear(h, s.r));
        if (!tgt) { h.cds[i] = 1; h.mana += s.mana; return false; }
        const fx0 = h.x, fy0 = h.y; h.x = tgt.x - h.face * 40; h.y = tgt.y; h.inv = 0.4;
        fx.push({ k: 'trail', x: fx0, y: fy0, x2: h.x, y2: h.y, t: 0, len: 0.5, c: col });
        fx.push({ k: 'ring', x: tgt.x, y: tgt.y, r: 120, t: 0, len: 0.5, c: col });
        damage(h, tgt, mult, { execute: true, pierce: 0.3, color: col }); if (near) shake = 8;
      }
      return true;
    }
    function flash(h, dir) {
      if (h.flashCd > 0 || !alive(h)) return;
      h.flashCd = 45; h.recall = 0;
      const d = dir || { dx: h.face, dy: 0 }, fx0 = h.x, fy0 = h.y;
      h.x = clamp(h.x + d.dx * 230, 30, MW - 30); h.y = clamp(h.y + d.dy * 230, 30, MH - 30);
      fx.push({ k: 'trail', x: fx0, y: fy0, x2: h.x, y2: h.y, t: 0, len: 0.35, c: '#ffe27a' });
      if (h.isPlayer) snd('dodge');
    }

    // ---------- askarlar ----------
    function spawnWave() {
      waveN++;
      const k = 1 + waveN * 0.05;
      [0, 1].forEach(team => LANES.forEach((l, li) => {
        const path = team ? [...l].reverse() : l;
        for (let i = 0; i < 4; i++) {
          const ranged = i === 3;
          add({ kind: 'minion', team, lane: li, path, wp: 1, x: path[0].x + (rnd() - 0.5) * 30 - (team ? -1 : 1) * i * 18, y: path[0].y + (rnd() - 0.5) * 30 + (team ? -1 : 1) * i * 18, r: 14,
            hpMax: (ranged ? 320 : 480) * k, hp: (ranged ? 320 : 480) * k, atk: (ranged ? 32 : 24) * k, def: 10, spd: 95, range: ranged ? 230 : 60, ranged, atkCd: rnd(), atkSpd: 1.1, face: team ? -1 : 1, run: rnd() * 6 });
        }
      }));
    }

    // ---------- harakat ----------
    function moveTo(u, x, y, dt, stopAt = 0) {
      const dx = x - u.x, dy = y - u.y, d = Math.hypot(dx, dy);
      if (d <= stopAt + 1) return true;
      const sp = statSpd(u) * dt, k = Math.min(1, sp / d);
      u.x += dx * k; u.y += dy * k; if (Math.abs(dx) > 2) u.face = dx > 0 ? 1 : -1; u.run = (u.run || 0) + dt * 10; u.moving = true;
      return d - sp <= stopAt;
    }
    function basicAttack(u, tgt) {
      if (u.atkCd > 0 || u.stun > 0) return;
      u.atkCd = u.atkSpd; u.face = tgt.x >= u.x ? 1 : -1; u.st = 'atk'; u.t = 0;
      if (u.ranged || u.kind === 'tower') proj.push({ x: u.x, y: u.y - (u.kind === 'tower' ? 110 : 40), target: tgt, sp: u.kind === 'tower' ? 700 : 820, team: u.team, src: u, mult: 1, color: u.kind === 'tower' ? TEAMC[u.team] : u.kind === 'hero' ? ECOL[u.element] : TEAMC[u.team], basic: true, size: u.kind === 'tower' ? 12 : 7 });
      else { damage(u, tgt, 1); if (u.isPlayer) fx.push({ k: 'arc', x: u.x, y: u.y, a: Math.atan2(tgt.y - u.y, tgt.x - u.x), t: 0, len: 0.18, c: ECOL[u.element] }); }
      if (u.isPlayer) snd('swing');
    }
    function pickTarget(u, R, heroFirst) {
      const es = enemiesNear(u, R);
      if (!es.length) return null;
      if (heroFirst) { const hs = es.filter(v => v.kind === 'hero'); if (hs.length) return hs.sort((a, b) => a.hp - b.hp)[0]; }
      const ms = es.filter(v => v.kind === 'minion' || v.kind === 'jungle'); if (ms.length) return nearest(u, ms);
      return nearest(u, es);
    }
    function enemyTowerNear(u, R) { return U.find(t => (t.kind === 'tower' || t.kind === 'crystal') && alive(t) && t.team !== u.team && t.team !== 2 && D(u, t) < R); }
    function towerSafe(u, tower) { return U.some(m => m.kind === 'minion' && alive(m) && m.team === u.team && D(m, tower) < tower.range - 20); }

    function updMinion(m, dt) {
      if (m.stun > 0) return;
      const tgt = pickTarget(m, 240, false);
      if (tgt) { if (D(m, tgt) > m.range + tgt.r) moveTo(m, tgt.x, tgt.y, dt, m.range + tgt.r - 5); else basicAttack(m, tgt); return; }
      const p = m.path[m.wp]; if (!p) return;
      if (moveTo(m, p.x, p.y, dt, 20) && m.wp < m.path.length - 1) m.wp++;
    }
    function updTower(t, dt) {
      t.forceT -= dt; if (t.forceT <= 0) t.force = null;
      let tgt = t.tgt;
      if (t.force && alive(t.force) && D(t, t.force) < t.range + 20) tgt = t.force;
      else if (!alive(tgt) || D(t, tgt) > t.range + tgt.r) {
        const es = enemiesNear(t, t.range, v => v.kind !== 'jungle');
        tgt = nearest(t, es.filter(v => v.kind === 'minion')) || nearest(t, es); t.heat = 0;
      }
      t.tgt = tgt;
      if (tgt) basicAttack(t, tgt);
    }
    function updJungle(j, dt) {
      if (j.stun > 0) return;
      const a = j.aggro;
      if (a && (!alive(a) || Math.hypot(a.x - j.hx, a.y - j.hy) > 420)) { j.aggro = null; }
      if (j.aggro) { if (D(j, a) > j.range + a.r) moveTo(j, a.x, a.y, dt, j.range); else basicAttack(j, a); }
      else { if (moveTo(j, j.hx, j.hy, dt, 4)) { j.hp = Math.min(j.hpMax, j.hp + j.hpMax * 0.2 * dt); } }
    }
    // --- bot qahramon sun'iy aqli ---
    function updBot(h, dt) {
      const ai = h.ai;
      ai.think -= dt;
      const fountain = BASE[h.team];
      if (h.hp < h.hpMax * 0.25 && !ai.retreat) { ai.retreat = true; ai.target = null; }
      if (ai.retreat) {
        if (D(h, fountain) < 160) { if (h.hp >= h.hpMax * 0.95) { ai.retreat = false; ai.wp = 1; } return; }
        const threat = pickTarget(h, h.range + 30, true);
        if (threat && threat.kind === 'hero' && threat.hp < threat.hpMax * 0.2) basicAttack(h, threat);
        if (h.flashCd <= 0 && threat && threat.kind === 'hero' && h.hp < h.hpMax * 0.12) { const l = D(h, fountain) || 1; flash(h, { dx: (fountain.x - h.x) / l, dy: (fountain.y - h.y) / l }); }
        moveTo(h, fountain.x, fountain.y, dt, 60);
        return;
      }
      if (ai.think <= 0) {
        ai.think = 0.25;
        const vision = 520;
        let tgt = pickTarget(h, vision, true);
        if (tgt && tgt.kind === 'hero') {
          // dushman minorasi ostida bo'lsa — faqat juda kam joni bo'lsa quv
          const tw = enemyTowerNear(tgt, 340);
          if (tw && !towerSafe(h, tw) && tgt.hp > tgt.hpMax * 0.2) tgt = pickTarget(h, vision, false);
        }
        if (tgt && (tgt.kind === 'tower' || tgt.kind === 'crystal') && !towerSafe(h, tgt) && tgt.hp > 600) tgt = null;
        if (ai.lane === 'jungle' && !tgt) {
          const c = camps.filter(c => !c.boss && c.units.some(alive)).sort((a, b) => D(h, a) - D(h, b))[0];
          if (c && waveN > 0) tgt = nearest(h, c.units.filter(alive));
          if (!tgt && time > 240) { const bc = camps.find(c => c.boss && c.units.some(alive) && D(h, c) < 900); if (bc && U.filter(x => x.kind === 'hero' && x.team === h.team && D(x, bc) < 700).length >= 2) tgt = bc.units.find(alive); }
        }
        // son ustunligi yo'q va joni kam bo'lsa — jangdan qochish
        if (tgt && tgt.kind === 'hero') {
          const foes = enemiesNear(h, 600, v => v.kind === 'hero').length;
          const friends = U.filter(x => x.kind === 'hero' && x.team === h.team && alive(x) && D(x, h) < 600).length;
          if (foes > friends && h.hp < h.hpMax * 0.6) { ai.retreat = true; ai.target = null; return; }
          if (foes > friends + 1) tgt = pickTarget(h, h.range + 60, false);
        }
        ai.target = tgt;
        // skillar
        if (tgt && alive(tgt)) {
          const sk = SK[h.element], dd = D(h, tgt);
          for (let i = 2; i >= 0; i--) {
            const s = sk[i];
            const rng = s.t === 'self' || s.t === 'storm' ? s.w : s.r;
            if (h.cds[i] > 0 || h.mana < s.mana || dd > rng) continue;
            if (s.ult && !(tgt.kind === 'hero' && (tgt.hp < tgt.hpMax * 0.6 || enemiesNear(h, 400, v => v.kind === 'hero').length >= 2))) continue;
            if (i < 2 && tgt.kind !== 'hero' && rnd() < 0.6) continue;
            castSkill(h, i, { x: tgt.x, y: tgt.y }); break;
          }
        }
      }
      const tgt = ai.target;
      if (tgt && alive(tgt) && targetable(tgt)) {
        if (D(h, tgt) > h.range + tgt.r) moveTo(h, tgt.x, tgt.y, dt, h.range + tgt.r - 10); else basicAttack(h, tgt);
        return;
      }
      // yo'lakda oldinga — lekin askarlardan o'tib ketmaslik
      const lane = ai.lane === 'jungle' ? 1 : ai.lane;
      const path = h.team ? [...LANES[lane]].reverse() : LANES[lane];
      const p = path[Math.min(ai.wp, path.length - 1)];
      const tw = enemyTowerNear(h, 380);
      if (tw && !towerSafe(h, tw)) { const l = D(h, tw) || 1; moveTo(h, tw.x - (tw.x - h.x) / l * 420, tw.y - (tw.y - h.y) / l * 420, dt, 5); return; }
      const front = U.filter(m => m.kind === 'minion' && m.team === h.team && m.lane === lane && alive(m)).sort((a, b) => D(b, BASE[h.team]) - D(a, BASE[h.team]))[0];
      if (front && D(h, BASE[h.team]) > D(front, BASE[h.team]) + 60) { moveTo(h, front.x, front.y, dt, 80); return; }
      if (moveTo(h, p.x, p.y, dt, 30) && ai.wp < path.length - 1) ai.wp++;
    }

    // ---------- o'yinchi boshqaruvi ----------
    const keys = {}, joy = { on: false, id: null, x0: 0, y0: 0, dx: 0, dy: 0 };
    let atkHeld = false, aiming = null;
    function moveDir() { let x = (keys.R ? 1 : 0) - (keys.L ? 1 : 0) + joy.dx, y = (keys.D ? 1 : 0) - (keys.U ? 1 : 0) + joy.dy; const l = Math.hypot(x, y); return l > 0.15 ? { dx: x / Math.max(1, l), dy: y / Math.max(1, l), l: Math.min(1, l) } : null; }
    function updPlayer(dt) {
      const h = player;
      if (!alive(h) || h.stun > 0) return;
      const d = moveDir();
      if (d) { h.recall = 0; moveTo(h, h.x + d.dx * 100, h.y + d.dy * 100, dt * d.l, 0); h.lastDir = d; }
      if (atkHeld) {
        const tgt = pickTarget(h, h.range + 70, true);
        if (tgt) { if (D(h, tgt) > h.range + tgt.r) { if (!d) moveTo(h, tgt.x, tgt.y, dt, h.range + tgt.r - 10); } else basicAttack(h, tgt); }
      }
      if (h.recall) { h.recall -= dt; if (h.recall <= 0) { h.recall = 0; h.x = BASE[0].x + 40; h.y = BASE[0].y - 40; snd('perfect'); toast('🏠 Bazaga qaytdingiz'); } }
    }
    const btns = host.querySelector('.m-btns');
    const mbSkill = [...host.querySelectorAll('[data-s]')];
    mbSkill.forEach((b, i) => {
      b.querySelector('.ic').textContent = ['1', '2', '💥'][i];
      b.style.setProperty('--c', ECOL[player.element]);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); const r = b.getBoundingClientRect(); aiming = { i, cx: r.left + r.width / 2, cy: r.top + r.height / 2, dx: 0, dy: 0, moved: false, pid: e.pointerId }; b.classList.add('on'); });
      b.addEventListener('pointermove', e => { if (!aiming || aiming.pid !== e.pointerId) return; const dx = e.clientX - aiming.cx, dy = e.clientY - aiming.cy, l = Math.hypot(dx, dy); if (l > 14) aiming.moved = true; const k = Math.min(1, l / 90); aiming.dx = l ? dx / l * k : 0; aiming.dy = l ? dy / l * k : 0; });
      const up = e => {
        if (!aiming || aiming.pid !== e.pointerId) return;
        b.classList.remove('on');
        const a = aiming; aiming = null;
        const s = SK[player.element][a.i];
        let aim;
        if (a.moved) { const l = Math.hypot(a.dx, a.dy) || 1; aim = { x: player.x + a.dx * s.r, y: player.y + a.dy * s.r, dx: a.dx / l, dy: a.dy / l }; }
        else { const t = pickTarget(player, (s.r || s.w) + 60, true); aim = t ? { x: t.x, y: t.y } : null; }
        if (!castSkill(player, a.i, aim)) { if (player.cds[a.i] <= 0 && player.mana < s.mana) toast('🔵 Mana yetmaydi'); }
      };
      b.addEventListener('pointerup', up); b.addEventListener('pointercancel', () => { aiming = null; b.classList.remove('on'); });
    });
    const ab = host.querySelector('[data-a]');
    ab.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); atkHeld = true; ab.classList.add('on'); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => ab.addEventListener(ev, () => { atkHeld = false; ab.classList.remove('on'); }));
    host.querySelector('[data-f]').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); flash(player, moveDir() || player.lastDir); });
    host.querySelector('[data-r]').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (alive(player) && !player.recall) { player.recall = 3; toast('🏠 Bazaga qaytilmoqda... (3s)'); } });
    const joyEl = host.querySelector('#m-joy'), knob = joyEl.querySelector('i');
    cv.addEventListener('pointerdown', e => {
      if (joy.on || e.clientX > W * 0.55) return;
      joy.on = true; joy.id = e.pointerId; joy.x0 = e.clientX; joy.y0 = e.clientY; joy.dx = joy.dy = 0;
      joyEl.style.left = e.clientX + 'px'; joyEl.style.top = e.clientY + 'px'; joyEl.classList.remove('hidden'); knob.style.transform = ''; cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => { if (!joy.on || e.pointerId !== joy.id) return; let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const l = Math.hypot(dx, dy), max = 50; if (l > max) { dx = dx / l * max; dy = dy / l * max; } joy.dx = dx / max; joy.dy = dy / max; knob.style.transform = `translate(${dx}px,${dy}px)`; });
    const jEnd = e => { if (e.pointerId !== joy.id) return; joy.on = false; joy.dx = joy.dy = 0; joyEl.classList.add('hidden'); };
    cv.addEventListener('pointerup', jEnd); cv.addEventListener('pointercancel', jEnd);
    const KM = { a: 'L', arrowleft: 'L', d: 'R', arrowright: 'R', w: 'U', arrowup: 'U', s: 'D', arrowdown: 'D' };
    const kd = e => { const k = e.key.toLowerCase(); if (KM[k]) { keys[KM[k]] = true; e.preventDefault(); } else if (k === 'j' || k === ' ') { atkHeld = true; e.preventDefault(); } else if (k === 'q' || k === 'e' || k === 'r') { const i = { q: 0, e: 1, r: 2 }[k]; const s = SK[player.element][i]; const t = pickTarget(player, (s.r || s.w) + 60, true); castSkill(player, i, t ? { x: t.x, y: t.y } : null); } else if (k === 'f') flash(player, moveDir() || player.lastDir); else if (k === 'b') { player.recall = 3; toast('🏠 Bazaga qaytilmoqda...'); } };
    const ku = e => { const k = e.key.toLowerCase(); if (KM[k]) keys[KM[k]] = false; else if (k === 'j' || k === ' ') atkHeld = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    host.querySelector('#m-exit').onclick = () => {
      paused = true;
      const e = host.querySelector('#m-end');
      e.innerHTML = `<b>⏸ Pauza</b><div class="row"><button class="btn main" id="m-cont">▶️ Davom etish</button><button class="btn red" id="m-quit">🏳️ Taslim bo'lish</button></div>`;
      e.classList.remove('hidden');
      e.querySelector('#m-cont').onclick = () => { e.classList.add('hidden'); paused = false; last = performance.now(); };
      e.querySelector('#m-quit').onclick = () => { paused = false; end(false); };
    };

    // ---------- asosiy yangilanish ----------
    function update(dt) {
      time += dt;
      waveT -= dt; if (waveT <= 0) { waveT = 30; spawnWave(); if (waveN === 1) { ann('⚔️ Askarlar jangga kirdi!'); snd('wave'); } }
      camps.forEach(c => { if (c.respawn > 0) { c.respawn -= dt; if (c.respawn <= 0) { c.units.forEach(u => { const i = U.indexOf(u); if (i >= 0) U.splice(i, 1); }); spawnCamp(c); } } });
      for (const u of U) {
        u.flash = Math.max(0, u.flash - dt); u.atkCd -= dt; u.stun = Math.max(0, u.stun - dt); u.slowT = Math.max(0, u.slowT - dt); u.inv = Math.max(0, (u.inv || 0) - dt); u.moving = false;
        if (u.st === 'atk') { u.t += dt; if (u.t > 0.3) u.st = 'idle'; }
        if (u.burn && alive(u)) { u.burn.t -= dt; u.hp -= u.burn.dps * dt; if (u.hp <= 0) die(u, u.burn.src); if (u.burn && u.burn.t <= 0) u.burn = null; }
        if (u.kind === 'hero') {
          u.cds = u.cds.map(c => Math.max(0, c - dt)); u.flashCd = Math.max(0, u.flashCd - dt);
          if (u.dead) { u.respawnT -= dt; if (u.respawnT <= 0) { u.dead = false; u.hp = u.hpMax; u.mana = u.manaMax; u.x = BASE[u.team].x + (rnd() - 0.5) * 60; u.y = BASE[u.team].y + (rnd() - 0.5) * 60; u.hitBy = {}; u.ai.retreat = false; u.ai.wp = 1; if (u.isPlayer) { snd('perfect'); toast('⚔️ Qayta tirildingiz!'); } } continue; }
          u.mana = Math.min(u.manaMax, u.mana + 7 * dt); u.gold += 3 * dt; if (Math.random() < dt) autoBuy(u);
          u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.004 * dt);
          const fd = D(u, BASE[u.team]);
          if (fd < 300) { u.hp = Math.min(u.hpMax, u.hp + u.hpMax * 0.18 * dt); u.mana = Math.min(u.manaMax, u.mana + 60 * dt); }
          if (D(u, BASE[1 - u.team]) < 280) { u.hp -= u.hpMax * 0.25 * dt; if (u.hp <= 0) die(u, null); continue; }
          if (u.isPlayer) updPlayer(dt); else updBot(u, dt);
        } else if (u.dead) continue;
        else if (u.kind === 'minion') updMinion(u, dt);
        else if (u.kind === 'tower') updTower(u, dt);
        else if (u.kind === 'jungle') updJungle(u, dt);
      }
      // to'qnashuv (yumshoq)
      for (let i = 0; i < U.length; i++) { const a = U[i]; if (!alive(a) || a.kind === 'tower' || a.kind === 'crystal') continue; for (let j = i + 1; j < U.length; j++) { const b = U[j]; if (!alive(b)) continue; const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), m = (a.r + b.r) * 0.8; if (d < m && d > 0.1) { const k = (m - d) / d * 0.5; if (b.kind === 'tower' || b.kind === 'crystal') { a.x += dx * k * 2; a.y += dy * k * 2; } else { a.x += dx * k; a.y += dy * k; b.x -= dx * k; b.y -= dy * k; } } } a.x = clamp(a.x, 20, MW - 20); a.y = clamp(a.y, 20, MH - 20); }
      // snaryadlar
      for (let i = proj.length - 1; i >= 0; i--) {
        const p = proj[i];
        if (p.basic) {
          if (!alive(p.target)) { proj.splice(i, 1); continue; }
          const ty = p.target.y - 30, dx = p.target.x - p.x, dy = ty - p.y, d = Math.hypot(dx, dy), s = p.sp * dt;
          if (d <= s + 8) { damage(p.src, p.target, p.mult); proj.splice(i, 1); continue; }
          p.x += dx / d * s; p.y += dy / d * s;
        } else {
          p.x += p.vx * dt; p.y += p.vy * dt; p.left -= Math.hypot(p.vx, p.vy) * dt;
          let stop = p.left <= 0;
          for (const v of U) { if (!alive(v) || v.team === p.team || p.hit.has(v) || !targetable(v)) continue; if (Math.hypot(v.x - p.x, v.y - 30 - p.y) < p.w + v.r) { p.hit.add(v); damage(p.src, v, p.mult, { fx: p.fx, color: p.color }); if (p.fx === 'burn') { fx.push({ k: 'ring', x: v.x, y: v.y, r: 90, t: 0, len: 0.35, c: p.color }); enemiesNear(v, 90).forEach(w => { if (w !== v) damage(p.src, w, p.mult * 0.6, { color: p.color }); }); stop = true; break; } } }
          if (stop) proj.splice(i, 1);
        }
      }
      for (let i = pend.length - 1; i >= 0; i--) { const z = pend[i]; z.t -= dt; if (z.t <= 0) { pend.splice(i, 1); fx.push({ k: 'boom', x: z.x, y: z.y, r: z.r, t: 0, len: 0.5, c: z.color }); U.forEach(v => { if (alive(v) && v.team !== z.src.team && targetable(v) && Math.hypot(v.x - z.x, v.y - z.y) < z.r + v.r) damage(z.src, v, z.mult, { fx: z.fx, color: z.color }); }); if (D(z, player) < 800) { snd(z.big ? 'slam' : 'fire'); shake = z.big ? 12 : 5; } } }
      for (let i = zones.length - 1; i >= 0; i--) { const z = zones[i]; z.t -= dt; z.tick -= dt; if (z.tick <= 0) { z.tick = 0.5; U.forEach(v => { if (alive(v) && v.team !== z.src.team && targetable(v) && Math.hypot(v.x - z.x, v.y - z.y) < z.r) damage(z.src, v, z.mult, { fx: z.fx, color: z.color, noCrit: true }); }); } if (z.t <= 0) zones.splice(i, 1); }
      fx.forEach(f => f.t += dt); for (let i = fx.length - 1; i >= 0; i--) if (fx[i].t > fx[i].len) fx.splice(i, 1);
      floats.forEach(f => f.t += dt); for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > 1) floats.splice(i, 1);
      for (let i = U.length - 1; i >= 0; i--) { const u = U[i]; if (u.dead && u.kind === 'minion') U.splice(i, 1); }
      shake = Math.max(0, shake - dt * 30);
      if (time > 60 * 18 && !over) end(crystals[1].hp / crystals[1].hpMax < crystals[0].hp / crystals[0].hpMax);
    }

    // ---------- chizish ----------
    function shade(c) { const n = parseInt(c.slice(1), 16); return `rgb(${((n >> 16) * 0.6) | 0},${(((n >> 8) & 255) * 0.6) | 0},${((n & 255) * 0.6) | 0})`; }
    function heroShape(x, y, face, color, state, t, run, sc = 1) {
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
      const sw = state === 'run' ? Math.sin(run) : 0, by = -(state === 'idle' ? Math.sin(time * 3 + x) * 1.5 : Math.abs(sw) * 2);
      ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, by - 26); ctx.lineTo(-4 + sw * 8, by - 2); ctx.moveTo(4, by - 26); ctx.lineTo(4 - sw * 8, by - 2); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-10, by - 62); ctx.lineTo(10, by - 62); ctx.lineTo(16 - face * sw * 3, by - 22); ctx.lineTo(-16 - face * (6 + sw * 3), by - 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(-face * 2, by - 62); ctx.lineTo(-face * 10, by - 62); ctx.lineTo(-face * 22, by - 20); ctx.lineTo(-face * 4, by - 22); ctx.fill();
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(-11, by - 40, 22, 3);
      ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(face * 2, by - 72, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(color); ctx.beginPath(); ctx.arc(0, by - 74, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(-face * 14, by - 60); ctx.fill();
      let ang = -1.1; if (state === 'atk') { const k = clamp(t / 0.15, 0, 1); ang = -2.0 + k * 2.9; }
      ctx.save(); ctx.translate(face * 10, by - 46); ctx.scale(face, 1); ctx.rotate(ang);
      ctx.strokeStyle = '#e9e6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(44, 0); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(42, 0); ctx.stroke(); ctx.restore();
      ctx.restore();
    }
    function bar(x, y, w, v, c, h = 6) { ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, h + 2); ctx.fillStyle = c; ctx.fillRect(x - w / 2, y, w * clamp(v, 0, 1), h); }
    function drawUnit(u) {
      if (u.kind === 'tower' || u.kind === 'crystal') {
        const c = TEAMC[u.team];
        ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(u.x, u.y + 6, 46, 16, 0, 0, Math.PI * 2); ctx.fill();
        if (u.dead) { ctx.fillStyle = '#3a3a44'; ctx.beginPath(); ctx.ellipse(u.x, u.y, 40, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#55555f'; [[-20, -10], [10, -6], [-4, 4]].forEach(([a, b]) => ctx.fillRect(u.x + a, u.y + b, 16, 10)); return; }
        if (u.kind === 'tower') {
          ctx.fillStyle = '#5a6070'; ctx.fillRect(u.x - 26, u.y - 96, 52, 96); ctx.fillStyle = '#737a8c'; ctx.fillRect(u.x - 26, u.y - 96, 16, 96);
          ctx.fillStyle = '#454a58'; ctx.fillRect(u.x - 34, u.y - 104, 68, 14); for (let i = 0; i < 4; i++) ctx.fillRect(u.x - 34 + i * 18, u.y - 116, 12, 12);
          ctx.fillStyle = c; ctx.shadowColor = c; ctx.shadowBlur = 22; ctx.beginPath(); ctx.arc(u.x, u.y - 128, 13 + Math.sin(time * 4) * 2, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
          if (u.tgt && alive(u.tgt) && (u.tgt.isPlayer || D(u, player) < 500)) { ctx.strokeStyle = u.tgt.isPlayer ? 'rgba(255,60,60,.7)' : 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(u.x, u.y - 128); ctx.lineTo(u.tgt.x, u.tgt.y - 30); ctx.stroke(); ctx.setLineDash([]); }
          if (D(u, player) < u.range + 120 && u.team !== player.team) { ctx.strokeStyle = 'rgba(255,60,60,.35)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(u.x, u.y, u.range, u.range * 0.6, 0, 0, Math.PI * 2); ctx.stroke(); }
          bar(u.x, u.y - 160, 80, u.hp / u.hpMax, c, 7);
        } else {
          ctx.fillStyle = '#3a3f4c'; ctx.beginPath(); ctx.ellipse(u.x, u.y, 54, 24, 0, 0, Math.PI * 2); ctx.fill();
          const g = ctx.createLinearGradient(u.x, u.y - 150, u.x, u.y); g.addColorStop(0, '#fff'); g.addColorStop(0.3, c); g.addColorStop(1, shade(c));
          ctx.fillStyle = g; ctx.shadowColor = c; ctx.shadowBlur = 30; ctx.beginPath(); ctx.moveTo(u.x, u.y - 150 - Math.sin(time * 2) * 6); ctx.lineTo(u.x + 30, u.y - 60); ctx.lineTo(u.x, u.y - 10); ctx.lineTo(u.x - 30, u.y - 60); ctx.closePath(); ctx.fill(); ctx.shadowBlur = 0;
          bar(u.x, u.y - 175, 110, u.hp / u.hpMax, c, 8);
          if (!targetable(u)) { ctx.font = '700 12px Inter'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('🛡', u.x, u.y - 184); }
        }
        return;
      }
      if (u.dead) return;
      const c = u.team === 2 ? '#ffb423' : TEAMC[u.team];
      ctx.fillStyle = 'rgba(0,0,0,.38)'; ctx.beginPath(); ctx.ellipse(u.x, u.y + 2, u.r * 1.1, u.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      if (u.kind === 'hero') {
        ctx.strokeStyle = u.isPlayer ? '#ffe27a' : c; ctx.lineWidth = u.isPlayer ? 3 : 2; ctx.beginPath(); ctx.ellipse(u.x, u.y + 2, 26, 11, 0, 0, Math.PI * 2); ctx.stroke();
        if (u.flash > 0) ctx.globalAlpha = 0.6;
        heroShape(u.x, u.y, u.face, ECOL[u.element], u.st === 'atk' ? 'atk' : u.moving ? 'run' : 'idle', u.t, u.run || 0, 1.05);
        ctx.globalAlpha = 1;
        if (u.recall) { ctx.strokeStyle = '#7cc0ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(u.x, u.y - 40, 50, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - u.recall / 3)); ctx.stroke(); }
        const y = u.y - 110;
        bar(u.x + 8, y, 70, u.hp / u.hpMax, u.isPlayer ? '#3fdc7a' : u.team === player.team ? '#3fa9ff' : '#ff4d5e', 7);
        if (u.isPlayer) bar(u.x + 8, y + 9, 70, u.mana / u.manaMax, '#4d8dff', 3);
        ctx.fillStyle = '#120f20'; ctx.fillRect(u.x - 44, y - 2, 16, 12); ctx.font = '700 10px Inter'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffd84d'; ctx.fillText(u.lv, u.x - 36, y + 8);
        ctx.font = '700 11px Inter'; ctx.lineWidth = 3; ctx.strokeStyle = '#000'; ctx.strokeText(u.name, u.x, y - 6); ctx.fillStyle = u.isPlayer ? '#ffe27a' : c; ctx.fillText(u.name, u.x, y - 6);
        if (u.stun > 0) ctx.fillText('💫', u.x, y - 20);
      } else if (u.kind === 'minion') {
        const sw = Math.sin(u.run || 0);
        ctx.save(); ctx.translate(u.x, u.y);
        ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-3, -14); ctx.lineTo(-3 + sw * 4, 0); ctx.moveTo(3, -14); ctx.lineTo(3 - sw * 4, 0); ctx.stroke();
        ctx.fillStyle = u.flash > 0 ? '#fff' : c; ctx.fillRect(-8, -32, 16, 20); ctx.fillStyle = '#9aa1ab'; ctx.beginPath(); ctx.arc(0, -38, 8, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#d9b48a'; ctx.fillRect(-5, -38, 10, 6);
        ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 2; ctx.beginPath(); if (u.ranged) { ctx.arc(u.face * 10, -24, 9, -1.2, 1.2); } else { ctx.moveTo(u.face * 8, -10); ctx.lineTo(u.face * 18, -40); } ctx.stroke();
        ctx.restore();
        bar(u.x, u.y - 52, 30, u.hp / u.hpMax, c, 4);
      } else if (u.kind === 'jungle') {
        if (u.pic && u.pic.ok) { const S = u.size * 1.4; ctx.save(); ctx.translate(u.x, u.y); ctx.scale(u.face > 0 ? -1 : 1, 1); if (u.flash > 0) ctx.globalAlpha = 0.6; ctx.drawImage(u.pic, -S / 2, -S * 0.93, S, S); ctx.restore(); }
        else { ctx.font = (u.size * 0.7) + 'px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(u.boss ? '🐉' : '🐺', u.x, u.y - 10); }
        bar(u.x, u.y - u.size * 1.35, u.boss ? 110 : 50, u.hp / u.hpMax, '#ffb423', u.boss ? 7 : 5);
        if (u.boss) { ctx.font = '700 12px Inter'; ctx.fillStyle = '#ffd56b'; ctx.textAlign = 'center'; ctx.fillText('👑 ' + u.name, u.x, u.y - u.size * 1.35 - 6); }
      }
    }
    function drawTree(tr) {
      ctx.save(); ctx.translate(tr.x, tr.y); ctx.scale(tr.s, tr.s);
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(6, 2, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
      if (tr.k === 'tree') { ctx.fillStyle = '#4a2e18'; ctx.fillRect(-6, -40, 12, 42); [[0, -62, 34, '#1e4a26'], [-18, -52, 24, '#2a6a32'], [18, -52, 24, '#2a6a32'], [0, -82, 22, '#3f8a40']].forEach(([x, y, r, c]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }); }
      else { ctx.fillStyle = '#5a5f6a'; ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-20, -24); ctx.lineTo(4, -34); ctx.lineTo(24, -18); ctx.lineTo(26, 0); ctx.fill(); ctx.fillStyle = '#7a808c'; ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(4, -34); ctx.lineTo(0, -10); ctx.fill(); }
      ctx.restore();
    }
    function draw() {
      const cam = alive(player) ? player : BASE[0];
      const cx = clamp(cam.x, W / Z / 2, MW - W / Z / 2), cy = clamp(cam.y - 40, H / Z / 2, MH - H / Z / 2);
      const sx = shake ? (rnd() - 0.5) * shake : 0, sy = shake ? (rnd() - 0.5) * shake : 0;
      ctx.setTransform(dpr * Z, 0, 0, dpr * Z, dpr * (W / 2 - cx * Z + sx), dpr * (H / 2 - cy * Z + sy));
      ctx.fillStyle = '#0a140c'; ctx.fillRect(-300, -300, MW + 600, MH + 600);
      ctx.drawImage(ground, 0, 0, MW, MH);
      // favvora
      BASE.forEach((b, t) => { ctx.strokeStyle = TEAMC[t]; ctx.globalAlpha = 0.35 + Math.sin(time * 3) * 0.1; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(b.x, b.y, 280, 170, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; });
      zones.forEach(z => { ctx.fillStyle = z.color; ctx.globalAlpha = 0.18; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 0.5; ctx.strokeStyle = z.color; ctx.lineWidth = 3; ctx.stroke(); ctx.globalAlpha = 1; for (let i = 0; i < 6; i++) { ctx.fillStyle = '#e6fbff'; ctx.fillRect(z.x + (rnd() - 0.5) * z.r * 1.6, z.y + (rnd() - 0.5) * z.r, 3, 3); } });
      pend.forEach(z => { const k = 1 - z.t / z.td; ctx.fillStyle = `rgba(255,60,40,${0.12 + k * 0.25})`; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.62, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = z.color; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * k, z.r * 0.62 * k, 0, 0, Math.PI * 2); ctx.stroke(); if (z.big) { ctx.fillStyle = '#ffb44d'; ctx.beginPath(); ctx.arc(z.x + (1 - k) * 200, z.y - 600 * (1 - k), 22, 0, Math.PI * 2); ctx.fill(); } });
      // nishonga olish ko'rsatkichi
      if (aiming && alive(player)) {
        const s = SK[player.element][aiming.i], col = ECOL[player.element];
        ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(player.x, player.y, s.r || s.w, (s.r || s.w) * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
        const l = Math.hypot(aiming.dx, aiming.dy) || 1, dx = aiming.moved ? aiming.dx / l : player.face, dy = aiming.moved ? aiming.dy / l : 0;
        ctx.fillStyle = col; ctx.globalAlpha = 0.35;
        if (s.t === 'line' || s.t === 'beam' || s.t === 'dash') { ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(Math.atan2(dy, dx)); ctx.fillRect(0, -s.w / 2, s.r, s.w); ctx.restore(); }
        else if (s.t === 'circle' || s.t === 'zone' || s.t === 'assassin') { const k = aiming.moved ? Math.min(1, Math.hypot(aiming.dx, aiming.dy)) : 0.8; const px = player.x + dx * s.r * k, py = player.y + dy * s.r * k; ctx.beginPath(); ctx.ellipse(px, py, s.w || 60, (s.w || 60) * 0.62, 0, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.beginPath(); ctx.ellipse(player.x, player.y, s.w, s.w * 0.62, 0, 0, Math.PI * 2); ctx.fill(); }
        ctx.globalAlpha = 1;
      }
      const viewL = cx - W / Z / 2 - 200, viewR = cx + W / Z / 2 + 200, viewT = cy - H / Z / 2 - 200, viewB = cy + H / Z / 2 + 250;
      const vis = o => o.x > viewL && o.x < viewR && o.y > viewT && o.y < viewB;
      const list = [];
      trees.forEach(t => vis(t) && list.push({ y: t.y, f: () => drawTree(t) }));
      U.forEach(u => vis(u) && list.push({ y: u.y, f: () => drawUnit(u) }));
      list.sort((a, b) => a.y - b.y).forEach(o => o.f());
      proj.forEach(p => { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, (p.size || p.w || 10) * 1.6); g.addColorStop(0, '#fff'); g.addColorStop(0.35, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, (p.size || p.w || 10) * 1.6, 0, Math.PI * 2); ctx.fill(); });
      fx.forEach(f => {
        const k = f.t / f.len; ctx.globalAlpha = 1 - k;
        if (f.k === 'ring' || f.k === 'boom') { ctx.strokeStyle = f.c; ctx.lineWidth = (f.k === 'boom' ? 16 : 8) * (1 - k) + 2; ctx.beginPath(); ctx.ellipse(f.x, f.y, f.r * (0.4 + k * 0.6), f.r * 0.62 * (0.4 + k * 0.6), 0, 0, Math.PI * 2); ctx.stroke(); if (f.k === 'boom') { ctx.fillStyle = f.c; ctx.globalAlpha = (1 - k) * 0.3; ctx.fill(); } }
        else if (f.k === 'beam') { ctx.strokeStyle = f.c; ctx.lineWidth = 14 * (1 - k) + 2; ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke(); }
        else if (f.k === 'bolt') { ctx.strokeStyle = f.c; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(f.x, f.y); for (let j = 1; j <= 6; j++) ctx.lineTo(f.x + (f.x2 - f.x) * j / 6 + (rnd() - 0.5) * 24, f.y + (f.y2 - f.y) * j / 6 + (rnd() - 0.5) * 24); ctx.stroke(); }
        else if (f.k === 'trail') { ctx.strokeStyle = f.c; ctx.lineWidth = 26 * (1 - k); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(f.x, f.y - 30); ctx.lineTo(f.x2, f.y2 - 30); ctx.stroke(); }
        else if (f.k === 'arc') { ctx.save(); ctx.translate(f.x, f.y - 40); ctx.scale(1, 0.7); ctx.rotate(f.a); ctx.strokeStyle = '#fff'; ctx.lineWidth = 7 * (1 - k); ctx.beginPath(); ctx.arc(0, 0, 70, -1, 1); ctx.stroke(); ctx.restore(); }
        ctx.globalAlpha = 1;
      });
      floats.forEach(f => { ctx.globalAlpha = 1 - Math.max(0, f.t - 0.6) * 2.5; ctx.font = `800 ${f.big ? 20 : 14}px Inter,sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)'; const y = f.y - f.t * 50; ctx.strokeText(f.text, f.x, y); ctx.fillStyle = f.c; ctx.fillText(f.text, f.x, y); });
      ctx.globalAlpha = 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const v = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      if (alive(player) && player.hp / player.hpMax < 0.3) { ctx.fillStyle = `rgba(255,0,40,${0.1 + Math.sin(time * 6) * 0.05})`; ctx.fillRect(0, 0, W, H); }
      if (!alive(player)) { ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H); }
    }
    function minimap() {
      const s = 120 / MW; mctx.clearRect(0, 0, 120, 120);
      mctx.fillStyle = 'rgba(16,30,20,.9)'; mctx.fillRect(0, 0, 120, 120);
      mctx.strokeStyle = 'rgba(160,130,80,.8)'; mctx.lineWidth = 4; LANES.forEach(l => { mctx.beginPath(); l.forEach((p, i) => i ? mctx.lineTo(p.x * s, p.y * s) : mctx.moveTo(p.x * s, p.y * s)); mctx.stroke(); });
      mctx.strokeStyle = 'rgba(60,140,200,.7)'; mctx.lineWidth = 3; mctx.beginPath(); mctx.moveTo(4, 4); mctx.lineTo(116, 116); mctx.stroke();
      U.forEach(u => { if (!alive(u) && u.kind !== 'tower') return; const c = u.team === 2 ? '#ffb423' : TEAMC[u.team]; mctx.fillStyle = u.dead ? '#555' : c;
        if (u.kind === 'tower' || u.kind === 'crystal') mctx.fillRect(u.x * s - 3, u.y * s - 3, 6, 6);
        else if (u.kind === 'hero') { mctx.beginPath(); mctx.arc(u.x * s, u.y * s, u.isPlayer ? 4 : 3, 0, Math.PI * 2); mctx.fill(); if (u.isPlayer) { mctx.strokeStyle = '#fff'; mctx.lineWidth = 1.5; mctx.stroke(); } }
        else if (u.kind === 'minion') mctx.fillRect(u.x * s - 1, u.y * s - 1, 2, 2);
        else mctx.fillRect(u.x * s - 2, u.y * s - 2, 4, 4); });
      mctx.strokeStyle = 'rgba(255,255,255,.4)'; mctx.lineWidth = 1; mctx.strokeRect(0.5, 0.5, 119, 119);
    }
    const $ = s => host.querySelector(s);
    const hud = { b: $('.m-score .b'), r: $('.m-score .r'), time: $('#m-time'), kda: $('#m-kda'), hp: $('#m-hp'), hpt: $('#m-hpt'), mp: $('#m-mp'), xp: $('#m-xp'), lv: $('#m-lv'), dead: $('#m-dead'), dt: $('#m-dt'), fl: $('[data-f]') };
    function drawHud() {
      hud.b.textContent = score[0]; hud.r.textContent = score[1];
      hud.time.textContent = Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2, '0');
      hud.kda.textContent = `${player.kills}/${player.deaths}/${player.assists} · 🪙 ${Math.floor(player.gold)} · 🛒 ${player.items.length}/${ITEMS.length}`;
      hud.hp.style.width = clamp(player.hp / player.hpMax * 100, 0, 100) + '%'; hud.hpt.textContent = Math.max(0, Math.ceil(player.hp)) + ' / ' + Math.round(player.hpMax);
      hud.mp.style.width = (player.mana / player.manaMax * 100) + '%'; hud.xp.style.width = (player.lv >= 15 ? 100 : player.xp / LV_XP(player.lv) * 100) + '%'; hud.lv.textContent = player.lv;
      mbSkill.forEach((b, i) => { const s = SK[player.element][i]; const cd = player.cds[i]; b.querySelector('.cd').style.height = (cd / s.cd * 100) + '%'; b.querySelector('em').textContent = cd > 0 ? Math.ceil(cd) : ''; b.classList.toggle('dim', player.mana < s.mana); });
      hud.fl.querySelector('.cd').style.height = (player.flashCd / 45 * 100) + '%'; hud.fl.querySelector('em').textContent = player.flashCd > 0 ? Math.ceil(player.flashCd) : '';
      if (!alive(player)) { hud.dead.classList.remove('hidden'); hud.dt.textContent = Math.ceil(player.respawnT); } else hud.dead.classList.add('hidden');
    }

    // ---------- tsikl ----------
    let last = performance.now(), raf = 0, paused = false, timeScale = 1;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (paused || over || window.__gamePaused) { draw(); minimap(); drawHud(); return; }
      for (let k = 0; k < timeScale; k++) update(dt);
      draw(); minimap(); drawHud();
    }
    try { window.Sfx && Sfx.music('battle'); } catch (e) {}
    ann('⚔️ Soyalar Jangi boshlandi!'); snd('wave');
    raf = requestAnimationFrame(frame);
    const vis = () => { paused = document.hidden; last = performance.now(); };
    document.addEventListener('visibilitychange', vis);
    function cleanup() { cancelAnimationFrame(raf); window.removeEventListener('resize', resize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', vis); }
    function end(win) {
      if (over) return; over = true;
      snd(win ? 'win' : 'lose'); if (win) setTimeout(() => snd('legend'), 500);
      const heroes = U.filter(u => u.kind === 'hero');
      const scoreOf = h => h.kills * 3 + h.assists * 1.5 - h.deaths + h.lv * 0.5;
      const mvp = heroes.filter(h => h.team === (win ? 0 : 1)).sort((a, b) => scoreOf(b) - scoreOf(a))[0];
      const row = h => `<tr class="${h.isPlayer ? 'me' : ''}"><td>${h === mvp ? '👑 ' : ''}${esc(h.name)}</td><td>${h.lv}</td><td>${h.kills}/${h.deaths}/${h.assists}</td></tr>`;
      const e = host.querySelector('#m-end');
      e.innerHTML = `<b class="${win ? 'w' : 'l'}">${win ? '🏆 G\'ALABA' : '💀 MAG\'LUBIYAT'}</b><small>${hud.time.textContent} · ${score[0]} : ${score[1]}</small>
        <div class="m-tables"><table><tr><th>🔵 Jamoa</th><th>Lv</th><th>K/D/A</th></tr>${heroes.filter(h => h.team === 0).map(row).join('')}</table>
        <table><tr><th>🔴 Dushman</th><th>Lv</th><th>K/D/A</th></tr>${heroes.filter(h => h.team === 1).map(row).join('')}</table></div>
        <button class="btn main block" id="m-done">Davom etish</button>`;
      e.classList.remove('hidden');
      e.querySelector('#m-done').onclick = () => { cleanup(); host.remove(); opt.onEnd({ win, k: player.kills, d: player.deaths, a: player.assists, mvp: mvp === player, time }); };
    }
    window.Moba._dbg = { get player() { return player; }, U, setScale: s => timeScale = s, get time() { return time; }, crystals, autopilot: () => { player.isPlayer = false; player.ai.lane = 1; } };
    return { stop: () => { cleanup(); host.remove(); } };
  }
  window.Moba = { start };
})();
