/* 👑 Admin panel (faqat adminlarga ko'rinadi). app.js dagi api/toast/modal/esc/fmt dan foydalanadi. */
(function () {
  const TABS = [['stats', '📊 Statistika'], ['players', '👥 O\'yinchilar'], ['pay', '💳 To\'lovlar'], ['art', '🎨 Rasmlar'], ['settings', '⚙️ Sozlamalar'], ['msg', '📣 Xabar']];
  const A = { tab: 'stats', q: '', sort: 'seen', payStatus: 'pending', artKind: 'item', artFilter: '' };
  const KIND = { item: '⚔️ Qurollar', mon: '👹 Maxluqlar', loc: '🌍 Fonlar', abil: '🔮 Qobiliyatlar', hero: '🧙 Qahramonlar', chest: '🎁 Sandiqlar' };
  const SRC = { custom: ['🖼', 'Yuklangan', '#3fdc7a'], ai: ['🤖', 'AI', '#7cc0ff'], svg: ['✏️', 'Chizma', '#c79bff'], auto: ['⏳', 'Avto', '#9a93b8'] };
  const ago = t => { if (!t) return '—'; const s = Date.now() / 1000 - t; return s < 60 ? 'hozir' : s < 3600 ? Math.floor(s / 60) + ' daq' : s < 86400 ? Math.floor(s / 3600) + ' soat' : Math.floor(s / 86400) + ' kun'; };

  async function render(view) {
    view.innerHTML = `<div class="adm"><div class="row between"><h2>👑 Admin panel</h2><button class="btn" data-go="home">↩️</button></div>
      <div class="tabs">${TABS.map(([k, t]) => `<button data-at="${k}" class="${A.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <div id="adm-body"><div class="loader" style="padding:30px"><div class="sigil"></div></div></div></div>`;
    view.querySelectorAll('[data-at]').forEach(b => b.onclick = () => { A.tab = b.dataset.at; render(view); });
    const body = view.querySelector('#adm-body');
    try { await ({ stats, players, pay, art, settings, msg })[A.tab](body, view); }
    catch (e) { body.innerHTML = `<div class="empty">⚠️ ${esc(e.message || 'Xato')}</div>`; }
  }

  // ---------- 📊 Statistika ----------
  async function stats(body) {
    const s = await api('adm_stats');
    const tile = (v, l, c) => `<div class="stat"><b style="${c ? 'color:' + c : ''}">${v}</b><small>${l}</small></div>`;
    body.innerHTML = `
      <div class="panel"><div class="stats">
        ${tile(fmt(s.players), '👥 O\'yinchi')}${tile(fmt(s.active24), '🟢 24 soatda')}${tile(fmt(s.online), '⚡ Hozir onlayn', '#3fdc7a')}
        ${tile(fmt(s.new_today), '🆕 Bugun yangi')}${tile(fmt(s.in_world), '🗺 Dunyoda')}${tile(fmt(s.banned), '⛔ Bloklangan')}
      </div></div>
      <div class="panel"><h3>💰 Daromad</h3><div class="stats">
        ${tile(fmt(s.donate_today), 'so\'m bugun', '#ffd84d')}${tile(fmt(s.donate_total), 'so\'m jami', '#ffd84d')}${tile(fmt(s.stars_total) + ' ⭐', 'Stars jami')}
      </div>${s.pending ? `<button class="btn gold block" style="margin-top:10px" id="go-pay">⏳ ${s.pending} ta kutilayotgan to'lov</button>` : ''}</div>
      <div class="panel"><h3>💠 Iqtisod</h3><div class="stats">
        ${tile(fmt(s.nfts), 'NFT')}${tile(fmt(s.nft_rare), '🔴⚫ Mifik+')}${tile(fmt(s.market), '🏪 Bozorda')}
        ${tile(fmt(s.gold_total), '🪙 Oltin')}${tile(fmt(s.gems_total), '💎 Kristall')}${tile(s.version, '📦 Versiya')}
      </div></div>
      <div class="panel"><h3>⭐ Darajalar</h3>${s.top_levels.map(l => `<div class="lbl"><span>Lv ${l.level}</span><span>${l.c} ta</span></div><div class="bar prog"><i style="width:${Math.min(100, l.c / Math.max(...s.top_levels.map(x => x.c)) * 100)}%"></i></div>`).join('') || '<div class="empty">—</div>'}</div>`;
    const gp = body.querySelector('#go-pay'); if (gp) gp.onclick = () => { A.tab = 'pay'; render(document.querySelector('#view')); };
  }

  // ---------- 👥 O'yinchilar ----------
  async function players(body) {
    body.innerHTML = `<div class="row"><input id="aq" placeholder="ID, ism yoki @username" value="${esc(A.q)}"><select id="as" style="width:auto">${[['seen', 'Oxirgi'], ['level', 'Daraja'], ['new', 'Yangi'], ['gold', 'Oltin'], ['donate', 'Donat']].map(([k, t]) => `<option value="${k}" ${A.sort === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div><div id="al" style="margin-top:10px"></div>`;
    const load = async () => {
      const r = await api('adm_players', { q: A.q, sort: A.sort });
      body.querySelector('#al').innerHTML = r.list.map(p => `<div class="lb" data-pid="${p.id}"><div class="x"><b>${esc(p.name || p.first_name || '—')}</b> ${p.banned ? '<span class="pill" style="border-color:#ff4d6d">⛔</span>' : ''}<br>
        <small>🆔 ${p.id}${p.username ? ' · @' + esc(p.username) : ''} · Lv ${p.level} · 🪙 ${fmt(p.gold)} · 💎 ${fmt(p.gems)} · 💠 ${p.nfts}${p.donated ? ' · 💰 ' + fmt(p.donated) : ''} · ${ago(p.seen_at)}</small></div><span>›</span></div>`).join('') || '<div class="empty">Topilmadi</div>';
      body.querySelectorAll('[data-pid]').forEach(el => el.onclick = () => editPlayer(r.list.find(p => p.id == el.dataset.pid), load));
    };
    let t; body.querySelector('#aq').oninput = e => { A.q = e.target.value; clearTimeout(t); t = setTimeout(load, 350); };
    body.querySelector('#as').onchange = e => { A.sort = e.target.value; load(); };
    load();
  }
  async function editPlayer(p, reload) {
    const items = (await api('adm_items')).items;
    modal(`<h2>${esc(p.name || p.first_name)}</h2><p class="muted">🆔 ${p.id} · Lv ${p.level} · ${esc(p.ability || 'uyg\'onmagan')} ${p.ability_stage ? '(' + p.ability_stage + '/4)' : ''}</p>
      <div class="panel"><h3>➕ Berish / olish</h3><p class="muted" style="margin-top:-6px">Manfiy son — olib qo'yish</p>
        <div class="grid2"><label>🪙 Oltin<input type="number" id="pe-gold" placeholder="0"></label><label>💎 Kristall<input type="number" id="pe-gems" placeholder="0"></label>
        <label>🧪 Ichimlik<input type="number" id="pe-potions" placeholder="0"></label><label>⚡ Energiya<input type="number" id="pe-energy" placeholder="0"></label></div>
        <label>⭐ Daraja (o'rnatish)<input type="number" id="pe-level" placeholder="${p.level}"></label>
        <label>✉️ O'yinchiga xabar (ixtiyoriy)<input id="pe-note" placeholder="Masalan: Bayram sovg'asi!"></label>
        <button class="btn main block" id="pe-save" style="margin-top:8px">💾 Saqlash</button></div>
      <div class="panel"><h3>🎁 NFT sovg'a qilish</h3>
        <select id="pe-tpl">${items.map(i => `<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select>
        <div class="tabs" style="margin-top:8px" id="pe-r">${['⚪ Oddiy', '🔵 Noyob', '🟣 Epik', '🟡 Afsonaviy', '🔴 Mifik', '⚫ Taqiqlangan'].map((t, i) => `<button data-r="${i}" class="${i === 3 ? 'on' : ''}">${t}</button>`).join('')}</div>
        <button class="btn gold block" id="pe-nft">🎁 Berish</button></div>
      <button class="btn ${p.banned ? 'main' : 'red'} block" id="pe-ban">${p.banned ? '✅ Blokdan chiqarish' : '⛔ Bloklash'}</button>`);
    let rr = 3;
    document.querySelectorAll('#pe-r [data-r]').forEach(b => b.onclick = () => { rr = +b.dataset.r; document.querySelectorAll('#pe-r [data-r]').forEach(x => x.classList.toggle('on', x === b)); });
    const v = id => +(document.getElementById(id).value || 0);
    document.getElementById('pe-save').onclick = async () => {
      await api('adm_player_edit', { id: p.id, gold: v('pe-gold'), gems: v('pe-gems'), potions: v('pe-potions'), energy: v('pe-energy'), level: v('pe-level') || undefined, notify: document.getElementById('pe-note').value });
      toast('✅ Saqlandi'); closeModal(); reload();
    };
    document.getElementById('pe-nft').onclick = async () => { const r = await api('adm_give_nft', { id: p.id, tpl: document.getElementById('pe-tpl').value, rarity: rr }); toast('🎁 ' + r.item.name + ' berildi'); };
    document.getElementById('pe-ban').onclick = async () => { await api('adm_player_edit', { id: p.id, banned: !p.banned }); toast(p.banned ? 'Blokdan chiqarildi' : '⛔ Bloklandi'); closeModal(); reload(); };
  }

  // ---------- 💳 To'lovlar ----------
  async function pay(body) {
    const r = await api('adm_invoices', { status: A.payStatus });
    const ST = { pending: ['⏳', '#ffd84d'], paid: ['✅', '#3fdc7a'], expired: ['⌛', '#9a93b8'], cancelled: ['✕', '#ff6b81'] };
    body.innerHTML = `<div class="tabs">${[['pending', '⏳ Kutilmoqda'], ['paid', '✅ To\'langan'], ['all', 'Hammasi']].map(([k, t]) => `<button data-ps="${k}" class="${A.payStatus === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <p class="muted" style="margin-top:-4px">Humobot xabari kelmasa ham, pul tushganini ko'rsangiz — ✅ bosing.</p>
      ${r.list.map(i => `<div class="lb"><div class="x"><b style="color:${ST[i.status][1]}">${ST[i.status][0]} ${fmt(i.amount)} ${i.method === 'stars' ? '⭐' : 'so\'m'}</b> → 💎 ${fmt(i.gems)}<br>
        <small>#${i.id} · ${esc(i.name || i.player_id)} · ${new Date(i.created_at * 1000).toLocaleString()}</small></div>
        ${i.status === 'pending' ? `<div class="row"><button class="btn gold" data-ok="${i.id}">✅</button><button class="btn" data-no="${i.id}">✕</button></div>` : ''}</div>`).join('') || '<div class="empty">Ro\'yxat bo\'sh</div>'}`;
    body.querySelectorAll('[data-ps]').forEach(b => b.onclick = () => { A.payStatus = b.dataset.ps; pay(body); });
    body.querySelectorAll('[data-ok]').forEach(b => b.onclick = async () => { await api('adm_invoice_confirm', { id: +b.dataset.ok }); toast('✅ Tasdiqlandi, kristallar berildi'); pay(body); });
    body.querySelectorAll('[data-no]').forEach(b => b.onclick = async () => { await api('adm_invoice_cancel', { id: +b.dataset.no }); toast('Bekor qilindi'); pay(body); });
  }

  // ---------- 🎨 Rasmlar ----------
  async function art(body) {
    const r = await api('adm_art');
    const job = r.job || {};
    const list = r.list.filter(a => a.k === A.artKind && (!A.artFilter || a.name.toLowerCase().includes(A.artFilter.toLowerCase())));
    const counts = r.list.reduce((m, a) => (m[a.src] = (m[a.src] || 0) + 1, m), {});
    body.innerHTML = `
      <div class="panel"><div class="row between"><b>Manba: ${{ gemini: '🟦 Google Gemini', cloudflare: '☁️ Cloudflare FLUX', pollinations_pro: '🌸 Pollinations Pro', pollinations: '🌸 pollinations (bepul)' }[r.provider]}</b><small>${Object.entries(counts).map(([k, v]) => SRC[k][0] + ' ' + v).join(' · ')}</small></div>
        ${job.running ? `<div class="lbl"><span>🎨 Chizilmoqda...</span><span>${job.done}/${job.total}</span></div><div class="bar prog"><i style="width:${job.done / job.total * 100}%"></i></div>` : ''}
        <div class="grid2" style="margin-top:10px"><button class="btn main" id="ag">🤖 Yetishmaganlarini AI bilan chizish</button><button class="btn" id="at">🧪 Sinov rasmi</button></div>
        <p class="muted" style="margin:8px 0 0">💡 Leonardo / Bing / Higgsfield'da chizing: rasm ostidagi <b>📋 Prompt</b>ni nusxalang, saytga qo'ying, tayyor rasmni <b>⬆️ Yuklash</b> bilan qo'ying.</p></div>
      <div class="tabs">${Object.entries(KIND).map(([k, t]) => `<button data-ak="${k}" class="${A.artKind === k ? 'on' : ''}">${t}</button>`).join('')}</div>
      <input id="af" placeholder="🔍 Qidirish" value="${esc(A.artFilter)}" style="margin-bottom:10px">
      <div class="cards">${list.map((a, i) => `<div class="card r${a.k === 'item' ? a.r : 0}"><div class="in">
        <div class="img" style="background-image:url('${a.url}')"><span class="rb" style="background:${SRC[a.src][2]}">${SRC[a.src][0]} ${SRC[a.src][1]}</span></div>
        <div class="bd"><div class="nm">${esc(a.name)}</div>
        <div class="row" style="gap:4px;margin-top:6px;flex-wrap:wrap"><button class="btn" style="padding:6px 8px;font-size:11px" data-cp="${i}">📋 Prompt</button>
        <button class="btn gold" style="padding:6px 8px;font-size:11px" data-up="${i}">⬆️ Yuklash</button>${a.src === 'custom' ? `<button class="btn" style="padding:6px 8px;font-size:11px" data-rs="${i}">↺</button>` : ''}</div></div></div></div>`).join('')}</div>
      <input type="file" id="afile" accept="image/*" hidden>`;
    body.querySelectorAll('[data-ak]').forEach(b => b.onclick = () => { A.artKind = b.dataset.ak; art(body); });
    let t; body.querySelector('#af').oninput = e => { A.artFilter = e.target.value; clearTimeout(t); t = setTimeout(() => art(body), 400); };
    body.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => {
      const a = list[+b.dataset.cp];
      const text = a.prompt + (a.k === 'mon' ? ', isolated on plain dark background, full body' : '') + ', ultra detailed 3D render, unreal engine 5, octane render, 8k';
      modal(`<h3>📋 ${esc(a.name)}</h3><p class="muted">Leonardo / Bing / Higgsfield / Gemini'ga qo'ying:</p><textarea id="ptxt" style="width:100%;height:180px;background:#0006;color:var(--text);border:1px solid var(--line);border-radius:12px;padding:10px;font:13px/1.4 Inter,sans-serif">${esc(text)}</textarea>
        <button class="btn main block" id="pcopy" style="margin-top:8px">📋 Nusxalash</button>
        <p class="muted">Yoki botga rasm yuborib izohga yozing: <code>/art ${a.k} ${esc(a.id)}${a.k === 'item' ? ' ' + a.r : ''}</code></p>`);
      document.getElementById('pcopy').onclick = () => { const ta = document.getElementById('ptxt'); ta.select(); try { navigator.clipboard.writeText(text); } catch (e) { document.execCommand('copy'); } toast('📋 Nusxalandi'); };
    });
    const file = body.querySelector('#afile');
    let target = null;
    body.querySelectorAll('[data-up]').forEach(b => b.onclick = () => { target = list[+b.dataset.up]; file.value = ''; file.click(); });
    file.onchange = async () => {
      const f = file.files[0]; if (!f || !target) return;
      let all = false;
      if (target.k === 'item') all = await new Promise(res => { modal(`<h3>⬆️ ${esc(target.name)}</h3><p>Rasmni qaysi kamyobliklarga qo'yamiz?</p><div class="grid2"><button class="btn" id="u1">Faqat shunga</button><button class="btn main" id="u6">Hammasiga (6 ta)</button></div>`); document.getElementById('u1').onclick = () => { closeModal(); res(false); }; document.getElementById('u6').onclick = () => { closeModal(); res(true); }; });
      toast('⬆️ Yuklanmoqda...');
      const data = await shrink(f);
      await api('adm_art_upload', { k: target.k, id: target.id, r: all ? -1 : target.r, data });
      toast('✅ Rasm qo\'yildi'); art(body);
    };
    body.querySelectorAll('[data-rs]').forEach(b => b.onclick = async () => { const a = list[+b.dataset.rs]; await api('adm_art_reset', { k: a.k, id: a.id, r: a.r }); toast('↺ Asl rasm qaytarildi'); art(body); });
    body.querySelector('#ag').onclick = async () => { await api('adm_art_generate', {}); toast('🎨 Boshlandi — jarayon shu yerda va botda ko\'rinadi'); setTimeout(() => art(body), 3000); };
    body.querySelector('#at').onclick = async () => {
      toast('🧪 Chizilmoqda... (30 soniyagacha)');
      try { const x = await api('adm_test_art', {}); modal(`<h3>🧪 Sinov: ${esc(x.provider)}</h3><img src="${x.image}" style="width:100%;border-radius:14px">`); } catch (e) {}
    };
  }
  // Katta rasmni yuklashdan oldin kichraytirish
  function shrink(file) {
    return new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => {
        const im = new Image();
        im.onload = () => { const s = Math.min(1, 1024 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.9)); };
        im.onerror = rej; im.src = fr.result;
      };
      fr.onerror = rej; fr.readAsDataURL(file);
    });
  }

  // ---------- ⚙️ Sozlamalar ----------
  async function settings(body) {
    const s = await api('adm_settings');
    body.innerHTML = `
      <div class="panel"><h3>💳 Donat kartasi</h3>
        <input id="s-card" placeholder="9860 1234 5678 9012" value="${esc(s.card_number)}" inputmode="numeric"><div style="height:8px"></div>
        <input id="s-holder" placeholder="Ism Familiya" value="${esc(s.card_holder)}">
        <label class="row" style="margin-top:10px"><input type="checkbox" id="s-stars" style="width:auto" ${s.stars ? 'checked' : ''}> ⭐ Telegram Stars to'lovi</label>
        <p class="muted">To'lov kanali: ${s.listen_chat_id ? '✅ ulangan (' + s.listen_chat_id + ')' : '❗ botni Humobot kanaliga admin qiling'}</p>
        <div class="copy" id="s-pay" style="font-size:11px">🔗 ${esc(s.pay_url)}</div><small>Boshqa botlaringiz uchun HTTP to'lov manzili (bosib nusxalang)</small></div>
      <div class="panel"><h3>🎨 AI rasm manbalari</h3>
        <p class="muted">Hozir: <b>${esc(s.provider)}</b></p>
        <label>🌸 Pollinations kaliti ${s.pollinations ? '(' + esc(s.pollinations) + ')' : ''}<input id="s-pk" placeholder="sk_... yoki pk_..." autocomplete="off"></label>
        <label>🌸 Pollinations modeli<select id="s-pm">${['flux', 'turbo', 'kontext', 'gptimage', 'seedream', 'nanobanana'].concat(['flux', 'turbo', 'kontext', 'gptimage', 'seedream', 'nanobanana'].includes(s.poll_model) ? [] : [s.poll_model]).map(m => `<option ${s.poll_model === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <label>🟦 Google Gemini kaliti ${s.gemini ? '(' + esc(s.gemini) + ')' : ''}<input id="s-gem" placeholder="AIza... yoki AQ..." autocomplete="off"></label>
        <label style="margin-top:8px;display:block">☁️ Cloudflare ${s.cloudflare ? '(' + esc(s.cloudflare) + ')' : ''}</label>
        <div class="grid2"><input id="s-cfa" placeholder="Account ID" autocomplete="off"><input id="s-cft" placeholder="API Token" autocomplete="off"></div>
        ${s.pollinations ? '<button class="btn" id="s-pkoff" style="margin-top:8px;width:100%">Pollinations kalitini o\'chirish</button>' : ''}
        <div class="grid2" style="margin-top:8px">${s.gemini ? '<button class="btn" id="s-gemoff">Gemini o\'chirish</button>' : '<span></span>'}${s.cloudflare ? '<button class="btn" id="s-cfoff">Cloudflare o\'chirish</button>' : ''}</div></div>
      <div class="panel"><h3>🔄 Yangilash</h3><label>GitHub branch (bo'sh = avtomatik)<input id="s-branch" value="${esc(s.update_branch)}" placeholder="main"></label></div>
      <button class="btn main block" id="s-save">💾 Saqlash</button>
      <p class="muted" style="text-align:center">🌐 ${esc(s.base_url)} · 🤖 @${esc(s.bot)}</p>`;
    body.querySelector('#s-pay').onclick = () => { try { navigator.clipboard.writeText(s.pay_url); } catch (e) {} toast('📋 Nusxalandi'); };
    const g = id => body.querySelector(id);
    g('#s-save').onclick = async () => {
      await api('adm_settings_save', { card_number: g('#s-card').value, card_holder: g('#s-holder').value, stars: g('#s-stars').checked, update_branch: g('#s-branch').value,
        poll_key: g('#s-pk').value.trim() || undefined, poll_model: g('#s-pm').value,
        gemini: g('#s-gem').value.trim() || undefined, cf_account: g('#s-cfa').value.trim() || undefined, cf_token: g('#s-cft').value.trim() || undefined });
      toast('✅ Saqlandi'); settings(body);
    };
    if (g('#s-pkoff')) g('#s-pkoff').onclick = async () => { await api('adm_settings_save', { poll_key: 'off' }); toast('Pollinations kaliti o\'chirildi'); settings(body); };
    if (g('#s-gemoff')) g('#s-gemoff').onclick = async () => { await api('adm_settings_save', { gemini: 'off' }); toast('Gemini o\'chirildi'); settings(body); };
    if (g('#s-cfoff')) g('#s-cfoff').onclick = async () => { await api('adm_settings_save', { cloudflare: 'off' }); toast('Cloudflare o\'chirildi'); settings(body); };
  }

  // ---------- 📣 Xabar va yangilash ----------
  async function msg(body) {
    body.innerHTML = `
      <div class="panel"><h3>📣 Barcha o'yinchilarga xabar</h3>
        <textarea id="m-text" style="width:100%;height:140px;background:#0006;color:var(--text);border:1px solid var(--line);border-radius:12px;padding:10px;font:14px Inter,sans-serif" placeholder="Masalan: 🎉 Bugun kechqurun 20:00 da dunyo bossi!"></textarea>
        <p class="muted">HTML: &lt;b&gt;qalin&lt;/b&gt;, &lt;i&gt;kursiv&lt;/i&gt;. Ostida «🎮 O'yinni ochish» tugmasi bo'ladi.</p>
        <button class="btn main block" id="m-send">📣 Yuborish</button></div>
      <div class="panel"><h3>🔄 Kodni yangilash</h3><p class="muted">GitHub'dan eng so'nggi versiyani yuklaydi, menyularni yangilaydi va o'yinchilarga xabar beradi (/yangilash bilan bir xil).</p>
        <button class="btn gold block" id="m-upd">🔄 Hozir yangilash</button></div>`;
    body.querySelector('#m-send').onclick = async () => {
      const text = body.querySelector('#m-text').value.trim(); if (!text) return toast('Matn yozing', true);
      if (!body.querySelector('#m-send').dataset.sure) { body.querySelector('#m-send').dataset.sure = 1; body.querySelector('#m-send').textContent = '❗ Hammaga yuborilsinmi? Yana bosing'; return; }
      await api('adm_broadcast', { text }); toast('📣 Yuborilmoqda — natija botga keladi');
      body.querySelector('#m-send').textContent = '📣 Yuborish'; delete body.querySelector('#m-send').dataset.sure;
    };
    body.querySelector('#m-upd').onclick = async () => { await api('adm_update', {}); toast('🔄 Yangilanish boshlandi — natija botga keladi'); };
  }

  window.Admin = { render };
})();
