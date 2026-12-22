'use strict';
/* ==========================================================================
   WHACK-A-NICOLAS — particle effects: confetti, bursts, glyphs, ambient dust
   ========================================================================== */
WAN.fx = (function () {
  const cv = document.getElementById('fx');
  const c = cv.getContext ? cv.getContext('2d') : null;
  let W = 0, H = 0;
  const parts = [];
  const ambient = [];
  const PALETTE = ['#f2c811', '#ff8c1a', '#2f8cff', '#27d3ff', '#ffffff'];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = W + 'px';
    cv.style.height = H + 'px';
    if (c) c.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  for (let i = 0; i < 40; i++) {
    ambient.push({
      x: Math.random() * 1600, y: Math.random() * 1000,
      vx: (Math.random() - 0.5) * 0.25, vy: -0.1 - Math.random() * 0.35,
      s: 1.5 + Math.random() * 3.5, color: PALETTE[i % PALETTE.length],
      shape: i % 3 === 0 ? 'rect' : 'circle',
    });
  }

  function add(p) {
    parts.push(Object.assign({ life: 1, decay: 0.02, g: 0.15, rot: 0, vr: 0, size: 6, shape: 'circle', color: '#fff', text: '', vx: 0, vy: 0 }, p));
    if (parts.length > 700) parts.shift();
  }

  function burst(x, y, o) {
    o = o || {};
    const n = o.n || 18, colors = o.colors || PALETTE, speed = o.speed || 6;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.8);
      add({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (o.up || 0),
        size: (o.size || 6) * (0.6 + Math.random() * 0.8),
        color: colors[i % colors.length], shape: o.shape || 'circle',
        g: o.g == null ? 0.18 : o.g, decay: o.decay || 0.025,
        rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4,
        text: o.text ? o.text[i % o.text.length] : '',
      });
    }
  }

  function confetti(x, y, n) {
    burst(x == null ? W / 2 : x, y == null ? H * 0.35 : y, {
      n: n || 80, speed: 11, up: 5, shape: 'rect', size: 8, g: 0.25, decay: 0.012,
      colors: ['#f2c811', '#ff8c1a', '#2f8cff', '#27d3ff', '#ff3b4e', '#2ee6a6', '#ffffff'],
    });
  }

  function rain(n) {
    for (let i = 0; i < (n || 90); i++) {
      add({
        x: Math.random() * W, y: -20 - Math.random() * H * 0.5,
        vx: (Math.random() - 0.5) * 2, vy: 2 + Math.random() * 3, g: 0.02, decay: 0.006,
        shape: 'rect', size: 7 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
        color: ['#f2c811', '#ff8c1a', '#2f8cff', '#27d3ff', '#ff3b4e', '#2ee6a6'][i % 6],
      });
    }
  }

  function powerBI(x, y) {
    burst(x, y, { n: 46, speed: 10, shape: 'bar', size: 9, g: 0.2, colors: ['#f2c811', '#ff8c1a', '#ffe680', '#ffffff'], decay: 0.018 });
  }

  function glyphs(x, y, list, color) {
    burst(x, y, { n: 14, speed: 5, g: 0.05, size: 18, shape: 'text', text: list, colors: [color || '#27d3ff', '#ffffff'], decay: 0.016, up: 2 });
  }

  function frame() {
    requestAnimationFrame(frame);
    if (!c) return;
    c.clearRect(0, 0, W, H);
    c.globalAlpha = 0.28;
    for (const a of ambient) {
      a.x += a.vx; a.y += a.vy;
      if (a.y < -10) { a.y = H + 10; a.x = Math.random() * W; }
      if (a.x < -10) a.x = W + 10; if (a.x > W + 10) a.x = -10;
      c.fillStyle = a.color;
      if (a.shape === 'rect') c.fillRect(a.x, a.y, a.s * 1.6, a.s * 3);
      else { c.beginPath(); c.arc(a.x, a.y, a.s, 0, 6.3); c.fill(); }
    }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += p.g; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= p.decay;
      if (p.life <= 0 || p.y > H + 40) { parts.splice(i, 1); continue; }
      c.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.rot);
      c.fillStyle = p.color;
      if (p.shape === 'rect') c.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
      else if (p.shape === 'bar') c.fillRect(-p.size * 0.2, -p.size, p.size * 0.4, p.size * 2);
      else if (p.shape === 'text') { c.font = `bold ${p.size}px "Courier New", monospace`; c.textAlign = 'center'; c.fillText(p.text, 0, 0); }
      else { c.beginPath(); c.arc(0, 0, p.size / 2, 0, 6.3); c.fill(); }
      c.restore();
    }
    c.globalAlpha = 1;
  }
  frame();

  return { burst, confetti, rain, powerBI, glyphs };
})();
