(() => {
  const tg = window.Telegram && window.Telegram.WebApp;
  const API = '../api.php';
  const $ = (id) => document.getElementById(id);
  let me = null;
  let currentSeries = null;

  if (tg) {
    tg.ready();
    tg.expand();
  }

  async function api(action, extra = {}) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, initData: tg ? tg.initData : '', ...extra }),
    });
    const data = await res.json().catch(() => ({ error: 'Server javob bermadi' }));
    if (!res.ok) throw Object.assign(new Error(data.error || 'Xato'), { data, status: res.status });
    return data;
  }

  function toast(text, ms = 2600) {
    const t = $('toast');
    t.textContent = text;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.add('hidden'), ms);
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderStatus() {
    const st = $('status');
    if (me.premium) {
      const d = new Date(me.premium_until * 1000).toLocaleDateString('uz-UZ');
      st.textContent = `⭐ Premium · ${d} gacha`;
      st.classList.add('premium');
      $('premiumBanner').classList.add('hidden');
    } else {
      st.textContent = 'Bepul rejim';
      st.classList.remove('premium');
      $('bannerText').textContent = `${me.premium_days} kun — ${me.price_stars} ⭐. Barcha qismlar ochiladi`;
      $('premiumBanner').classList.remove('hidden');
    }
  }

  async function loadCatalog() {
    const { series } = await api('catalog');
    const box = $('catalog');
    box.innerHTML = '';
    $('emptyCatalog').classList.toggle('hidden', series.length > 0);
    for (const s of series) {
      const el = document.createElement('div');
      el.className = 'card';
      el.innerHTML = `<img src="${esc(s.cover_url)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">
        <div class="t">${esc(s.title)}</div><div class="n">${s.episode_count} qism</div>`;
      el.onclick = () => openSeries(s);
      box.appendChild(el);
    }
  }

  async function openSeries(s) {
    currentSeries = s;
    $('catalogView').classList.add('hidden');
    $('seriesView').classList.remove('hidden');
    $('seriesTitle').textContent = s.title;
    $('seriesDesc').textContent = s.description;
    $('seriesCover').src = s.cover_url;
    if (tg) {
      tg.BackButton.show();
    }
    await loadEpisodes();
  }

  async function loadEpisodes() {
    const { episodes } = await api('episodes', { series_id: currentSeries.id });
    const box = $('episodes');
    box.innerHTML = episodes.length ? '' : '<p class="muted">Qismlar tez orada qo\'shiladi.</p>';
    for (const e of episodes) {
      const el = document.createElement('div');
      el.className = 'ep' + (e.locked ? ' locked' : '');
      const tag = !e.premium ? '<span class="tag free">Bepul</span>' : (e.locked ? '<span class="tag">🔒 Premium</span>' : '<span class="tag">⭐</span>');
      el.innerHTML = `<span class="num">${e.number}</span><span class="title">${esc(e.title || e.number + '-qism')}</span>${tag}`;
      el.onclick = () => watch(e);
      box.appendChild(el);
    }
  }

  function backToCatalog() {
    $('seriesView').classList.add('hidden');
    $('catalogView').classList.remove('hidden');
    if (tg) tg.BackButton.hide();
  }

  async function watch(e) {
    if (e.locked) return buy();
    try {
      await api('watch', { episode_id: e.id });
      if (tg) tg.HapticFeedback && tg.HapticFeedback.notificationOccurred('success');
      toast('🎬 Video bot chatiga yuborildi!');
      if (tg) setTimeout(() => tg.close(), 1200);
    } catch (err) {
      if (err.data && err.data.need_premium) return buy();
      toast(err.message);
    }
  }

  async function buy() {
    try {
      const { url } = await api('invoice');
      if (!tg) return (window.location.href = url);
      tg.openInvoice(url, async (status) => {
        if (status === 'paid') {
          toast('✅ Premium faollashdi!');
          // to'lov webhook orqali qayd etiladi — biroz kutib holatni yangilaymiz
          for (let i = 0; i < 5; i++) {
            await new Promise((r) => setTimeout(r, 1500));
            me = await api('me');
            if (me.premium) break;
          }
          renderStatus();
          if (currentSeries) loadEpisodes();
        } else if (status === 'failed') {
          toast('To\'lov amalga oshmadi');
        }
      });
    } catch (err) {
      toast(err.message);
    }
  }

  async function init() {
    if (!tg || !tg.initData) {
      $('status').textContent = '';
      $('catalog').innerHTML = '<p class="muted">Bu ilovani Telegram bot orqali oching.</p>';
      return;
    }
    tg.BackButton.onClick(backToCatalog);
    $('buyBtn').onclick = buy;
    try {
      me = await api('me');
      renderStatus();
      await loadCatalog();
    } catch (err) {
      toast(err.message, 5000);
    }
  }

  init();
})();
