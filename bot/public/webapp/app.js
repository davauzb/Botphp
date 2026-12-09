(() => {
  'use strict';
  const tg = window.Telegram && window.Telegram.WebApp;
  const API = new URL('../api.php', location.href).href;
  const $ = (id) => document.getElementById(id);
  const DEMO = !(tg && tg.initData) && new URLSearchParams(location.search).has('demo');

  const state = { me: null, series: [], cont: [], current: null, eps: [], watch: null, stack: [], saveTimer: null, wmTimer: null, upTimer: null };

  // ---------- yordamchilar ----------
  const haptic = (t = 'light') => { try { tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred(t); } catch (e) {} };
  function toast(text, ms = 2600) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { t.hidden = true; }, ms);
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function hue(str) { let h = 0; for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; }
  /** Muqova: xavfsiz https/nisbiy rasm yoki nomdan gradient */
  function cover(s, extraCls = '') {
    const c = el('div', 'cover ' + extraCls);
    const url = String(s.cover_url || '');
    if (/^(https:\/\/|demo\/)[^\s"'()]+$/.test(url)) {
      c.style.backgroundImage = `url("${url}")`;
    } else {
      const h = hue(s.title);
      c.classList.add('gen');
      c.style.background = `linear-gradient(160deg, hsl(${h} 70% 45%), hsl(${(h + 40) % 360} 60% 14%))`;
      c.textContent = s.title;
    }
    return c;
  }

  // ---------- API ----------
  async function api(action, extra = {}) {
    if (DEMO) return demoApi(action, extra);
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, initData: tg.initData, ...extra }),
    });
    const data = await res.json().catch(() => ({ error: 'Server javob bermadi' }));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Xatolik'), { data, status: res.status });
    return data;
  }

  // ---------- ko'rinishlar ----------
  const VIEWS = ['home', 'series', 'player', 'follow', 'profile'];
  function show(view, push = true) {
    if (push && state.view && state.view !== view) state.stack.push(state.view);
    if (state.view === 'player' && view !== 'player') stopPlayer();
    state.view = view;
    for (const v of VIEWS) $('v-' + v).hidden = v !== view;
    const tab = ['home', 'follow', 'profile'].includes(view) ? view : (state.stack.find((v) => ['home', 'follow', 'profile'].includes(v)) || 'home');
    document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    $('tabbar').hidden = view === 'player';
    if (tg) (view === 'series' || view === 'player') ? tg.BackButton.show() : tg.BackButton.hide();
    window.scrollTo(0, 0);
  }
  function back() {
    const prev = state.stack.pop() || 'home';
    show(prev, false);
    if (prev === 'series') renderEpisodes();
    if (prev === 'home') loadHome(false);
  }

  function renderChip() {
    const me = state.me, chip = $('chip');
    chip.hidden = false;
    if (me.premium) {
      const d = new Date(me.premium_until * 1000);
      chip.textContent = `⭐ ${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')} gacha`;
      chip.classList.add('prem');
    } else {
      chip.textContent = '⭐ Premium';
      chip.classList.remove('prem');
    }
    $('promo').hidden = me.premium;
    $('promoText').textContent = `${me.premium_days} kun — ${me.price_stars} ⭐. Barcha qismlar ochiladi`;
    $('payBtn').textContent = `⭐ ${me.price_stars} bilan ochish`;
    $('sheetNote').textContent = `${me.premium_days} kunlik kirish. Avtomatik yechib olinmaydi.`;
  }

  // ---------- bosh sahifa ----------
  function skeleton() {
    const g = $('grid');
    g.replaceChildren(...Array.from({ length: 4 }, () => { const t = el('div', 'tile'); t.append(el('div', 'cover skel'), el('div', 'skel', ' ')); return t; }));
  }
  function tile(s) {
    const b = el('button', 'tile');
    const c = cover(s);
    if (s.is_new) c.append(el('span', 'badge', 'YANGI'));
    if (s.followed) c.append(el('span', 'bell', '🔔'));
    b.append(c, el('div', 't', s.title), el('div', 'n', s.episode_count ? `${s.episode_count} qism` : 'Tez orada'));
    b.onclick = () => { haptic(); openSeries(s.id); };
    return b;
  }
  function renderGrid() {
    const q = $('q').value.trim().toLowerCase();
    const list = state.series.filter((s) => !q || s.title.toLowerCase().includes(q));
    $('grid').replaceChildren(...list.map(tile));
    $('empty').hidden = list.length > 0;
    $('empty').textContent = q ? 'Hech narsa topilmadi.' : "Hozircha seriyalar yo'q. Tez orada!";
  }
  function renderContinue() {
    $('continueBox').hidden = state.cont.length === 0;
    $('continue').replaceChildren(...state.cont.map((c) => {
      const b = el('button', 'cw');
      const info = el('div');
      const bar = el('div', 'bar'); const i = el('i'); i.style.width = c.percent + '%'; bar.append(i);
      info.append(el('b', '', c.series_title), el('span', '', `${c.number}-qism · ${c.title || ''}`), bar);
      b.append(cover({ title: c.series_title, cover_url: c.cover_url }), info);
      b.onclick = () => { haptic(); state.current = state.series.find((s) => s.id === c.series_id) || state.current; play(c.episode_id); };
      return b;
    }));
  }
  async function loadHome(withSkeleton = true) {
    if (withSkeleton && !state.series.length) skeleton();
    try {
      const d = await api('home');
      state.series = d.series; state.cont = d.continue;
      renderGrid(); renderContinue(); renderFollow();
    } catch (e) {
      $('grid').replaceChildren();
      $('empty').hidden = false;
      $('empty').textContent = e.message + ' — qayta urinish uchun yuqoriga torting.';
    }
  }

  // ---------- seriya ----------
  async function openSeries(id) {
    const s = state.series.find((x) => x.id === id);
    if (!s) return;
    state.current = s;
    $('sTitle').textContent = s.title;
    $('sMeta').textContent = s.episode_count ? `${s.episode_count} qism` : 'Tez orada';
    $('sDesc').textContent = s.description || '';
    $('sCover').replaceWith(Object.assign(cover(s, 'big'), { id: 'sCover' }));
    const bg = $('heroBg');
    bg.style.background = '';
    if (/^(https:\/\/|demo\/)[^\s"'()]+$/.test(s.cover_url || '')) bg.style.backgroundImage = `url("${s.cover_url}")`;
    else bg.style.background = `hsl(${hue(s.title)} 60% 30%)`;
    $('eps').replaceChildren(...Array.from({ length: 4 }, () => { const d = el('div', 'skel'); d.style.height = '52px'; return d; }));
    show('series');
    try {
      const d = await api('episodes', { series_id: id });
      state.eps = d.episodes; s.followed = d.followed;
      renderEpisodes();
    } catch (e) { toast(e.message); }
  }
  function renderEpisodes() {
    const s = state.current;
    $('followBtn').textContent = s.followed ? '🔔 Kuzatilmoqda' : '🔔 Kuzatish';
    $('followBtn').classList.toggle('on', !!s.followed);
    const started = state.eps.find((e) => e.percent > 0 && e.percent < 97);
    $('playBtn').textContent = started ? `▶ Davom ettirish · ${started.number}-qism` : '▶ Boshlash';
    $('playBtn').disabled = !state.eps.some((e) => e.ready);
    $('eps').replaceChildren(...(state.eps.length ? state.eps.map((e) => {
      const b = el('button', 'ep' + (e.locked ? ' locked' : ''));
      const tag = !e.ready ? ['soon', 'Tez orada'] : e.is_new ? ['new', 'YANGI'] : !e.premium ? ['free', 'Bepul'] : e.locked ? ['', '🔒 Premium'] : ['', '⭐'];
      b.append(el('span', 'num', e.number), el('span', 'tt', e.title || `${e.number}-qism`), el('span', 'tag ' + tag[0], tag[1]));
      if (e.percent > 0) { const bar = el('div', 'bar'); const i = el('i'); i.style.width = e.percent + '%'; bar.append(i); b.append(bar); }
      b.onclick = () => {
        haptic();
        if (!e.ready) return toast("Bu qism tez orada qo'shiladi");
        if (e.locked) return paywall();
        play(e.id);
      };
      return b;
    }) : [el('p', 'empty', "Qismlar tez orada qo'shiladi.")]));
  }
  $('playBtn').onclick = () => {
    const e = state.eps.find((x) => x.percent > 0 && x.percent < 97) || state.eps.find((x) => x.ready);
    if (!e) return;
    e.locked ? paywall() : play(e.id);
  };
  $('followBtn').onclick = async () => {
    const s = state.current;
    haptic('medium');
    try {
      const d = await api('follow', { series_id: s.id, on: !s.followed });
      s.followed = d.followed;
      renderEpisodes(); renderFollow();
      toast(s.followed ? '🔔 Yangi qism chiqsa, xabar beramiz' : 'Kuzatish bekor qilindi');
    } catch (e) { toast(e.message); }
  };

  // ---------- pleyer ----------
  const video = $('video');
  async function play(episodeId) {
    clearUpNext();
    try {
      const w = await api('watch', { episode_id: episodeId });
      state.watch = w;
      if (state.view !== 'player') show('player');
      video.src = new URL(w.url, API).href;
      $('pTitle').textContent = w.title;
      $('pSub').textContent = w.subtitle || '';
      $('prevBtn').disabled = !w.prev_id;
      $('nextBtn').disabled = !w.next_id;
      $('wm').textContent = w.watermark;
      video.addEventListener('loadedmetadata', () => { if (w.resume > 0 && w.resume < video.duration * 0.95) { video.currentTime = w.resume; toast('Davom ettirilmoqda ↻'); } }, { once: true });
      video.play().catch(() => {});
      clearInterval(state.wmTimer);
      moveWatermark(); state.wmTimer = setInterval(moveWatermark, 7000);
      clearInterval(state.saveTimer);
      state.saveTimer = setInterval(() => saveProgress(), 10000);
    } catch (e) {
      if (e.data && e.data.need_premium) return paywall();
      toast(e.message);
    }
  }
  function moveWatermark() {
    const wm = $('wm');
    wm.style.top = (8 + Math.random() * 74) + '%';
    wm.style.left = (6 + Math.random() * 60) + '%';
  }
  function saveProgress() {
    const w = state.watch;
    if (!w || !video.duration || DEMO && !w) return;
    api('progress', { episode_id: w.episode_id, position: video.currentTime, duration: video.duration }).catch(() => {});
  }
  function stopPlayer() {
    saveProgress();
    clearInterval(state.saveTimer); clearInterval(state.wmTimer); clearUpNext();
    video.pause(); video.removeAttribute('src'); video.load();
    state.watch = null;
  }
  function clearUpNext() { clearInterval(state.upTimer); $('upnext').hidden = true; }
  video.addEventListener('pause', saveProgress);
  video.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveProgress(); });
  video.addEventListener('ended', () => {
    saveProgress();
    const w = state.watch;
    if (!w || !w.next_id) return toast('Bu seriyaning oxirgi qismi 🎉');
    if (w.next_locked && !state.me.premium) return paywall();
    if (!$('autoplay').checked) return;
    let n = 5;
    $('count').textContent = n; $('upnext').hidden = false;
    state.upTimer = setInterval(() => { n -= 1; $('count').textContent = n; if (n <= 0) { clearUpNext(); play(w.next_id); } }, 1000);
  });
  $('upGo').onclick = () => { const w = state.watch; clearUpNext(); if (w && w.next_id) play(w.next_id); };
  $('upCancel').onclick = clearUpNext;
  $('prevBtn').onclick = () => { const w = state.watch; if (w && w.prev_id) { saveProgress(); play(w.prev_id); } };
  $('nextBtn').onclick = () => { const w = state.watch; if (!w || !w.next_id) return; saveProgress(); (w.next_locked && !state.me.premium) ? paywall() : play(w.next_id); };
  try { $('autoplay').checked = localStorage.getItem('autoplay') !== '0'; } catch (e) {}
  $('autoplay').onchange = () => { try { localStorage.setItem('autoplay', $('autoplay').checked ? '1' : '0'); } catch (e) {} };

  // ---------- kuzatuv va profil ----------
  function renderFollow() {
    const list = state.series.filter((s) => s.followed);
    $('fgrid').replaceChildren(...list.map(tile));
    $('fempty').hidden = list.length > 0;
  }
  function renderProfile() {
    const me = state.me;
    $('avatar').textContent = (me.name || '?').trim().charAt(0).toUpperCase();
    $('pName').textContent = me.name || 'Foydalanuvchi';
    $('pId').textContent = 'ID ' + me.id;
    const plan = $('plan');
    plan.replaceChildren();
    if (me.premium) {
      const dt = new Date(me.premium_until * 1000);
      const months = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];
      const d = `${dt.getDate()}-${months[dt.getMonth()]} ${dt.getFullYear()}`;
      plan.append(el('b', '', '⭐ Premium faol'), el('p', '', `${d} gacha. Muddat tugagach yana uzaytirishingiz mumkin.`));
      const b = el('button', 'btn ghost wide', 'Muddatni uzaytirish'); b.onclick = paywall; plan.append(b);
    } else {
      plan.append(el('b', '', 'Bepul rejim'), el('p', '', `Premium bilan barcha qismlar ochiladi: ${me.premium_days} kun — ${me.price_stars} ⭐.`));
      const b = el('button', 'btn accent wide', 'Premium olish'); b.onclick = paywall; plan.append(b);
    }
    const sup = String(me.support || '').replace(/^@/, '');
    $('supportLink').href = /^[A-Za-z0-9_]{4,32}$/.test(sup) ? 'https://t.me/' + sup : '#';
  }
  $('supportLink').onclick = (e) => { if (tg && $('supportLink').href.startsWith('https://t.me/')) { e.preventDefault(); tg.openTelegramLink($('supportLink').href); } };
  $('termsBtn').onclick = () => { $('scrim').hidden = false; $('terms').hidden = false; };
  $('termsClose').onclick = closeSheets;

  // ---------- to'lov ----------
  function paywall() { haptic('medium'); $('scrim').hidden = false; $('sheet').hidden = false; }
  function closeSheets() { $('scrim').hidden = true; $('sheet').hidden = true; $('terms').hidden = true; }
  $('scrim').onclick = closeSheets;
  $('sheetClose').onclick = closeSheets;
  $('promoBtn').onclick = paywall;
  $('chip').onclick = () => (state.me.premium ? (renderProfile(), show('profile')) : paywall());
  $('payBtn').onclick = async () => {
    $('payBtn').disabled = true;
    try {
      if (DEMO) { await demoPay(); return; }
      const { url } = await api('invoice');
      tg.openInvoice(url, async (status) => {
        if (status === 'paid') {
          closeSheets(); toast('✅ To\'lov qabul qilindi!');
          for (let i = 0; i < 6; i++) {           // webhook to'lovni qayd etguncha kutamiz
            await new Promise((r) => setTimeout(r, 1500));
            state.me = await api('me');
            if (state.me.premium) break;
          }
          afterPremium();
        } else if (status === 'failed') toast("To'lov amalga oshmadi");
      });
    } catch (e) { toast(e.message); } finally { $('payBtn').disabled = false; }
  };
  function afterPremium() {
    if (state.watch) state.watch.next_locked = false;
    renderChip(); renderProfile();
    if (state.view === 'series') openSeries(state.current.id);
    tg && tg.HapticFeedback && tg.HapticFeedback.notificationOccurred('success');
    toast('⭐ Premium faollashdi — barcha qismlar ochiq!');
  }

  // ---------- navigatsiya ----------
  document.querySelectorAll('#tabbar button').forEach((b) => b.onclick = () => {
    haptic();
    state.stack = [];
    const t = b.dataset.tab;
    if (t === 'profile') renderProfile();
    if (t === 'follow') renderFollow();
    show(t, false);
  });
  $('logo').onclick = () => { state.stack = []; show('home', false); };
  $('q').addEventListener('input', renderGrid);

  // ---------- ishga tushirish ----------
  async function init() {
    if (tg) {
      tg.ready(); tg.expand();
      try { tg.setHeaderColor('bg_color'); tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) {}
      tg.BackButton.onClick(back);
    }
    if (!DEMO && !(tg && tg.initData)) {
      $('grid').replaceChildren(); $('empty').hidden = false;
      $('empty').textContent = 'Bu ilovani Telegram bot orqali oching.';
      $('tabbar').hidden = true;
      return;
    }
    show('home', false);
    try {
      state.me = await api('me');
      renderChip();
    } catch (e) {
      $('empty').hidden = false; $('empty').textContent = e.message; return;
    }
    await loadHome();
    // havola orqali kelganda: #ep=123 yoki start_param=ep123
    const m = (location.hash.match(/ep=(\d+)/) || (tg && String(tg.initDataUnsafe.start_param || '').match(/^ep(\d+)$/)) || [])[1];
    if (m) play(Number(m));
  }

  // ---------- demo rejim (Telegram'siz sinash: ?demo=1) ----------
  const demo = {
    premium: false, followed: new Set([1]), progress: {},
    series: [
      { id: 1, title: 'Oxiridan keyingi boshlanish', description: "Qudratli qirol o'ldi va boshqa dunyoda chaqaloq bo'lib qayta tug'ildi. Bu safar u hayotini boshqacha yashamoqchi.", cover_url: 'demo/c1.jpg', eps: ["Qirol qayta tug'ildi", 'Kechasi beshikdan qochish', 'Sehr sirlari', 'Onaning kundaligi', 'Otasining sehri'], free: 2 },
      { id: 2, title: "Afsonaviy buyum qo'lga kiritildi", description: "Hamma uni kuchsiz deb biladigan D-darajali jangchi zindonda sirli tizimga duch keladi.", cover_url: 'demo/c2.jpg', eps: ['Ragnarok boshlandi', 'Qora libosli jangchi', 'Jeon kim?', 'Zindon', 'Nurga ergash'], free: 1, fresh: true },
      { id: 3, title: 'Tungi ovchi', description: "Tez orada.", cover_url: '', eps: [], free: 0 },
    ],
  };
  demo.progress[102] = { position: 3.1, duration: 6 };
  function demoEp(id) { const s = demo.series.find((x) => x.id === Math.floor(id / 100)); return s && { s, n: id % 100 }; }
  async function demoApi(action, x) {
    await new Promise((r) => setTimeout(r, 120));
    const pct = (id) => { const p = demo.progress[id]; return p ? Math.round(100 * p.position / p.duration) : 0; };
    switch (action) {
      case 'me': return { id: 777000, name: 'Ali', premium: demo.premium, premium_until: demo.premium ? Date.now() / 1000 + 30 * 86400 : null, price_stars: 100, premium_days: 30, support: '@mangauz_admin' };
      case 'home': return {
        series: demo.series.map((s) => ({ id: s.id, title: s.title, description: s.description, cover_url: s.cover_url, episode_count: s.eps.length, is_new: !!s.fresh, followed: demo.followed.has(s.id) })),
        continue: Object.entries(demo.progress).filter(([, p]) => p.position > 1 && p.position < p.duration - 1).map(([id]) => { const { s, n } = demoEp(+id); return { episode_id: +id, number: n, title: s.eps[n - 1], series_id: s.id, series_title: s.title, cover_url: s.cover_url, percent: pct(id) }; }),
      };
      case 'episodes': { const s = demo.series.find((v) => v.id === x.series_id); return { followed: demo.followed.has(s.id), episodes: s.eps.map((t, i) => ({ id: s.id * 100 + i + 1, number: i + 1, title: t, premium: i >= s.free, locked: i >= s.free && !demo.premium, ready: true, is_new: !!s.fresh && i === s.eps.length - 1, percent: pct(s.id * 100 + i + 1) })) }; }
      case 'watch': {
        const { s, n } = demoEp(x.episode_id);
        if (n > s.free && !demo.premium) throw Object.assign(new Error('premium'), { data: { need_premium: true } });
        const nextLocked = n + 1 > s.free && !demo.premium;
        return { url: new URL('demo/clip.mp4', location.href).href, episode_id: x.episode_id, series_id: s.id, title: `${s.title} — ${n}-qism`, subtitle: s.eps[n - 1], resume: (demo.progress[x.episode_id] || {}).position || 0, prev_id: n > 1 ? x.episode_id - 1 : null, next_id: n < s.eps.length ? x.episode_id + 1 : null, next_locked: n < s.eps.length && nextLocked, watermark: 'ID 777000' };
      }
      case 'progress': demo.progress[x.episode_id] = { position: x.position, duration: x.duration }; return { ok: true };
      case 'follow': x.on ? demo.followed.add(x.series_id) : demo.followed.delete(x.series_id); return { ok: true, followed: x.on };
    }
    return {};
  }
  async function demoPay() {
    await new Promise((r) => setTimeout(r, 400));
    demo.premium = true; state.me = await api('me');
    closeSheets(); afterPremium();
  }

  init();
})();
