/* TilVideo — YouTube videolari orqali til o'rganish
 * Interaktiv subtitrlar, so'z tarjimasi, shaxsiy lug'at va kartochkalar.
 */
'use strict';

/* ================= TILLAR ================= */
const LANGS = {
  en: 'Ingliz', ru: 'Rus', de: 'Nemis', fr: 'Fransuz', es: 'Ispan', it: 'Italyan',
  tr: 'Turk', ko: 'Koreys', ja: 'Yapon', zh: 'Xitoy', ar: 'Arab', pt: 'Portugal'
};
const NATIVE = { uz: "O'zbek", ru: 'Rus', en: 'Ingliz', kk: 'Qozoq', ky: "Qirg'iz", tg: 'Tojik', tr: 'Turk' };
const FLAGS = { en: '🇬🇧', ru: '🇷🇺', de: '🇩🇪', fr: '🇫🇷', es: '🇪🇸', it: '🇮🇹', tr: '🇹🇷', ko: '🇰🇷', ja: '🇯🇵', zh: '🇨🇳', ar: '🇸🇦', pt: '🇵🇹', uz: '🇺🇿', kk: '🇰🇿', ky: '🇰🇬', tg: '🇹🇯' };

// Har bir til uchun qidiruv mavzulari (subtitrli videolar)
const TOPICS = {
  en: ['English stories for beginners', 'BBC Learning English', 'TED-Ed', 'Easy English street interviews', 'English podcast for learners', 'Movie scenes English', 'Kurzgesagt'],
  ru: ['Русский язык для начинающих', 'Easy Russian', 'Russian stories', 'Мультфильмы Смешарики', 'Russian podcast'],
  de: ['Easy German', 'Deutsch lernen A1', 'Nicos Weg', 'German podcast learners', 'Galileo'],
  fr: ['Easy French', 'Français authentique', 'French stories beginners', 'InnerFrench'],
  es: ['Easy Spanish', 'Dreaming Spanish', 'Spanish stories beginners', 'Español con Juan'],
  it: ['Easy Italian', 'Italiano facile', 'Learn Italian with Lucrezia'],
  tr: ['Easy Turkish', 'Türkçe öğren', 'Turkish stories'],
  ko: ['Easy Korean', 'Korean listening practice', 'Talk To Me In Korean'],
  ja: ['Easy Japanese', 'Japanese comprehensible input', 'Nihongo no mori'],
  zh: ['Easy Mandarin', 'Chinese comprehensible input', 'Mandarin Corner'],
  ar: ['Easy Arabic', 'Arabic stories beginners'],
  pt: ['Easy Portuguese', 'Speaking Brazilian']
};

/* ================= SAQLASH ================= */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
};
let settings = store.get('settings', { learn: 'en', native: 'uz', tr: true, autopause: false, loop: false });
let words = store.get('words', {});       // key -> {w, tr, ctx, lang, added, lvl, due, vid, t}
let history = store.get('history', []);   // [{id,title,thumb,pos,at}]
const saveSettings = () => store.set('settings', settings);
const saveWords = () => { store.set('words', words); updateWordCount(); };
const saveHistory = () => store.set('history', history.slice(0, 20));

/* ================= YORDAMCHI ================= */
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function toast(msg, ms = 2200) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('on'), ms);
}
function fmtTime(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function decodeEntities(s) { const ta = document.createElement('textarea'); ta.innerHTML = s; return ta.value; }

/* ---- Native HTTP ko'prigi (CORS cheklovisiz) ---- */
const pending = {};
let reqSeq = 0;
window.__nativeCb = (id, ok, status, body) => {
  const p = pending[id]; if (!p) return; delete pending[id];
  p({ ok, status, body });
};
function http(url, opt = {}) {
  if (window.Native && Native.request) {
    return new Promise(res => {
      const id = 'r' + (++reqSeq); pending[id] = res;
      Native.request(id, url, opt.method || 'GET', JSON.stringify(opt.headers || {}), opt.body || '');
    });
  }
  // Brauzerda sinash uchun zaxira (CORS sabab ko'p hollarda ishlamaydi)
  return fetch(url, { method: opt.method || 'GET', headers: opt.headers, body: opt.body || undefined })
    .then(async r => ({ ok: r.ok, status: r.status, body: await r.text() }))
    .catch(e => ({ ok: false, status: 0, body: String(e) }));
}

/* ================= TARJIMA ================= */
const trCache = new Map();
async function translate(text, sl, tl) {
  const key = sl + '|' + tl + '|' + text;
  if (trCache.has(key)) return trCache.get(key);
  const p = (async () => {
    const r = await http('https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&sl=' + sl + '&tl=' + tl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      body: 'q=' + encodeURIComponent(text)
    });
    if (!r.ok) throw new Error('tarjima ' + r.status);
    const d = JSON.parse(r.body);
    return (d[0] || []).map(x => x[0] || '').join('');
  })();
  trCache.set(key, p);
  p.catch(() => trCache.delete(key));
  return p;
}
// So'z: asosiy tarjima + lug'at variantlari
async function translateWord(word, sl, tl) {
  const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&dt=t&dt=bd&dt=rm&sl=' + sl +
    '&tl=' + tl + '&hl=' + tl + '&q=' + encodeURIComponent(word);
  const r = await http(url);
  if (!r.ok) throw new Error('tarjima ' + r.status);
  const d = JSON.parse(r.body);
  const main = (d[0] || []).map(x => x[0] || '').join('');
  let translit = '';
  (d[0] || []).forEach(x => { if (x && x[3]) translit = x[3]; });
  const alts = (d[1] || []).map(g => ({ pos: g[0], terms: (g[1] || []).slice(0, 6) }));
  return { main, alts, translit };
}

/* ================= SUBTITRLAR ================= */
let cues = [];        // [{start,end,text,tr}]
let cueTracks = [];   // mavjud subtitr yo'llari
let curTrack = null;

async function loadCaptions(videoId) {
  cues = []; cueTracks = []; curTrack = null;
  $('curLine').innerHTML = '<span class="muted">Subtitrlar yuklanmoqda…</span>';
  $('curTr').textContent = '';
  $('transcript').innerHTML = '<div class="loader">⏳</div>';
  try {
    cueTracks = await getCaptionTracks(videoId);
  } catch (e) { console.warn(e); }
  if (curVideo !== videoId) return;
  if (!cueTracks.length) { noCaptions('Bu videoda subtitr topilmadi.'); return; }
  const learn = settings.learn;
  const pick =
    cueTracks.find(t => t.lang === learn && t.kind !== 'asr') ||
    cueTracks.find(t => t.lang === learn) ||
    cueTracks.find(t => t.lang.split('-')[0] === learn) ||
    cueTracks[0];
  await useTrack(pick, videoId);
}

async function useTrack(track, videoId) {
  curTrack = track;
  try {
    const list = await fetchTrack(track);
    if (curVideo !== videoId) return;
    if (!list.length) throw new Error("bo'sh");
    setCues(list);
    if (track.lang.split('-')[0] !== settings.learn) toast('Diqqat: subtitr tili — ' + track.name);
  } catch (e) {
    console.warn(e);
    noCaptions('Subtitrlarni yuklab bo\'lmadi.');
  }
}

function setCues(list) {
  list.sort((a, b) => a.start - b.start);
  for (let i = 0; i < list.length; i++) {
    const n = list[i + 1];
    if (n && list[i].end > n.start) list[i].end = n.start;
    if (list[i].end <= list[i].start) list[i].end = list[i].start + 2;
  }
  cues = list.filter(c => c.text.trim());
  activeIdx = -1;
  renderTranscript();
  translateAllCues();
  tick(true);
}

function noCaptions(msg) {
  $('curLine').innerHTML = '<span class="muted">' + esc(msg) + '</span>';
  $('transcript').innerHTML =
    '<div class="empty">' + esc(msg) + '<br>O\'zingizdagi subtitr faylini (.srt / .vtt) yuklashingiz mumkin.<br><br>' +
    '<button class="smallbtn" onclick="pickSrt()">📄 Subtitr faylini tanlash</button></div>';
}

// YouTube'dan subtitr yo'llari ro'yxatini olish (bir nechta usul)
async function getCaptionTracks(videoId) {
  let apiKey = 'AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8';
  let fromPage = [];
  const page = await http('https://www.youtube.com/watch?v=' + videoId + '&hl=en', {
    headers: { Cookie: 'CONSENT=YES+cb; SOCS=CAI' }
  });
  if (page.ok) {
    const m = page.body.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
    if (m) apiKey = m[1];
    fromPage = extractTracks(page.body);
  }
  // 1) Android mijozi (odatda ishonchliroq)
  const clients = [
    { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 34 },
    { clientName: 'WEB', clientVersion: '2.20241126.01.00' }
  ];
  for (const client of clients) {
    try {
      const r = await http('https://www.youtube.com/youtubei/v1/player?prettyPrint=false&key=' + apiKey, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client: Object.assign({ hl: 'en', gl: 'US' }, client) }, videoId })
      });
      if (r.ok) {
        const tr = tracksFromPlayer(JSON.parse(r.body));
        if (tr.length) return tr;
      }
    } catch (e) { console.warn(e); }
  }
  return fromPage;
}
function extractTracks(html) {
  const i = html.indexOf('"captionTracks":');
  if (i < 0) return [];
  const start = html.indexOf('[', i);
  let depth = 0, j = start;
  for (; j < html.length; j++) {
    const c = html[j];
    if (c === '[') depth++;
    else if (c === ']') { depth--; if (depth === 0) break; }
  }
  try { return normTracks(JSON.parse(html.slice(start, j + 1))); } catch (e) { return []; }
}
function tracksFromPlayer(p) {
  const t = p && p.captions && p.captions.playerCaptionsTracklistRenderer && p.captions.playerCaptionsTracklistRenderer.captionTracks;
  return t ? normTracks(t) : [];
}
function normTracks(arr) {
  return arr.map(t => ({
    url: t.baseUrl.replace(/\\u0026/g, '&'),
    lang: t.languageCode,
    kind: t.kind || '',
    name: ((t.name && (t.name.simpleText || (t.name.runs || []).map(r => r.text).join(''))) || t.languageCode) +
      (t.kind === 'asr' ? ' (avto)' : '')
  }));
}
async function fetchTrack(track) {
  const url = track.url.replace(/&fmt=[^&]*/, '');
  const r = await http(url, { headers: { Cookie: 'CONSENT=YES+cb; SOCS=CAI' } });
  if (!r.ok || !r.body.trim()) {
    // json3 formatini sinab ko'ramiz
    const r2 = await http(url + '&fmt=json3');
    if (r2.ok && r2.body.trim().startsWith('{')) return parseJson3(JSON.parse(r2.body));
    throw new Error('subtitr ' + r.status);
  }
  if (r.body.trim().startsWith('{')) return parseJson3(JSON.parse(r.body));
  return parseXmlCaptions(r.body);
}
function parseXmlCaptions(xml) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const out = [];
  doc.querySelectorAll('text').forEach(n => {       // format 1
    const s = parseFloat(n.getAttribute('start')), d = parseFloat(n.getAttribute('dur') || '2');
    out.push({ start: s, end: s + d, text: cleanText(n.textContent) });
  });
  if (!out.length) doc.querySelectorAll('p').forEach(n => {  // format 3 (srv3)
    const s = parseInt(n.getAttribute('t'), 10) / 1000, d = parseInt(n.getAttribute('d') || '2000', 10) / 1000;
    const tx = cleanText(n.textContent);
    if (tx) out.push({ start: s, end: s + d, text: tx });
  });
  return out;
}
function parseJson3(j) {
  return (j.events || []).filter(e => e.segs).map(e => ({
    start: e.tStartMs / 1000, end: (e.tStartMs + (e.dDurationMs || 2000)) / 1000,
    text: cleanText(e.segs.map(s => s.utf8).join(''))
  })).filter(c => c.text);
}
function cleanText(t) { return decodeEntities(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); }

// .srt / .vtt fayl
function parseSrt(txt) {
  const out = [];
  const toSec = s => { const m = s.trim().replace(',', '.').split(':'); return m.length === 3 ? (+m[0]) * 3600 + (+m[1]) * 60 + parseFloat(m[2]) : (+m[0]) * 60 + parseFloat(m[1]); };
  txt.replace(/\r/g, '').split(/\n\s*\n/).forEach(block => {
    const lines = block.split('\n');
    const ti = lines.findIndex(l => l.includes('-->'));
    if (ti < 0) return;
    const [a, b] = lines[ti].split('-->');
    const text = cleanText(lines.slice(ti + 1).join(' '));
    if (text) out.push({ start: toSec(a), end: toSec(b.trim().split(' ')[0]), text });
  });
  return out;
}
function pickSrt() { $('srtFile').value = ''; $('srtFile').click(); }
$('srtFile').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => {
    const list = parseSrt(String(rd.result));
    if (!list.length) { toast('Faylni o\'qib bo\'lmadi'); return; }
    curTrack = { lang: settings.learn, name: f.name };
    setCues(list); toast('Subtitr yuklandi ✓');
  };
  rd.readAsText(f);
});

// Butun transkriptni bo'laklab tarjima qilish
let trJob = 0;
async function translateAllCues() {
  const job = ++trJob;
  if (!settings.tr) return;
  const sl = (curTrack && curTrack.lang ? curTrack.lang.split('-')[0] : settings.learn);
  const tl = settings.native;
  if (sl === tl) return;
  // Joriy joydan boshlab tarjima qilamiz
  const startAt = Math.max(0, activeIdx);
  const order = [];
  for (let i = startAt; i < cues.length; i++) order.push(i);
  for (let i = 0; i < startAt; i++) order.push(i);
  const CH = 25;
  for (let k = 0; k < order.length; k += CH) {
    if (job !== trJob) return;
    const idxs = order.slice(k, k + CH).filter(i => !cues[i].tr);
    if (!idxs.length) continue;
    try {
      const joined = idxs.map(i => cues[i].text).join('\n');
      const res = (await translate(joined, sl, tl)).split('\n');
      if (job !== trJob) return;
      if (res.length === idxs.length) idxs.forEach((i, n) => setCueTr(i, res[n].trim()));
      else for (const i of idxs) { setCueTr(i, await translate(cues[i].text, sl, tl)); if (job !== trJob) return; }
    } catch (e) { console.warn(e); await new Promise(r => setTimeout(r, 1500)); }
  }
}
function setCueTr(i, tr) {
  if (!cues[i]) return;
  cues[i].tr = tr;
  const el = document.querySelector('.tline[data-i="' + i + '"] .tt');
  if (el) el.textContent = settings.tr ? tr : '';
  if (i === activeIdx) $('curTr').textContent = settings.tr ? tr : '';
}

/* ================= SO'ZLARGA AJRATISH ================= */
const segmenters = {};
function tokenize(text, lang) {
  const parts = [];
  if (window.Intl && Intl.Segmenter) {
    const seg = segmenters[lang] || (segmenters[lang] = new Intl.Segmenter(lang, { granularity: 'word' }));
    for (const s of seg.segment(text)) parts.push({ t: s.segment, w: !!s.isWordLike });
  } else {
    text.split(/([\p{L}\p{M}\p{N}'’-]+)/u).forEach((t, i) => t && parts.push({ t, w: i % 2 === 1 }));
  }
  return parts;
}
const wordKey = (w, lang) => lang + ':' + w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');

function renderLine(cue) {
  const lang = (curTrack && curTrack.lang) ? curTrack.lang.split('-')[0] : settings.learn;
  return tokenize(cue.text, lang).map(p => p.w
    ? '<span class="w' + (words[wordKey(p.t, lang)] ? ' saved' : '') + '" data-w="' + esc(p.t) + '">' + esc(p.t) + '</span>'
    : esc(p.t)).join('');
}

/* ================= PLEYER ================= */
let player = null, playerReady = false, curVideo = null, curMeta = {};
let activeIdx = -1, timer = null, speedIdx = 2;
const SPEEDS = [0.5, 0.75, 1, 1.25];
let loopCue = -1, autoPausedIdx = -1;

window.onYouTubeIframeAPIReady = () => {
  player = new YT.Player('ytplayer', {
    width: '100%', height: '100%',
    playerVars: { playsinline: 1, rel: 0, modestbranding: 1, cc_load_policy: 0, iv_load_policy: 3, fs: 1, origin: location.origin, hl: settings.native },
    events: {
      onReady: () => { playerReady = true; if (curVideo) player.cueVideoById({ videoId: curVideo, startSeconds: curMeta.pos || 0 }); },
      onStateChange: e => {
        $('playBtn').textContent = e.data === YT.PlayerState.PLAYING ? '❚❚' : '▶';
        if (e.data === YT.PlayerState.PAUSED) rememberPos();
      },
      onError: e => {
        const msg = (e.data === 101 || e.data === 150 || e.data === 152 || e.data === 153)
          ? "Bu video egasi uni boshqa ilovalarda ko'rsatishni taqiqlagan. Boshqa video tanlang."
          : 'Videoni ochib bo\'lmadi (xato ' + e.data + ').';
        toast(msg, 4000);
      }
    }
  });
};

function openVideo(id, meta = {}) {
  if (!id) return;
  curVideo = id;
  const h = history.find(x => x.id === id);
  curMeta = Object.assign({ title: '', thumb: 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg', pos: h ? h.pos : 0 }, h || {}, meta);
  addHistory();
  showPage('player');
  activeIdx = -1; loopCue = -1; autoPausedIdx = -1;
  if (playerReady) {
    player.loadVideoById({ videoId: id, startSeconds: curMeta.pos > 5 ? curMeta.pos - 2 : 0 });
  }
  loadCaptions(id);
  if (!timer) timer = setInterval(tick, 120);
}

function tick(force) {
  if (!playerReady || !cues.length || !player.getCurrentTime) return;
  const t = player.getCurrentTime();
  // Takrorlash / avto-pauza
  if (loopCue >= 0 && cues[loopCue] && t >= cues[loopCue].end - 0.05) {
    player.seekTo(cues[loopCue].start, true); return;
  }
  // Avto-pauza: har bir satr oxirida to'xtatish
  if (settings.autopause && activeIdx >= 0 && autoPausedIdx !== activeIdx && cues[activeIdx] &&
      t >= cues[activeIdx].end - 0.08 && t < cues[activeIdx].end + 0.5 &&
      player.getPlayerState() === YT.PlayerState.PLAYING) {
    autoPausedIdx = activeIdx; player.pauseVideo(); return;
  }
  const idx = findCue(t);
  if (idx !== activeIdx || force === true) setActive(idx);
}
function findCue(t) {
  let lo = 0, hi = cues.length - 1, ans = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].start <= t + 0.05) { ans = m; lo = m + 1; } else hi = m - 1; }
  return ans; // satrlar orasidagi pauzada oxirgi satr ko'rinib turadi
}
function setActive(idx) {
  activeIdx = idx;
  const c = cues[idx];
  $('curLine').innerHTML = c ? renderLine(c) : '<span class="muted">…</span>';
  $('curTr').textContent = c && settings.tr ? (c.tr || '') : '';
  if (c && !c.tr && settings.tr) {
    const sl = curTrack && curTrack.lang ? curTrack.lang.split('-')[0] : settings.learn;
    if (sl !== settings.native) translate(c.text, sl, settings.native).then(tr => setCueTr(idx, tr)).catch(() => {});
  }
  document.querySelectorAll('.tline.on').forEach(e => e.classList.remove('on'));
  const el = document.querySelector('.tline[data-i="' + idx + '"]');
  if (el) {
    el.classList.add('on');
    if (!document.querySelector('#page-player.active')) return;
    const top = el.getBoundingClientRect().top;
    const head = document.querySelector('.playerwrap').getBoundingClientRect().bottom;
    if (top < head + 10 || top > window.innerHeight - 160) {
      window.scrollTo({ top: window.scrollY + top - head - 140, behavior: 'smooth' });
    }
  }
}
function renderTranscript() {
  $('transcript').innerHTML = cues.map((c, i) =>
    '<div class="tline" data-i="' + i + '"><div class="ts">' + fmtTime(c.start) + '</div><div><div class="tx">' +
    renderLine(c) + '</div><div class="tt">' + (settings.tr && c.tr ? esc(c.tr) : '') + '</div></div></div>').join('');
}

function seekCue(i, play = true) {
  if (!cues[i] || !playerReady) return;
  if (loopCue >= 0) loopCue = i;
  autoPausedIdx = -1;
  player.seekTo(cues[i].start, true);
  if (play) player.playVideo();
  setActive(i);
}
function prevLine() { seekCue(Math.max(0, (activeIdx < 0 ? 0 : activeIdx - 1))); }
function nextLine() { seekCue(Math.min(cues.length - 1, activeIdx + 1)); }
function replayLine() {
  if (activeIdx < 0) return;
  seekCue(activeIdx);
}
function togglePlay() {
  if (!playerReady) return;
  if (player.getPlayerState() === YT.PlayerState.PLAYING) player.pauseVideo(); else player.playVideo();
}
function cycleSpeed() {
  speedIdx = (speedIdx + 1) % SPEEDS.length;
  if (playerReady) player.setPlaybackRate(SPEEDS[speedIdx]);
  $('speedBtn').textContent = SPEEDS[speedIdx] + 'x';
}
function rememberPos() {
  if (!curVideo || !playerReady || !player.getCurrentTime) return;
  const h = history.find(x => x.id === curVideo);
  if (h) { h.pos = player.getCurrentTime(); saveHistory(); }
}
window.onAppPause = () => { if (playerReady && player.pauseVideo) { rememberPos(); player.pauseVideo(); } };

function chooseTrack() {
  if (!cueTracks.length) { openModal('<h3>Subtitrlar</h3><p class="muted">YouTube subtitrlari topilmadi.</p><button class="primary" onclick="closeModal();pickSrt()">📄 Fayldan yuklash (.srt/.vtt)</button>'); return; }
  openModal('<h3>Subtitr tili</h3>' + cueTracks.map((t, i) =>
    '<button class="opt' + (t === curTrack ? ' on' : '') + '" onclick="closeModal();useTrack(cueTracks[' + i + '],curVideo)">' + esc(t.name) + '</button>').join('') +
    '<button class="opt" onclick="closeModal();pickSrt()">📄 Fayldan yuklash (.srt/.vtt)</button>');
}

// Toggle'lar
$('tgTr').checked = settings.tr; $('tgPause').checked = settings.autopause; $('tgLoop').checked = settings.loop;
$('tgTr').onchange = e => { settings.tr = e.target.checked; saveSettings(); renderTranscript(); setActive(activeIdx); if (settings.tr) translateAllCues(); };
$('tgPause').onchange = e => { settings.autopause = e.target.checked; saveSettings(); };
$('tgLoop').onchange = e => { settings.loop = e.target.checked; saveSettings(); loopCue = settings.loop ? activeIdx : -1; };

// Subtitrdagi so'zni yoki satrni bosish
document.addEventListener('click', e => {
  const w = e.target.closest('.w');
  if (w) { e.stopPropagation(); const line = w.closest('.tline'); openWord(w, line ? cues[+line.dataset.i] : cues[activeIdx]); return; }
  const tl = e.target.closest('.tline');
  if (tl) { seekCue(+tl.dataset.i); if (settings.loop) loopCue = +tl.dataset.i; }
});

/* ================= SO'Z OYNASI ================= */
let sheetWord = null, wasPlaying = false;
async function openWord(el, cue) {
  const raw = el.dataset.w;
  const lang = curTrack && curTrack.lang ? curTrack.lang.split('-')[0] : settings.learn;
  document.querySelectorAll('.w.sel').forEach(x => x.classList.remove('sel'));
  el.classList.add('sel');
  wasPlaying = playerReady && player.getPlayerState && player.getPlayerState() === YT.PlayerState.PLAYING;
  if (wasPlaying) player.pauseVideo();
  const key = wordKey(raw, lang);
  sheetWord = { key, w: raw, lang, ctx: cue ? cue.text : '', ctxTr: cue ? cue.tr : '', tr: '' };
  $('swWord').textContent = raw;
  $('swTr').textContent = '…';
  $('swAlt').innerHTML = '';
  $('swCtx').innerHTML = cue ? esc(cue.text) + (cue.tr ? '<br><span style="color:var(--yellow)">' + esc(cue.tr) + '</span>' : '') : '';
  updateSaveBtn();
  $('sheet').classList.add('on'); $('sheetBg').classList.add('on');
  try {
    const r = await translateWord(raw, lang, settings.native);
    if (!sheetWord || sheetWord.key !== key) return;
    sheetWord.tr = r.main;
    $('swTr').textContent = r.main + (r.translit ? '  [' + r.translit + ']' : '');
    $('swAlt').innerHTML = r.alts.map(a => '<div><b>' + esc(a.pos) + ':</b> ' + esc(a.terms.join(', ')) + '</div>').join('');
    if (words[key] && !words[key].tr) { words[key].tr = r.main; saveWords(); }
  } catch (e) {
    $('swTr').textContent = 'Tarjima qilib bo\'lmadi (internetni tekshiring)';
  }
}
function updateSaveBtn() {
  const s = sheetWord && words[sheetWord.key];
  $('swSave').textContent = s ? '★' : '☆';
}
function toggleSaveWord() {
  if (!sheetWord) return;
  if (words[sheetWord.key]) { delete words[sheetWord.key]; toast("Lug'atdan o'chirildi"); }
  else {
    words[sheetWord.key] = { w: sheetWord.w.toLowerCase(), tr: sheetWord.tr, ctx: sheetWord.ctx, ctxTr: sheetWord.ctxTr || '',
      lang: sheetWord.lang, added: Date.now(), lvl: 0, due: 0, vid: curVideo, t: cues[activeIdx] ? cues[activeIdx].start : 0 };
    toast("Lug'atga qo'shildi ★");
  }
  saveWords(); updateSaveBtn(); refreshSavedMarks();
}
function refreshSavedMarks() {
  document.querySelectorAll('.w').forEach(el => {
    const lang = curTrack && curTrack.lang ? curTrack.lang.split('-')[0] : settings.learn;
    el.classList.toggle('saved', !!words[wordKey(el.dataset.w, lang)]);
  });
}
function closeSheet() {
  $('sheet').classList.remove('on'); $('sheetBg').classList.remove('on');
  document.querySelectorAll('.w.sel').forEach(x => x.classList.remove('sel'));
  if (wasPlaying && playerReady && document.querySelector('#page-player.active')) player.playVideo();
  wasPlaying = false; sheetWord = null;
}
function speakWord() {
  if (!sheetWord) return;
  speak(sheetWord.w, sheetWord.lang);
}
function speak(text, lang) {
  if (window.Native && Native.speak) { Native.speak(text, lang); return; }
  if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(text); u.lang = lang; speechSynthesis.speak(u); }
}

/* ================= QIDIRUV ================= */
function parseVideoId(s) {
  s = (s || '').trim();
  const m = s.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/);
  if (m) return m[1];
  if (/^[A-Za-z0-9_-]{11}$/.test(s) && /[0-9_-]/.test(s)) return s;
  return null;
}
async function doSearch(q) {
  q = (q != null ? q : $('searchInput').value).trim();
  if (!q) return;
  const id = parseVideoId(q);
  if (id) { $('searchInput').value = ''; openVideo(id); return; }
  $('resultsTitle').textContent = '«' + q + '»';
  $('results').innerHTML = '<div class="loader">⏳ Qidirilmoqda…</div>';
  // sp=EgIoAQ%3D%3D — faqat subtitrli videolar
  const r = await http('https://www.youtube.com/results?hl=en&search_query=' + encodeURIComponent(q) + '&sp=EgIoAQ%253D%253D', {
    headers: { Cookie: 'CONSENT=YES+cb; SOCS=CAI' }
  });
  if (!r.ok) { $('results').innerHTML = '<div class="empty">Qidiruv ishlamadi. Internetni tekshiring yoki YouTube havolasini qo\'ying.</div>'; return; }
  const list = parseSearch(r.body);
  renderResults(list);
}
function parseSearch(html) {
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) || html.match(/window\["ytInitialData"\] = (\{.*?\});/s);
  if (!m) return [];
  let data; try { data = JSON.parse(m[1]); } catch (e) { return []; }
  const out = [], seen = new Set();
  (function walk(o) {
    if (!o || typeof o !== 'object' || out.length >= 40) return;
    if (o.videoRenderer && o.videoRenderer.videoId) {
      const v = o.videoRenderer;
      if (!seen.has(v.videoId)) {
        seen.add(v.videoId);
        out.push({
          id: v.videoId,
          title: (v.title && (v.title.runs || []).map(x => x.text).join('')) || '',
          channel: (v.ownerText && (v.ownerText.runs || []).map(x => x.text).join('')) || '',
          dur: (v.lengthText && v.lengthText.simpleText) || '',
          thumb: 'https://i.ytimg.com/vi/' + v.videoId + '/mqdefault.jpg'
        });
      }
      return;
    }
    for (const k in o) walk(o[k]);
  })(data);
  return out;
}
let lastResults = [];
function renderResults(list) {
  lastResults = list;
  if (!list.length) { $('results').innerHTML = '<div class="empty">Hech narsa topilmadi.</div>'; return; }
  $('results').innerHTML = list.map((v, i) => vcard(v, 'openResult(' + i + ')')).join('');
}
function vcard(v, onclick) {
  return '<div class="vcard" onclick="' + onclick + '"><div class="thumb" style="background-image:url(\'' + esc(v.thumb) + '\')">' +
    (v.dur ? '<span class="dur">' + esc(v.dur) + '</span>' : '') + '</div><div class="t">' + esc(v.title || 'Video') + '</div>' +
    '<div class="c">' + esc(v.channel || '') + '</div></div>';
}
function openResult(i) { const v = lastResults[i]; openVideo(v.id, { title: v.title, thumb: v.thumb, channel: v.channel }); }

function renderChips() {
  const list = TOPICS[settings.learn] || TOPICS.en;
  $('topicChips').innerHTML = list.map((t, i) => '<button onclick="chip(this,' + i + ')">' + esc(t) + '</button>').join('');
}
function chip(btn, i) {
  document.querySelectorAll('.chips button').forEach(b => b.classList.remove('on'));
  btn.classList.add('on');
  doSearch((TOPICS[settings.learn] || TOPICS.en)[i]);
}
$('searchInput').addEventListener('keydown', e => { if (e.key === 'Enter') { e.target.blur(); doSearch(); } });

/* ================= TARIX ================= */
function addHistory() {
  history = history.filter(x => x.id !== curVideo);
  history.unshift({ id: curVideo, title: curMeta.title || '', thumb: curMeta.thumb, channel: curMeta.channel || '', pos: curMeta.pos || 0, at: Date.now() });
  saveHistory();
}
function renderHistory() {
  if (!history.length) { $('historyWrap').classList.add('hidden'); return; }
  $('historyWrap').classList.remove('hidden');
  $('historyList').innerHTML = history.slice(0, 15).map(v => vcard(v, "openVideo('" + v.id + "')")).join('');
}

/* ================= LUG'AT SAHIFASI ================= */
const LVL = ['yangi', 'o\'rganilmoqda', 'o\'rganilmoqda', 'yaxshi', 'yaxshi', 'yodlandi'];
function renderWords() {
  const list = Object.entries(words).sort((a, b) => b[1].added - a[1].added);
  if (!list.length) {
    $('wordsList').innerHTML = '<div class="empty">Hali so\'z saqlanmagan.<br>Video ko\'rayotganda subtitrdagi so\'zni bosing va ☆ tugmasini bosing.</div>';
    return;
  }
  $('wordsList').innerHTML = list.map(([k, w]) =>
    '<div class="wrow"><div class="a" onclick="speak(' + esc(JSON.stringify(w.w)) + ',\'' + w.lang + '\')">' +
    '<div class="ww">' + (FLAGS[w.lang] || '') + ' ' + esc(w.w) + '</div><div class="wt">' + esc(w.tr || '') + '</div>' +
    '<div class="wc">' + esc(w.ctx || '') + '</div></div><span class="lvl">' + LVL[Math.min(w.lvl, 5)] + '</span>' +
    '<button class="del" onclick="delWord(' + esc(JSON.stringify(k)) + ')">✕</button></div>').join('');
}
function delWord(k) { delete words[k]; saveWords(); renderWords(); }
function updateWordCount() { const n = Object.keys(words).length; $('wordCount').textContent = n ? n : ''; }

/* ================= KARTOCHKALAR (takrorlash) ================= */
const INTERVALS = [0, 1, 3, 7, 16, 35].map(d => d * 864e5);
let deck = [], deckPos = 0;
function startCards() {
  const all = Object.entries(words);
  if (!all.length) { toast("Avval lug'atga so'z qo'shing"); return; }
  const now = Date.now();
  deck = all.filter(([, w]) => (w.due || 0) <= now).sort((a, b) => a[1].lvl - b[1].lvl);
  if (!deck.length) deck = all.sort(() => Math.random() - 0.5).slice(0, 20);
  deck = deck.slice(0, 30); deckPos = 0;
  showPage('cards'); showCard();
}
function showCard() {
  if (deckPos >= deck.length) {
    $('cardFront').textContent = '🎉 Barakalla!';
    $('cardBack').innerHTML = 'Bugungi mashq tugadi.'; $('cardBack').classList.remove('hidden');
    $('cardProgress').textContent = deck.length + ' / ' + deck.length;
    return;
  }
  const [, w] = deck[deckPos];
  $('cardFront').textContent = w.w;
  $('cardBack').innerHTML = esc(w.tr || '—') + (w.ctx ? '<small>' + esc(w.ctx) + '</small>' : '');
  $('cardBack').classList.add('hidden');
  $('cardProgress').textContent = (deckPos + 1) + ' / ' + deck.length;
  speak(w.w, w.lang);
}
function flipCard() { $('cardBack').classList.toggle('hidden'); }
function rateCard(good) {
  if (deckPos >= deck.length) { showPage('words'); return; }
  const [k] = deck[deckPos], w = words[k];
  if (w) {
    w.lvl = good ? Math.min(5, (w.lvl || 0) + 1) : 0;
    w.due = Date.now() + (good ? INTERVALS[w.lvl] : 60e3);
    saveWords();
  }
  if (!good) deck.push(deck[deckPos]);
  deckPos++; showCard();
}

/* ================= SOZLAMALAR ================= */
function openSettings() {
  const opts = (obj, sel) => Object.entries(obj).map(([k, v]) => '<option value="' + k + '"' + (k === sel ? ' selected' : '') + '>' + (FLAGS[k] || '') + ' ' + v + '</option>').join('');
  openModal('<h3>Sozlamalar</h3>' +
    '<label>Qaysi tilni o\'rganyapsiz?</label><select id="selLearn">' + opts(LANGS, settings.learn) + '</select>' +
    '<label>Tarjima tili (ona tilingiz)</label><select id="selNative">' + opts(NATIVE, settings.native) + '</select>' +
    '<button class="primary" onclick="applySettings()">Saqlash</button>');
}
function applySettings() {
  const changed = settings.learn !== $('selLearn').value;
  settings.learn = $('selLearn').value; settings.native = $('selNative').value; saveSettings();
  closeModal(); updateLangPill(); renderChips();
  if (changed) { const first = document.querySelector('.chips button'); if (first) chip(first, 0); }
  cues.forEach(c => c.tr = ''); renderTranscript(); translateAllCues();
}
function updateLangPill() { $('langPill').textContent = (FLAGS[settings.learn] || '') + ' ' + LANGS[settings.learn] + ' → ' + (FLAGS[settings.native] || ''); }
function openModal(html) { $('modal').innerHTML = html; $('modal').classList.add('on'); $('modalBg').classList.add('on'); }
function closeModal() { $('modal').classList.remove('on'); $('modalBg').classList.remove('on'); }

/* ================= SAHIFALAR ================= */
let curPage = 'home';
function showPage(p) {
  if (p === 'player' && !curVideo) { toast('Avval video tanlang'); return; }
  if (curPage === 'player' && p !== 'player' && playerReady && player.pauseVideo) { rememberPos(); player.pauseVideo(); }
  curPage = p;
  document.querySelectorAll('.page').forEach(x => x.classList.toggle('active', x.id === 'page-' + p));
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === p || (p === 'cards' && b.dataset.tab === 'words')));
  $('tabbar').classList.toggle('hidden', p === 'player');
  if (p === 'home') renderHistory();
  if (p === 'words') renderWords();
  window.scrollTo(0, 0);
}
function goHome() { showPage('home'); }

// Android "orqaga" tugmasi
window.onBack = () => {
  if ($('sheet').classList.contains('on')) { closeSheet(); return true; }
  if ($('modal').classList.contains('on')) { closeModal(); return true; }
  if (curPage === 'cards') { showPage('words'); return true; }
  if (curPage !== 'home') { showPage('home'); return true; }
  return false;
};
// YouTube ilovasidan "Ulashish"
window.onSharedText = txt => {
  const id = parseVideoId(txt);
  if (id) openVideo(id); else toast('YouTube havolasi topilmadi');
};

/* ================= ISHGA TUSHIRISH ================= */
updateLangPill(); renderChips(); renderHistory(); updateWordCount();
(function init() {
  const first = document.querySelector('.chips button');
  if (first) chip(first, 0);
})();
