(() => {
  const tg = window.Telegram && window.Telegram.WebApp;
  const API = '../api.php';
  const $ = (id) => document.getElementById(id);
  let me = null;
  let currentSeries = null;
  let episodesCache = [];
  let currentIndex = -1;

  if (tg) {
    tg.ready();
    tg.expand();
  }

  // Demo rejim: Telegram'dan tashqarida ?demo=1 bilan ochilsa, server o'rniga namunaviy ma'lumotlar
  const DEMO = !(tg && tg.initData) && new URLSearchParams(location.search).has('demo');
  const demoState = { premium: false };
  const demoEpisodes = {
    1: [[1, 'Qirol qayta tug\'ildi', false], [2, 'Kechasi beshikdan qochish', false], [3, 'Sehr sirlari', true],
        [4, 'Onaning kundaligi', true], [5, 'Otasining sehri', true]],
    2: [[1, 'Ragnarok boshlandi', false], [2, 'Qora libosli jangchi', true], [3, 'Jeon kim?', true]],
  };
  function demoApi(action, extra) {
    const premium = demoState.premium;
    switch (action) {
      case 'me': return { id: 1, name: 'Demo', premium, premium_until: premium ? Date.now() / 1000 + 30 * 86400 : null, price_stars: 100, premium_days: 30 };
      case 'catalog': return { series: [
        { id: 1, title: 'Oxiridan keyingi boshlanish', description: 'Qirol o\'ldi... va chaqaloq bo\'lib qayta tug\'ildi!', cover_url: 'demo/c1.jpg', episode_count: 5 },
        { id: 2, title: 'Afsonaviy buyum qo\'lga kiritildi', description: 'D-darajali jangchi va sirli tizim.', cover_url: 'demo/c2.jpg', episode_count: 3 },
      ] };
      case 'episodes': return { episodes: demoEpisodes[extra.series_id].map(([n, t, p], i) => ({ id: extra.series_id * 100 + n, number: n, title: t, premium: p, locked: p && !premium, ready: true })) };
      case 'watch': {
        const e = extra.episode_id;
        const sid = Math.floor(e / 100), n = e % 100;
        const ep = demoEpisodes[sid].find(([num]) => num === n);
        return { url: 'webapp/demo/clip.mp4', title: (sid === 1 ? 'Oxiridan keyingi boshlanish' : 'Afsonaviy buyum') + ' — ' + n + '-qism', subtitle: ep ? ep[1] : '' };
      }
      case 'invoice': return { url: 'demo' };
    }
  }

  async function api(action, extra = {}) {
    if (DEMO) {
      await new Promise((r) => setTimeout(r, 150));
      return demoApi(action, extra);
    }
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
    episodesCache = episodes;
    const box = $('episodes');
    box.innerHTML = episodes.length ? '' : '<p class="muted">Qismlar tez orada qo\'shiladi.</p>';
    for (const e of episodes) {
      const el = document.createElement('div');
      el.className = 'ep' + (e.locked ? ' locked' : '');
      const tag = !e.ready ? '<span class="tag soon">Tez orada</span>'
        : !e.premium ? '<span class="tag free">Bepul</span>' : (e.locked ? '<span class="tag">🔒 Premium</span>' : '<span class="tag">⭐</span>');
      el.innerHTML = `<span class="num">${e.number}</span><span class="title">${esc(e.title || e.number + '-qism')}</span>${tag}`;
      el.onclick = () => watch(episodes.indexOf(e));
      box.appendChild(el);
    }
  }

  function stopPlayer() {
    const v = $('player');
    v.pause();
    v.removeAttribute('src');
    v.load();
  }

  function backToCatalog() {
    // pleyerdan — seriyaga, seriyadan — katalogga
    if (!$('playerView').classList.contains('hidden')) {
      stopPlayer();
      $('playerView').classList.add('hidden');
      $('seriesView').classList.remove('hidden');
      return loadEpisodes();
    }
    $('seriesView').classList.add('hidden');
    $('catalogView').classList.remove('hidden');
    if (tg) tg.BackButton.hide();
  }

  async function watch(i) {
    const e = episodesCache[i];
    if (!e) return;
    if (!e.ready) return toast('Bu qism tez orada qo\'shiladi');
    if (e.locked) return buy();
    try {
      const r = await api('watch', { episode_id: e.id });
      currentIndex = i;
      const v = $('player');
      v.src = new URL(r.url, new URL(API, location.href)).href;
      $('playerTitle').textContent = r.title;
      $('playerSub').textContent = r.subtitle || '';
      $('seriesView').classList.add('hidden');
      $('catalogView').classList.add('hidden');
      $('playerView').classList.remove('hidden');
      $('prevBtn').disabled = i <= 0;
      $('nextBtn').disabled = i >= episodesCache.length - 1;
      window.scrollTo(0, 0);
      if (tg) tg.BackButton.show();
      v.play().catch(() => {});
    } catch (err) {
      if (err.data && err.data.need_premium) return buy();
      toast(err.message);
    }
  }

  async function buy() {
    if (DEMO) {
      if (!confirm('Demo: 100 ⭐ evaziga 30 kunlik Premium sotib olinsinmi?')) return;
      demoState.premium = true;
      me = await api('me');
      renderStatus();
      if (currentSeries) loadEpisodes();
      return toast('✅ Premium faollashdi! (demo)');
    }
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
    $('player').addEventListener('contextmenu', (ev) => ev.preventDefault());
    $('player').addEventListener('ended', () => { if (currentIndex < episodesCache.length - 1) toast('Keyingi qism uchun «Keyingi qism →» ni bosing'); });
    $('prevBtn').onclick = () => { stopPlayer(); watch(currentIndex - 1); };
    $('nextBtn').onclick = () => { stopPlayer(); watch(currentIndex + 1); };
    if (DEMO) {
      $('buyBtn').onclick = buy;
      document.addEventListener('keydown', (e) => e.key === 'Escape' && backToCatalog());
      document.querySelector('.brand').onclick = backToCatalog;
      me = await api('me');
      renderStatus();
      return loadCatalog();
    }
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
