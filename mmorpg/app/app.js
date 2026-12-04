/* 🌑 Soyalar Dunyosi — Telegram WebApp */
const tg = window.Telegram && window.Telegram.WebApp;
if (tg) { tg.ready(); tg.expand(); try { tg.setHeaderColor('#0b0a12'); tg.setBackgroundColor('#0b0a12'); } catch (e) {} }
// 🛑 Pastga surganda WebApp yopilib ketmasin (Telegram Bot API 7.7+)
function lockSwipes() { try { tg && tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) {} }
lockSwipes();
/** O'yin (jang / ochiq dunyo) vaqtida: yopishdan oldin tasdiq + sahifa umuman siljimaydi */
function playMode(on) {
  document.body.classList.toggle('playing', on);
  lockSwipes();
  try { on ? tg.enableClosingConfirmation() : tg.disableClosingConfirmation(); } catch (e) {}
  if (on) window.scrollTo(0, 0);
}
// Eski Telegram versiyalari uchun: o'yin maydonida sahifa "tortilmasin"
document.addEventListener('touchmove', e => {
  if (document.body.classList.contains('playing') && !e.target.closest('.blog,.m-box,.w-emotes')) e.preventDefault();
}, { passive: false });

const S = { me: null, view: 'home', invTab: 'all', mkTab: '', mkSort: 'new', topTab: 'level', battle: null, poll: null };
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('ru-RU').replace(/,/g, ' ');
const RN = ['Oddiy', 'Noyob', 'Epik', 'Afsonaviy', 'Mifik', 'Taqiqlangan'];
const SLOTS = { weapon: ['⚔️', 'Qurol'], armor: ['🛡', 'Zirh'], helmet: ['⛑', "Dubulg'a"], boots: ['👢', 'Etik'], amulet: ['📿', 'Tumor'], ring: ['💍', 'Uzuk'] };
const STAT = { atk: '⚔️', def: '🛡', hp: '❤️', spd: '⚡', luck: '🍀', mana: '🔮' };
const EL = { olov: '🔥 Olov', suv: '🌊 Suv', shamol: '🌪 Shamol', soya: '🌑 Soya', any: '✴️ Neytral' };
const haptic = t => { try { t === 'err' ? tg.HapticFeedback.notificationOccurred('error') : t === 'ok' ? tg.HapticFeedback.notificationOccurred('success') : tg.HapticFeedback.impactOccurred(t || 'light'); } catch (e) {} };

function toast(msg, err) {
  const d = document.createElement('div');
  d.className = err ? 'err' : '';
  d.textContent = msg;
  $('#toast').appendChild(d);
  setTimeout(() => d.remove(), 2600);
  haptic(err ? 'err' : 'light');
  if (err) snd('error');
}
const snd = n => { try { window.Sfx && Sfx.play(n); } catch (e) {} };
// 🔊 Tugmalar ovozi (o'yin boshqaruvidan tashqari)
document.addEventListener('pointerdown', e => { const b = e.target.closest('button,.pack,.card,[data-go]'); if (b && !b.closest('.f-ctl,.w-stage,.fight')) snd('click'); }, { passive: true });
function soundSettings() {
  const st = (window.Sfx && Sfx.state) || { sfx: true, music: true };
  modal(`<h2>⚙️ Sozlamalar</h2>
    <label class="tgl"><span>🎵 Musiqa</span><input type="checkbox" id="snd-m" ${st.music ? 'checked' : ''}><i></i></label>
    <label class="tgl"><span>💥 Effektlar</span><input type="checkbox" id="snd-s" ${st.sfx ? 'checked' : ''}><i></i></label>
    <label class="tgl"><span>🎮 3D grafika (Ov)</span><input type="checkbox" id="g-3d" ${(() => { try { return localStorage.getItem('sd_3d') !== '0'; } catch (e) { return true; } })() ? 'checked' : ''}><i></i></label>
    <p class="muted">Har bir joyning o'z musiqasi bor. Jang paytida musiqa tezlashadi.</p>`);
  $('#snd-m').onchange = e => { Sfx.set('music', e.target.checked); if (e.target.checked) Sfx.music(S.fight ? 'battle' : 'menu'); };
  $('#snd-s').onchange = e => { Sfx.set('sfx', e.target.checked); snd('coin'); };
  $('#g-3d').onchange = e => { try { localStorage.setItem('sd_3d', e.target.checked ? '1' : '0'); } catch (x) {} toast(e.target.checked ? '🎮 3D yoqildi' : '2D rejim'); };
}

async function api(a, d = {}, quiet) {
  let j;
  try {
    const r = await fetch('../api.php', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ initData: tg ? tg.initData : '', a, d }) });
    j = await r.json();
  } catch (e) { toast('Tarmoq xatosi', true); throw e; }
  // 🔄 Server yangilangan bo'lsa — WebApp o'zi yangilanadi
  if (j.v && window.APP_VERSION && j.v !== window.APP_VERSION) {
    const key = 'reloaded_' + j.v;
    if (!sessionStorageGet(key)) { sessionStorageSet(key, 1); location.replace('./?v=' + encodeURIComponent(j.v) + '&t=' + Date.now()); }
  }
  if (j.me) setMe(j.me);
  if (!j.ok) { if (!quiet) toast(j.error || 'Xato', true); throw new Error(j.error); }
  return j.data;
}
function sessionStorageGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
function sessionStorageSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

function setMe(me) {
  S.me = me;
  if (!me.awakened) return;
  $('#top').classList.remove('hidden');
  if (!S.fight) $('#nav').classList.remove('hidden');
  $('#t-ava').src = me.avatar;
  $('#t-name').textContent = me.name;
  $('#t-lvl').textContent = `Lv ${me.level} · ⚔️${fmt(me.stats.power)}`;
  $('#t-energy').textContent = `⚡ ${me.energy}/${me.energy_max}`;
  $('#t-gold').textContent = `🪙 ${fmt(me.gold)}`;
  $('#t-gems').innerHTML = `💎 ${fmt(me.gems)} <i>+</i>`;
  const ub = document.querySelector('#nav [data-go="home"]'); if (ub) ub.classList.toggle('dot', (me.quests_ready || 0) > 0 || !!me.daily_ready);
  if (S.lastLevel && me.level > S.lastLevel && !S.fight) levelUpFx(me.level);
  S.lastLevel = me.level;
}
// 🎓 Birinchi marta ko'rsatmalar (o'yin pauzada turadi)
function tutorial(key, steps, onDone) {
  let seen = false; try { seen = !!localStorage.getItem('sd_tut_' + key); } catch (e) {}
  if (seen) { onDone && onDone(); return; }
  window.__gamePaused = true;
  let i = 0;
  const ov = document.createElement('div'); ov.className = 'tut'; document.body.appendChild(ov);
  const show = () => {
    const st = steps[i], el = st.sel ? document.querySelector(st.sel) : null;
    let ring = '';
    if (el) { const r = el.getBoundingClientRect(); if (r.width) { ring = `<div class="tut-ring" style="left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px"></div>`; if (r.top > innerHeight - 80 || r.bottom < 0) el.scrollIntoView({ block: 'center' }); } }
    const low = el && el.getBoundingClientRect().top > innerHeight * 0.5;
    ov.innerHTML = `${ring}<div class="tut-box ${low ? 'top' : ''}"><small>${i + 1} / ${steps.length}</small><p>${st.t}</p><div class="row between"><button class="btn" id="tut-skip">O'tkazib yuborish</button><button class="btn main" id="tut-next">${i < steps.length - 1 ? 'Keyingi →' : 'Tushundim! ✅'}</button></div></div>`;
    ov.querySelector('#tut-next').onclick = () => { snd('click'); if (++i < steps.length) show(); else done(); };
    ov.querySelector('#tut-skip').onclick = done;
  };
  const done = () => { try { localStorage.setItem('sd_tut_' + key, 1); } catch (e) {} ov.remove(); window.__gamePaused = false; onDone && onDone(); };
  setTimeout(show, 350);
}

function levelUpFx(lv) {
  const nm = MODES.find(m => m.lv === lv);
  if (nm) setTimeout(() => { snd('legend'); modal(`<div style="text-align:center"><div style="font-size:54px">🔓</div><h2>Yangi rejim ochildi!</h2><h3>${nm.icon} ${nm.name}</h3><p class="muted">${nm.desc}</p><button class="btn main block" onclick="closeModal();playMode2('${nm.id}')">Hozir sinab ko'rish</button></div>`); }, 2200);
  snd('levelup'); haptic('ok');
  const d = document.createElement('div'); d.className = 'lvlup'; d.innerHTML = `<b>⭐ YANGI DARAJA</b><span>${lv}</span><small>+5 💎 · jon to'ldi</small>`;
  document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
}

/* ---------------- router ---------------- */
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]');
  if (g) { go(g.dataset.go); }
});
function go(v) {
  if (S.fight) return; // jang paytida menyuga o'tib bo'lmaydi
  S.view = v;
  clearInterval(S.poll);
  try { window.Sfx && Sfx.music('menu'); } catch (e) {}
  document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === v));
  window.scrollTo(0, 0);
  ({ home: vHome, hunt: vHunt, arena: vHunt, top: vTop, guide: vGuide, inv: vInv, craft: () => window.vCraft(), shop: vShop, market: vMarket, donate: vDonate, admin: () => window.Admin.render(view) }[v] || vHome)();
}

/* ---------------- modal ---------------- */
function modal(html) { $('#m-body').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); $('#m-body').innerHTML = ''; }
$('#modal .m-back').onclick = closeModal;
$('#modal .m-x').onclick = closeModal;

/* ---------------- components ---------------- */
function statLine(st) { return Object.entries(st || {}).map(([k, v]) => `${STAT[k] || k} ${fmt(v)}`).join(' · '); }

function card(n, opt = {}) {
  const price = n.listing ? `<div class="pr">${n.listing.currency === 'gold' ? '🪙' : '💎'} ${fmt(n.listing.price)}${n.listing.mine ? ' <small>(siz)</small>' : ''}</div>` : '';
  return `<div class="card r${n.rarity} ${opt.big ? 'big' : ''} ${opt.cls || ''}" data-nft="${n.id}" ${n.listing ? `data-listing="${n.listing.id}"` : ''}>
    <div class="in">
      <div class="img" style="background-image:url('${n.img}')">
        <span class="rb">${esc(n.rarity_name)}</span>
        ${n.plus ? `<span class="pl">+${n.plus}</span>` : ''}
        ${n.equipped ? '<span class="eq">✔ Kiyilgan</span>' : n.locked ? '<span class="eq">🏪 Bozorda</span>' : ''}
      </div>
      <div class="bd">
        <div class="nm">${n.slot_emoji} ${esc(n.name)}</div>
        <div class="st">${statLine(n.stats)}</div>
        <div class="tk"><span>${esc(n.token)}</span><span>#${n.serial}${n.cap ? '/' + n.cap : ''}</span></div>
        ${price}
      </div>
    </div>
  </div>`;
}

function abilityCard(a) {
  return `<div class="abil" style="--c:${a.color}"><div class="in">
    <div class="hero" style="background-image:url('${a.img}')"><div class="ttl"><small>${EL[a.element] || ''} · ${esc(a.rarity_name)}</small><h2>${esc(a.name)}</h2></div></div>
    <div class="bd">
      <div class="row between"><span>✨ <b>${esc(a.skill.name)}</b> <small>×${a.skill.mult} · ${a.skill.mana} mana</small></span><span class="pill">${a.stage}/4</span></div>
      ${a.stages.map(s => s.open
        ? `<div class="stage open"><h4><span>🔓 ${s.n}. ${esc(s.title)}</span></h4><ul>${s.fx.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>`
        : `<div class="stage lock"><h4><span>🔒 ${s.n}. ???</span><small>Lv ${s.lvl}+</small></h4><div class="hint">«${esc(s.hint)}»</div><div class="lbl"><span>Sir ochilishi</span><span>${s.progress}%</span></div><div class="bar prog"><i style="width:${s.progress}%"></i></div></div>`).join('')}
    </div></div></div>`;
}

function bar(cls, cur, max, label) {
  const p = Math.max(0, Math.min(100, max ? cur / max * 100 : 0));
  return `<div class="lbl"><span>${label}</span><span>${fmt(cur)} / ${fmt(max)}</span></div><div class="bar ${cls}"><i style="width:${p}%"></i></div>`;
}

function unlockHtml(u) { return u ? `<div class="unlock">🌌 <b>Belgi yonib ketdi!</b> Qobiliyatning ${u.stage}-bosqichi ochildi:<br>${u.fx.map(esc).join('<br>')}</div>` : ''; }

/* ================= 🔮 UYG'ONISH MAROSIMI ================= */
async function awakening(questions) {
  try { window.Sfx && Sfx.music('menu'); } catch (e) {}
  $('#top').classList.add('hidden'); $('#nav').classList.add('hidden');
  const ans = {};
  const BTN = ['fire', 'ice', 'storm', 'shadow'];
  const title = (silver, gold) => `<h1 class="atl"><img class="wing" src="../assets/ui/wing.webp" alt=""><span><span class="sil">${esc(silver)}</span>${gold ? `<br><span class="gold">${esc(gold)}</span>` : ''}</span><img class="wing r" src="../assets/ui/wing.webp" alt=""></h1>`;
  const step = (html, cls = '') => { view.innerHTML = `<div class="awk2 ${cls}"><div class="portal"></div>${html}</div>`; window.scrollTo(0, 0); };
  step(`${title("Sen qorong'u o'rmonda uyg'onding...", "Qo'lingda noma'lum belgi porlayapti.")}
    <p class="ask">Ismingni ayt, sayyoh.</p>
    <label class="fin"><input id="nm" maxlength="16" placeholder="Ismingiz" autocomplete="off" value="${esc((tg && tg.initDataUnsafe.user && tg.initDataUnsafe.user.first_name) || '')}"></label>
    <button class="fbtn main" id="nx"><span>Davom etish →</span></button>`);
  await new Promise(res => $('#nx').onclick = () => { const v = $('#nm').value.trim(); if (v.length < 3) return toast('Ism juda qisqa (kamida 3 harf)', true); haptic('medium'); ans.name = v; res(); });
  for (const q of questions) {
    const words = q.q.split(' ');
    step(`${title(words[0], words.slice(1).join(' '))}<div class="opts2">${q.opts.map((o, i) => `<button class="fbtn ${BTN[i % 4]}" data-v="${o.v}">${esc(o.t)}</button>`).join('')}</div>`);
    await new Promise(res => view.querySelectorAll('.opts2 button').forEach(b => b.onclick = () => { haptic('medium'); b.classList.add('picked'); ans[q.key] = b.dataset.v; setTimeout(res, 260); }));
  }
  step(`${title('Belgi yonmoqda...', 'Qadimiy kuch seni tanlamoqda')}`, 'ritual2');
  let r;
  try {
    [r] = await Promise.all([api('awaken', ans), new Promise(x => setTimeout(x, 2800))]);
  } catch (e) { return setTimeout(() => awakening(questions), 1500); }
  haptic('ok');
  const a = r.ability;
  step(`${title('Belgi yonib ketdi!', 'Senga ' + a.rarity_name + ' kuch berildi')}
    <div class="reveal" style="text-align:left">${abilityCard(a)}</div>
    <h3 class="gold" style="margin-top:18px">🎁 Boshlang'ich NFT'lar</h3><div class="cards" style="text-align:left">${r.items.map(n => card(n)).join('')}</div>
    <p class="ask">+800 🪙 · +30 💎 · +5 🧪</p>
    <button class="fbtn main" id="go"><span>Sarguzashtni boshlash ⚔️</span></button>`, 'done2');
  $('#go').onclick = () => { setMe(S.me); go('home'); };
}

/* ================= 🏠 UY ================= */
// ---------- 🎮 Rejimlar ----------
const MODES = [
  { id: 'hunt', icon: '⚔️', name: 'Ov', lv: 1, cost: '1 ⚡', diff: 1, loc: 'orman', desc: "Tezkor jang: 1–3 maxluq. O'rganish uchun eng yaxshi boshlanish." },
  { id: 'world', icon: '🗺', name: 'Sarguzasht', lv: 2, cost: '2 ⚡', diff: 2, loc: 'tog', desc: "Ochiq dunyo: erkin yuring, to'lqinlar, bosslar va boshqa o'yinchilar." },
  { id: 'arena', icon: '🤺', name: 'Arena', lv: 3, cost: '2 ⚡', diff: 2, loc: 'chol', desc: "Boshqa o'yinchiga qarshi avtomatik duel. Reytingingizni oshiring." },
  { id: 'boss', icon: '👑', name: 'Boss', lv: 4, cost: '5 ⚡', diff: 3, loc: 'vulqon', desc: "Kuchli boss: boss qoldiqlari, 🔱 Boss muhri, chizma varaqlari. Kam holda tayyor NFT ham tushadi." },
  { id: 'moba', icon: '🏰', name: 'Soyalar Jangi 5v5', lv: 5, cost: '3 ⚡', diff: 4, loc: 'soyalar', desc: "Jamoaviy jang: 3 yo'lak, minoralar, o'rmon. Dushman kristalini yo'q qiling!" },
];
const played = () => { try { return JSON.parse(localStorage.getItem('sd_played') || '{}'); } catch (e) { return {}; } };
const markPlayed = id => { try { const p = played(); p[id] = 1; localStorage.setItem('sd_played', JSON.stringify(p)); } catch (e) {} };
function recommendedMode() {
  const lv = S.me ? S.me.level : 1, pl = played();
  const open = MODES.filter(m => lv >= m.lv);
  return (open.find(m => !pl[m.id]) || open[open.length - 1]);
}
function playMode2(id) {
  markPlayed(id);
  if (id === 'moba') return startMoba();
  if (id === 'arena') return arenaFight();
  vLocs(id);
}

async function vHome() {
  const me = S.me;
  if (!me || !me.awakened) return boot();
  const rec = recommendedMode();
  const eq = Object.keys(SLOTS).map(s => me.equipped[s] ? card(me.equipped[s]) :
    `<div class="card slot-empty" data-go="inv"><div class="in"><div class="img">${SLOTS[s][0]}</div><div class="bd"><div class="nm">${SLOTS[s][1]}</div><div class="st">Bo'sh</div></div></div></div>`).join('');
  view.innerHTML = `
    <div class="panel hero-card">
      <div class="row"><img src="${me.avatar}" class="hava">
        <div style="flex:1;min-width:0"><h2 style="margin:0">${esc(me.name)}</h2><small>${EL[me.element]} · ${esc(me.ability.name)} (${me.ability.stage}/4)</small>
        ${bar('xp', me.xp, me.xp_need, '⭐ ' + me.level + '-daraja')}</div></div>
      <div class="grid2" style="margin-top:4px"><div>${bar('hp', me.hp, me.stats.hp_max, '❤️ Jon')}</div><div>${bar('en', me.energy, me.energy_max, '⚡ Energiya' + (me.energy_next ? ` · +1 ${Math.ceil(me.energy_next / 60)} daq` : ''))}</div></div>
    </div>
    <button class="fbtn main playbig" data-go="hunt"><span>⚔️ O'YNASH</span></button>
    <p class="rec">💡 Tavsiya: <b>${rec.icon} ${rec.name}</b> — <a href="#" id="rec-go">hozir boshlash</a></p>
    <div class="row" style="gap:8px;margin-bottom:12px">
      <button class="btn ${me.daily_ready ? 'gold' : ''}" style="flex:1" id="daily" ${me.daily_ready ? '' : 'disabled'}>🎁 ${me.daily_ready ? 'Kunlik sovg\'a' : 'Ertaga'} · 🔥 ${me.streak}</button>
      <button class="btn" style="flex:1" data-go="top">🏆 Reyting</button>
      <button class="btn" style="flex:1" data-go="guide">❓</button>
    </div>
    <div class="panel quests" id="quests"><h3>📜 Kunlik vazifalar</h3><div class="loader" style="padding:10px">...</div></div>
    ${me.is_admin ? '<button class="btn gold block" data-go="admin" style="margin-bottom:12px">👑 Admin panel</button>' : ''}
    <details class="sect"><summary>🔮 Sirli qobiliyat <small>${me.ability.stage}/4 bosqich</small></summary>${abilityCard(me.ability)}</details>
    <details class="sect"><summary>🛡 Jihozlar <small>${Object.keys(me.equipped).length}/6</small></summary><div class="cards">${eq}</div></details>
    <details class="sect"><summary>📊 Statlar va yutuqlar <small>⚔️ ${fmt(me.stats.power)} kuch</small></summary>
      <div class="stats">
        <div class="stat"><b>${fmt(me.stats.atk)}</b><small>⚔️ Hujum</small></div><div class="stat"><b>${fmt(me.stats.def)}</b><small>🛡 Himoya</small></div><div class="stat"><b>${fmt(me.stats.spd)}</b><small>⚡ Tezlik</small></div>
        <div class="stat"><b>${fmt(me.stats.luck)}</b><small>🍀 Omad</small></div><div class="stat"><b>${fmt(me.stats.mana_max)}</b><small>🔮 Mana</small></div><div class="stat"><b>${me.potions}</b><small>🧪 Ichimlik</small></div>
        <div class="stat"><b>${me.counters.kills}</b><small>👹 Maxluq</small></div><div class="stat"><b>${me.counters.boss_kills}</b><small>👑 Boss</small></div><div class="stat"><b>${me.counters.pvp_wins}</b><small>🤺 G'alaba</small></div>
      </div><p class="muted" style="margin:8px 0 0">🆔 ${me.id} · 🏆 ${me.rating} reyting${me.night ? ' · 🌙 Hozir tun — soya kuchli' : ''}</p></details>
    <details class="sect"><summary>👥 Do'stlarni taklif qil <small>+25 💎</small></summary><p class="muted" style="margin:0 0 8px">Har bir uyg'ongan do'st uchun +25 💎</p><div class="copy" id="ref">🔗 ${esc(me.ref_link)}</div></details>`;
  loadQuests();
  $('#rec-go').onclick = e => { e.preventDefault(); playMode2(rec.id); };
  const d = $('#daily');
  d.onclick = async () => {
    const r = await api('daily');
    haptic('ok'); snd('coin'); setTimeout(() => snd('gem'), 150);
    modal(`<h2>🎁 Kunlik sovg'a</h2><p>🔥 Ketma-ket: <b>${r.streak}</b> kun</p><p>+${fmt(r.gold)} 🪙 · +${r.gems} 💎${r.potions ? ` · +${r.potions} 🧪` : ''}</p>${unlockHtml(r.unlock)}<p class="muted">7-kuni 40 💎!</p>`);
    vHome();
  };
  bindCards();
  $('#ref').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(me.ref_link); tg && tg.openTelegramLink && tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(me.ref_link) + '&text=' + encodeURIComponent("🌑 Soyalar Dunyosida sirli qobiliyatingni och!")); };
  if (me.level === 1 && !played().hunt) tutorial('home', [
    { t: "👋 Xush kelibsan, " + me.name + "! Bu — sening uying. Bu yerda qahramoning, vazifalar va sovg'alar turadi." },
    { t: "⚔️ O'YNASH tugmasi — barcha jang rejimlari shu yerda. Boshlash uchun <b>Ov</b>ni tanla.", sel: '.playbig' },
    { t: '📜 Kunlik vazifalarni bajar — oltin, kristall va materiallar olasan.', sel: '#quests' },
    { t: "⚒ <b>Ustaxona</b> — NFT'lar faqat shu yerda yasaladi! Jangdan tushgan materiallarni shu yerda ishlatasan.", sel: '[data-go="craft"]' },
    { t: '❓ Biror narsa tushunarsiz bo\'lsa — Qo\'llanmani och.', sel: '[data-go="guide"]' },
  ]);
}

async function loadQuests() {
  const box = $('#quests'); if (!box) return;
  let q; try { q = await api('quests', {}, true); } catch (e) { return; }
  const h = Math.floor(q.reset_in / 3600), m = Math.floor(q.reset_in % 3600 / 60);
  box.innerHTML = `<div class="row between"><h3 style="margin:0">📜 Kunlik vazifalar</h3><small>⏳ ${h}s ${m}d</small></div>
    ${q.list.map(t => `<div class="qrow ${t.claimed ? 'claimed' : t.done ? 'ready' : ''}"><div class="qi">${t.icon}</div><div class="qx"><b>${esc(t.title)}</b>
      <div class="bar prog"><i style="width:${Math.min(100, t.have / t.need * 100)}%"></i></div><small>${fmt(t.have)} / ${fmt(t.need)} · ${esc(t.reward)}</small></div>
      ${t.claimed ? '<span class="qok">✅</span>' : `<button class="btn ${t.done ? 'gold' : ''}" data-q="${t.i}" ${t.done ? '' : 'disabled'}>Olish</button>`}</div>`).join('')}
    <div class="qbonus ${q.bonus_ready ? 'ready' : ''}">🎁 <b>Hammasini bajarsang:</b> +30 💎 va materiallar ${q.bonus_claimed ? '<span class="qok">✅</span>' : `<button class="btn ${q.bonus_ready ? 'main' : ''}" id="qb" ${q.bonus_ready ? '' : 'disabled'}>Olish</button>`}</div>`;
  box.querySelectorAll('[data-q]').forEach(b => b.onclick = async () => {
    const r = await api('quest_claim', { i: +b.dataset.q }); snd(r.cur === 'gems' ? 'gem' : 'coin');
    toast(`+${fmt(r.reward)} ${r.cur === 'gems' ? '💎' : '🪙'}`); loadQuests();
  });
  const qb = box.querySelector('#qb'); if (qb) qb.onclick = async () => {
    const r = await api('quest_bonus'); snd('legend');
    modal(`<h2>🎁 Kunlik bonus!</h2><p>+${r.gems} 💎</p>${matsHtml(r.mats)}`); loadQuests();
  };
}

/* ================= ⚔️ JANG ================= */
async function vHunt() {
  view.innerHTML = '<div class="loader"><div class="sigil"></div></div>';
  const r = await api('locations');
  if (r.battle) { S.battle = r.battle; return vBattle(); }
  S.locs = r.locations;
  const lv = S.me.level, rec = recommendedMode();
  const img = id => (r.locations.find(l => l.id === id) || {}).img || '';
  view.innerHTML = `<h2>⚔️ O'ynash</h2><p class="muted" style="margin:-6px 0 12px">Rejimni tanlang. Yangi rejimlar daraja oshgan sari ochiladi.</p>` +
    MODES.map(m => { const locked = lv < m.lv;
      return `<div class="mode ${locked ? 'locked' : ''} ${m.id === 'moba' ? 'mmoba' : ''}" data-mode="${m.id}" style="background-image:url('${img(m.loc)}')">
        ${m.id === rec.id && !locked ? '<span class="tag">💡 Tavsiya</span>' : ''}
        <div class="mi"><h3>${m.icon} ${m.name}</h3><p>${m.desc}</p>
        <div class="mm"><span class="pill">${m.cost}</span><span class="diff">${'★'.repeat(m.diff)}<i>${'★'.repeat(5 - m.diff)}</i></span>${locked ? `<span class="pill lock">🔒 ${m.lv}-daraja</span>` : ''}</div></div></div>`; }).join('');
  view.querySelectorAll('[data-mode]').forEach(el => el.onclick = () => {
    const m = MODES.find(x => x.id === el.dataset.mode);
    if (lv < m.lv) { toast(`🔒 ${m.name} ${m.lv}-darajadan ochiladi. Hozir ${lv}-daraja.`, true); return; }
    playMode2(m.id);
  });
}

async function vLocs(mode) {
  if (!S.locs) { const r = await api('locations'); S.locs = r.locations; }
  const m = MODES.find(x => x.id === mode);
  const act = { hunt: ['data-hunt', '⚔️ Ov'], world: ['data-world', '🗺 Kirish'], boss: ['data-boss', '👑 Boss'] }[mode];
  view.innerHTML = `<div class="row between"><h2>${m.icon} ${m.name}</h2><button class="btn" data-go="hunt">↩️</button></div>
    <p class="muted" style="margin:-6px 0 12px">${m.desc} · ${m.cost}</p>` +
    S.locs.map(l => `<div class="loc ${l.locked ? 'locked' : ''}" style="background-image:url('${l.img}')">
      <div class="t"><h3>${esc(l.name)}</h3><small>Lv ${l.min}–${l.max} · ${mode === 'boss' ? '👑 ' + esc(l.boss) : l.monsters.map(esc).join(', ')}</small></div>
      <div class="acts">${l.locked ? `<span class="pill">🔒 Lv ${l.min}</span>` : `<button class="btn ${mode === 'boss' ? 'red' : 'main'}" ${act[0]}="${l.id}">${act[1]}</button>`}</div></div>`).join('');
  view.querySelectorAll('[data-hunt],[data-boss]').forEach(b => b.onclick = async () => {
    const boss = !!b.dataset.boss;
    const x = await api('hunt', { loc: b.dataset.hunt || b.dataset.boss, boss });
    S.battle = x.battle; S.lastMode = boss ? 'boss' : 'hunt'; haptic('heavy'); vBattle();
  });
  view.querySelectorAll('[data-world]').forEach(b => b.onclick = async () => {
    const x = await api('world_enter', { loc: b.dataset.world });
    haptic('heavy'); vWorld(x.world);
  });
}

function vWorld(w) {
  // 🗺 Ochiq dunyo (app/world.js)
  $('#nav').classList.add('hidden');
  playMode(true);
  window.scrollTo(0, 0);
  setTimeout(() => tutorial('world', [
    { t: "🗺 <b>Sarguzasht!</b> Ekranning istalgan joyiga barmoq qo'yib suring — qahramon o'sha tomonga yuradi." },
    { t: "⚔️ Maxluq yoniga borib hujum tugmasini <b>bosib turing</b>.", sel: '.f-act .lg' },
    { t: "🔴 Yerda <b>qizil doira</b> paydo bo'lsa — u yerdan chiqing yoki 💨 bosing!", sel: '[data-k="dash"]' },
    { t: "💥 Zarba bergan sari bu tugma to'ladi. To'lganda bosing — <b>ULTIMATE</b>!", sel: '#w-ult' },
    { t: "🗺 Mini-xarita: qizil — maxluqlar, ko'k — boshqa o'yinchilar. 🚪 — chiqish.", sel: '#w-map' },
  ]), 600);
  S.fight = window.World.start(w, {
    root: view, element: S.me.element, potions: S.me.potions, api,
    onEnd: r => {
      S.fight = null;
      playMode(false);
      $('#nav').classList.remove('hidden');
      api('state', {}, true).catch(() => {});
      if (r.result === 'dead') modal(`<h2>💀 Halok bo'ldingiz</h2><p>⚔️ ${r.kills} ta maxluq yengildi · 🌊 ${r.wave}-to'lqin</p><p>${r.gold_lost ? '🪙 -' + fmt(r.gold_lost) + ' oltin yo\'qotildi.' : ''} Jon asta-sekin tiklanadi.</p><button class="btn block" onclick="closeModal()">↩️ Qaytish</button>`);
      else if (r.kills) modal(`<h2>🗺 Sarguzasht tugadi</h2><p>⚔️ ${r.kills} ta maxluq yengildi · 🌊 ${r.wave}-to'lqin</p><p class="muted">Topilgan materiallar ⚒ Ustaxonada.</p><button class="btn main block" onclick="closeModal();go('craft')">⚒ Ustaxona</button>`);
      vLocs('world');
    },
  });
}

function vBattle() {
  // ⚔️ Real vaqt jangi (app/fight.js)
  const b = S.battle;
  $('#nav').classList.add('hidden');
  playMode(true);
  window.scrollTo(0, 0);
  setTimeout(() => tutorial('fight', [
    { t: "⚔️ <b>Birinchi jang!</b> ◀ ▶ tugmalari bilan yuring.", sel: '.f-move' },
    { t: "Hujum tugmasini <b>bosib turing</b> — qahramon 3 zarbali combo qiladi.", sel: '.f-act .lg' },
    { t: "Maxluq boshida <b>!</b> chiqsa — u hujum qilmoqchi. Aynan o'sha payt 💨 bossangiz — <b>MUKAMMAL</b> chetlanish!", sel: '[data-k="dash"]' },
    { t: "✨ — stixiya skilli (mana sarflaydi). 🧪 — jonni tiklaydi. Omad!", sel: '[data-k="skill"]' },
  ]), 500);
  S.fight = window.Fight.start(b, {
    root: view, element: S.me.element, potions: S.me.potions,
    onEnd: async res => {
      S.fight = null;
      playMode(false);
      $('#nav').classList.remove('hidden');
      let r;
      try { r = await api('finish', { result: res.result, hp: res.hp, potions: res.potions }); }
      catch (e) { try { await api('finish', { result: 'flee', hp: res.hp, potions: res.potions }, true); } catch (x) {} S.battle = null; return vLocs(S.lastMode || 'hunt'); }
      S.battle = null;
      battleResult(r);
    },
  });
}

function battleResult(r) {
  if (r.result === 'win') {
    haptic('ok'); snd('coin');
    if (r.levelup) setTimeout(() => levelUpFx(r.levelup), 400);
    if ((r.drops || []).some(d => d.rarity >= 3)) setTimeout(() => snd('legend'), 600);
    modal(`<h2>🏆 G'alaba!</h2>
      <p>📈 +${fmt(r.xp)} XP · 🪙 +${fmt(r.gold)}${r.gems ? ` · 💎 +${r.gems}` : ''}${r.potion ? ' · 🧪 +1' : ''}</p>
      ${r.levelup ? `<div class="unlock">⭐ Yangi daraja: <b>${r.levelup}</b>! (+5 💎)</div>` : ''}
      ${unlockHtml(r.unlock)}
      ${r.kills > 1 ? `<p class="muted">⚔️ ${r.kills} ta maxluq yengildi</p>` : ''}
      ${matsHtml(r.mats)}
      ${(r.drops || (r.drop ? [r.drop] : [])).length ? `<h3 style="margin-top:12px">💠 Bossdan NFT tushdi!</h3><div class="${(r.drops || []).length > 1 ? 'cards' : ''} reveal">${(r.drops || [r.drop]).map(d => card(d, { big: (r.drops || [r.drop]).length === 1 })).join('')}</div>` : ''}
      <div style="height:12px"></div><button class="btn main block" id="again">⚔️ Yana ov</button>`);
  } else if (r.result === 'lose') {
    haptic('err');
    modal(`<h2>💀 Mag'lubiyat</h2><p>${r.gold_lost ? `🪙 -${fmt(r.gold_lost)} oltin yo'qotildi.` : ''} Jon asta-sekin tiklanadi.</p><button class="btn block" id="again">↩️ Qaytish</button>`);
  } else {
    modal(`<h2>🏃 Qochdingiz</h2><button class="btn block" id="again">↩️ Qaytish</button>`);
  }
  $('#again').onclick = () => { closeModal(); vLocs(S.lastMode || 'hunt'); };
  vLocs(S.lastMode || 'hunt');
}

/* ================= 🤺 ARENA ================= */
async function arenaFight() {
  let r;
  try { r = await api('arena'); } catch (e) { return; }
  haptic(r.win ? 'ok' : 'err'); snd(r.win ? 'win' : 'lose');
  modal(`<h2>${r.win ? '🏆 G\'alaba!' : '💀 Mag\'lubiyat'}</h2>
    <div class="arena-v"><div class="ftr"><div class="ph" style="background-image:url('${S.me.avatar}')"></div><b>${esc(S.me.name)}</b>${bar('hp', r.me_hp, r.me_max, '❤️')}</div><div class="vs">VS</div>
    <div class="ftr"><div class="ph" style="background-image:url('${r.opp.avatar}')"></div><b>${esc(r.opp.name)}</b><small> Lv ${r.opp.level}</small>${bar('hp', r.en_hp, r.en_max, '❤️')}</div></div>
    <p>🏆 Reyting: <b>${r.delta >= 0 ? '+' : ''}${r.delta}</b> · 🪙 +${r.gold}</p>${matsHtml(r.mats, false)}${unlockHtml(r.unlock)}
    <details class="sect"><summary>📜 Jang tafsiloti</summary><div class="blog">${r.log.slice().reverse().map(l => `<div>${esc(l)}</div>`).join('')}</div></details>
    <button class="btn main block" id="again">⚔️ Yana (2 ⚡)</button>`);
  $('#again').onclick = () => { closeModal(); arenaFight(); };
}
const vArena = () => vHunt();

async function vTop() {
  view.innerHTML = `<h2>🏆 Reyting</h2>
    <div class="tabs">${[['level', '⭐ Daraja'], ['rating', '🏆 Reyting'], ['gold', '🪙 Boylik']].map(([k, t]) => `<button data-top="${k}" class="${S.topTab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="panel" id="top-list"><div class="loader" style="padding:20px">...</div></div>`;
  view.querySelectorAll('[data-top]').forEach(b => b.onclick = () => { S.topTab = b.dataset.top; vTop(); });
  const t = await api('top', { type: S.topTab });
  $('#top-list').innerHTML = t.list.map((p, i) => `<div class="lb ${p.id == S.me.id ? 'me' : ''}"><div class="n">${['🥇', '🥈', '🥉'][i] || i + 1}</div><img src="${p.avatar}"><div class="x"><b>${esc(p.name)}</b><br><small>Lv ${p.level} · ${'✦'.repeat(p.ability_stage)}</small></div><b>${S.topTab === 'rating' ? '🏆 ' + p.rating : S.topTab === 'gold' ? '🪙 ' + fmt(p.gold) : '⭐ ' + p.level}</b></div>`).join('') || '<div class="empty">Hali hech kim yo\'q</div>';
}

// ---------- ❓ Qo'llanma ----------
function vGuide() {
  const R = [['⚪', 'Oddiy'], ['🔵', 'Noyob'], ['🟣', 'Epik'], ['🟡', 'Afsonaviy'], ['🔴', 'Mifik'], ['⚫', 'Taqiqlangan']];
  view.innerHTML = `<div class="row between"><h2>❓ Qo'llanma</h2><button class="btn" data-go="home">↩️</button></div>
    <details class="sect" open><summary>🚀 Qanday boshlash kerak</summary><ol class="steps">
      <li><b>⚔️ O'ynash → Ov</b> — maxluqlarni yenging, XP va oltin oling.</li>
      <li>Daraja oshgan sari <b>yangi rejimlar</b> ochiladi: Sarguzasht (2), Arena (3), Boss (4), 5v5 (5).</li>
      <li>Topgan buyumlaringizni <b>🎒 Inventar</b>da kiying — kuchingiz oshadi.</li>
      <li>Har kuni <b>🎁 kunlik sovg'a</b> va <b>📜 vazifalar</b>ni bajaring.</li></ol></details>
    <details class="sect"><summary>💰 Valyutalar</summary><div class="kv2">
      <span>🪙 Oltin</span><p>Jangdan tushadi. Yasash, sandiq, ichimlik, kuchaytirish va bozorda kerak.</p>
      <span>💎 Kristall</span><p>Noyob valyuta: kunlik sovg'a, vazifalar, bosslardan va donatdan. Qimmat sandiqlar va energiya uchun.</p>
      <span>⚡ Energiya</span><p>Har jang energiya oladi. Har 3 daqiqada +1 o'zi tiklanadi (maks. 30).</p>
      <span>🧪 Ichimlik</span><p>Jang paytida jonning 40% ini tiklaydi.</p></div></details>
    <details class="sect"><summary>⚔️ Jang rejimlari</summary><div class="kv2">${MODES.map(m => `<span>${m.icon} ${m.name}</span><p>${m.desc} <small>(${m.lv}-darajadan · ${m.cost})</small></p>`).join('')}</div></details>
    <details class="sect"><summary>🎮 Boshqaruv</summary><div class="kv2">
      <span>Ov</span><p>◀ ▶ — yurish · ⚔️ ushlab turing — 3 zarbali combo · ✨ skill · 💨 chetlanish. Maxluq ustida <b>!</b> chiqqanda 💨 bossangiz — MUKAMMAL!</p>
      <span>Sarguzasht</span><p>Ekranga barmoq qo'yib suring — joystik. Qizil doira — hujum joyi, undan chiqing. 💥 to'lsa — Ultimate.</p>
      <span>5v5</span><p>Chapda joystik, ⚔️ ushlab turing. Skill tugmasini <b>torting</b> — nishon, qo'yib yuboring. Minoraga askarsiz kirmang. 🏠 — bazaga qaytish.</p></div></details>
    <details class="sect" open><summary>⚒ NFT qanday olinadi?</summary><ol class="steps">
      <li><b>Material yig'ing</b> — har bir maxluq o'z joyining rudasi, o'simligi va tanasining bir qismini tashlaydi (100+ xil material).</li>
      <li><b>Qayta ishlang</b> — ⚗️ 4 ruda + ko'mir → quyma, teri + ip → charm, o'simlik → sharbat, maxluq qismi + sharbat + zarra → yadro.</li>
      <li><b>Komponent yasang</b> — tig', dasta, plastina, astar, gumbaz, taglik, gardish, halqa (5 tier).</li>
      <li><b>NFT yasang</b> — komponentlar + buyumning o'ziga xos materiallari. Tier 2+ buyumlar uchun 📜 chizma o'rganish kerak.</li>
      <li><b>Kamyoblik</b> — 🌟 uchqun bilan: chang → uchqun. Kamyob uchqunlar uchun boss qoldiqlari, 🔱 Boss muhri, 🚩 Jang bayrog'i kerak — barcha rejimlarni o'ynang!</li>
      <li><b>🔀 Birlashtirish</b> — 3 ta bir xil NFT → 1 ta kamyobroq (Afsonaviygacha). <b>🔥 Eritish</b> — NFT → chang va quyma.</li>
      <li>👑 Bosslardan juda kam holda tayyor NFT tushadi.</li></ol></details>
    <details class="sect"><summary>💠 NFT va kamyobliklar</summary><p class="muted">Har bir buyum — noyob NFT: token, seriya raqami va tarixi bor. Kamyoblik oshgan sari kuchi oshadi:</p>
      <div class="odds">${R.map(([e, n], i) => `<span style="color:var(--r${i});border-color:var(--r${i})">${e} ${n}</span>`).join('')}</div>
      <p class="muted">Afsonaviy va undan yuqori buyumlar soni cheklangan (masalan #3/25). 🔨 Temirchida +15 gacha kuchaytiring, 🏪 Bozorda soting yoki 🎁 do'stingizga sovg'a qiling.</p></details>
    <details class="sect"><summary>🔮 Sirli qobiliyat</summary><p class="muted">Har bir qobiliyatning 4 bosqichi bor. Keyingi bosqich <b>maxfiy shart</b> bajarilganda ochiladi — kartadagi ishoraga qarang (masalan «Belgi faqat yarim tunda titraydi...» — tunda maxluq yenging).</p></details>
    <details class="sect"><summary>💎 Donat</summary><p class="muted">Yuqoridagi 💎 + tugmasi. Karta orqali: ekranda ko'rsatilgan <b>aynan o'sha</b> summani o'tkazing — kristallar avtomatik tushadi. Yoki ⭐ Telegram Stars.</p></details>`;
}

async function startMoba() {
  const data = await api('moba_start');
  $('#nav').classList.add('hidden'); $('#top').classList.add('hidden');
  playMode(true); S.fight = true;
  try { if (tg && tg.requestFullscreen && !tg.isFullscreen) tg.requestFullscreen(); } catch (e) {}
  setTimeout(() => tutorial('moba', [
    { t: "🏰 <b>Soyalar Jangi 5v5!</b> Maqsad: dushmanning 🔴 <b>kristalini</b> yo'q qilish. Siz 🔵 ko'k jamoadasiz." },
    { t: "👈 Ekranning chap yarmida barmoq bilan suring — joystik." },
    { t: "⚔️ Hujum tugmasini <b>bosib turing</b> — eng yaqin dushmanga avtomatik uradi.", sel: '.mb.atk' },
    { t: "1, 2, 💥 — skillar. Tugmani <b>torting</b> — yerda nishon chiqadi, qo'yib yuboring. Shunchaki bossangiz — avtomatik nishon.", sel: '.mb.s3' },
    { t: "⚠️ Dushman minorasiga <b>askarlarsiz</b> kirmang — u juda kuchli! Joningiz kamaysa 🏠 bosib bazaga qayting.", sel: '.mb.rc' },
  ]), 900);
  window.Moba.start(data, {
    root: view,
    onEnd: async res => {
      S.fight = null; playMode(false);
      try { if (tg && tg.isFullscreen && tg.exitFullscreen) tg.exitFullscreen(); } catch (e) {}
      $('#nav').classList.remove('hidden'); $('#top').classList.remove('hidden');
      let r; try { r = await api('moba_finish', res); } catch (e) { return vArena(); }
      if (r.levelup) setTimeout(() => levelUpFx(r.levelup), 400);
      modal(`<h2>${r.win ? '🏆 G\'alaba!' : '💀 Mag\'lubiyat'}</h2><p>⚔️ ${res.k}/${res.d}/${res.a}${res.mvp ? ' · 👑 MVP' : ''} · ⏱ ${Math.floor(r.duration / 60)}:${String(r.duration % 60).padStart(2, '0')}</p>
        <p>📈 +${fmt(r.xp)} XP · 🪙 +${fmt(r.gold)}${r.gems ? ' · 💎 +' + r.gems : ''} · 🏆 ${r.win ? '+18' : '-10'}</p>${unlockHtml(r.unlock)}
        ${matsHtml(r.mats)}<button class="btn main block" onclick="closeModal();startMoba()">⚔️ Yana jang</button>`);
      vArena();
    },
  });
}

/* ================= 🎒 INVENTAR ================= */
async function vInv() {
  view.innerHTML = '<div class="loader"><div class="sigil"></div></div>';
  const r = await api('inventory');
  const tabs = [['all', 'Hammasi']].concat(Object.entries(SLOTS).map(([k, v]) => [k, v[0] + ' ' + v[1]]));
  const list = r.items.filter(n => S.invTab === 'all' || n.slot === S.invTab);
  view.innerHTML = `<div class="row between"><h2>🎒 NFT Inventar</h2><small>${r.items.length} ta</small></div>
    <div class="tabs">${tabs.map(([k, t]) => `<button data-tab="${k}" class="${S.invTab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="cards">${list.map(n => card(n)).join('') || ''}</div>${list.length ? '' : '<div class="empty">Bu yerda hali NFT yo\'q.<br>⚒ Ustaxonada yasang!</div>'}`;
  view.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.invTab = b.dataset.tab; vInv(); });
  bindCards();
}

function bindCards() {
  view.querySelectorAll('.card[data-nft]').forEach(c => c.onclick = () => nftModal(+c.dataset.nft, c.dataset.listing ? +c.dataset.listing : 0));
}

async function nftModal(id, listingId) {
  modal('<div class="loader" style="padding:40px"><div class="sigil"></div></div>');
  const r = await api('nft', { id });
  const n = r.item, mine = n.owner_id == S.me.id;
  const listing = listingId ? (S.mkList || []).find(x => x.listing && x.listing.id === listingId) : null;
  const act = [];
  if (listing && !listing.listing.mine) act.push(`<button class="btn ${listing.listing.currency === 'gold' ? 'gold' : 'gem'} block" data-a="buy">🛒 Sotib olish · ${listing.listing.currency === 'gold' ? '🪙' : '💎'} ${fmt(listing.listing.price)}</button>`);
  if (listing && listing.listing.mine) act.push(`<button class="btn red block" data-a="cancel">❌ Bozordan olish</button>`);
  if (mine && !n.locked) {
    act.push(n.equipped ? `<button class="btn block" data-a="unequip">🔻 Yechish</button>` : `<button class="btn main block" data-a="equip">✔ Kiyish</button>`);
    if (n.upgrade) act.push(`<button class="btn gold block" data-a="upgrade">🔨 Kuchaytirish +${n.plus + 1} · 🪙 ${fmt(n.upgrade.cost)} · ${n.upgrade.chance}%${n.upgrade.risk ? ' ⚠️' : ''}</button>`);
    act.push(`<div class="grid2"><button class="btn" data-a="sell">🏪 Sotish</button><button class="btn" data-a="gift">🎁 Sovg'a</button></div>`);
    act.push(`<button class="btn red block" data-a="melt">🔥 Eritish → chang + quyma (+🪙 ${fmt(n.melt)})</button>`);
  }
  const hist = r.history.map(h => `<div>${new Date(h.at * 1000).toLocaleDateString()} · ${esc(h.action)}${h.from_name ? ' · ' + esc(h.from_name) : ''}${h.to_name ? ' → ' + esc(h.to_name) : ''}${h.price ? ` · ${fmt(h.price)} ${h.currency === 'gems' ? '💎' : '🪙'}` : ''}</div>`).join('');
  modal(`${card(n, { big: true })}
    <div style="height:12px"></div>
    <div class="panel"><div class="kv">
      <span>Token</span><b>${esc(n.token)}</b>
      <span>Kamyoblik</span><b style="color:${n.color}">${esc(n.rarity_name)}</b>
      <span>Seriya</span><b>#${n.serial}${n.cap ? ' / ' + n.cap + ' (cheklangan)' : ''}</b>
      <span>Tur</span><b>${n.slot_emoji} ${esc(n.slot_name)} · Tier ${n.tier}</b>
      <span>Statlar</span><b>${statLine(n.stats)}</b>
      <span>Egasi</span><b>${esc(r.owner)}</b>
      <span>Yaratilgan</span><b>${new Date(n.minted_at * 1000).toLocaleString()}</b>
      <span>Hash</span><code>${esc(n.hash)}</code>
    </div></div>
    <div style="display:grid;gap:8px">${act.join('')}</div>
    <h3 style="margin-top:14px">📜 Tarix</h3><div class="hist">${hist}</div>`);
  $('#m-body').querySelectorAll('[data-a]').forEach(b => b.onclick = () => nftAction(b.dataset.a, n, listing));
}

async function nftAction(a, n, listing) {
  if (a === 'equip' || a === 'unequip') { await api(a, { id: n.id }); toast(a === 'equip' ? '✔ Kiyildi' : 'Yechildi'); closeModal(); return refresh(); }
  if (a === 'upgrade') {
    const r = await api('upgrade', { id: n.id });
    toast(r.success ? `🔨 Muvaffaqiyat! +${r.plus}` : `💥 Omadsiz... +${r.plus}`, !r.success);
    return nftModal(n.id);
  }
  if (a === 'melt') {
    if (!await confirmBox(`🔥 ${n.name} butunlay yo'q qilinadi. Davom etasizmi?`)) return;
    const r = await api('melt', { id: n.id }); snd('coin');
    modal(`<h2>🔥 Eritildi</h2><p>🪙 +${fmt(r.gold)}</p>${matsHtml(r.mats)}<button class="btn main block" style="margin-top:10px" onclick="closeModal();go('craft')">⚒ Ustaxona</button>`); return refresh();
  }
  if (a === 'sell') {
    modal(`<h2>🏪 Bozorga qo'yish</h2>${card(n, { big: true })}<div style="height:10px"></div>
      <input id="price" type="number" min="1" placeholder="Narx"><div style="height:8px"></div>
      <div class="tabs"><button class="on" data-cur="gold">🪙 Oltin</button><button data-cur="gems">💎 Kristall</button></div>
      <p class="muted">Komissiya: 5%</p><button class="btn main block" id="ok">Qo'yish</button>`);
    let cur = 'gold';
    $('#m-body').querySelectorAll('[data-cur]').forEach(b => b.onclick = () => { cur = b.dataset.cur; $('#m-body').querySelectorAll('[data-cur]').forEach(x => x.classList.toggle('on', x === b)); });
    $('#ok').onclick = async () => { await api('market_sell', { id: n.id, price: +$('#price').value, currency: cur }); toast('🏪 Bozorga qo\'yildi'); closeModal(); refresh(); };
    return;
  }
  if (a === 'gift') {
    modal(`<h2>🎁 Sovg'a qilish</h2><p class="muted">Qabul qiluvchining Telegram ID raqami (profilida ko'rinadi):</p><input id="to" type="number" placeholder="ID"><div style="height:10px"></div><button class="btn main block" id="ok">Yuborish</button>`);
    $('#ok').onclick = async () => { await api('gift', { id: n.id, to: +$('#to').value }); toast('🎁 Yuborildi'); closeModal(); refresh(); };
    return;
  }
  if (a === 'buy') { const r = await api('market_buy', { id: listing.listing.id }); haptic('ok'); modal(`<h2>✅ Sotib olindi!</h2><div class="reveal">${card(r.item, { big: true })}</div>`); return vMarket(); }
  if (a === 'cancel') { await api('market_cancel', { id: listing.listing.id }); toast('Bozordan olindi'); closeModal(); return vMarket(); }
}

function confirmBox(text) {
  return new Promise(res => {
    if (tg && tg.showConfirm) return tg.showConfirm(text, ok => res(ok));
    res(confirm(text));
  });
}
function refresh() { go(S.view); }

/* ================= 🛒 DO'KON ================= */
async function vShop() {
  view.innerHTML = '<div class="loader"><div class="sigil"></div></div>';
  const r = await api('shop');
  view.innerHTML = `<h2>🛒 Do'kon</h2>
    ${r.chests.map(c => `<div class="panel chest"><div class="ci" style="background-image:url('${c.img}')"></div><div style="flex:1">
      <h3 style="margin:0">${esc(c.name)}</h3>
      <div class="odds">${c.info.map(o => `<span>${esc(o)}</span>`).join('')}</div>
      <div class="row"><button class="btn ${c.currency === 'gold' ? 'gold' : 'gem'}" data-buy="chest:${c.id}" data-q="1">${c.currency === 'gold' ? '🪙' : '💎'} ${fmt(c.price)}</button>
      <button class="btn" data-buy="chest:${c.id}" data-q="10">×10</button></div></div></div>`).join('')}
    <div class="grid2">
      <div class="panel" style="text-align:center"><div style="font-size:34px">🧪</div><b>Ichimlik</b><p class="muted" style="margin:4px 0">+40% jon</p><button class="btn gold block" data-buy="potion" data-q="5">5 × 🪙 ${r.potion}</button></div>
      <div class="panel" style="text-align:center"><div style="font-size:34px">⚡</div><b>Energiya</b><p class="muted" style="margin:4px 0">To'liq tiklash</p><button class="btn gem block" data-buy="energy">💎 ${r.energy}</button></div>
    </div>
    <div class="panel"><h3>🎲 Qayta uyg'onish o'rami</h3><p class="muted">Sirli qobiliyatingni qaytadan tashla (kamyob chiqish ehtimoli yuqori). ⚠️ Bosqichlar 1 ga tushadi.</p><button class="btn gem block" data-buy="reroll">💎 ${r.reroll}</button></div>
    <button class="btn main block" data-go="donate">💎 Kristall sotib olish</button>`;
  view.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buy(b.dataset.buy, +(b.dataset.q || 1)));
}

async function buy(what, qty) {
  if (what === 'reroll' && !await confirmBox('Qobiliyat qaytadan tashlanadi. Ishonchingiz komilmi?')) return;
  const r = await api('buy', { what, qty });
  haptic('ok');
  if (r.mats) {
    snd('chest');
    modal(`<div class="ritual" style="text-align:center"><div class="sigil"></div></div><p class="story" style="text-align:center">Sandiq ochilmoqda...</p>`);
    setTimeout(() => {
      const best = Math.max(0, ...r.mats.map(i => i.r)); if (best >= 3) snd('legend'); else snd('gem');
      modal(`<h2>📦 Sandiq ochildi!</h2>${matsHtml(r.mats, false)}${unlockHtml(r.unlock)}<button class="btn main block" style="margin-top:12px" onclick="closeModal();go('craft')">⚒ Ustaxonaga</button>`);
    }, 1400);
  } else if (r.items) {
    snd('chest');
    if (r.items.some(i => i.rarity >= 3)) setTimeout(() => snd('legend'), 1500);
    modal(`<div class="ritual" style="text-align:center"><div class="sigil"></div></div><p class="story" style="text-align:center">Sandiq ochilmoqda...</p>`);
    setTimeout(() => {
      const best = Math.max(...r.items.map(i => i.rarity));
      modal(`<h2>💠 ${r.items.length > 1 ? r.items.length + ' ta NFT' : 'Yangi NFT'}!</h2><p class="muted">Eng yaxshisi: <b style="color:var(--r${best})">${RN[best]}</b></p>
        <div class="cards reveal">${r.items.sort((a, b) => b.rarity - a.rarity).map(n => card(n, { big: r.items.length === 1 })).join('')}</div>${unlockHtml(r.unlock)}`);
      $('#m-body').querySelectorAll('.card[data-nft]').forEach(c => c.onclick = () => nftModal(+c.dataset.nft));
    }, 1600);
  } else if (r.ability) {
    modal(`<h2>🎲 Yangi qobiliyat!</h2><div class="reveal">${abilityCard(r.ability)}</div>`);
  } else toast('✅ Sotib olindi');
}

/* ================= 🏪 BOZOR ================= */
async function vMarket() {
  view.innerHTML = '<div class="loader"><div class="sigil"></div></div>';
  const r = await api('market', { slot: S.mkTab, sort: S.mkSort });
  S.mkList = r.list;
  const tabs = [['', 'Hammasi']].concat(Object.entries(SLOTS).map(([k, v]) => [k, v[0] + ' ' + v[1]]));
  view.innerHTML = `<div class="row between"><h2>🏪 NFT Bozori</h2><select id="sort" style="width:auto;padding:6px 10px"><option value="new">Yangi</option><option value="cheap">Arzon</option><option value="rare">Kamyob</option></select></div>
    <div class="tabs">${tabs.map(([k, t]) => `<button data-mk="${k}" class="${S.mkTab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="cards">${r.list.map(n => card(n)).join('')}</div>${r.list.length ? '' : '<div class="empty">Bozor hozircha bo\'sh.<br>Inventardan NFT\'ingizni sotuvga qo\'ying!</div>'}`;
  $('#sort').value = S.mkSort;
  $('#sort').onchange = e => { S.mkSort = e.target.value; vMarket(); };
  view.querySelectorAll('[data-mk]').forEach(b => b.onclick = () => { S.mkTab = b.dataset.mk; vMarket(); });
  bindCards();
}

/* ================= 💎 DONAT ================= */
async function vDonate() {
  document.querySelectorAll('#nav button').forEach(b => b.classList.remove('on'));
  view.innerHTML = '<div class="loader"><div class="sigil"></div></div>';
  const r = await api('donate');
  if (r.invoice && r.invoice.status === 'pending') return vInvoice(r.invoice);
  view.innerHTML = `<h2>💎 Kristall sotib olish</h2>
    <p class="muted" style="margin-top:-6px">To'lov avtomatik tekshiriladi va kristallar darhol qo'shiladi.</p>
    ${r.card === false ? '' : `<h3>💳 Karta orqali (HUMO / UZCARD)</h3>
    <div class="grid2">${r.packs.map(p => `<div class="pack" data-card="${p.id}"><b>💎 ${fmt(p.gems)}</b><div class="p">${fmt(p.sum)} so'm</div></div>`).join('')}</div>`}
    ${r.stars ? `<h3 style="margin-top:16px">⭐ Telegram Stars</h3><div class="grid2">${r.packs.map(p => `<div class="pack" data-stars="${p.id}" style="background:linear-gradient(180deg,#3a2c0a,#1f1706);border-color:#6b5414"><b style="color:var(--gold)">💎 ${fmt(p.gems)}</b><div class="p">⭐ ${fmt(p.stars)}</div></div>`).join('')}</div>` : ''}`;
  view.querySelectorAll('[data-card]').forEach(b => b.onclick = async () => { const x = await api('donate_card', { pkg: b.dataset.card }); vInvoice(x.invoice); });
  view.querySelectorAll('[data-stars]').forEach(b => b.onclick = async () => {
    const x = await api('donate_stars', { pkg: b.dataset.stars });
    if (tg && tg.openInvoice) tg.openInvoice(x.link, st => { if (st === 'paid') { haptic('ok'); toast('✅ To\'lov qabul qilindi!'); setTimeout(() => api('state'), 1500); } });
    else location.href = x.link;
  });
}

function vInvoice(inv) {
  let left = inv.expires_in;
  const card = String(inv.card || '').replace(/\s/g, '');
  view.innerHTML = `<div class="panel invoice"><h2>💳 To'lov</h2>
    <p class="muted">Quyidagi kartaga <b>AYNAN</b> shu summani o'tkazing:</p>
    <div class="amt" id="amt">${fmt(inv.amount)} so'm</div>
    <p class="muted" style="margin:0 0 10px">⚠️ Oxirgi raqamlar muhim — ular orqali to'lovingiz avtomatik aniqlanadi</p>
    <div class="copy" id="cc">💳 ${esc(inv.card)} 📋</div><small>${esc(inv.holder)}</small>
    <p>💎 <b>${fmt(inv.gems)}</b> kristall</p>
    <div class="lbl"><span>⏳ Kutilmoqda...</span><span id="tm"></span></div><div class="bar prog"><i id="tb" style="width:100%"></i></div>
    <div style="height:12px"></div>
    <div class="grid2"><button class="btn" id="cp">📋 Summani nusxalash</button><button class="btn red" id="cx">Bekor qilish</button></div></div>`;
  $('#cc').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(card); toast('📋 Karta nusxalandi'); };
  $('#cp').onclick = () => { navigator.clipboard && navigator.clipboard.writeText(String(inv.amount)); toast('📋 Summa nusxalandi'); };
  $('#cx').onclick = async () => { await api('donate_cancel'); vDonate(); };
  const total = inv.expires_in || 1;
  const tick = () => {
    left = Math.max(0, left - 1);
    const t = $('#tm'); if (!t) return clearInterval(S.poll);
    t.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    $('#tb').style.width = (left / total * 100) + '%';
  };
  tick();
  let n = 0;
  clearInterval(S.poll);
  S.poll = setInterval(async () => {
    tick();
    if (++n % 5) return;
    try {
      const r = await api('donate', {}, true);
      if (r.invoice && r.invoice.status === 'paid') {
        clearInterval(S.poll); haptic('ok');
        modal(`<div style="text-align:center"><div style="font-size:60px">✅</div><h2>To'lov qabul qilindi!</h2><p>💎 +${fmt(r.invoice.gems)} kristall</p><button class="btn main block" data-go="shop" onclick="closeModal()">🛒 Do'konga</button></div>`);
        vDonate();
      } else if (!r.invoice || r.invoice.status !== 'pending') { clearInterval(S.poll); vDonate(); }
    } catch (e) {}
  }, 1000);
}

/* ================= START ================= */
async function boot() {
  if (!tg || !tg.initData) {
    view.innerHTML = `<div class="loader"><div class="sigil"></div><p>Bu o'yin Telegram ichida ishlaydi.<br>Botni oching va «🎮 O'yin» tugmasini bosing.</p></div>`;
    return;
  }
  let r;
  try { r = await api('state'); } catch (e) { view.innerHTML = `<div class="empty">Ulanib bo'lmadi. <button class="btn" onclick="boot()">Qayta</button></div>`; return; }
  if (!S.me.awakened) return awakening(r.questions);
  if (r.world) { S.view = 'hunt'; return vWorld(r.world); }
  if (r.battle) { S.battle = r.battle; S.view = 'hunt'; document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === 'hunt')); return vBattle(); }
  go('home');
}
boot();
