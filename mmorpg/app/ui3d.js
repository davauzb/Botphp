/* 🎮 Soyalar Dunyosi — 3D interaktiv karta effekti (Tilt & Glare) */
(function () {
  const SEL = '.card, .item, .abil';
  let activeEl = null;

  function applyTilt(el, clientX, clientY) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const x = (clientX - r.left) / r.width;
    const y = (clientY - r.top) / r.height;
    const rx = (0.5 - y) * 10;
    const ry = (x - 0.5) * 10;
    el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px) scale(1.015)`;
    el.style.setProperty('--gx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--gy', `${(y * 100).toFixed(1)}%`);
  }

  function resetTilt(el) {
    if (!el) return;
    el.style.transform = '';
  }

  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const el = e.target.closest(SEL);
    if (activeEl && activeEl !== el) resetTilt(activeEl);
    activeEl = el;
    if (el) applyTilt(el, e.clientX, e.clientY);
  }, { passive: true });

  document.addEventListener('pointerleave', () => {
    resetTilt(activeEl);
    activeEl = null;
  }, true);
})();
