/* ⚒ USTAXONA: materiallar → qayta ishlash → komponentlar → NFT. Birlashtirish (3 → 1). */
(function () {
  'use strict';
  const CAT = {
    ore: '🪨 Rudalar', plant: "🌿 O'simliklar", part: '🐺 Maxluq qismlari', relic: "👑 Boss qoldiqlari", fuel: "⚫ Yoqilg'i",
    ingot: '🟫 Quymalar', extract: '🧃 Sharbat va esensiyalar', leather: '🟤 Charmlar', core: '💚 Yadrolar',
    shard: '✨ Stixiya zarralari', crystal: '🔷 Stixiya kristallari', gemraw: '🪨 Xom toshlar', gem: '💎 Qimmatbaho toshlar',
    dust: '✨ Changlar', spark: '🌟 Uchqunlar', token: '🎖 Nishonlar', page: "📜 Chizma varaqlari", comp: '🔩 Komponentlar',
  };
  const TABS = [['nft', '💠 NFT yasash'], ['comp', '🔩 Komponent'], ['ref', '⚗️ Qayta ishlash'], ['mats', '📦 Ombor'], ['fuse', '🔀 Birlashtirish']];
  let C = null, tab = 'nft', compT = 1, refGrp = 'base', nftSlot = 'all';
  const have = id => (C && C.have[id]) || 0;
  const M = id => C.mats[id] || { name: id, e: '❔', r: 0, cat: '', src: '' };

  window.matsHtml = function (list, title) {
    if (!list || !list.length) return '';
    return `${title !== false ? `<h3 style="margin-top:12px">${title || '📦 Materiallar'}</h3>` : ''}<div class="mats">${list.map(x =>
      `<div class="mat" style="--c:var(--r${x.r})"><span>${x.e}</span><b>×${x.n}</b><small>${esc(x.name)}</small></div>`).join('')}</div>`;
  };

  function chip(id, need, times = 1) {
    const m = M(id), h = have(id), ok = h >= need * times;
    return `<span class="ing ${ok ? 'ok' : 'no'}" data-mat="${id}" style="--c:var(--r${m.r})">${m.e} ${esc(m.name)} <b>${fmt(h)}/${fmt(need * times)}</b></span>`;
  }
  const canTimes = (inp, gold) => Math.min(...Object.entries(inp).map(([k, v]) => Math.floor(have(k) / v)), gold ? Math.floor(S.me.gold / gold) : 1e9);
  const recipeOf = id => C.refine.find(r => r.out === id);
  const usedIn = id => C.refine.filter(r => r.in[id]).map(r => r.out).concat(C.items.filter(i => i.in[id] || (i.learn && i.learn[id])).map(i => 'item:' + i.tpl));

  async function load() { C = await api('craft'); }

  window.vCraft = async function (t) {
    if (t) tab = t;
    view.innerHTML = '<div class="loader"><div class="sigil"></div></div>';
    await load();
    render();
    setTimeout(() => tutorial('craft', [
      { t: "⚒ <b>Ustaxona!</b> Bu o'yinda NFT'lar <b>yasaladi</b>. Maxluqlardan material yig'ing → qayta ishlang → komponent yasang → NFT yarating." },
      { t: "💠 Bu yerda buyumni tanlang — unga nima kerakligini ko'rasiz. Yetishmagan material ustiga bosing: qayerdan tushishi va qanday yasalishi chiqadi.", sel: '[data-ct="nft"]' },
      { t: "🌟 Kamyob NFT uchun <b>uchqun</b> kerak. Uchqun changdan yasaladi, chang esa NFT eritishdan va bosslardan chiqadi.", sel: '[data-ct="ref"]' },
      { t: "🔀 3 ta bir xil NFT'ni birlashtirsangiz — keyingi kamyoblik chiqadi!", sel: '[data-ct="fuse"]' },
    ]), 500);
  };

  function render() {
    const total = Object.values(C.have).reduce((a, b) => a + b, 0);
    view.innerHTML = `<div class="row between"><h2>⚒ Ustaxona</h2><small>📦 ${fmt(total)} material</small></div>
      <div class="tabs ctabs">${TABS.map(([k, n]) => `<button data-ct="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div id="cbody"></div>`;
    view.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => { tab = b.dataset.ct; render(); });
    ({ nft: tNft, comp: tComp, ref: tRef, mats: tMats, fuse: tFuse })[tab]();
  }
  const body = () => $('#cbody');
  function bindChips(root) { (root || document).querySelectorAll('[data-mat]').forEach(e => e.onclick = ev => { ev.stopPropagation(); matModal(e.dataset.mat); }); }

  /* ---------- qayta ishlash qatori ---------- */
  function recRow(r) {
    const m = M(r.out), n = Math.max(0, canTimes(r.in, r.gold));
    return `<div class="rec-row ${n ? 'can' : ''}" style="--c:var(--r${m.r})">
      <div class="rr-out" data-mat="${r.out}"><span>${m.e}</span><b>${fmt(have(r.out))}</b></div>
      <div class="rr-mid"><b>${esc(m.name)}</b><div class="ings">${Object.entries(r.in).map(([k, v]) => chip(k, v)).join('')}</div><small>🪙 ${fmt(r.gold)}</small></div>
      <div class="rr-act"><button class="btn ${n ? 'main' : ''}" data-ref="${r.out}" data-n="1" ${n ? '' : 'disabled'}>Yasash</button>${n > 1 ? `<button class="btn" data-ref="${r.out}" data-n="${Math.min(n, 50)}">×${Math.min(n, 50)}</button>` : ''}</div></div>`;
  }
  function bindRef(root, after) {
    root.querySelectorAll('[data-ref]').forEach(b => b.onclick = async () => {
      b.disabled = true;
      try {
        const r = await api('refine', { out: b.dataset.ref, n: +b.dataset.n });
        C.have = r.have; haptic('ok'); snd('coin');
        toast(`⚒ ${r.got.map(x => x.e + ' ' + x.name + ' ×' + x.n).join(', ')}`);
        after ? after() : render();
      } catch (e) { b.disabled = false; }
    });
    bindChips(root);
  }

  function tRef() {
    const grp = [['base', '🏭 Asosiy'], ['magic', '🔮 Sehrli']];
    const list = C.refine.filter(r => r.grp === refGrp);
    let html = `<div class="tabs">${grp.map(([k, n]) => `<button data-rg="${k}" class="${refGrp === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
    if (refGrp === 'base') {
      const byLoc = {};
      list.forEach(r => { (byLoc[M(Object.keys(r.in)[0]).src.split(' — ')[0]] = byLoc[M(Object.keys(r.in)[0]).src.split(' — ')[0]] || []).push(r); });
      html += Object.entries(byLoc).map(([loc, rs], i) => `<details class="sect" ${i === 0 ? 'open' : ''}><summary>📍 ${esc(loc)}</summary>${rs.map(recRow).join('')}</details>`).join('');
    } else {
      const sub = [['💎 Toshlarni qirqish', r => M(r.out).cat === 'gem'], ['🔷 Stixiya kristallari', r => M(r.out).cat === 'crystal'], ['✨ Changni birlashtirish (5 → 1)', r => M(r.out).cat === 'dust'], ['🌟 Uchqunlar — NFT kamyobligi', r => M(r.out).cat === 'spark']];
      html += sub.map(([n, f], i) => `<details class="sect" ${i === 3 ? 'open' : ''}><summary>${n}</summary>${list.filter(f).map(recRow).join('')}</details>`).join('');
    }
    body().innerHTML = html;
    body().querySelectorAll('[data-rg]').forEach(b => b.onclick = () => { refGrp = b.dataset.rg; render(); });
    bindRef(body());
  }

  function tComp() {
    const list = C.refine.filter(r => r.grp === 'comp' && r.out.endsWith(String(compT)));
    body().innerHTML = `<p class="muted">Komponentlar — NFT'ning qismlari. Tier qancha yuqori bo'lsa, shuncha uzoq joylardan material kerak.</p>
      <div class="tabs">${[1, 2, 3, 4, 5].map(t => `<button data-t="${t}" class="${compT === t ? 'on' : ''}">Tier ${t}</button>`).join('')}</div>
      ${list.map(recRow).join('')}`;
    body().querySelectorAll('[data-t]').forEach(b => b.onclick = () => { compT = +b.dataset.t; render(); });
    bindRef(body());
  }

  function tMats() {
    const groups = {};
    Object.entries(C.have).forEach(([id, n]) => { if (n > 0) (groups[M(id).cat] = groups[M(id).cat] || []).push(id); });
    const keys = Object.keys(CAT).filter(k => groups[k]);
    body().innerHTML = keys.length ? keys.map(k => `<h3 class="mh">${CAT[k]}</h3><div class="mats">${groups[k].sort((a, b) => M(b).r - M(a).r).map(id =>
      `<div class="mat" data-mat="${id}" style="--c:var(--r${M(id).r})"><span>${M(id).e}</span><b>×${fmt(have(id))}</b><small>${esc(M(id).name)}</small></div>`).join('')}</div>`).join('')
      : '<div class="empty">Ombor bo\'sh.<br>Ovga chiqing — har bir maxluqdan material tushadi!</div>';
    body().insertAdjacentHTML('beforeend', `<p class="muted" style="margin-top:14px">📚 O'yinda jami <b>${Object.keys(C.mats).length}</b> xil material bor.</p>`);
    bindChips(body());
  }

  /* ---------- material oynasi: qayerdan + nimaga kerak ---------- */
  function matModal(id) {
    const m = M(id), rec = recipeOf(id), uses = usedIn(id);
    modal(`<div class="mat big" style="--c:var(--r${m.r})"><span>${m.e}</span><b>×${fmt(have(id))}</b></div>
      <h2 style="text-align:center;margin:6px 0">${esc(m.name)}</h2>
      <p class="muted" style="text-align:center">${esc(CAT[m.cat] || '')}</p>
      <div class="panel"><b>📍 Qayerdan olinadi:</b><p style="margin:6px 0 0">${esc(m.src)}</p></div>
      ${rec ? `<h3>⚒ Yasash</h3><div id="mm-rec">${recRow(rec)}</div>` : ''}
      ${uses.length ? `<h3>🔗 Nimaga kerak</h3><div class="ings">${uses.slice(0, 24).map(u => u.startsWith('item:')
        ? (it => `<span class="ing ok" data-item="${it.tpl}">${it.slot_emoji} ${esc(it.name)}</span>`)(C.items.find(i => i.tpl === u.slice(5)))
        : `<span class="ing ok" data-mat="${u}" style="--c:var(--r${M(u).r})">${M(u).e} ${esc(M(u).name)}</span>`).join('')}</div>` : ''}`);
    const box = $('#m-body');
    if (rec) bindRef(box, () => { matModal(id); if (tab) render(); });
    bindChips(box);
    box.querySelectorAll('[data-item]').forEach(e => e.onclick = () => itemModal(e.dataset.item));
  }

  /* ---------- NFT yasash ---------- */
  function itemReady(it) { return Object.entries(it.in).every(([k, v]) => have(k) >= v); }
  function tNft() {
    const list = C.items.filter(i => nftSlot === 'all' || i.slot === nftSlot).sort((a, b) => a.tier - b.tier);
    body().innerHTML = `<div class="tabs">${[['all', 'Hammasi']].concat(Object.entries(SLOTS).map(([k, v]) => [k, v[0]])).map(([k, n]) => `<button data-sl="${k}" class="${nftSlot === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="cards">${list.map(it => {
        const ready = it.known && itemReady(it);
        return `<div class="card r0 craftc ${it.known ? '' : 'lockd'} ${ready ? 'ready' : ''}" data-it="${it.tpl}"><div class="in">
          <div class="img" style="background-image:url('${it.img}')"><span class="rb">Tier ${it.tier}</span>${it.known ? (ready ? '<span class="eq">✅ Tayyor</span>' : '') : '<span class="eq">📜 Chizma</span>'}</div>
          <div class="bd"><div class="nm">${it.slot_emoji} ${esc(it.name)}</div><div class="st">${statLine(it.stats)}</div>
          <div class="prog-mini">${Object.entries(it.in).map(([k, v]) => `<i class="${have(k) >= v ? 'ok' : ''}"></i>`).join('')}</div></div></div></div>`;
      }).join('')}</div>`;
    body().querySelectorAll('[data-sl]').forEach(b => b.onclick = () => { nftSlot = b.dataset.sl; render(); });
    body().querySelectorAll('[data-it]').forEach(c => c.onclick = () => itemModal(c.dataset.it));
  }

  function itemModal(tpl, selR) {
    const it = C.items.find(i => i.tpl === tpl);
    let r = selR || 0;
    // eng yuqori mavjud uchqunni avtomatik tanlash
    if (selR === undefined) for (let k = 5; k >= 1; k--) if (have('uchqun' + k)) { r = k; break; }
    const R = C.rarities[r];
    const ch = Math.min(100, R.chance + Math.floor(C.luck / 10));
    const need = Object.assign({}, it.in, r ? { ['uchqun' + r]: 1 } : {});
    const ok = it.known && Object.entries(need).every(([k, v]) => have(k) >= v) && S.me.gold >= it.gold[r];
    modal(`<div class="card big r${r}"><div class="in"><div class="img" style="background-image:url('${it.imgs[r]}')"><span class="rb">${esc(R.name)}</span></div>
      <div class="bd"><div class="nm">${it.slot_emoji} ${esc(it.name)} · Tier ${it.tier}</div><div class="st">${statLine(it.stats)} <small class="muted">· kamyoblik bilan oshadi</small></div></div></div></div>
      ${it.known ? '' : `<div class="panel lockp"><b>📜 Chizma o'rganilmagan</b><p class="muted" style="margin:6px 0">Bu buyumni yasash uchun avval chizmasini o'rganing:</p>
        <div class="ings">${Object.entries(it.learn).map(([k, v]) => chip(k, v)).join('')}</div>
        <button class="btn gold block" id="learn" style="margin-top:8px">📜 O'rganish</button></div>`}
      <h3>🌟 Kamyoblik</h3>
      <div class="rsel">${C.rarities.map(x => `<button data-r="${x.r}" class="${x.r === r ? 'on' : ''}" style="--c:${x.color}"><b>${esc(x.name)}</b><small>${Math.min(100, x.chance + Math.floor(C.luck / 10))}% · ${x.spark ? M(x.spark).e + ' ' + have(x.spark) : '—'}</small></button>`).join('')}</div>
      <h3>🧩 Kerakli narsalar</h3><div class="ings">${Object.entries(need).map(([k, v]) => chip(k, v)).join('')}<span class="ing ${S.me.gold >= it.gold[r] ? 'ok' : 'no'}">🪙 ${fmt(it.gold[r])}</span></div>
      <p class="muted">✨ Muvaffaqiyat: <b>${ch}%</b>${r ? ` · Omadsiz bo'lsa — ${esc(C.rarities[r - 1].name)} chiqadi` : ''}. 🍀 Omad +${Math.floor(C.luck / 10)}%</p>
      <button class="btn ${ok ? 'main' : ''} block" id="mk" ${ok ? '' : 'disabled'}>⚒ Yasash</button>`);
    const box = $('#m-body');
    bindChips(box);
    box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => itemModal(tpl, +b.dataset.r));
    const l = box.querySelector('#learn');
    if (l) l.onclick = async () => { const res = await api('learn', { tpl }); C.have = res.have; it.known = true; snd('gem'); toast("📜 Chizma o'rganildi!"); itemModal(tpl, r); render(); };
    box.querySelector('#mk').onclick = async () => {
      modal(`<div class="ritual" style="text-align:center"><div class="sigil"></div></div><p class="story" style="text-align:center">⚒ Temirchi bolg'asi ko'tarildi...</p>`);
      snd('chest');
      let res; try { res = await api('craft_item', { tpl, r }); } catch (e) { return itemModal(tpl, r); }
      C.have = res.have;
      setTimeout(() => {
        haptic(res.success ? 'success' : 'err');
        if (res.item.rarity >= 3) snd('legend'); else snd(res.success ? 'gem' : 'lose');
        modal(`<h2>${res.success ? '✨ Muvaffaqiyat!' : '💥 Kamyoblik pasaydi...'}</h2><div class="reveal">${card(res.item, { big: true })}</div>${unlockHtml(res.unlock)}
          <div class="grid2" style="margin-top:12px"><button class="btn" onclick="closeModal();go('inv')">🎒 Inventar</button><button class="btn main" id="again">⚒ Yana</button></div>`);
        $('#again').onclick = () => itemModal(tpl, r);
        render();
      }, 1400);
    };
  }

  /* ---------- birlashtirish ---------- */
  async function tFuse() {
    body().innerHTML = '<div class="loader"><div class="sigil"></div></div>';
    const inv = (await api('inventory')).items;
    const g = {};
    inv.forEach(n => { const k = n.tpl + '|' + n.rarity; (g[k] = g[k] || []).push(n); });
    const groups = Object.values(g).sort((a, b) => b.length - a.length || b[0].rarity - a[0].rarity);
    body().innerHTML = `<div class="panel"><b>🔀 Birlashtirish</b><p class="muted" style="margin:6px 0 0">3 ta <b>bir xil</b> buyumni (bir xil kamyoblikda) eritib — 1 ta keyingi kamyoblikdagi buyum oling. Kuchaytirish (+) yarmi saqlanadi. Faqat <b style="color:var(--r3)">Afsonaviy</b>gacha — Mifik va Taqiqlangan faqat yasaladi yoki bossdan tushadi.</p></div>
      ${groups.length ? groups.map(ns => {
        const n = ns[0], free = ns.filter(x => !x.equipped && !x.locked), can = free.length >= 3 && n.rarity < C.fuse_max;
        return `<div class="rec-row ${can ? 'can' : ''}" style="--c:var(--r${n.rarity})"><div class="rr-out"><span style="background-image:url('${n.img}')" class="fimg"></span><b>${ns.length}/3</b></div>
          <div class="rr-mid"><b>${n.slot_emoji} ${esc(n.name)}</b><small style="color:${n.color}">${esc(n.rarity_name)}${n.rarity < C.fuse_max ? ' → ' + esc(C.rarities[n.rarity + 1].name) : ' · maksimal'}</small>
          ${free.length < ns.length ? `<small class="muted">${ns.length - free.length} tasi kiyilgan/bozorda</small>` : ''}</div>
          <div class="rr-act"><button class="btn ${can ? 'main' : ''}" data-fuse="${free.slice().sort((a, b) => b.plus - a.plus).slice(0, 3).map(x => x.id).join(',')}" ${can ? '' : 'disabled'}>🔀</button></div></div>`;
      }).join('') : '<div class="empty">Inventar bo\'sh.</div>'}`;
    body().querySelectorAll('[data-fuse]').forEach(b => b.onclick = async () => {
      if (!await confirmBox('3 ta buyum eritilib, 1 ta kamyobroq buyum yasaladi. Davom etasizmi?')) return;
      const r = await api('fuse', { ids: b.dataset.fuse.split(',').map(Number) });
      haptic('success'); snd(r.item.rarity >= 3 ? 'legend' : 'gem');
      modal(`<h2>🔀 Birlashtirildi!</h2><div class="reveal">${card(r.item, { big: true })}</div><p class="muted">🪙 -${fmt(r.gold)}</p>`);
      tFuse();
    });
  }
})();
