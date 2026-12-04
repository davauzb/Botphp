/* 🗺 Soyalar Dunyosi — ochiq dunyo (top-down, real vaqt, boshqa o'yinchilar bilan)
   Boshqaruv: chap tomonda barmoq bilan joystik · ⚔️ hujum · ✨ skill · 💨 chetlanish · 🧪 ichimlik
   Klaviatura: WASD / strelkalar · J hujum · K skill · L / Space chetlanish · H ichimlik */
(function () {
  const ECOL = { olov: '#ff6a2a', suv: '#3fb6ff', shamol: '#b6f06a', soya: '#9d6bff' };
  const SKILL_NAME = { olov: '🔥 Olov shari', suv: '❄️ Muz portlashi', shamol: '⚡ Zanjirli chaqmoq', soya: '🌑 Soya sakrashi' };
  // Joylar: yer rangi, dog'lar, bezaklar
  const BIOME = {
    orman: { ground: ['#1f3a24', '#2a4a2c', '#173020'], deco: ['tree', 'tree', 'tree', 'pine', 'rock', 'bush'], tint: 'rgba(10,30,40,.18)', fx: 'firefly' },
    tog: { ground: ['#c9d8e6', '#dfe9f2', '#aebfd0'], deco: ['pine', 'rock', 'rock', 'crystal', 'pine'], tint: 'rgba(120,160,220,.10)', fx: 'snow' },
    chol: { ground: ['#b8703a', '#c98548', '#9a5a2a'], deco: ['cactus', 'rock', 'pillar', 'bones', 'rock'], tint: 'rgba(255,120,60,.08)', fx: 'dust' },
    botqoq: { ground: ['#2c3f22', '#344a28', '#22331a'], deco: ['dead', 'dead', 'pond', 'bush', 'mush'], tint: 'rgba(60,90,30,.18)', fx: 'firefly' },
    vulqon: { ground: ['#2a1612', '#33201a', '#1e0f0c'], deco: ['rock', 'lava', 'spike', 'rock', 'lava'], tint: 'rgba(255,60,20,.10)', fx: 'ember' },
    soyalar: { ground: ['#1a1230', '#22183c', '#120c22'], deco: ['crystal', 'pillar', 'spike', 'crystal', 'rock'], tint: 'rgba(120,60,220,.14)', fx: 'void' },
  };
  const snd = n => { try { window.Sfx && Sfx.play(n); } catch (e) {} };
  const rnd = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function seeded(s) { s = s % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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

  function start(sess, opt) {
    const root = opt.root, api = opt.api;
    let S = sess;
    const me = S.me, fx = me.fx || {}, night = !!S.night;
    const el = ECOL[opt.element] ? opt.element : 'soya', col = ECOL[el];
    const biome = BIOME[S.loc] || BIOME.orman;
    const [WW, WH] = S.size;
    root.innerHTML = `
      <div class="wrl">
        <div class="w-stage">
          <canvas id="w-cv"></canvas>
          <div class="w-hud">
            <div class="w-me"><b>${esc(me.name)}</b>
              <div class="f-bar hp"><i id="w-hp"></i><span id="w-hpt"></span></div>
              <div class="f-bar mp"><i id="w-mp"></i><span id="w-mpt"></span></div>
              <small id="w-info"></small></div>
            <canvas id="w-map" width="96" height="96"></canvas>
          </div>
          <div class="w-top"><button id="w-exit">🚪</button><button id="w-emo">😀</button></div>
          <div class="w-emotes hidden" id="w-emotes">${['👋', '😂', '🔥', '⚔️', '💀', '❤️', '🙏', '😎'].map(e => `<button>${e}</button>`).join('')}</div>
          <div class="f-msg" id="w-msg"></div>
          <div class="w-loot" id="w-loot"></div>
          <div class="w-joy hidden" id="w-joy"><i></i></div>
          <div class="w-wave hidden" id="w-wave"></div>
          <div class="w-boss hidden" id="w-boss"><b id="w-bname"></b><div class="f-bar boss"><i id="w-bhp"></i></div></div>
          <div class="w-banner" id="w-banner"></div>
        </div>
        <div class="f-ctl w-ctl">
          <div class="w-hint">👈 Chap tomonda barmoq bilan yuring</div>
          <div class="f-act">
            <button data-k="pot" class="sm">🧪<b id="w-pot"></b></button>
            <button data-k="dash" class="sm">💨<i class="cd" id="wcd-dash"></i></button>
            <button data-k="skill" class="md" style="--c:${col}">✨<small>${me.skill.mana}</small><i class="cd" id="wcd-skill"></i></button>
            <button data-k="ult" class="sm ult" id="w-ult">💥<i class="fill" id="w-ultf"></i></button>
            <button data-k="atk" class="lg">⚔️</button>
          </div>
        </div>
      </div>`;
    const stage = root.querySelector('.w-stage');
    const cv = root.querySelector('#w-cv'), ctx = cv.getContext('2d');
    const mapCv = root.querySelector('#w-map'), mctx = mapCv.getContext('2d');
    let W = 0, H = 0, Z = 1, dpr = Math.min(2, window.devicePixelRatio || 1);
    function resize() {
      const r = stage.getBoundingClientRect();
      W = r.width; H = Math.round(clamp(window.innerHeight * 0.68, 300, 680));
      stage.style.height = H + 'px';
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px';
      Z = clamp(W / 520, 0.65, 1.6);
    }
    resize();
    window.addEventListener('resize', resize);

    // ---------- dunyo: yer va bezaklar ----------
    const R = seeded(S.seed || 7);
    const ground = document.createElement('canvas');
    ground.width = WW / 2; ground.height = WH / 2;
    (function paintGround() {
      const g = ground.getContext('2d'), [c0, c1, c2] = biome.ground;
      g.fillStyle = c0; g.fillRect(0, 0, ground.width, ground.height);
      for (let i = 0; i < 380; i++) {
        g.globalAlpha = 0.18 + R() * 0.25; g.fillStyle = R() < 0.5 ? c1 : c2;
        g.beginPath(); g.ellipse(R() * ground.width, R() * ground.height, 10 + R() * 60, 6 + R() * 34, R() * 3, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      // so'qmoq yo'llar
      g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 26; g.lineCap = 'round';
      for (let k = 0; k < 3; k++) { g.beginPath(); let x = R() * ground.width, y = 0; g.moveTo(x, y); while (y < ground.height) { y += 60; x += (R() - 0.5) * 120; g.lineTo(x, y); } g.stroke(); }
      // mayda detallar
      for (let i = 0; i < 900; i++) {
        const x = R() * ground.width, y = R() * ground.height;
        g.fillStyle = S.loc === 'tog' ? 'rgba(255,255,255,.6)' : S.loc === 'vulqon' ? 'rgba(255,90,30,.35)' : S.loc === 'soyalar' ? 'rgba(180,120,255,.35)' : 'rgba(0,0,0,.18)';
        g.fillRect(x, y, 1.5, 3);
      }
    })();
    const deco = [], solids = [];
    for (let i = 0; i < 90; i++) {
      const type = biome.deco[Math.floor(R() * biome.deco.length)];
      const x = 60 + R() * (WW - 120), y = 60 + R() * (WH - 120);
      if (Math.hypot(x - WW / 2, y - WH / 2) < 160) continue;
      const s = 0.8 + R() * 0.6;
      const d = { type, x, y, s, r: { tree: 26, pine: 22, rock: 24, crystal: 18, cactus: 14, pillar: 20, dead: 16, spike: 16, bush: 0, mush: 0, bones: 0, pond: 0, lava: 0 }[type] * s, seed: R() };
      deco.push(d);
      if (d.r) solids.push(d);
    }

    // ---------- holat ----------
    const pics = {};
    const pic = src => { if (!src) return null; if (pics[src]) return pics[src]; const im = new Image(); im.ok = false; im.onload = () => im.ok = true; im.src = src; return pics[src] = im; };
    const hero = { x: WW / 2, y: WH / 2, vx: 0, vy: 0, face: 1, dirx: 1, diry: 0, hp: Math.max(1, me.hp), hpMax: me.hp_max, mana: me.mana_max, manaMax: me.mana_max,
      st: 'idle', t: 0, combo: 0, comboT: 0, dashCd: 0, skillCd: 0, potCd: 0, inv: 0, hurt: 0, revived: false, critNext: false, run: 0, trail: [], regenT: 0 };
    let potions = opt.potions || 0;
    let mons = [];
    function loadMons(list) {
      mons = list.map(m => ({ ...m, hx: m.x, hy: m.y, st: 'idle', t: rnd() * 2, cd: 1, flash: 0, kbx: 0, kby: 0, burn: null, slow: 0, stun: 0, dead: false, alpha: 1,
        aggro: false, wx: m.x, wy: m.y, face: -1, size: m.boss ? 175 : m.elite ? 120 : 88, pic: pic(m.img), bob: rnd() * 6, pending: false }));
    }
    loadMons(S.mons);
    function waveIntro() {
      const b = mons.find(m => m.boss);
      try { window.Sfx && Sfx.music(S.loc); } catch (e) {}
      if (b) { banner('👑 BOSS TO\'LQINI', b.name + ' uyg\'ondi!'); snd('roar'); root.querySelector('#w-boss').classList.remove('hidden'); root.querySelector('#w-bname').textContent = '👑 ' + b.name + ' · Lv ' + b.lvl; }
      else { banner('🌊 ' + wave + '-TO\'LQIN', mons.length + ' ta maxluq'); snd('wave'); root.querySelector('#w-boss').classList.add('hidden'); }
    }
    setTimeout(waveIntro, 400);
    let others = new Map();
    let kills = S.kills || 0, wave = S.wave || 1, online = 1;
    const proj = [], parts = [], floats = [], zones = [], slashes = [], bolts = [];
    let shake = 0, hitstop = 0, slowmo = 0, elapsed = 0, over = false, combo = 0, comboT = 0, waveDone = false;
    const keys = {}, joy = { on: false, id: null, x0: 0, y0: 0, dx: 0, dy: 0 };
    let atkHeld = false, myEmote = null, emoteT = 0;
    let ult = 0, streak = 0, streakT = 0;
    const loots = [];
    const ultAdd = v => { const was = ult >= 100; ult = Math.min(100, ult + v); if (!was && ult >= 100) { snd('gem'); float(hero.x, hero.y - 120, '💥 ULTIMATE TAYYOR!', '#ffcf5a', true); } };
    function banner(t, sub) { const b = root.querySelector('#w-banner'); b.innerHTML = `<b>${t}</b>${sub ? '<small>' + sub + '</small>' : ''}`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

    // ---------- yordamchilar ----------
    const float = (x, y, text, color, big) => floats.push({ x, y, text, color, big, t: 0, vy: -55 });
    function burst(x, y, color, n, spd = 160) { for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, s = spd * (0.4 + rnd()); parts.push({ x, y, z: 30, vx: Math.cos(a) * s, vy: Math.sin(a) * s * 0.6, vz: 80 + rnd() * 120, t: 0, life: 0.4 + rnd() * 0.4, color, r: 2 + rnd() * 3 }); } }
    function msg(text, color) { const m = root.querySelector('#w-msg'); m.textContent = text; m.style.color = color || '#fff'; m.classList.remove('show'); void m.offsetWidth; m.classList.add('show'); }
    function haptic(t) { try { const h = window.Telegram.WebApp.HapticFeedback; t === 'heavy' || t === 'medium' || t === 'light' ? h.impactOccurred(t) : h.notificationOccurred(t); } catch (e) {} }
    function loot(html) { const box = root.querySelector('#w-loot'); const d = document.createElement('div'); d.innerHTML = html; box.prepend(d); setTimeout(() => d.remove(), 4200); while (box.children.length > 4) box.lastChild.remove(); }
    const alive = () => mons.filter(m => !m.dead);
    function collide(o, r) {
      for (const s of solids) { const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy), min = s.r + r; if (d < min && d > 0.01) { o.x = s.x + dx / d * min; o.y = s.y + dy / d * min; } }
      o.x = clamp(o.x, 30, WW - 30); o.y = clamp(o.y, 30, WH - 30);
    }
    const nearest = (rng = 9999) => alive().filter(m => dist(m, hero) < rng).sort((a, b) => dist(a, hero) - dist(b, hero))[0];

    // ---------- zarba ----------
    function hit(m, mult, pierce, o = {}) {
      if (m.dead) return;
      const fc = hero.critNext; hero.critNext = false;
      const r = calcDmg(me, m, mult, pierce, night, fc);
      dmgMon(m, r.dmg, r.crit, o);
      if (fx.extra && rnd() * 100 < fx.extra && !m.dead) { const r2 = calcDmg(me, m, 0.7, pierce, night); setTimeout(() => !m.dead && dmgMon(m, r2.dmg, r2.crit, { extra: true }), 110); }
    }
    function dmgMon(m, dmg, crit, o) {
      m.hp -= dmg; m.flash = 0.12; m.aggro = true; combo++; comboT = 1.6;
      float(m.x + (rnd() - 0.5) * 20, m.y - m.size * 0.9, (o.extra ? '⚡' : '') + dmg + (crit ? '!' : ''), crit ? '#ffd84d' : o.color || '#fff', crit);
      burst(m.x, m.y - 30, crit ? '#ffd84d' : col, crit ? 14 : 7);
      snd(crit ? 'crit' : 'hit'); ultAdd(o.ult === false ? 0 : crit ? 6 : 4);
      if (crit) { shake = Math.max(shake, 7); hitstop = 0.06; haptic('medium'); } else { shake = Math.max(shake, 3); hitstop = Math.max(hitstop, 0.03); haptic('light'); }
      if (fx.lifesteal) { const h = Math.round(dmg * fx.lifesteal / 100); if (h > 0) { hero.hp = Math.min(hero.hpMax, hero.hp + h); float(hero.x, hero.y - 80, '+' + h, '#ff7a9a'); } }
      if (fx.burn) m.burn = { t: 3, dps: me.atk * fx.burn / 100, acc: 0 };
      if (fx.stun && rnd() * 100 < fx.stun * (m.slow > 0 ? 2 : 1)) { m.stun = m.elite ? 0.6 : 1.1; m.st = 'stun'; float(m.x, m.y - m.size, '💫', '#ffe27a'); for (let i = zones.length - 1; i >= 0; i--) if (zones[i].owner === m) zones.splice(i, 1); }
      if (o.kb) { const a = Math.atan2(m.y - hero.y, m.x - hero.x); m.kbx = Math.cos(a) * o.kb * (m.elite ? 0.3 : 1); m.kby = Math.sin(a) * o.kb * (m.elite ? 0.3 : 1); }
      if (fx.execute && !m.elite && m.hp > 0 && m.hp < m.hp_max * 0.2 && rnd() * 100 < fx.execute) { m.hp = 0; float(m.x, m.y - m.size, '☠️ QATL!', '#ff3b4e', true); }
      if (m.hp <= 0) kill(m);
    }
    async function kill(m) {
      m.hp = 0; m.dead = true; m.st = 'dying'; m.t = 0.7; kills++;
      snd(m.boss ? 'roar' : 'mdie'); ultAdd(m.boss ? 40 : m.elite ? 20 : 12);
      streak = streakT > 0 ? streak + 1 : 1; streakT = 2.6;
      if (streak >= 2) { const t = ['', '', 'DOUBLE KILL', 'TRIPLE KILL', 'QUAD KILL', 'RAMPAGE!'][Math.min(5, streak)] || 'RAMPAGE!'; banner('🔥 ' + t, 'x' + streak); snd('gem'); }
      for (let i = 0; i < (m.boss ? 18 : m.elite ? 9 : 5); i++) loots.push({ x: m.x + (rnd() - 0.5) * 40, y: m.y + (rnd() - 0.5) * 20, z: 10, vx: (rnd() - 0.5) * 220, vy: (rnd() - 0.5) * 140, vz: 160 + rnd() * 140, t: 0, kind: 'coin' });
      if (m.boss) { root.querySelector('#w-boss').classList.add('hidden'); banner('👑 BOSS YENGILDI!', m.name); slowmo = 1.2; }
      for (let i = zones.length - 1; i >= 0; i--) if (zones[i].owner === m) zones.splice(i, 1);
      burst(m.x, m.y - 30, '#fff', 20, 220); burst(m.x, m.y - 30, col, 14, 180);
      shake = Math.max(shake, m.elite ? 12 : 5); hitstop = m.elite ? 0.15 : 0.06; haptic(m.elite ? 'heavy' : 'medium');
      try {
        const r = await api('world_kill', { mid: m.id, hp: Math.round(hero.hp) }, true);
        float(m.x, m.y - m.size - 10, `+${r.xp} XP · +${r.gold} 🪙`, '#7cff9b');
        if (r.gems) loot(`💎 +${r.gems} kristall`);
        if (r.potion) { potions++; loot('🧪 +1 ichimlik'); }
        (r.drops || []).forEach(d => { loots.push({ x: m.x, y: m.y, z: 0, vx: 0, vy: 0, vz: 0, t: 0, kind: 'nft', color: d.color, r: d.rarity }); if (d.rarity >= 3) snd('legend'); loot(`<span style="color:${d.color}">💠 ${esc(d.rarity_name)}</span> ${esc(d.name)}`); if (d.rarity >= 3) { msg('💠 ' + d.rarity_name.toUpperCase() + ' NFT!', d.color); haptic('success'); } });
        (r.mats || []).forEach(x => loot(`<span style="color:var(--r${x.r})">${x.e} ${esc(x.name)}</span> ×${x.n}`));
        if (r.levelup) { banner('⭐ YANGI DARAJA', 'Lv ' + r.levelup); snd('levelup'); burst(hero.x, hero.y - 40, '#ffd84d', 40, 260); haptic('success'); }
        if (r.unlock) msg('🌌 Qobiliyat ' + r.unlock.stage + '-bosqich ochildi!', '#c79bff');
        if (!r.left) waveClear();
      } catch (e) { if (!alive().length) waveClear(); }
    }
    function waveClear() {
      if (waveDone) return; waveDone = true;
      msg('🏆 To\'lqin tozalandi!', '#ffd84d'); snd('win');
      const box = root.querySelector('#w-wave');
      box.innerHTML = `<b>🏆 ${wave}-to'lqin tozalandi!</b><small>⚔️ Jami: ${kills} ta maxluq</small><div class="row"><button class="btn main" id="w-next">🌊 Keyingi to'lqin · 1 ⚡</button><button class="btn" id="w-out">🚪 Chiqish</button></div>`;
      box.classList.remove('hidden');
      box.querySelector('#w-next').onclick = async () => {
        try { const r = await api('world_wave', {}); S = r.world; wave = S.wave; loadMons(S.mons); waveDone = false; box.classList.add('hidden'); waveIntro(); }
        catch (e) {}
      };
      box.querySelector('#w-out').onclick = () => end('left');
    }

    // ---------- o'yinchiga zarba ----------
    function hurt(m, mult) {
      if (over) return;
      if (hero.inv > 0) { if (hero.st === 'dash' && !hero.perfect) { hero.perfect = true; slowmo = 0.6; hero.critNext = true; snd('perfect'); msg('✨ MUKAMMAL!', '#7cf2ff'); haptic('success'); } return; }
      if (fx.dodge && rnd() * 100 < Math.min(40, fx.dodge)) { snd('dodge'); float(hero.x, hero.y - 90, '💨', '#b6f0ff'); return; }
      const r = calcDmg(m, me, mult, 0, false, false);
      hero.hp -= r.dmg; hero.hurt = 0.25; hero.inv = 0.4; snd('hurt'); streak = 0;
      float(hero.x, hero.y - 90, '-' + r.dmg, '#ff5b6b', r.crit); burst(hero.x, hero.y - 30, '#ff3b4e', 9);
      shake = Math.max(shake, r.crit ? 9 : 5); haptic('error');
      if (fx.reflect && !m.dead) { const rf = Math.round(r.dmg * fx.reflect / 100); if (rf > 0) { m.hp -= rf; float(m.x, m.y - m.size * 0.7, '🪞' + rf, '#c9c3ff'); if (m.hp <= 0) kill(m); } }
      if (hero.hp <= 0) {
        if (fx.revive && !hero.revived) { hero.revived = true; hero.hp = Math.round(hero.hpMax * Math.min(100, fx.revive) / 100); hero.inv = 1.5; msg('🔥🕊 Qayta tirildingiz!', '#ffb44d'); burst(hero.x, hero.y - 30, '#ffb44d', 30, 240); }
        else { hero.hp = 0; hero.st = 'dead'; msg('💀 Halok bo\'ldingiz', '#ff5b6b'); snd('lose'); slowmo = 1; setTimeout(() => end('dead'), 1500); over = 'dying'; }
      }
    }

    // ---------- harakatlar ----------
    function moveDir() {
      let x = (keys.R ? 1 : 0) - (keys.L ? 1 : 0) + joy.dx, y = (keys.D ? 1 : 0) - (keys.U ? 1 : 0) + joy.dy;
      const l = Math.hypot(x, y); return l > 0.15 ? { x: x / Math.max(1, l), y: y / Math.max(1, l), l: Math.min(1, l) } : null;
    }
    function attack() {
      if (over || hero.st === 'dead' || hero.st === 'dash') return;
      if (hero.st === 'atk') { if (hero.t > 0.12) hero.queued = true; return; }
      hero.combo = hero.comboT > 0 ? (hero.combo % 3) + 1 : 1;
      snd(hero.combo === 3 ? 'swing3' : 'swing');
      hero.st = 'atk'; hero.t = 0; hero.done = false; hero.queued = false; hero.len = hero.combo === 3 ? 0.42 : 0.3;
      const n = nearest(190);
      if (n) { const a = Math.atan2(n.y - hero.y, n.x - hero.x); hero.dirx = Math.cos(a); hero.diry = Math.sin(a); hero.face = hero.dirx >= 0 ? 1 : -1; }
    }
    function dash() {
      if (over || hero.dashCd > 0 || hero.st === 'dead') return;
      const d = moveDir() || { x: -hero.dirx, y: -hero.diry };
      snd('dodge'); hero.st = 'dash'; hero.t = 0; hero.ddx = d.x; hero.ddy = d.y; hero.inv = 0.38; hero.dashCd = 0.75; hero.perfect = false;
      if (alive().some(m => (m.st === 'windup' && m.t < 0.14 && dist(m, hero) < 160))) { hero.perfect = true; slowmo = 0.6; hero.critNext = true; snd('perfect'); msg('✨ MUKAMMAL!', '#7cf2ff'); haptic('success'); }
    }
    function skill() {
      if (over || hero.st === 'dead' || hero.skillCd > 0) return;
      if (hero.mana < me.skill.mana) { float(hero.x, hero.y - 100, 'Mana yetmaydi', '#6aa8ff'); return; }
      hero.mana -= me.skill.mana; hero.skillCd = 3.2;
      const mult = me.skill.mult * (1 + (fx.skill || 0) / 100);
      msg(SKILL_NAME[el], col); haptic('heavy'); snd({ olov: 'fire', suv: 'ice', shamol: 'zap', soya: 'shadow' }[el]);
      const n = nearest(420);
      if (el === 'olov') {
        const a = n ? Math.atan2(n.y - hero.y, n.x - hero.x) : Math.atan2(hero.diry, hero.dirx);
        proj.push({ x: hero.x, y: hero.y - 40, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, r: 16, life: 1.2, color: '#ff6a2a', mult });
      } else if (el === 'suv') {
        slashes.push({ type: 'nova', x: hero.x, y: hero.y, t: 0, len: 0.45 });
        alive().filter(m => dist(m, hero) < 170).forEach(m => { m.slow = 3; hit(m, mult, 0.3, { color: '#9be0ff', kb: 220 }); });
      } else if (el === 'shamol') {
        alive().filter(m => dist(m, hero) < 340).sort((a, b) => dist(a, hero) - dist(b, hero)).slice(0, 4).forEach((m, i) => setTimeout(() => { if (m.dead) return; bolts.push({ x: m.x, y: m.y, t: 0 }); shake = 8; hit(m, mult, 0.3, { color: '#eaff9a' }); }, i * 120));
      } else {
        const d = n ? { x: (n.x - hero.x) / (dist(n, hero) || 1), y: (n.y - hero.y) / (dist(n, hero) || 1) } : { x: hero.dirx, y: hero.diry };
        const fx0 = hero.x, fy0 = hero.y, L = 240;
        hero.inv = 0.5; for (let i = 0; i < 7; i++) hero.trail.push({ x: fx0 + d.x * L * i / 7, y: fy0 + d.y * L * i / 7, a: 0.8 });
        hero.x += d.x * L; hero.y += d.y * L; collide(hero, 16);
        alive().forEach(m => { const t = clamp(((m.x - fx0) * d.x + (m.y - fy0) * d.y) / L, 0, 1); if (Math.hypot(m.x - (fx0 + d.x * L * t), m.y - (fy0 + d.y * L * t)) < 60) hit(m, mult, 0.3, { color: '#d7b8ff' }); });
        burst(hero.x, hero.y - 30, col, 20);
      }
    }
    function ultimate() {
      if (over || hero.st === 'dead' || ult < 100) return;
      ult = 0; snd('ult'); haptic('heavy'); slowmo = 0.5; shake = 18; hero.inv = 0.8;
      banner('💥 ULTIMATE', { olov: 'Olov bo\'roni', suv: 'Mutlaq nol', shamol: 'Osmon g\'azabi', soya: 'Soyalar yutadi' }[el]);
      slashes.push({ type: 'nova', x: hero.x, y: hero.y, t: 0, len: 0.7, ult: true });
      const mult = me.skill.mult * 2.2 * (1 + (fx.skill || 0) / 100);
      alive().filter(m => dist(m, hero) < 300).forEach((m, i) => setTimeout(() => {
        if (m.dead) return;
        if (el === 'shamol') bolts.push({ x: m.x, y: m.y, t: 0 });
        if (el === 'suv') m.slow = 4;
        if (el === 'olov') m.burn = { t: 4, dps: me.atk * 0.25, acc: 0 };
        hit(m, mult, 0.5, { color: col, kb: 340, ult: false });
      }, 80 + i * 60));
      burst(hero.x, hero.y - 30, col, 60, 380);
    }
    async function potion() {
      if (over || potions <= 0 || hero.potCd > 0 || hero.hp >= hero.hpMax) return;
      hero.potCd = 1.5; potions--; snd('potion');
      const h = Math.round(hero.hpMax * 0.4); hero.hp = Math.min(hero.hpMax, hero.hp + h);
      float(hero.x, hero.y - 100, '🧪 +' + h, '#7cff9b', true); burst(hero.x, hero.y - 30, '#7cff9b', 14);
      try { await api('world_potion', {}, true); } catch (e) {}
    }

    // ---------- kiritish ----------
    const act = { atk: attack, dash, skill, pot: potion, ult: ultimate };
    root.querySelectorAll('.f-act button').forEach(b => {
      const k = b.dataset.k;
      const down = e => { e.preventDefault(); b.classList.add('on'); if (k === 'atk') atkHeld = true; act[k](); };
      const up = e => { e.preventDefault(); b.classList.remove('on'); if (k === 'atk') atkHeld = false; };
      b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up); b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', e => e.preventDefault());
    });
    const joyEl = root.querySelector('#w-joy'), knob = joyEl.querySelector('i');
    stage.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || joy.on) return;
      const r = stage.getBoundingClientRect();
      joy.on = true; joy.id = e.pointerId; joy.x0 = e.clientX; joy.y0 = e.clientY; joy.dx = joy.dy = 0;
      joyEl.style.left = (e.clientX - r.left) + 'px'; joyEl.style.top = (e.clientY - r.top) + 'px'; joyEl.classList.remove('hidden'); knob.style.transform = '';
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', e => {
      if (!joy.on || e.pointerId !== joy.id) return;
      let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const l = Math.hypot(dx, dy), max = 46;
      if (l > max) { dx = dx / l * max; dy = dy / l * max; }
      joy.dx = dx / max; joy.dy = dy / max; knob.style.transform = `translate(${dx}px,${dy}px)`;
    });
    const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.on = false; joy.dx = joy.dy = 0; joyEl.classList.add('hidden'); };
    stage.addEventListener('pointerup', joyEnd); stage.addEventListener('pointercancel', joyEnd);
    const KM = { a: 'L', arrowleft: 'L', d: 'R', arrowright: 'R', w: 'U', arrowup: 'U', s: 'D', arrowdown: 'D' };
    const kd = e => { const k = e.key.toLowerCase(); if (KM[k]) { keys[KM[k]] = true; e.preventDefault(); } else if (k === 'j') { atkHeld = true; attack(); } else if (k === 'k') skill(); else if (k === 'l' || k === ' ') { e.preventDefault(); dash(); } else if (k === 'h') potion(); else if (k === 'u') ultimate(); };
    const ku = e => { const k = e.key.toLowerCase(); if (KM[k]) keys[KM[k]] = false; else if (k === 'j') atkHeld = false; };
    window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);
    root.querySelector('#w-exit').onclick = () => end('left');
    root.querySelector('#w-emo').onclick = () => root.querySelector('#w-emotes').classList.toggle('hidden');
    root.querySelectorAll('#w-emotes button').forEach(b => b.onclick = () => { myEmote = b.textContent; emoteT = 4; root.querySelector('#w-emotes').classList.add('hidden'); sync(true); });

    // ---------- yangilash ----------
    function updHero(dt) {
      hero.dashCd = Math.max(0, hero.dashCd - dt); hero.skillCd = Math.max(0, hero.skillCd - dt); hero.potCd = Math.max(0, hero.potCd - dt);
      hero.inv = Math.max(0, hero.inv - dt); hero.hurt = Math.max(0, hero.hurt - dt); hero.comboT = Math.max(0, hero.comboT - dt);
      hero.mana = Math.min(hero.manaMax, hero.mana + (6 + (fx.manaregen || 0)) * dt);
      hero.regenT += dt; if (fx.regen && hero.regenT >= 1 && hero.hp > 0) { hero.regenT = 0; hero.hp = Math.min(hero.hpMax, hero.hp + Math.max(1, Math.round(hero.hpMax * fx.regen / 300))); }
      hero.trail.forEach(t => t.a -= dt * 2.5); hero.trail = hero.trail.filter(t => t.a > 0);
      emoteT = Math.max(0, emoteT - dt); if (!emoteT) myEmote = null;
      if (hero.st === 'dead') return;
      const spd = 170 + (me.spd || 10) * 1.3;
      const d = moveDir();
      if (hero.st === 'dash') {
        hero.t += dt; hero.x += hero.ddx * 560 * dt; hero.y += hero.ddy * 560 * dt; hero.trail.push({ x: hero.x, y: hero.y, a: 0.5 });
        if (hero.t > 0.2) hero.st = 'idle';
      } else if (hero.st === 'atk') {
        hero.t += dt;
        if (d) { hero.x += d.x * spd * 0.25 * dt; hero.y += d.y * spd * 0.25 * dt; }
        if (!hero.done && hero.t >= (hero.combo === 3 ? 0.17 : 0.1)) {
          hero.done = true;
          const range = hero.combo === 3 ? 105 : 88;
          slashes.push({ type: 'arc', x: hero.x, y: hero.y, a: Math.atan2(hero.diry, hero.dirx), t: 0, len: 0.18, big: hero.combo === 3 });
          alive().forEach(m => {
            const dx = m.x - hero.x, dy = m.y - hero.y, dd = Math.hypot(dx, dy);
            if (dd < range + m.size * 0.25 && (dd < 30 || (dx * hero.dirx + dy * hero.diry) / dd > 0.25)) hit(m, hero.combo === 3 ? 1.6 : 1, 0, { kb: hero.combo === 3 ? 300 : 90 });
          });
        }
        if (hero.t >= hero.len) { hero.st = 'idle'; hero.comboT = 0.55; if (hero.queued || atkHeld) attack(); }
      } else {
        if (d) { hero.x += d.x * spd * d.l * dt; hero.y += d.y * spd * d.l * dt; hero.dirx = d.x; hero.diry = d.y; if (Math.abs(d.x) > 0.1) hero.face = d.x > 0 ? 1 : -1; hero.run += dt * 12 * d.l; hero.st = 'run'; }
        else hero.st = 'idle';
        if (atkHeld) attack();
      }
      collide(hero, 16);
    }
    function updMon(m, dt) {
      m.flash = Math.max(0, m.flash - dt); m.bob += dt;
      if (m.kbx || m.kby) { m.x += m.kbx * dt; m.y += m.kby * dt; m.kbx *= Math.pow(0.003, dt); m.kby *= Math.pow(0.003, dt); if (Math.hypot(m.kbx, m.kby) < 5) m.kbx = m.kby = 0; }
      if (m.burn && !m.dead) { m.burn.t -= dt; m.burn.acc += m.burn.dps * dt; if (m.burn.acc >= 1) { const d = Math.floor(m.burn.acc); m.burn.acc -= d; m.hp -= d; if (rnd() < 0.25) float(m.x, m.y - m.size * 0.7, '🔥' + d, '#ff9a4d'); if (m.hp <= 0) kill(m); } if (m.burn && m.burn.t <= 0) m.burn = null; }
      m.slow = Math.max(0, m.slow - dt);
      if (m.dead) { m.t -= dt; m.alpha = Math.max(0, m.t / 0.7); return; }
      const sm = m.slow > 0 ? 0.5 : 1, dh = dist(m, hero);
      m.t -= dt * sm; m.cd -= dt * sm;
      if (m.st === 'stun') { m.stun -= dt; if (m.stun <= 0) { m.st = 'idle'; m.cd = 0.4; } return; }
      if (hero.st === 'dead' || over) { m.st = 'idle'; return; }
      if (!m.aggro && dh < (m.boss ? 420 : m.elite ? 300 : 250)) { m.aggro = true; float(m.x, m.y - m.size, '❗', '#ff5b6b'); if (m.boss) snd('roar'); }
      if (m.aggro && Math.hypot(m.x - m.hx, m.y - m.hy) > 700) m.aggro = false;
      const range = (m.elite ? 70 : 56) + m.size * 0.15;
      if (m.st === 'windup') {
        if (m.t <= 0) {
          m.st = 'strike'; m.t = 0.15;
          const z = zones.find(z => z.owner === m);
          zones.filter(z => z.owner === m && !z.fan && z.t <= 0.05).forEach(z => { burst(z.x, z.y, '#ff6b4d', 18, 220); shake = Math.max(shake, m.boss ? 14 : 8); snd(m.boss || m.elite ? 'slam' : 'hit'); if (Math.hypot(hero.x - z.x, hero.y - z.y) < z.r) hurt(m, m.boss ? 1.4 : m.elite ? 1.3 : 1.05); zones.splice(zones.indexOf(z), 1); });
        }
        return;
      }
      if (m.st === 'strike') { if (m.t <= 0) { m.st = 'idle'; m.cd = 0.65 + rnd() * 0.7; } return; }
      let tx, ty, sp = (55 + (m.spd || 10) * 1.1) * sm;
      if (m.aggro) {
        tx = hero.x; ty = hero.y;
        if (dh < range + 30 && m.cd <= 0) {
          m.st = 'windup'; m.t = m.boss ? 1.05 : m.elite ? 0.85 : 0.6; m.tw = m.t; snd('warn');
          const r = m.boss ? 150 : m.elite ? 120 : 62;
          zones.push({ x: (m.elite || m.boss) ? hero.x : m.x + (hero.x - m.x) * 0.6, y: (m.elite || m.boss) ? hero.y : m.y + (hero.y - m.y) * 0.6, r, t: m.t, tw: m.t, owner: m });
          if (m.boss && (m.atkN = (m.atkN || 0) + 1) % 3 === 0) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + rnd(); zones.push({ x: hero.x + Math.cos(a) * 170, y: hero.y + Math.sin(a) * 120, r: 90, t: m.t + 0.3, tw: m.t + 0.3, owner: m, fan: true }); }
          return;
        }
        if (dh < range * 0.8) sp = 0;
      } else {
        m.t -= dt; if (m.t <= 0) { m.wx = m.hx + (rnd() - 0.5) * 220; m.wy = m.hy + (rnd() - 0.5) * 220; m.t = 2 + rnd() * 3; }
        tx = m.wx; ty = m.wy; sp *= 0.35;
      }
      const dx = tx - m.x, dy = ty - m.y, l = Math.hypot(dx, dy);
      if (l > 4 && sp) { m.x += dx / l * sp * dt; m.y += dy / l * sp * dt; m.face = dx >= 0 ? 1 : -1; m.st = 'walk'; } else m.st = 'idle';
      for (const o of mons) if (o !== m && !o.dead) { const ddx = m.x - o.x, ddy = m.y - o.y, d = Math.hypot(ddx, ddy); if (d < 46 && d > 0.01) { m.x += ddx / d * 30 * dt; m.y += ddy / d * 30 * dt; } }
      collide(m, 18);
    }
    function updMisc(dt) {
      for (let i = proj.length - 1; i >= 0; i--) {
        const p = proj[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        parts.push({ x: p.x, y: p.y + 40, z: 40, vx: 0, vy: 0, vz: 20, t: 0, life: 0.3, color: p.color, r: 5 });
        const h = alive().find(m => Math.hypot(m.x - p.x, m.y - (p.y + 40)) < m.size * 0.35 + p.r);
        if (h || p.life <= 0) {
          if (h) { burst(p.x, p.y + 40, '#ffb44d', 24, 240); shake = 9; alive().forEach(m => { if (Math.hypot(m.x - p.x, m.y - (p.y + 40)) < 110) { hit(m, p.mult, 0.3, { color: '#ffb44d', kb: 200 }); if (!m.dead) m.burn = { t: 3, dps: me.atk * Math.max(8, fx.burn || 0) / 100, acc: 0 }; } }); }
          proj.splice(i, 1);
        }
      }
      parts.forEach(p => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 400 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.3; } });
      for (let i = parts.length - 1; i >= 0; i--) if (parts[i].t > parts[i].life) parts.splice(i, 1);
      floats.forEach(f => { f.t += dt; f.y += f.vy * dt; f.vy *= 0.94; }); for (let i = floats.length - 1; i >= 0; i--) if (floats[i].t > 1) floats.splice(i, 1);
      slashes.forEach(s => s.t += dt); for (let i = slashes.length - 1; i >= 0; i--) if (slashes[i].t > slashes[i].len) slashes.splice(i, 1);
      bolts.forEach(b => b.t += dt); for (let i = bolts.length - 1; i >= 0; i--) if (bolts[i].t > 0.3) bolts.splice(i, 1);
      zones.forEach(z => z.t -= dt);
      for (let i = zones.length - 1; i >= 0; i--) { const z = zones[i]; if (z.fan && z.t <= 0) { zones.splice(i, 1); if (z.owner.dead) continue; burst(z.x, z.y, '#ff6b4d', 14, 200); shake = Math.max(shake, 8); snd('slam'); if (Math.hypot(hero.x - z.x, hero.y - z.y) < z.r) hurt(z.owner, 1.0); } }
      shake = Math.max(0, shake - dt * 40); comboT -= dt; if (comboT <= 0) combo = 0;
      streakT -= dt;
      for (let i = loots.length - 1; i >= 0; i--) {
        const l = loots[i]; l.t += dt;
        if (l.t < 0.45 && l.kind === 'coin') { l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.vz -= 600 * dt; if (l.z < 0) { l.z = 0; l.vz *= -0.4; } l.vx *= 0.92; l.vy *= 0.92; }
        else if (l.t > (l.kind === 'nft' ? 0.9 : 0.45)) {
          const dx = hero.x - l.x, dy = hero.y - l.y, d = Math.hypot(dx, dy), sp = 420 + l.t * 500;
          if (d < 22) { loots.splice(i, 1); snd(l.kind === 'nft' ? 'gem' : 'coin'); continue; }
          l.x += dx / d * sp * dt; l.y += dy / d * sp * dt; l.z = Math.max(l.z, 18);
        }
      }
      others.forEach(o => { o.x += (o.tx - o.x) * Math.min(1, dt * 5); o.y += (o.ty - o.y) * Math.min(1, dt * 5); if (Math.abs(o.tx - o.x) > 2) o.run = (o.run || 0) + dt * 12; });
    }

    // ---------- chizish ----------
    function drawDeco(d) {
      const x = d.x, y = d.y, s = d.s;
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
      ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(6, 2, 30, 10, 0, 0, Math.PI * 2); ctx.fill();
      switch (d.type) {
        case 'tree': {
          ctx.fillStyle = '#4a2e18'; ctx.fillRect(-6, -40, 12, 42);
          const g = ['#1e4a26', '#2a6a32', '#3f8a40'];
          [[0, -62, 34], [-18, -52, 24], [18, -52, 24], [0, -80, 24]].forEach(([cx, cy, r], i) => { ctx.fillStyle = g[i % 3]; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); });
          ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.arc(-8, -78, 12, 0, Math.PI * 2); ctx.fill(); break;
        }
        case 'pine': {
          ctx.fillStyle = '#3a2412'; ctx.fillRect(-5, -20, 10, 22);
          const snow = S.loc === 'tog';
          [[-34, -20, -70], [-26, -50, -100], [-18, -80, -124]].forEach(([w, y0, y1], i) => { ctx.fillStyle = ['#183a2a', '#1f4a34', '#28583e'][i]; ctx.beginPath(); ctx.moveTo(w, y0); ctx.lineTo(0, y1); ctx.lineTo(-w, y0); ctx.fill(); if (snow) { ctx.fillStyle = '#f4fbff'; ctx.beginPath(); ctx.moveTo(w * 0.4, (y0 + y1 * 2) / 3); ctx.lineTo(0, y1); ctx.lineTo(-w * 0.4, (y0 + y1 * 2) / 3); ctx.fill(); } });
          break;
        }
        case 'rock': {
          const c = S.loc === 'tog' ? ['#8fa3b8', '#b6c8da', '#6a7f96'] : S.loc === 'vulqon' ? ['#2a1a16', '#3a2a24', '#1a0e0a'] : S.loc === 'chol' ? ['#8a4a2a', '#a8603a', '#6a3418'] : ['#5a5f6a', '#7a808c', '#3f444e'];
          ctx.fillStyle = c[0]; ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(-22, -26); ctx.lineTo(4, -38); ctx.lineTo(26, -20); ctx.lineTo(28, 0); ctx.closePath(); ctx.fill();
          ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(-22, -26); ctx.lineTo(4, -38); ctx.lineTo(0, -12); ctx.lineTo(-16, -8); ctx.closePath(); ctx.fill();
          ctx.fillStyle = c[2]; ctx.beginPath(); ctx.moveTo(4, -38); ctx.lineTo(26, -20); ctx.lineTo(28, 0); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill(); break;
        }
        case 'crystal': {
          const c = S.loc === 'tog' ? '#9fe3ff' : '#b66bff';
          ctx.shadowColor = c; ctx.shadowBlur = 18;
          [[-12, 0, -50, 9], [6, 0, -70, 11], [18, 0, -36, 7]].forEach(([x0, y0, y1, w]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x0 - w, y0); ctx.lineTo(x0, y1); ctx.lineTo(x0 + w, y0); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.moveTo(x0 - w * 0.3, y0); ctx.lineTo(x0, y1); ctx.lineTo(x0, y0); ctx.fill(); });
          ctx.shadowBlur = 0; break;
        }
        case 'cactus': ctx.fillStyle = '#3f6a2a'; ctx.fillRect(-7, -62, 14, 62); ctx.fillRect(-24, -40, 10, 22); ctx.fillRect(-24, -24, 20, 8); ctx.fillRect(14, -48, 10, 24); ctx.fillRect(6, -30, 18, 8); break;
        case 'pillar': ctx.fillStyle = S.loc === 'soyalar' ? '#2a1a4a' : '#8a5a3a'; ctx.fillRect(-14, -90, 28, 90); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-14, -90, 8, 90); ctx.fillStyle = S.loc === 'soyalar' ? '#3a2a6a' : '#a8704a'; ctx.fillRect(-20, -98, 40, 12); if (S.loc === 'soyalar') { ctx.fillStyle = '#d64bff'; ctx.shadowColor = '#d64bff'; ctx.shadowBlur = 14; ctx.fillRect(-4, -70, 8, 14); ctx.shadowBlur = 0; } break;
        case 'dead': ctx.strokeStyle = '#1a140e'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4, -60); ctx.lineTo(-26, -86); ctx.moveTo(-3, -44); ctx.lineTo(22, -74); ctx.moveTo(-14, -72); ctx.lineTo(-10, -96); ctx.stroke(); break;
        case 'spike': ctx.fillStyle = S.loc === 'vulqon' ? '#1a0a06' : '#1a1030'; [[-14, 30], [2, 52], [16, 26]].forEach(([x0, h]) => { ctx.beginPath(); ctx.moveTo(x0 - 9, 0); ctx.lineTo(x0, -h); ctx.lineTo(x0 + 9, 0); ctx.fill(); }); break;
        case 'bush': ctx.fillStyle = S.loc === 'botqoq' ? '#2a4a1a' : '#24502a'; [[-12, -12, 14], [8, -14, 16], [0, -22, 13]].forEach(([cx, cy, r]) => { ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }); break;
        case 'mush': ctx.fillStyle = '#e8dcc8'; ctx.fillRect(-3, -12, 6, 12); ctx.fillStyle = '#9de05a'; ctx.shadowColor = '#9de05a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.arc(0, -12, 11, Math.PI, 0); ctx.fill(); ctx.shadowBlur = 0; break;
        case 'bones': ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(16, -10); ctx.moveTo(-6, -16); ctx.lineTo(8, 2); ctx.stroke(); break;
        case 'pond': ctx.fillStyle = '#1f4a3a'; ctx.beginPath(); ctx.ellipse(0, -4, 50, 22, 0, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = 'rgba(160,255,120,.25)'; ctx.beginPath(); ctx.ellipse(-10, -8, 22, 7, 0, 0, Math.PI * 2); ctx.fill(); break;
        case 'lava': { const g = ctx.createRadialGradient(0, -4, 4, 0, -4, 46); g.addColorStop(0, '#ffe27a'); g.addColorStop(0.5, '#ff5a1a'); g.addColorStop(1, 'rgba(120,20,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, -4, 50, 22, 0, 0, Math.PI * 2); ctx.fill(); break; }
      }
      ctx.restore();
    }
    function heroShape(x, y, face, color, state, t, run, opts = {}) {
      ctx.save(); ctx.translate(x, y);
      if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
      if (state === 'dead') { ctx.rotate(-face * 1.3); ctx.globalAlpha *= 0.6; }
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(0, 2, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
      const sw = state === 'run' ? Math.sin(run) : 0, by = -(state === 'idle' ? Math.sin(elapsed * 3) * 1.5 : Math.abs(sw) * 2);
      ctx.strokeStyle = '#1b1530'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-4, by - 26); ctx.lineTo(-4 + sw * 8, by - 2); ctx.moveTo(4, by - 26); ctx.lineTo(4 - sw * 8, by - 2); ctx.stroke();
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-10, by - 62); ctx.lineTo(10, by - 62); ctx.lineTo(16 - face * sw * 3, by - 22); ctx.lineTo(-16 - face * (6 + sw * 3), by - 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.moveTo(-face * 2, by - 62); ctx.lineTo(-face * 10, by - 62); ctx.lineTo(-face * 22, by - 20); ctx.lineTo(-face * 4, by - 22); ctx.fill();
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(-11, by - 40, 22, 3);
      ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(face * 2, by - 72, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = shade(color); ctx.beginPath(); ctx.arc(0, by - 74, 12, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(-face * 14, by - 60); ctx.fill();
      let ang = -1.1;
      if (state === 'atk') { const k = clamp(t / 0.13, 0, 1); ang = -2.0 + k * 2.9; }
      ctx.save(); ctx.translate(face * 10, by - 46); ctx.scale(face, 1); ctx.rotate(ang);
      ctx.strokeStyle = '#e9e6ff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(44, 0); ctx.stroke();
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(42, 0); ctx.stroke();
      ctx.fillStyle = '#ffd84d'; ctx.fillRect(0, -6, 4, 12); ctx.restore();
      ctx.restore();
    }
    function shade(c) { const n = parseInt(c.slice(1), 16); return `rgb(${((n >> 16) * 0.6) | 0},${(((n >> 8) & 255) * 0.6) | 0},${((n & 255) * 0.6) | 0})`; }
    function bar(x, y, w, v, c) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x - w / 2, y, w, 5); ctx.fillStyle = c; ctx.fillRect(x - w / 2, y, w * clamp(v, 0, 1), 5); }
    function drawMon(m) {
      ctx.save(); ctx.globalAlpha = m.alpha;
      ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.beginPath(); ctx.ellipse(m.x, m.y + 2, m.size * 0.34, 9, 0, 0, Math.PI * 2); ctx.fill();
      if (m.elite) { const a = ctx.createRadialGradient(m.x, m.y - 40, 0, m.x, m.y - 40, m.size * 0.8); a.addColorStop(0, 'rgba(255,184,40,.35)'); a.addColorStop(1, 'rgba(255,184,40,0)'); ctx.fillStyle = a; ctx.beginPath(); ctx.arc(m.x, m.y - 40, m.size * 0.8, 0, Math.PI * 2); ctx.fill(); }
      if (m.slow > 0) { ctx.fillStyle = 'rgba(80,180,255,.25)'; ctx.beginPath(); ctx.ellipse(m.x, m.y, m.size * 0.4, 14, 0, 0, Math.PI * 2); ctx.fill(); }
      let sx = 1, sy = 1, oy = 0;
      if (m.st === 'walk') oy = -Math.abs(Math.sin(m.bob * 9)) * 4;
      if (m.st === 'windup') { const k = 1 - m.t / m.tw; sx = 1 - k * 0.1; sy = 1 + k * 0.1; }
      if (m.st === 'strike') { sx = 1.15; sy = 0.9; }
      if (m.st === 'dying') sy = m.alpha;
      ctx.translate(m.x, m.y + oy); ctx.scale(sx * (m.face > 0 ? -1 : 1), sy);
      if (m.flash > 0 && canFilter) ctx.filter = 'brightness(3) saturate(0)';
      const S2 = m.size * 1.5;
      if (m.pic && m.pic.ok) ctx.drawImage(m.pic, -S2 / 2, -S2 * 0.93, S2, S2);
      else { ctx.font = `${m.size * 0.8}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('👾', 0, -m.size * 0.3); }
      ctx.filter = 'none'; ctx.restore();
      if (m.dead) return;
      const top = m.y - m.size * 1.35;
      bar(m.x, top, m.size * 0.7, m.hp / m.hp_max, m.elite ? '#ffb423' : '#ff4d6d');
      ctx.font = '600 11px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = m.elite ? '#ffd56b' : '#d8d2f0';
      ctx.fillText((m.elite ? '⭐ ' : '') + m.name + ' · ' + m.lvl, m.x, top - 5);
      if (m.st === 'windup') { ctx.font = 'bold 24px sans-serif'; ctx.fillStyle = (1 - m.t / m.tw) > 0.7 ? '#ffd84d' : '#ff4d5e'; ctx.fillText('!', m.x, top - 20); }
      if (m.st === 'stun') { ctx.font = '18px sans-serif'; ctx.fillText('💫', m.x + Math.sin(elapsed * 8) * 10, top - 18); }
    }
    function drawOther(o) {
      const c = ECOL[o.element] || '#9d6bff';
      heroShape(o.x, o.y, o.dir >= 0 ? 1 : -1, c, Math.abs(o.tx - o.x) + Math.abs(o.ty - o.y) > 3 ? 'run' : 'idle', 0, o.run || 0, { alpha: 0.9 });
      ctx.font = '700 12px Inter,sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,.8)';
      const label = o.name + ' · ' + o.level; ctx.strokeText(label, o.x, o.y - 104); ctx.fillStyle = '#9fd0ff'; ctx.fillText(label, o.x, o.y - 104);
      bar(o.x, o.y - 98, 46, o.hp / (o.hp_max || 1), '#3fdc7a');
      if (o.emote) { ctx.font = '26px sans-serif'; ctx.fillText(o.emote, o.x, o.y - 120); }
    }
    function drawFrame() {
      const camX = clamp(hero.x, W / Z / 2, WW - W / Z / 2), camY = clamp(hero.y - 30, H / Z / 2, WH - H / Z / 2);
      const sx = shake ? (rnd() - 0.5) * shake : 0, sy = shake ? (rnd() - 0.5) * shake : 0;
      ctx.setTransform(dpr * Z, 0, 0, dpr * Z, dpr * (W / 2 - camX * Z + sx), dpr * (H / 2 - camY * Z + sy));
      ctx.fillStyle = '#05030a'; ctx.fillRect(-200, -200, WW + 400, WH + 400);
      ctx.drawImage(ground, 0, 0, WW, WH);
      ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 30; ctx.strokeRect(0, 0, WW, WH);
      // yer ustidagi ogohlantirish doiralari
      zones.forEach(z => {
        const k = 1 - z.t / z.tw;
        ctx.fillStyle = `rgba(255,50,60,${0.12 + k * 0.22})`; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(255,90,100,.9)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * k, z.r * 0.6 * k, 0, 0, Math.PI * 2); ctx.stroke();
      });
      slashes.filter(s => s.type === 'nova').forEach(s => { const k = s.t / s.len, R0 = s.ult ? 320 : 170; ctx.strokeStyle = s.ult ? col : `rgba(170,230,255,${1 - k})`; ctx.globalAlpha = 1 - k; ctx.lineWidth = (s.ult ? 22 : 10) * (1 - k) + 2; ctx.beginPath(); ctx.ellipse(s.x, s.y, R0 * k, R0 * 0.6 * k, 0, 0, Math.PI * 2); ctx.stroke(); if (s.ult) { ctx.fillStyle = col; ctx.globalAlpha = (1 - k) * 0.25; ctx.beginPath(); ctx.ellipse(s.x, s.y, R0 * k, R0 * 0.6 * k, 0, 0, Math.PI * 2); ctx.fill(); } ctx.globalAlpha = 1; });
      // chuqurlik bo'yicha saralash
      const list = [];
      const viewL = camX - W / Z / 2 - 150, viewR = camX + W / Z / 2 + 150, viewT = camY - H / Z / 2 - 150, viewB = camY + H / Z / 2 + 200;
      const vis = o => o.x > viewL && o.x < viewR && o.y > viewT && o.y < viewB;
      deco.forEach(d => vis(d) && list.push({ y: d.y, f: () => drawDeco(d) }));
      mons.forEach(m => m.alpha > 0 && vis(m) && list.push({ y: m.y, f: () => drawMon(m) }));
      others.forEach(o => vis(o) && list.push({ y: o.y, f: () => drawOther(o) }));
      list.push({ y: hero.y, f: () => {
        hero.trail.forEach(t => { ctx.globalAlpha = t.a * 0.5; ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(t.x, t.y - 40, 13, 30, 0, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
        ctx.fillStyle = col; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.ellipse(hero.x, hero.y + 2, 26, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        heroShape(hero.x, hero.y, hero.face, col, hero.st, hero.t, hero.run, { alpha: hero.inv > 0 && hero.st !== 'dash' && Math.floor(elapsed * 20) % 2 ? 0.45 : 1 });
        if (myEmote) { ctx.font = '28px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(myEmote, hero.x, hero.y - 112); }
        if (hero.critNext) { ctx.font = '700 12px Inter,sans-serif'; ctx.fillStyle = '#7cf2ff'; ctx.textAlign = 'center'; ctx.fillText('✦ KRIT', hero.x, hero.y - 96); }
      } });
      list.sort((a, b) => a.y - b.y).forEach(o => o.f());
      // zarba yoylari
      slashes.filter(s => s.type === 'arc').forEach(s => {
        const k = s.t / s.len; ctx.save(); ctx.translate(s.x, s.y - 40); ctx.scale(1, 0.7); ctx.rotate(s.a);
        ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = (s.big ? 12 : 7) * (1 - k);
        ctx.beginPath(); ctx.arc(0, 0, s.big ? 92 : 74, -1 + k * 0.4, 1 + k * 0.4); ctx.stroke();
        ctx.strokeStyle = col; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, s.big ? 100 : 80, -0.9, 0.9); ctx.stroke(); ctx.restore();
      });
      proj.forEach(p => { const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2); g.addColorStop(0, '#fff'); g.addColorStop(0.35, p.color); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 2, 0, Math.PI * 2); ctx.fill(); });
      bolts.forEach(b => { ctx.strokeStyle = `rgba(235,255,160,${1 - b.t / 0.3})`; ctx.lineWidth = 5; ctx.beginPath(); let x = b.x, y = b.y - 400; ctx.moveTo(x, y); while (y < b.y - 20) { y += 30; x = b.x + (rnd() - 0.5) * 30; ctx.lineTo(x, y); } ctx.stroke(); });
      parts.forEach(p => { ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y - p.z, p.r, 0, Math.PI * 2); ctx.fill(); }); ctx.globalAlpha = 1;
      loots.forEach(l => {
        if (l.kind === 'coin') {
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(l.x, l.y + 2, 6, 2.5, 0, 0, Math.PI * 2); ctx.fill();
          const w = Math.abs(Math.cos(elapsed * 9 + l.x)) * 6 + 1.5;
          ctx.fillStyle = '#ffcf3a'; ctx.beginPath(); ctx.ellipse(l.x, l.y - l.z - 6, w, 7, 0, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#fff3b0'; ctx.fillRect(l.x - 1, l.y - l.z - 11, 2, 3);
        } else {
          const g = ctx.createLinearGradient(0, l.y - 140, 0, l.y); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, l.color);
          ctx.globalAlpha = 0.55 + Math.sin(elapsed * 8) * 0.2; ctx.fillStyle = g; ctx.fillRect(l.x - 9, l.y - 140, 18, 140); ctx.globalAlpha = 1;
          ctx.fillStyle = l.color; ctx.shadowColor = l.color; ctx.shadowBlur = 16; ctx.beginPath(); ctx.moveTo(l.x, l.y - 30 - l.z); ctx.lineTo(l.x + 12, l.y - 16 - l.z); ctx.lineTo(l.x, l.y - 2 - l.z); ctx.lineTo(l.x - 12, l.y - 16 - l.z); ctx.fill(); ctx.shadowBlur = 0;
        }
      });
      floats.forEach(f => { ctx.globalAlpha = 1 - Math.max(0, f.t - 0.6) * 2.5; ctx.font = `800 ${f.big ? 22 : 15}px Inter,sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.strokeText(f.text, f.x, f.y); ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y); }); ctx.globalAlpha = 1;
      // atmosfera
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = biome.tint; ctx.fillRect(0, 0, W, H);
      if (night) { ctx.fillStyle = 'rgba(20,10,60,.25)'; ctx.fillRect(0, 0, W, H); }
      atmos();
      const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)');
      ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
      if (hero.hp / hero.hpMax < 0.3 && hero.hp > 0) { ctx.fillStyle = `rgba(255,0,40,${0.12 + Math.sin(elapsed * 6) * 0.06})`; ctx.fillRect(0, 0, W, H); }
      if (slowmo > 0) { ctx.fillStyle = 'rgba(100,220,255,.08)'; ctx.fillRect(0, 0, W, H); }
    }
    const atm = Array.from({ length: 50 }, () => ({ x: rnd(), y: rnd(), s: 0.5 + rnd(), p: rnd() * 6 }));
    function atmos() {
      atm.forEach(a => {
        if (biome.fx === 'snow') { a.y += 0.0015 * a.s; a.x += Math.sin(elapsed + a.p) * 0.0006; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillRect(a.x * W, a.y * H, 2 * a.s, 2 * a.s); }
        else if (biome.fx === 'ember') { a.y -= 0.0012 * a.s; ctx.fillStyle = `rgba(255,${120 + (a.p * 20 | 0)},40,.8)`; ctx.fillRect(a.x * W, a.y * H, 2, 2); }
        else if (biome.fx === 'firefly') { const g = 0.4 + Math.sin(elapsed * 2 + a.p) * 0.4; ctx.fillStyle = `rgba(210,255,110,${g})`; ctx.beginPath(); ctx.arc(a.x * W + Math.sin(elapsed * 0.7 + a.p) * 10, a.y * H, 1.8, 0, Math.PI * 2); ctx.fill(); }
        else if (biome.fx === 'void') { a.y -= 0.0006; ctx.fillStyle = `rgba(200,140,255,${0.3 + Math.sin(elapsed + a.p) * 0.3})`; ctx.fillRect(a.x * W, a.y * H, 2, 2); }
        else { a.x += 0.001 * a.s; ctx.fillStyle = 'rgba(255,210,160,.35)'; ctx.fillRect(a.x * W, a.y * H, 2, 1); }
        if (a.y > 1) a.y = 0; if (a.y < 0) a.y = 1; if (a.x > 1) a.x = 0;
      });
    }
    function minimap() {
      const s = 96 / WW;
      mctx.clearRect(0, 0, 96, 96);
      mctx.fillStyle = 'rgba(10,8,20,.75)'; mctx.fillRect(0, 0, 96, 96);
      mctx.fillStyle = 'rgba(255,255,255,.12)'; solids.forEach(d => mctx.fillRect(d.x * s, d.y * s, 1.5, 1.5));
      alive().forEach(m => { mctx.fillStyle = m.boss ? '#ff2bd6' : m.elite ? '#ffb423' : '#ff4d6d'; const z = m.boss ? 6 : 3; mctx.fillRect(m.x * s - z / 2, m.y * s - z / 2, z, z); });
      others.forEach(o => { mctx.fillStyle = '#5fb4ff'; mctx.fillRect(o.x * s - 2, o.y * s - 2, 4, 4); });
      mctx.fillStyle = '#fff'; mctx.beginPath(); mctx.arc(hero.x * s, hero.y * s, 3, 0, Math.PI * 2); mctx.fill();
      mctx.strokeStyle = 'rgba(255,255,255,.35)'; mctx.strokeRect(0.5, 0.5, 95, 95);
    }
    const $ = s => root.querySelector(s);
    const hud = { hp: $('#w-hp'), hpt: $('#w-hpt'), mp: $('#w-mp'), mpt: $('#w-mpt'), info: $('#w-info'), pot: $('#w-pot'), cdd: $('#wcd-dash'), cds: $('#wcd-skill'), sk: $('[data-k="skill"]'), ult: $('#w-ult'), ultf: $('#w-ultf'), bhp: $('#w-bhp') };
    function drawHud() {
      hud.hp.style.width = clamp(hero.hp / hero.hpMax * 100, 0, 100) + '%'; hud.hpt.textContent = Math.max(0, Math.ceil(hero.hp)) + ' / ' + hero.hpMax;
      hud.mp.style.width = clamp(hero.mana / hero.manaMax * 100, 0, 100) + '%'; hud.mpt.textContent = Math.floor(hero.mana) + ' / ' + hero.manaMax;
      hud.info.textContent = `🌊 ${wave} · 👹 ${alive().length} · ⚔️ ${kills} · 🟢 ${online}${combo >= 3 ? ' · ' + combo + ' COMBO' : ''}`;
      hud.pot.textContent = potions;
      hud.cdd.style.height = (hero.dashCd / 0.75 * 100) + '%'; hud.cds.style.height = (hero.skillCd / 3.2 * 100) + '%';
      hud.sk.classList.toggle('dim', hero.mana < me.skill.mana);
      hud.ultf.style.height = ult + '%'; hud.ult.classList.toggle('ready', ult >= 100);
      const bb = mons.find(m => m.boss && !m.dead); if (bb) hud.bhp.style.width = clamp(bb.hp / bb.hp_max * 100, 0, 100) + '%';
    }

    // ---------- tarmoq: boshqa o'yinchilar ----------
    let syncT = 0, syncing = false;
    async function sync(force) {
      if (syncing || over) return; syncing = true;
      try {
        const r = await api('world_sync', { x: Math.round(hero.x), y: Math.round(hero.y), dir: hero.face, hp: Math.round(hero.hp), emote: force ? myEmote : undefined }, true);
        online = Math.max(1, r.online || 1);
        if (r.ended) { end('left', true); return; }
        const seen = new Set();
        (r.players || []).forEach(p => {
          seen.add(p.id);
          const o = others.get(p.id);
          if (o) Object.assign(o, { tx: p.x, ty: p.y, dir: p.dir, hp: p.hp, hp_max: p.hp_max, emote: p.emote, level: p.level });
          else { others.set(p.id, { ...p, tx: p.x, ty: p.y }); float(p.x, p.y - 120, '👋 ' + p.name, '#9fd0ff'); }
        });
        for (const id of [...others.keys()]) if (!seen.has(id)) others.delete(id);
      } catch (e) {}
      syncing = false;
    }

    // ---------- tsikl ----------
    let last = performance.now(), raf = 0, paused = false;
    function frame(now) {
      raf = requestAnimationFrame(frame);
      let dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (paused) return;
      if (window.__gamePaused) { drawFrame(); minimap(); drawHud(); return; }
      if (hitstop > 0) { hitstop -= dt; dt = 0; }
      if (slowmo > 0) { slowmo -= dt; dt *= 0.35; }
      elapsed += dt;
      if (over !== true) { updHero(dt); mons.forEach(m => updMon(m, dt)); updMisc(dt); }
      syncT += dt; if (syncT > 1.5) { syncT = 0; sync(false); }
      drawFrame(); minimap(); drawHud();
    }
    raf = requestAnimationFrame(frame);
    sync(false);
    const vis = () => { paused = document.hidden; last = performance.now(); };
    document.addEventListener('visibilitychange', vis);

    function cleanup() {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      document.removeEventListener('visibilitychange', vis);
    }
    async function end(result, silent) {
      if (over === true) return; over = true; cleanup();
      let r = { result };
      if (!silent) { try { r = await api('world_leave', { result, hp: Math.round(hero.hp) }, true); } catch (e) {} }
      opt.onEnd({ ...r, kills, wave });
    }
    window.World._dbg = { hero, get mons() { return mons; } }; // sinov uchun
    return { stop: () => end('left') };
  }

  window.World = { start };
})();
