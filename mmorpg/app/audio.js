/* 🔊 Soyalar Dunyosi — ovoz dvigateli (Web Audio sintez: fayl yuklanmaydi)
   Sfx.play('hit') · Sfx.music('orman') · Sfx.toggle() */
(function () {
  let ctx = null, master, sfxBus, musBus, verb, noiseBuf;
  const st = { sfx: true, music: true };
  try { Object.assign(st, JSON.parse(localStorage.getItem('sd_audio') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('sd_audio', JSON.stringify(st)); } catch (e) {} };

  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = st.sfx ? 0.75 : 0; sfxBus.connect(comp);
    musBus = ctx.createGain(); musBus.gain.value = st.music ? 0.32 : 0; musBus.connect(comp);
    // reverb (sun'iy impuls)
    verb = ctx.createConvolver();
    const len = ctx.sampleRate * 2.6, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    verb.buffer = ir;
    const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg); vg.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    return true;
  }
  // iOS/Android: birinchi teginishda ovozni "uyg'otish"
  const unlock = () => { if (init() && ctx.state === 'suspended') ctx.resume(); if (pendingMusic) { const m = pendingMusic; pendingMusic = null; music(m); } };
  ['pointerdown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, unlock, { passive: true }));

  // ---------- qurilish bloklari ----------
  function env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
  function tone(type, f0, f1, dur, vol, o = {}) {
    const t = ctx.currentTime + (o.delay || 0), osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(f0, t); if (f1) osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (o.detune) osc.detune.value = o.detune;
    env(g, t, o.a || 0.005, vol, dur);
    let node = osc;
    if (o.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g); g.connect(o.bus || sfxBus); if (o.verb) g.connect(verb);
    osc.start(t); osc.stop(t + (o.a || 0.005) + dur + 0.05);
  }
  function noise(dur, vol, o = {}) {
    const t = ctx.currentTime + (o.delay || 0), src = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    src.buffer = noiseBuf; src.loop = true; src.playbackRate.value = o.rate || 1;
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f0 || 1200, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    env(g, t, o.a || 0.004, vol, dur);
    src.connect(f); f.connect(g); g.connect(o.bus || sfxBus); if (o.verb) g.connect(verb);
    src.start(t); src.stop(t + (o.a || 0.004) + dur + 0.05);
  }
  const R = (a, b) => a + Math.random() * (b - a);

  // ---------- effektlar ----------
  const FX = {
    click: () => { tone('triangle', 900, 600, 0.06, 0.25); },
    swing: () => { noise(0.18, 0.35, { f0: R(700, 900), f1: R(2600, 3400), q: 1.2, a: 0.03 }); },
    swing3: () => { noise(0.26, 0.5, { f0: 500, f1: 3800, q: 1, a: 0.04 }); tone('sine', 160, 60, 0.18, 0.25, { delay: 0.05 }); },
    hit: () => { noise(0.09, 0.55, { f0: R(1500, 2200), f1: 400, q: 0.8 }); tone('sine', R(150, 180), 55, 0.14, 0.55); },
    crit: () => { noise(0.12, 0.6, { f0: 3000, f1: 600, q: 0.7 }); tone('sine', 200, 45, 0.22, 0.7); tone('triangle', 1800, 1200, 0.25, 0.22, { verb: 1 }); tone('square', 2400, 2350, 0.12, 0.06, { delay: 0.01 }); },
    hurt: () => { tone('sawtooth', 220, 90, 0.2, 0.3, { lp: 900 }); noise(0.12, 0.35, { f0: 600, f1: 200 }); },
    dodge: () => { noise(0.22, 0.35, { f0: 3000, f1: 700, q: 2, a: 0.02 }); },
    perfect: () => { [880, 1320, 1760].forEach((f, i) => tone('sine', f, f, 0.5, 0.18, { delay: i * 0.05, verb: 1 })); noise(0.3, 0.2, { f0: 6000, f1: 2000, q: 3 }); },
    warn: () => { tone('square', 520, 520, 0.07, 0.08, { lp: 2000 }); },
    mdie: () => { tone('sawtooth', R(140, 180), 40, 0.45, 0.32, { lp: 700 }); noise(0.35, 0.3, { f0: 500, f1: 120, q: 0.7 }); },
    roar: () => { tone('sawtooth', 110, 55, 1.1, 0.45, { lp: 500, a: 0.08 }); tone('sawtooth', 116, 58, 1.1, 0.35, { lp: 400, a: 0.08 }); noise(1.0, 0.35, { f0: 300, f1: 120, q: 0.6, a: 0.1 }); },
    slam: () => { tone('sine', 90, 30, 0.5, 0.9); noise(0.4, 0.5, { type: 'lowpass', f0: 800, f1: 100 }); },
    fire: () => { noise(0.7, 0.45, { type: 'lowpass', f0: 4000, f1: 300, a: 0.05 }); tone('sine', 120, 50, 0.5, 0.5, { delay: 0.05 }); for (let i = 0; i < 6; i++) noise(0.03, 0.25, { f0: R(2000, 5000), q: 4, delay: R(0.05, 0.6) }); },
    ice: () => { [2093, 2637, 3136, 3951].forEach((f, i) => tone('sine', f, f * 0.98, 0.6, 0.12, { delay: i * 0.04, verb: 1 })); noise(0.5, 0.3, { f0: 7000, f1: 2500, q: 4 }); },
    zap: () => { for (let i = 0; i < 5; i++) { tone('square', R(80, 160), R(40, 70), 0.06, 0.18, { delay: i * 0.035, lp: 3000 }); noise(0.05, 0.35, { f0: R(2500, 6000), q: 2, delay: i * 0.035 }); } tone('sine', 100, 40, 0.4, 0.5, { delay: 0.18 }); },
    shadow: () => { noise(0.55, 0.45, { f0: 300, f1: 1800, q: 2, a: 0.1 }); tone('sine', 70, 140, 0.5, 0.35, { lp: 400 }); tone('triangle', 330, 110, 0.6, 0.12, { verb: 1 }); },
    ult: () => { tone('sawtooth', 55, 30, 1.6, 0.6, { lp: 600, a: 0.02 }); noise(1.4, 0.55, { type: 'lowpass', f0: 6000, f1: 150, a: 0.02 }); [523, 659, 784, 1046].forEach((f, i) => tone('triangle', f, f, 0.9, 0.12, { delay: i * 0.06, verb: 1 })); },
    potion: () => { [0, 1, 2, 3, 4].forEach(i => tone('sine', R(500, 700) + i * 120, R(900, 1100) + i * 100, 0.08, 0.15, { delay: i * 0.05 })); },
    coin: () => { tone('square', 1318, 1318, 0.06, 0.08, { lp: 5000 }); tone('square', 1760, 1760, 0.18, 0.08, { delay: 0.06, lp: 5000, verb: 1 }); },
    gem: () => { [1568, 2093, 2637].forEach((f, i) => tone('sine', f, f, 0.3, 0.12, { delay: i * 0.05, verb: 1 })); },
    levelup: () => { [523, 659, 784, 1046, 1318].forEach((f, i) => { tone('triangle', f, f, 0.35, 0.2, { delay: i * 0.09, verb: 1 }); tone('sine', f / 2, f / 2, 0.35, 0.12, { delay: i * 0.09 }); }); },
    chest: () => { noise(0.3, 0.25, { f0: 400, f1: 900, q: 2 }); [784, 988, 1175, 1568, 1976].forEach((f, i) => tone('sine', f, f, 0.5, 0.13, { delay: 0.2 + i * 0.07, verb: 1 })); },
    legend: () => { [392, 523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone('triangle', f, f, 0.9, 0.16, { delay: i * 0.08, verb: 1 })); tone('sine', 98, 98, 1.6, 0.3, { a: 0.1 }); },
    win: () => { [523, 659, 784].forEach((f, i) => tone('triangle', f, f, 0.25, 0.2, { delay: i * 0.12, verb: 1 })); tone('triangle', 1046, 1046, 0.8, 0.22, { delay: 0.36, verb: 1 }); },
    lose: () => { [392, 349, 311, 262].forEach((f, i) => tone('triangle', f, f * 0.98, 0.35, 0.18, { delay: i * 0.18, verb: 1, lp: 1800 })); },
    wave: () => { tone('sawtooth', 220, 220, 1.2, 0.18, { lp: 900, a: 0.3, verb: 1 }); tone('sawtooth', 330, 330, 1.2, 0.12, { lp: 900, a: 0.3, verb: 1 }); },
    error: () => { tone('square', 200, 150, 0.15, 0.1, { lp: 1200 }); },
  };
  let lastPlay = {};
  function play(name) {
    if (!st.sfx || !FX[name] || !init() || ctx.state !== 'running') return;
    const now = performance.now();
    if (lastPlay[name] && now - lastPlay[name] < 35) return; // bir vaqtda juda ko'p bo'lmasin
    lastPlay[name] = now;
    try { FX[name](); } catch (e) {}
  }

  // ---------- 🎵 fon musiqasi (generativ ambient) ----------
  const THEMES = {
    menu: { root: 50, scale: [0, 3, 7, 10, 12, 15], bpm: 54, pad: 'triangle', lp: 1400, color: 0.15 },
    orman: { root: 45, scale: [0, 2, 3, 7, 9, 10, 12], bpm: 60, pad: 'triangle', lp: 1200, color: 0.2 },
    tog: { root: 52, scale: [0, 2, 3, 7, 10, 12, 14], bpm: 50, pad: 'sine', lp: 2600, color: 0.25 },
    chol: { root: 47, scale: [0, 1, 4, 5, 7, 8, 11, 12], bpm: 64, pad: 'sawtooth', lp: 900, color: 0.18 },
    botqoq: { root: 43, scale: [0, 1, 3, 6, 7, 10, 12], bpm: 52, pad: 'sawtooth', lp: 700, color: 0.15 },
    vulqon: { root: 40, scale: [0, 1, 3, 5, 6, 8, 10, 12], bpm: 70, pad: 'sawtooth', lp: 800, color: 0.22 },
    soyalar: { root: 42, scale: [0, 1, 3, 6, 8, 9, 12], bpm: 48, pad: 'sawtooth', lp: 1000, color: 0.2 },
    battle: { root: 45, scale: [0, 3, 5, 7, 8, 10, 12], bpm: 96, pad: 'sawtooth', lp: 1100, color: 0.3, drum: true },
  };
  let cur = null, pendingMusic = null;
  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  function music(name) {
    if (!THEMES[name]) name = 'menu';
    if (cur && cur.name === name) return;
    if (!init() || ctx.state !== 'running') { pendingMusic = name; return; }
    stopMusic();
    const th = THEMES[name], out = ctx.createGain(); out.gain.value = 0.0001; out.connect(musBus); out.connect(verb);
    out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = th.lp; lp.Q.value = 0.7; lp.connect(out);
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.07; lfoG.gain.value = th.lp * 0.35; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    const me = { name, out, nodes: [lfo], timer: 0, step: 0 };
    const beat = 60 / th.bpm;
    const chords = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -2, 3]].map(c => c.map(x => th.root + x));
    function padChord(t, notes, dur) {
      notes.forEach((n, i) => [-8, 8].forEach(det => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = th.pad; o.frequency.value = mtof(n); o.detune.value = det + i * 2;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.1);
      }));
      // bass
      const b = ctx.createOscillator(), bg = ctx.createGain(); b.type = 'sine'; b.frequency.value = mtof(notes[0] - 12);
      bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(0.12, t + 0.4); bg.gain.linearRampToValueAtTime(0.0001, t + dur);
      b.connect(bg); bg.connect(out); b.start(t); b.stop(t + dur + 0.1);
    }
    function pluck(t, n, v) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = mtof(n);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + beat * 1.8);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + beat * 2);
    }
    function drum(t, kind) {
      if (kind === 'k') { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.35); }
      else { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 5000; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + 0.08); }
    }
    let next = ctx.currentTime + 0.1, bar = 0;
    function schedule() {
      while (next < ctx.currentTime + 1.2) {
        const ch = chords[bar % chords.length];
        padChord(next, ch, beat * 8);
        for (let i = 0; i < 8; i++) {
          const t = next + i * beat;
          if (Math.random() < th.color + (th.drum ? 0.2 : 0)) pluck(t, th.root + 12 + th.scale[Math.floor(Math.random() * th.scale.length)], 0.05);
          if (th.drum) { if (i % 4 === 0 || i === 6) drum(t, 'k'); if (i % 2 === 1) drum(t, 'h'); }
        }
        next += beat * 8; bar++;
      }
    }
    schedule();
    me.timer = setInterval(schedule, 400);
    cur = me;
  }
  function stopMusic() {
    if (!cur) return;
    const c = cur; cur = null; clearInterval(c.timer);
    try { c.out.gain.cancelScheduledValues(ctx.currentTime); c.out.gain.setValueAtTime(c.out.gain.value, ctx.currentTime); c.out.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 1.2); } catch (e) {}
    setTimeout(() => { try { c.out.disconnect(); c.nodes.forEach(n => n.stop()); } catch (e) {} }, 1500);
  }
  function set(kind, on) {
    st[kind] = on; save();
    if (!ctx) return;
    (kind === 'sfx' ? sfxBus : musBus).gain.setTargetAtTime(on ? (kind === 'sfx' ? 0.75 : 0.32) : 0, ctx.currentTime, 0.1);
  }
  window.Sfx = { play, music, stopMusic, set, state: st };
})();
