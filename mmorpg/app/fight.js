/* ⚔️ Soyalar Dunyosi — real vaqt jang dvigateli (canvas)
   Boshqaruv: ◀ ▶ yurish · ⚔️ hujum (3 zarbali combo) · ✨ stixiya skill · 💨 chetlanish (i-frame) · 🧪 ichimlik
   Klaviatura: A/D yoki ←/→ · J hujum · K skill · L / Space chetlanish · H ichimlik
   Maxluq hujumdan oldin "!" bilan ogohlantiradi — aynan zarba paytida 💨 bossangiz MUKAMMAL chetlanish: vaqt sekinlashadi va keyingi zarba kritik. */
(function () {
  const MEMO = { "Bo'ri": '🐺', 'Goblin': '👺', "Zaharli o'rgimchak": '🕷️', "O'rmon jodugari": '🧙‍♀️', 'Muz troll': '🧌', 'Yeti': '🦍', "Qor bo'risi": '🐺', 'Muz giganti': '🗿', 'Qum iloni': '🐍', 'Mumiyo': '🧟', 'Chayon': '🦂', 'Chayon qiroli': '🦂', 'Botqoq maxluqi': '👹', 'Zombi': '🧟‍♂️', 'Gidra boshi': '🐍', 'Uch boshli gidra': '🐉', 'Olov elementali': '🔥', 'Lava golem': '🌋', 'Yosh ajdar': '🐲', 'Qadimiy ajdar': '🐉', 'Soya ritsari': '🥷', "Bo'shliq ko'zi": '👁️', 'Yiqilgan farishta': '😈', 'Soyalar Hukmdori': '💀' };
  const ECOL = { olov: '#ff6a2a', suv: '#3fb6ff', shamol: '#b6f06a', soya: '#9d6bff' };
  const SKILL_NAME = { olov: '🔥 Olov shari', suv: '🌊 Muz to\'lqini', shamol: '⚡ Chaqmoq', soya: '🌑 Soya sakrashi' };
  const snd = n => { try { window.Sfx && Sfx.play(n); } catch (e) {} };
  const rnd = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const canFilter = (() => { try { const c = document.createElement('canvas').getContext('2d'); c.filter = 'brightness(2)'; return c.filter === 'brightness(2)'; } catch (e) { return false; } })();

  function calcDmg(att, def, mult, pierce, night, forceCrit) {
    const fx = att.fx || {};
    let pct = fx.dmg || 0;
    if (night) { pct += fx.night || 0; if (att.element === 'soya') pct += 10; }
    let d = att.atk * (1 + pct / 100) * mult * (100 / (100 + def.def * (1 - pierce))) * (0.9 + rnd() * 0.2);
    const crit = forceCrit || rnd() * 100 < 5 + (att.luck || 0) / 4 + (fx.crit || 0);
    if (crit) d *= 1.5 + (fx.critx || 0) / 100;
    return { dmg: Math.max(1, Math.round(d)), crit };
  }

  function start(battle, opt) {
    const root = opt.root;
    const me = battle.me, fx = me.fx || {}, night = !!battle.night;
    const el = ECOL[opt.element] ? opt.element : 'soya';
    const col = ECOL[el];
    root.innerHTML = `
      <div class="fight">
        <div class="f-top">
          <div class="f-hero"><b>${esc(me.name)}</b>
            <div class="f-bar hp"><i id="f-hp"></i><span id="f-hpt"></span></div>
            <div class="f-bar mp"><i id="f-mp"></i><span id="f-mpt"></span></div></div>
          <div class="f-right"><span id="f-time">0:00</span><button id="f-flee">🏃</button></div>
        </div>
        <div class="f-boss hidden" id="f-boss"><b id="f-bname"></b><div class="f-bar boss"><i id="f-bhp"></i></div></div>
        <div class="f-stage"><canvas id="f-cv"></canvas><div class="f-msg" id="f-msg"></div><div class="f-combo" id="f-combo"></div></div>
        <div class="f-ctl">
          <div class="f-move"><button data-k="L">◀</button><button data-k="R">▶</button></div>
          <div class="f-act">
            <button data-k="pot" class="sm">🧪<b id="f-pot"></b></button>
            <button data-k="dash" class="sm">💨<i class="cd" id="cd-dash"></i></button>
            <button data-k="skill" class="md" style="--c:${col}">✨<small>${me.skill.mana}</small><i class="cd" id="cd-skill"></i></button>
            <button data-k="atk" class="lg">⚔️</button>
          </div>
        </div>
        <p class="f-help">◀ ▶ yurish · ⚔️ ushlab turing — combo · <b>!</b> ko'ringanda 💨 bosing</p>
      </div>`;
    const cv = root.querySelector('#f-cv'), ctx = cv.getContext('2d');
    let W = 0, H = 0, G = 0, u = 1, dpr = Math.min(2, window.devicePixelRatio || 1);
    let R3 = null;
    function resize() {
      const r = cv.parentElement.getBoundingClientRect();
      W = r.width; H = Math.round(clamp(window.innerHeight * 0.48, 230, 420));
      cv.style.height = H + 'px';
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      G = H * 0.82; u = clamp(W / 420, 0.75, 1.8);
      if (R3) R3.resize(W, H);
    }
    resize();
    const onResize = () => { const k = W ? 1 / W : 0; const old = W; resize(); if (old) { hero.x *= W / old; enemies.forEach(e => e.x *= W / old); } };
    window.addEventListener('resize', onResize);

    const pics = {};
    function loadPic(src) {
      if (!src) return null;
      if (pics[src]) return pics[src];
      const im = new Image(); im.ok = false; im.onload = () => im.ok = true; im.src = src;
      return pics[src] = im;
    }
    const bg = new Image(); let bgOk = false;
    bg.onload = () => bgOk = true; if (battle.bg) bg.src = battle.bg;

    // ---------- holat ----------
    const hero = {
      x: W * 0.18, face: 1, hp: Math.max(1, me.hp), hpMax: me.hp_max, mana: me.mana_max, manaMax: me.mana_max,
      st: 'idle', t: 0, combo: 0, comboT: 0, queued: false, dashCd: 0, skillCd: 0, potCd: 0, inv: 0, hurt: 0,
      revived: false, critNext: false, pot: opt.potions || 0, potUsed: 0, regenT: 0, run: 0, trail: [], hitSet: null, vx: 0,
    };
    const mons = battle.mons || [battle.mon];
    const enemies = mons.map((m, i) => ({
      ...m, emoji: MEMO[m.name] || '👾', x: W * (0.62 + i * 0.13) + (i % 2 ? 10 : 0), face: -1,
      size: (m.boss ? 108 : 64) * u, st: 'enter', t: 0.4 + i * 0.35, cd: 0.8 + i * 0.6 + rnd(), flash: 0, kb: 0, burn: null,
      slow: 0, stun: 0, dead: false, alpha: 1, move: null, rage: false, bob: rnd() * 6, pic: loadPic(m.img),
    }));
    const boss = enemies.find(e => e.boss);
    try { window.Sfx && Sfx.music('battle'); } catch (e) {}
    if (boss) { setTimeout(() => snd('roar'), 500); root.querySelector('#f-boss').classList.remove('hidden'); root.querySelector('#f-bname').textContent = '👑 ' + boss.name + ' · Lv ' + boss.lvl; }
    const proj = [], parts = [], floats = [], zones = [], slashes = [], bolts = [];
    let shake = 0, hitstop = 0, slowmo = 0, elapsed = 0, over = false, endT = 0, result = null, combo = 0, comboShowT = 0;
    const keys = { L: false, R: false, atk: false };
    // 🎮 3D grafika (Three.js). Sozlamada o'chirilsa yoki WebGL bo'lmasa — 2D
    let want3D = true; try { want3D = localStorage.getItem('sd_3d') !== '0'; } catch (e) {}
    if (want3D && window.Fight3D && Fight3D.ok()) {
      try { R3 = Fight3D.create(cv.parentElement, { loc: battle.loc, bg: battle.bg, color: col }); R3.resize(W, H); cv.classList.add('ovl'); }
      catch (e) { R3 = null; }
    }

    // ---------- yordamchilar ----------
    function float(x, y, text, color, big) { floats.push({ x, y, text, color, big, t: 0, vy: -60 * u }); }
    function burst(x, y, color, n, spd) { for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, s = (spd || 160) * u * (0.4 + rnd()); parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60 * u, t: 0, life: 0.4 + rnd() * 0.4, color, r: (2 + rnd() * 3) * u }); } }
    function msg(text, color) { const m = root.querySelector('#f-msg'); m.textContent = text; m.style.color = color || '#fff'; m.classList.remove('show'); void m.offsetWidth; m.classList.add('show'); }
    function haptic(t) { try { const h = window.Telegram.WebApp.HapticFeedback; t === 'heavy' || t === 'medium' || t === 'light' ? h.impactOccurred(t) : h.notificationOccurred(t); } catch (e) {} }
    const alive = () => enemies.filter(e => !e.dead);
    const ey = e => G - e.size * 0.42;

    // ---------- o'yinchi zarbasi ----------
    function hitEnemy(e, mult, pierce, opts = {}) {
      if (e.dead) return;
      const forceCrit = hero.critNext; hero.critNext = false;
      const r = calcDmg(me, e, mult, pierce, night, forceCrit);
      applyDmg(e, r.dmg, r.crit, opts);
      if (fx.extra && rnd() * 100 < fx.extra && !e.dead) { const r2 = calcDmg(me, e, 0.7, pierce, night); setTimeout(() => !e.dead && applyDmg(e, r2.dmg, r2.crit, { extra: true }), 110); }
    }
    function applyDmg(e, dmg, crit, opts) {
      e.hp -= dmg; e.flash = 0.12; combo++; comboShowT = 1.6;
      float(e.x + (rnd() - 0.5) * 20 * u, ey(e) - e.size * 0.5, (opts.extra ? '⚡' : '') + dmg + (crit ? '!' : ''), crit ? '#ffd84d' : opts.color || '#fff', crit);
      burst(e.x, ey(e), crit ? '#ffd84d' : col, crit ? 14 : 7);
      snd(crit ? 'crit' : 'hit');
      if (crit) { shake = Math.max(shake, 7 * u); hitstop = 0.07; haptic('medium'); } else { shake = Math.max(shake, 3 * u); hitstop = Math.max(hitstop, 0.035); haptic('light'); }
      if (fx.lifesteal) { const h = Math.round(dmg * fx.lifesteal / 100); if (h > 0) { hero.hp = Math.min(hero.hpMax, hero.hp + h); float(hero.x, G - 90 * u, '+' + h, '#ff7a9a'); } }
      if (fx.burn) e.burn = { t: 3, dps: me.atk * fx.burn / 100, acc: 0 };
      const stunCh = (fx.stun || 0) * (e.slow > 0 ? 2 : 1);
      if (stunCh && !e.dead && rnd() * 100 < stunCh && e.st !== 'dying') { e.stun = e.boss ? 0.6 : 1.1; e.st = 'stun'; e.move = null; float(e.x, ey(e) - e.size * 0.8, '💫 Karaxt', '#ffe27a'); zones.splice(0, zones.length, ...zones.filter(z => z.owner !== e)); }
      if (opts.kb) e.kb = opts.kb * (e.boss ? 0.25 : 1);
      if (fx.execute && !e.boss && e.hp > 0 && e.hp < e.hp_max * 0.2 && rnd() * 100 < fx.execute) { e.hp = 0; float(e.x, ey(e) - e.size, '☠️ QATL!', '#ff3b4e', true); }
      if (e.boss && !e.rage && e.hp < e.hp_max * 0.4) { e.rage = true; snd('roar'); msg('😡 ' + e.name + ' g\'azablandi!', '#ff5b6b'); shake = 12 * u; }
      if (e.hp <= 0) kill(e);
    }
    function kill(e) {
      snd('mdie');
      e.hp = 0; e.dead = true; e.st = 'dying'; e.t = 0.7; e.move = null;
      burst(e.x, ey(e), '#fff', 22, 240); burst(e.x, ey(e), col, 16, 200);
      shake = Math.max(shake, (e.boss ? 16 : 6) * u); hitstop = e.boss ? 0.25 : 0.08; haptic(e.boss ? 'heavy' : 'medium');
      for (let i = zones.length - 1; i >= 0; i--) if (zones[i].owner === e) zones.splice(i, 1);
      if (!alive().length) { setTimeout(() => snd('win'), 300); slowmo = 1.2; msg(boss ? '👑 BOSS YENGILDI!' : '🏆 G\'ALABA!', '#ffd84d'); endT = 1.6; result = 'win'; }
    }

    // ---------- maxluq zarbasi ----------
    function hurtHero(e, mult, src) {
      if (over || result) return;
      if (hero.inv > 0) {
        if (hero.st === 'dash' && !hero.perfectUsed) { hero.perfectUsed = true; slowmo = 0.7; hero.critNext = true; snd('perfect'); msg('✨ MUKAMMAL!', '#7cf2ff'); haptic('success'); burst(hero.x, G - 50 * u, '#7cf2ff', 18); }
        return;
      }
      const dodgeCh = Math.min(40, (fx.dodge || 0));
      if (dodgeCh && rnd() * 100 < dodgeCh) { snd('dodge'); float(hero.x, G - 100 * u, '💨 Chetlandi', '#b6f0ff'); return; }
      const r = calcDmg(e, me, mult, 0, false, false);
      hero.hp -= r.dmg; hero.hurt = 0.25; hero.inv = 0.35; snd('hurt');
      float(hero.x, G - 100 * u, '-' + r.dmg, '#ff5b6b', r.crit);
      burst(hero.x, G - 50 * u, '#ff3b4e', 10);
      shake = Math.max(shake, (r.crit ? 10 : 6) * u); haptic('error');
      if (fx.reflect && e && !e.dead) { const rf = Math.round(r.dmg * fx.reflect / 100); if (rf > 0) { e.hp -= rf; float(e.x, ey(e) - e.size * 0.6, '🪞' + rf, '#c9c3ff'); if (e.hp <= 0) kill(e); } }
      if (hero.hp <= 0) {
        if (fx.revive && !hero.revived) { hero.revived = true; hero.hp = Math.round(hero.hpMax * Math.min(100, fx.revive) / 100); hero.inv = 1.5; msg('🔥🕊 Qayta tirildingiz!', '#ffb44d'); burst(hero.x, G - 50 * u, '#ffb44d', 30, 260); }
        else { hero.hp = 0; hero.st = 'dead'; msg('💀 Mag\'lubiyat', '#ff5b6b'); result = 'lose'; snd('lose'); endT = 1.4; slowmo = 1; }
      }
    }

    // ---------- harakatlar ----------
    function doAttack() {
      if (over || result || hero.st === 'dead') return;
      if (hero.st === 'atk') { if (hero.t > 0.12) hero.queued = true; return; }
      if (hero.st === 'dash') return;
      hero.combo = hero.comboT > 0 ? (hero.combo % 3) + 1 : 1;
      hero.st = 'atk'; hero.t = 0; hero.queued = false; hero.hitSet = new Set();
      snd(hero.combo === 3 ? 'swing3' : 'swing');
      hero.atkLen = hero.combo === 3 ? 0.42 : 0.3;
      // eng yaqin dushmanga burilish
      const near = alive().sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x))[0];
      if (near && Math.abs(near.x - hero.x) < 160 * u) hero.face = near.x >= hero.x ? 1 : -1;
    }
    function doDash() {
      if (over || result || hero.dashCd > 0 || hero.st === 'dead') return;
      const dir = keys.L ? -1 : keys.R ? 1 : -hero.face; // yo'nalish bosilmasa — orqaga sakrash
      snd('dodge'); hero.st = 'dash'; hero.t = 0; hero.dashDir = dir; hero.inv = 0.38; hero.dashCd = 0.75; hero.perfectUsed = false;
      // aynan zarba oynasida bosilgan bo'lsa — mukammal
      if (alive().some(e => e.st === 'strike' || (e.st === 'windup' && e.t < 0.12) || (e.move === 'slam' && e.st === 'windup' && e.t < 0.2)) || proj.some(p => p.enemy && Math.abs(p.x - hero.x) < 70 * u)) {
        hero.perfectUsed = true; slowmo = 0.7; hero.critNext = true; snd('perfect'); msg('✨ MUKAMMAL!', '#7cf2ff'); haptic('success'); burst(hero.x, G - 50 * u, '#7cf2ff', 18);
      }
    }
    function doSkill() {
      if (over || result || hero.st === 'dead' || hero.skillCd > 0) return;
      if (hero.mana < me.skill.mana) { float(hero.x, G - 110 * u, 'Mana yetmaydi', '#6aa8ff'); return; }
      hero.mana -= me.skill.mana; hero.skillCd = 3.2;
      const mult = me.skill.mult * (1 + (fx.skill || 0) / 100);
      msg(SKILL_NAME[el] + ': ' + me.skill.name, col); haptic('heavy'); snd({ olov: 'fire', suv: 'ice', shamol: 'zap', soya: 'shadow' }[el]);
      const near = alive().sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x))[0];
      if (near) hero.face = near.x >= hero.x ? 1 : -1;
      if (el === 'olov') {
        proj.push({ x: hero.x + hero.face * 30 * u, y: G - 55 * u, vx: hero.face * 430 * u, vy: 0, r: 16 * u, life: 1.4, color: '#ff6a2a', fire: true, mult });
      } else if (el === 'suv') {
        slashes.push({ type: 'wave', x: hero.x, dir: hero.face, t: 0, len: 0.5 });
        alive().forEach(e => { const d = (e.x - hero.x) * hero.face; if (d > -20 * u && d < 240 * u) { e.slow = 3; setTimeout(() => hitEnemy(e, mult, 0.3, { color: '#9be0ff', kb: 120 * u * hero.face }), 120 + d / u); } });
      } else if (el === 'shamol') {
        alive().sort((a, b) => Math.abs(a.x - hero.x) - Math.abs(b.x - hero.x)).slice(0, 3).forEach((e, i) => setTimeout(() => {
          if (e.dead) return; bolts.push({ x: e.x, t: 0 }); shake = 9 * u; hitEnemy(e, mult, 0.3, { color: '#eaff9a' });
        }, i * 130));
      } else {
        const from = hero.x; const to = clamp(hero.x + hero.face * 230 * u, 20 * u, W - 20 * u);
        hero.inv = 0.5; for (let i = 0; i < 6; i++) hero.trail.push({ x: from + (to - from) * i / 6, a: 0.7 });
        alive().forEach(e => { if ((e.x - Math.min(from, to)) >= -30 * u && (e.x - Math.max(from, to)) <= 30 * u) hitEnemy(e, mult, 0.3, { color: '#d7b8ff' }); });
        hero.x = to; burst(to, G - 50 * u, col, 20);
      }
    }
    function doPotion() {
      if (over || result || hero.pot - hero.potUsed <= 0 || hero.potCd > 0 || hero.hp >= hero.hpMax) return;
      hero.potUsed++; hero.potCd = 1.5; snd('potion');
      const h = Math.round(hero.hpMax * 0.4); hero.hp = Math.min(hero.hpMax, hero.hp + h);
      float(hero.x, G - 110 * u, '🧪 +' + h, '#7cff9b', true); burst(hero.x, G - 50 * u, '#7cff9b', 16);
    }
    function flee() {
      if (over || result) return;
      result = 'flee'; endT = 0.2;
    }

    // ---------- kiritish ----------
    const act = { atk: doAttack, dash: doDash, skill: doSkill, pot: doPotion };
    root.querySelectorAll('.f-ctl button').forEach(b => {
      const k = b.dataset.k;
      const down = e => { e.preventDefault(); b.classList.add('on'); if (k === 'L' || k === 'R') keys[k] = true; else { if (k === 'atk') keys.atk = true; act[k](); } };
      const up = e => { e.preventDefault(); b.classList.remove('on'); if (k === 'L' || k === 'R') keys[k] = false; if (k === 'atk') keys.atk = false; };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
    root.querySelector('#f-flee').onclick = flee;
    const kd = e => {
      const k = e.key.toLowerCase();
      if (k === 'a' || k === 'arrowleft') keys.L = true; else if (k === 'd' || k === 'arrowright') keys.R = true;
      else if (k === 'j') { keys.atk = true; doAttack(); } else if (k === 'k') doSkill(); else if (k === 'l' || k === ' ') { e.preventDefault(); doDash(); } else if (k === 'h') doPotion();
    };
    const ku = e => { const k = e.key.toLowerCase(); if (k === 'a' || k === 'arrowleft') keys.L = false; else if (k === 'd' || k === 'arrowright') keys.R = false; else if (k === 'j') keys.atk = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

    // ---------- yangilash ----------
    function updateHero(dt) {
      hero.dashCd = Math.max(0, hero.dashCd - dt); hero.skillCd = Math.max(0, hero.skillCd - dt); hero.potCd = Math.max(0, hero.potCd - dt);
      hero.inv = Math.max(0, hero.inv - dt); hero.hurt = Math.max(0, hero.hurt - dt); hero.comboT = Math.max(0, hero.comboT - dt);
      hero.mana = Math.min(hero.manaMax, hero.mana + (6 + (fx.manaregen || 0)) * dt);
      hero.regenT += dt;
      if (fx.regen && hero.regenT >= 1 && hero.hp > 0) { hero.regenT = 0; const h = Math.max(1, Math.round(hero.hpMax * fx.regen / 300)); hero.hp = Math.min(hero.hpMax, hero.hp + h); }
      hero.trail.forEach(t => t.a -= dt * 2.5); hero.trail = hero.trail.filter(t => t.a > 0);
      if (hero.st === 'dead') return;
      const spd = (150 + (me.spd || 10) * 1.2) * u;
      if (hero.st === 'dash') {
        hero.t += dt; hero.x += hero.dashDir * 520 * u * dt; hero.trail.push({ x: hero.x, a: 0.5 });
        if (hero.t > 0.2) hero.st = 'idle';
      } else if (hero.st === 'atk') {
        hero.t += dt;
        const hitAt = hero.combo === 3 ? 0.17 : 0.1;
        if (hero.t >= hitAt && hero.hitSet && !hero.hitSet.done) {
          hero.hitSet.done = true;
          const range = (hero.combo === 3 ? 92 : 78) * u;
          slashes.push({ type: 'arc', x: hero.x, dir: hero.face, t: 0, len: 0.18, big: hero.combo === 3 });
          alive().forEach(e => {
            const d = (e.x - hero.x) * hero.face;
            if (d > -18 * u && d < range + e.size * 0.35) hitEnemy(e, hero.combo === 3 ? 1.6 : 1, 0, { kb: hero.face * (hero.combo === 3 ? 260 : 70) * u });
          });
          hero.x += hero.face * (hero.combo === 3 ? 22 : 10) * u;
        }
        if (hero.t >= hero.atkLen) { hero.st = 'idle'; hero.comboT = 0.55; if (hero.queued || keys.atk) doAttack(); }
      } else {
        const dir = (keys.R ? 1 : 0) - (keys.L ? 1 : 0);
        if (dir) { hero.x += dir * spd * dt; hero.face = dir; hero.run += dt * 12; hero.st = 'run'; } else { hero.st = 'idle'; }
        if (keys.atk) doAttack();
      }
      hero.x = clamp(hero.x, 24 * u, W - 24 * u);
    }

    function enemyRange(e) { return (e.boss ? 70 : 50) * u + e.size * 0.3; }
    function updateEnemy(e, dt) {
      e.flash = Math.max(0, e.flash - dt); e.bob += dt;
      if (e.kb) { e.x += e.kb * dt; e.kb *= Math.pow(0.002, dt); if (Math.abs(e.kb) < 5) e.kb = 0; }
      e.x = clamp(e.x, 20 * u, W - 20 * u);
      if (e.burn && !e.dead) {
        e.burn.t -= dt; e.burn.acc += e.burn.dps * dt;
        if (e.burn.acc >= 1) { const d = Math.floor(e.burn.acc); e.burn.acc -= d; e.hp -= d; if (rnd() < 0.3) float(e.x, ey(e) - e.size * 0.5, '🔥' + d, '#ff9a4d'); parts.push({ x: e.x + (rnd() - 0.5) * e.size * 0.5, y: ey(e), vx: 0, vy: -50 * u, t: 0, life: 0.5, color: '#ff7a2a', r: 3 * u }); if (e.hp <= 0) kill(e); }
        if (e.burn && e.burn.t <= 0) e.burn = null;
      }
      e.slow = Math.max(0, e.slow - dt);
      if (e.dead) { e.t -= dt; e.alpha = Math.max(0, e.t / 0.7); return; }
      const sm = e.slow > 0 ? 0.5 : 1, rage = e.rage ? 0.75 : 1;
      const dist = hero.x - e.x, ad = Math.abs(dist);
      if (e.st !== 'windup' && e.st !== 'strike') e.face = dist >= 0 ? 1 : -1;
      e.t -= dt * sm; e.cd -= dt * sm;
      if (e.st === 'stun') { e.stun -= dt; if (e.stun <= 0) { e.st = 'idle'; e.cd = 0.4; } return; }
      if (e.st === 'enter') { if (e.t <= 0) e.st = 'idle'; return; }
      if (result || hero.st === 'dead') return;
      if (e.st === 'idle' || e.st === 'walk') {
        const range = enemyRange(e);
        if (e.boss && e.cd <= 0) {
          const opts = [];
          if (ad < range + 10 * u) opts.push('swipe', 'swipe');
          if (ad < 260 * u) opts.push('slam');
          if (ad > 110 * u) opts.push('shot', 'shot');
          if (opts.length) {
            e.move = opts[Math.floor(rnd() * opts.length)]; e.st = 'windup'; snd('warn');
            e.t = (e.move === 'slam' ? 1.0 : e.move === 'shot' ? 0.65 : 0.7) * rage; e.tw = e.t;
            if (e.move === 'slam') zones.push({ x: hero.x, r: 85 * u, t: e.t, tw: e.t, owner: e });
            return;
          }
        }
        if (ad > range * 0.85) { e.st = 'walk'; e.x += Math.sign(dist) * Math.min(115, 45 + (e.spd || 10) * 1.1) * u * dt * sm * (e.boss ? 0.8 : 1); }
        else if (e.cd <= 0) { snd('warn'); e.move = e.boss ? 'swipe' : 'bite'; e.st = 'windup'; e.t = (e.boss ? 0.7 : 0.55 + rnd() * 0.15) * rage; e.tw = e.t; }
        else e.st = 'idle';
        // bir-biriga yopishmaslik
        alive().forEach(o => { if (o !== e) { const dd = e.x - o.x; if (Math.abs(dd) < 38 * u) e.x += Math.sign(dd || rnd() - 0.5) * 40 * u * dt; } });
      } else if (e.st === 'windup') {
        if (e.t <= 0) {
          e.st = 'strike'; e.t = 0.14;
          if (e.move === 'shot') { proj.push({ x: e.x + e.face * e.size * 0.4, y: G - 50 * u, vx: e.face * 300 * u, vy: 0, r: 14 * u, life: 2.2, color: '#ff4d6d', enemy: e }); }
          else if (e.move === 'slam') {
            const z = zones.find(z => z.owner === e); shake = 14 * u; snd('slam'); burst(z ? z.x : e.x, G, '#ff6b4d', 26, 260);
            if (z && Math.abs(hero.x - z.x) < z.r) hurtHero(e, 1.35);
            for (let i = zones.length - 1; i >= 0; i--) if (zones[i].owner === e) zones.splice(i, 1);
          } else {
            e.x += e.face * 18 * u;
            if (Math.abs(hero.x - e.x) < enemyRange(e) + 14 * u) hurtHero(e, e.move === 'swipe' ? 1.15 : 1);
          }
        }
      } else if (e.st === 'strike') {
        if (e.t <= 0) { e.st = 'idle'; e.cd = (e.boss ? 0.7 + rnd() * 0.6 : 0.65 + rnd() * 0.7) * rage; e.move = null; }
      }
    }

    function updateProj(dt) {
      for (let i = proj.length - 1; i >= 0; i--) {
        const p = proj[i]; p.x += p.vx * dt; p.life -= dt;
        if (rnd() < 0.7) parts.push({ x: p.x, y: p.y + (rnd() - 0.5) * p.r, vx: -p.vx * 0.1, vy: (rnd() - 0.5) * 40, t: 0, life: 0.3, color: p.color, r: p.r * 0.4 });
        let gone = p.life <= 0 || p.x < -40 || p.x > W + 40;
        if (p.enemy) {
          if (!gone && Math.abs(p.x - hero.x) < p.r + 14 * u) { hurtHero(p.enemy, 0.9); gone = true; burst(p.x, p.y, p.color, 12); }
        } else {
          const hit = alive().find(e => Math.abs(e.x - p.x) < e.size * 0.4 + p.r);
          if (!gone && hit) {
            gone = true; burst(p.x, p.y, '#ffb44d', 26, 260); shake = 10 * u;
            alive().forEach(e => { if (Math.abs(e.x - p.x) < 80 * u) { hitEnemy(e, p.mult, 0.3, { color: '#ffb44d', kb: Math.sign(p.vx) * 160 * u }); if (!e.dead) e.burn = { t: 3, dps: me.atk * Math.max(8, fx.burn || 0) / 100, acc: 0 }; } });
          }
        }
        if (gone) proj.splice(i, 1);
      }
    }

    function updateFx(dt) {
      parts.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * u * dt; });
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].life) parts.splice(i, 1);
      floats.forEach(f => { f.t += dt; f.y += f.vy * dt; f.vy *= 0.94; });
      for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > 0.9) floats.splice(i, 1);
      slashes.forEach(s => s.t += dt); for (let i = slashes.length - 1; i >= 0; i--) if (slashes[i].t > slashes[i].len) slashes.splice(i, 1);
      bolts.forEach(b => b.t += dt); for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].t > 0.3) bolts.splice(i, 1);
      zones.forEach(z => z.t -= dt);
      shake = Math.max(0, shake - dt * 40 * u); comboShowT -= dt; if (comboShowT <= 0) combo = 0;
    }

    // ---------- chizish ----------
    function drawBg() {
      ctx.fillStyle = '#0b0a12'; ctx.fillRect(0, 0, W, H);
      if (bgOk) {
        const s = Math.max(W / bg.width, H / bg.height), w = bg.width * s, h = bg.height * s;
        ctx.globalAlpha = 0.75; ctx.drawImage(bg, (W - w) / 2 - (hero.x / W - 0.5) * 14, (H - h) / 2, w, h); ctx.globalAlpha = 1;
      }
      const sky = ctx.createLinearGradient(0, 0, 0, G);
      sky.addColorStop(0, 'rgba(11,10,18,.15)'); sky.addColorStop(1, 'rgba(11,10,18,.55)');
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, G);
      const gr = ctx.createLinearGradient(0, G, 0, H);
      gr.addColorStop(0, '#2a2240'); gr.addColorStop(1, '#0d0b17');
      ctx.fillStyle = gr; ctx.fillRect(0, G, W, H - G);
      ctx.strokeStyle = 'rgba(199,155,255,.35)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, G); ctx.lineTo(W, G); ctx.stroke();
      if (night) { ctx.fillStyle = 'rgba(40,20,90,.18)'; ctx.fillRect(0, 0, W, H); }
    }
    function drawZones() {
      zones.forEach(z => {
        const k = 1 - z.t / z.tw;
        ctx.save(); ctx.translate(z.x, G);
        ctx.scale(1, 0.28);
        ctx.fillStyle = `rgba(255,59,78,${0.15 + k * 0.25})`; ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,90,100,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, z.r * k, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      });
    }
    function drawHero() {
      const x = hero.x, f = hero.face, s = u;
      hero.trail.forEach(t => { ctx.globalAlpha = t.a * 0.5; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(t.x, G - 40 * s, 13 * s, 30 * s, 0, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(x, G + 2, 22 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
      if (hero.st === 'dead') { ctx.save(); ctx.translate(x, G - 10 * s); ctx.rotate(-f * 1.4); ctx.globalAlpha = 0.6; }
      else ctx.save();
      if (hero.inv > 0 && hero.st !== 'dash' && Math.floor(elapsed * 20) % 2) ctx.globalAlpha = 0.45;
      const run = hero.st === 'run' ? Math.sin(hero.run) : 0, bob = hero.st === 'idle' ? Math.sin(elapsed * 3) * 1.5 * s : Math.abs(run) * 2 * s;
      const by = G - bob;
      // oyoqlar
      ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 4 * s, by - 26 * s); ctx.lineTo(x - 4 * s + run * 8 * s, by - 2 * s); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 4 * s, by - 26 * s); ctx.lineTo(x + 4 * s - run * 8 * s, by - 2 * s); ctx.stroke();
      // plash
      ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo(x - 10 * s, by - 62 * s); ctx.lineTo(x + 10 * s, by - 62 * s);
      ctx.lineTo(x + 16 * s - f * run * 3 * s, by - 22 * s); ctx.lineTo(x - 16 * s - f * (6 + run * 3) * s, by - 20 * s); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(x - f * 2 * s, by - 62 * s); ctx.lineTo(x - f * 10 * s, by - 62 * s); ctx.lineTo(x - f * (16 + 6) * s, by - 20 * s); ctx.lineTo(x - f * 4 * s, by - 22 * s); ctx.fill();
      // kamar
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(x - 11 * s, by - 40 * s, 22 * s, 3 * s);
      // bosh + qalpoq
      ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(x + f * 2 * s, by - 72 * s, 9 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(col); ctx.beginPath(); ctx.arc(x, by - 74 * s, 12 * s, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(x - f * 14 * s, by - 60 * s); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + f * 6 * s, by - 72 * s, 1.8 * s, 0, Math.PI * 2); ctx.fill();
      // qurol (qilich)
      let ang = -1.1;
      if (hero.st === 'atk') { const k = clamp(hero.t / (hero.combo === 3 ? 0.2 : 0.13), 0, 1); ang = hero.combo === 2 ? 0.9 - k * 2.4 : -2.0 + k * 2.9; }
      if (hero.st === 'dash') ang = 0.2;
      const hx = x + f * 10 * s, hy = by - 46 * s;
      ctx.save(); ctx.translate(hx, hy); ctx.scale(f, 1); ctx.rotate(ang);
      ctx.strokeStyle = '#e9e6ff'; ctx.lineWidth = 4 * s; ctx.beginPath(); ctx.moveTo(4 * s, 0); ctx.lineTo(44 * s, 0); ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2 * s; ctx.beginPath(); ctx.moveTo(10 * s, 0); ctx.lineTo(42 * s, 0); ctx.stroke();
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(0, -6 * s, 4 * s, 12 * s);
      ctx.restore();
      // qo'ldagi stixiya nuri
      ctx.globalAlpha = (ctx.globalAlpha || 1) * (0.5 + Math.sin(elapsed * 6) * 0.2);
      const gl = ctx.createRadialGradient(hx, hy, 0, hx, hy, 14 * s); gl.addColorStop(0, col); gl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(hx, hy, 14 * s, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      if (hero.hurt > 0) { ctx.fillStyle = `rgba(255,40,60,${hero.hurt})`; ctx.beginPath(); ctx.ellipse(x, G - 40 * s, 20 * s, 40 * s, 0, 0, Math.PI * 2); ctx.fill(); }
      if (hero.critNext) { ctx.fillStyle = '#7cf2ff'; ctx.font = `${14 * s}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('✦ KRIT', x, G - 100 * s); }
    }
    function shade(c) { const n = parseInt(c.slice(1), 16); const r = (n >> 16) * 0.6, g = ((n >> 8) & 255) * 0.6, b = (n & 255) * 0.6; return `rgb(${r | 0},${g | 0},${b | 0})`; }
    function drawEnemy(e) {
      const y = ey(e);
      let sx = 1, sy = 1, ox = 0, oy = 0;
      if (e.st === 'walk') oy = -Math.abs(Math.sin(e.bob * 9)) * 5 * u;
      else oy = Math.sin(e.bob * 2.5) * 2 * u;
      if (e.st === 'windup') { const k = 1 - e.t / e.tw; sx = 1 - k * 0.12; sy = 1 + k * 0.1; ox = -e.face * k * 10 * u; if (e.move === 'slam') oy -= k * 40 * u; }
      if (e.st === 'strike') { sx = 1.18; sy = 0.9; ox = e.face * 10 * u; }
      if (e.st === 'dying') { sy = e.alpha; oy = (1 - e.alpha) * 20 * u; }
      ctx.save(); ctx.globalAlpha = e.alpha;
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(e.x, G + 2, e.size * 0.38, 7 * u, 0, 0, Math.PI * 2); ctx.fill();
      if (e.boss) { const a = ctx.createRadialGradient(e.x, y, 0, e.x, y, e.size * 0.8); a.addColorStop(0, e.rage ? 'rgba(255,40,60,.45)' : 'rgba(255,59,78,.25)'); a.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = a; ctx.beginPath(); ctx.arc(e.x, y, e.size * 0.8, 0, Math.PI * 2); ctx.fill(); }
      if (e.st === 'windup') { const k = 1 - e.t / e.tw; ctx.fillStyle = `rgba(255,40,60,${0.25 + k * 0.35})`; ctx.beginPath(); ctx.arc(e.x, y, e.size * (0.45 + k * 0.15), 0, Math.PI * 2); ctx.fill(); }
      if (e.slow > 0) { ctx.fillStyle = 'rgba(80,180,255,.25)'; ctx.beginPath(); ctx.arc(e.x, y, e.size * 0.5, 0, Math.PI * 2); ctx.fill(); }
      ctx.translate(e.x + ox, y + oy); ctx.scale(sx * (e.face > 0 ? -1 : 1), sy);
      if (e.flash > 0 && canFilter) ctx.filter = 'brightness(3) saturate(0)';
      if (e.pic && e.pic.ok) {
        // chizilgan sprite: 512×512, oyoqlari pastda (~0.93)
        const S = e.size * 2.1, top = (G - y) - S * 0.93;
        ctx.drawImage(e.pic, -S / 2, top, S, S);
      } else {
        ctx.font = `${e.size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(e.emoji, 0, 0);
      }
      ctx.filter = 'none';
      ctx.restore();
      if (e.flash > 0 && !canFilter) { ctx.fillStyle = `rgba(255,255,255,${e.flash * 4})`; ctx.beginPath(); ctx.arc(e.x, y, e.size * 0.4, 0, Math.PI * 2); ctx.fill(); }
      if (e.dead) return;
      // ogohlantirish
      if (e.st === 'windup') {
        const k = 1 - e.t / e.tw;
        ctx.font = `bold ${(22 + k * 10) * u}px sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = k > 0.75 ? '#ffd84d' : '#ff4d5e';
        ctx.fillText(e.move === 'slam' ? '⬇!' : e.move === 'shot' ? '➶!' : '!', e.x, y - e.size * 0.72);
      }
      if (e.st === 'stun') { ctx.font = `${18 * u}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('💫', e.x + Math.sin(elapsed * 8) * 12 * u, y - e.size * 0.6); }
      if (!e.boss) {
        const bw = e.size * 0.9, bx = e.x - bw / 2, byy = y - e.size * 0.62;
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(bx, byy, bw, 5 * u);
        ctx.fillStyle = '#ff4d6d'; ctx.fillRect(bx, byy, bw * clamp(e.hp / e.hp_max, 0, 1), 5 * u);
        ctx.font = `${10 * u}px Inter,sans-serif`; ctx.fillStyle = '#cfc8ee'; ctx.textAlign = 'center'; ctx.fillText('Lv ' + e.lvl, e.x, byy - 4 * u);
      }
      if (e.burn) { ctx.font = `${12 * u}px sans-serif`; ctx.fillText('🔥', e.x + e.size * 0.35, y - e.size * 0.3); }
    }
    function drawProj() {
      proj.forEach(p => {
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 1.8); g.addColorStop(0, '#fff'); g.addColorStop(0.35, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 1.8, 0, Math.PI * 2); ctx.fill();
      });
    }
    function drawSlashes() {
      slashes.forEach(s => {
        const k = s.t / s.len;
        if (s.type === 'arc') {
          ctx.save(); ctx.translate(s.x, G - 46 * u); ctx.scale(s.dir, 1);
          ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = (s.big ? 10 : 6) * u * (1 - k);
          ctx.beginPath(); ctx.arc(0, 0, (s.big ? 70 : 56) * u, -1.3 + k * 0.4, 0.9 + k * 0.4); ctx.stroke();
          ctx.strokeStyle = col; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.arc(0, 0, (s.big ? 78 : 62) * u, -1.2, 0.8); ctx.stroke();
          ctx.restore();
        } else if (s.type === 'wave') {
          const w = 240 * u * Math.min(1, k * 1.6);
          const g = ctx.createLinearGradient(s.x, 0, s.x + s.dir * w, 0); g.addColorStop(0, 'rgba(63,182,255,0)'); g.addColorStop(1, `rgba(170,230,255,${0.8 * (1 - k)})`);
          ctx.fillStyle = g; ctx.fillRect(Math.min(s.x, s.x + s.dir * w), G - 50 * u, w, 50 * u);
        }
      });
      bolts.forEach(b => {
        ctx.strokeStyle = `rgba(235,255,160,${1 - b.t / 0.3})`; ctx.lineWidth = 5 * u; ctx.beginPath();
        let x = b.x, y = 0; ctx.moveTo(x, y);
        while (y < G - 30 * u) { y += 24 * u; x = b.x + (rnd() - 0.5) * 26 * u; ctx.lineTo(x, y); }
        ctx.stroke();
        ctx.fillStyle = `rgba(235,255,160,${0.25 * (1 - b.t / 0.3)})`; ctx.fillRect(0, 0, W, H);
      });
    }
    function drawFx() {
      parts.forEach(p => { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); });
      ctx.globalAlpha = 1;
      floats.forEach(f => {
        ctx.globalAlpha = 1 - Math.max(0, f.t - 0.5) * 2.5;
        ctx.font = `800 ${(f.big ? 24 : 16) * u * (f.t < 0.1 ? 1.4 - f.t * 4 : 1)}px Inter,sans-serif`; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.8)'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
      });
      ctx.globalAlpha = 1;
    }
    // 3D rejimda: matnlar, jon chiziqlari va ogohlantirishlar (proyeksiya orqali)
    function drawOverlay3D() {
      enemies.forEach(e => {
        if (e.dead || e.alpha <= 0) return;
        const top = R3.toScreen(e.x, G - e.size * 1.95);
        if (!e.boss) {
          const bw = 60 * u, bx = top.x - bw / 2;
          ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(bx - 1, top.y - 1, bw + 2, 7 * u);
          ctx.fillStyle = '#ff4d6d'; ctx.fillRect(bx, top.y, bw * clamp(e.hp / e.hp_max, 0, 1), 5 * u);
          ctx.font = `700 ${10 * u}px Inter,sans-serif`; ctx.fillStyle = '#e6e0ff'; ctx.textAlign = 'center'; ctx.fillText('Lv ' + e.lvl, top.x, top.y - 4 * u);
        }
        if (e.st === 'windup') {
          const k = 1 - e.t / e.tw;
          ctx.font = `900 ${(26 + k * 12) * u}px sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = '#000';
          const tx = e.move === 'slam' ? '⬇!' : e.move === 'shot' ? '➶!' : '!';
          ctx.strokeText(tx, top.x, top.y - 14 * u); ctx.fillStyle = k > 0.75 ? '#ffd84d' : '#ff4d5e'; ctx.fillText(tx, top.x, top.y - 14 * u);
        }
        if (e.stun > 0) { ctx.font = `${20 * u}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('💫', top.x + Math.sin(elapsed * 8) * 12 * u, top.y - 12 * u); }
        if (e.burn) { const p = R3.toScreen(e.x + e.size * 0.4, G - e.size); ctx.font = `${14 * u}px sans-serif`; ctx.fillText('🔥', p.x, p.y); }
      });
      if (hero.critNext) { const p = R3.toScreen(hero.x, G - 120 * u); ctx.font = `800 ${13 * u}px Inter,sans-serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#7cf2ff'; ctx.fillText('✦ KRIT', p.x, p.y); }
      floats.forEach(f => {
        const p = R3.toScreen(f.x, f.y);
        ctx.globalAlpha = 1 - Math.max(0, f.t - 0.5) * 2.5;
        ctx.font = `800 ${(f.big ? 26 : 17) * u * (f.t < 0.1 ? 1.4 - f.t * 4 : 1)}px Inter,sans-serif`; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(f.text, p.x, p.y); ctx.fillStyle = f.color; ctx.fillText(f.text, p.x, p.y);
      });
      ctx.globalAlpha = 1;
      bolts.forEach(b => { ctx.fillStyle = `rgba(235,255,160,${0.22 * (1 - b.t / 0.3)})`; ctx.fillRect(0, 0, W, H); });
    }
    function drawVignette() {
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.8); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      if (hero.hp / hero.hpMax < 0.3 && hero.hp > 0) { ctx.fillStyle = `rgba(255,0,40,${0.12 + Math.sin(elapsed * 6) * 0.06})`; ctx.fillRect(0, 0, W, H); }
      if (slowmo > 0) { ctx.fillStyle = 'rgba(100,220,255,.08)'; ctx.fillRect(0, 0, W, H); }
    }

    // ---------- HUD ----------
    const $hp = root.querySelector('#f-hp'), $hpt = root.querySelector('#f-hpt'), $mp = root.querySelector('#f-mp'), $mpt = root.querySelector('#f-mpt');
    const $bhp = root.querySelector('#f-bhp'), $time = root.querySelector('#f-time'), $pot = root.querySelector('#f-pot'), $combo = root.querySelector('#f-combo');
    const $cdd = root.querySelector('#cd-dash'), $cds = root.querySelector('#cd-skill'), $skillBtn = root.querySelector('[data-k="skill"]');
    function hud() {
      $hp.style.width = clamp(hero.hp / hero.hpMax * 100, 0, 100) + '%'; $hpt.textContent = Math.max(0, Math.ceil(hero.hp)) + ' / ' + hero.hpMax;
      $mp.style.width = clamp(hero.mana / hero.manaMax * 100, 0, 100) + '%'; $mpt.textContent = Math.floor(hero.mana) + ' / ' + hero.manaMax;
      if (boss) $bhp.style.width = clamp(boss.hp / boss.hp_max * 100, 0, 100) + '%';
      $time.textContent = Math.floor(elapsed / 60) + ':' + String(Math.floor(elapsed % 60)).padStart(2, '0');
      $pot.textContent = hero.pot - hero.potUsed;
      $cdd.style.height = (hero.dashCd / 0.75 * 100) + '%';
      $cds.style.height = (hero.skillCd / 3.2 * 100) + '%';
      $skillBtn.classList.toggle('dim', hero.mana < me.skill.mana);
      $combo.textContent = combo >= 3 ? combo + ' COMBO' : ''; $combo.style.opacity = combo >= 3 ? 1 : 0;
    }

    // ---------- tsikl ----------
    let last = performance.now(), raf = 0, paused = false;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (paused || window.__gamePaused) return;
      if (hitstop > 0) { hitstop -= dt; dt = 0; }
      if (slowmo > 0) { slowmo -= dt; dt *= 0.35; }
      if (!over) {
        elapsed += dt;
        updateHero(dt); enemies.forEach(e => updateEnemy(e, dt)); updateProj(dt); updateFx(dt);
        if (result) { endT -= dt / (slowmo > 0 ? 0.35 : 1); if (endT <= 0) finish(); }
      }
      if (R3) {
        try { R3.render({ hero, enemies, proj, parts, zones, slashes, bolts, elapsed, shake, G, u }); }
        catch (e) { console.error(e); R3.dispose(); R3 = null; cv.classList.remove('ovl'); }
      }
      if (R3) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); drawOverlay3D(); drawVignette(); hud(); return; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.save();
      if (shake > 0) ctx.translate((rnd() - 0.5) * shake, (rnd() - 0.5) * shake);
      drawBg(); drawZones();
      enemies.filter(e => e.alpha > 0).forEach(drawEnemy);
      drawHero(); drawProj(); drawSlashes(); drawFx();
      ctx.restore();
      drawVignette();
      hud();
    }
    raf = requestAnimationFrame(frame);
    const vis = () => { paused = document.hidden; last = performance.now(); };
    document.addEventListener('visibilitychange', vis);

    function cleanup() {
      cancelAnimationFrame(raf);
      if (R3) { try { R3.dispose(); } catch (e) {} R3 = null; }
      window.removeEventListener('resize', onResize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', vis);
    }
    function finish() {
      if (over) return; over = true;
      cleanup();
      opt.onEnd({ result: result === 'flee' ? 'flee' : result, hp: Math.max(0, Math.round(hero.hp)), potions: hero.potUsed, time: elapsed });
    }
    return { stop: () => { over = true; cleanup(); } };
  }

  function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  window.Fight = { start };
})();
