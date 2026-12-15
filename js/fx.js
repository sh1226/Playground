/* 반짝이 캔버스. 어느 섹션에서든 FX.burst(x, y, width) / FX.confetti() 로 쓸 수 있어. 색은 사이트 팔레트 그대로. */
(function () {
  'use strict';
  var cv = document.createElement('canvas');
  cv.id = 'fx';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:100';
  document.body.appendChild(cv);

  var c = cv.getContext('2d'), parts = [], running = false;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var PINK = '#f0127f', LIME = '#e5ef7b', BLUSH = '#ffc7de', WINE = '#5a0d2b', OLIVE = '#4d6b1b', HOT = '#ff3ea1';
  var FILLS = [PINK, LIME, BLUSH, HOT];

  function size() {
    var r = window.devicePixelRatio || 1;
    cv.width = innerWidth * r; cv.height = innerHeight * r;
    c.setTransform(r, 0, 0, r, 0, 0);
  }
  size(); addEventListener('resize', size);

  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }

  function star(x, y, r) {
    c.beginPath(); c.moveTo(x, y - r);
    c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r);
    c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r);
    c.closePath();
  }
  function cherry(x, y, s) {
    c.strokeStyle = OLIVE; c.lineWidth = Math.max(2, s * 0.12); c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - s * 0.3, y); c.quadraticCurveTo(x - s * 0.2, y - s * 0.7, x, y - s);
    c.moveTo(x + s * 0.3, y + s * 0.1); c.quadraticCurveTo(x + s * 0.2, y - s * 0.6, x, y - s); c.stroke();
    c.fillStyle = PINK; c.strokeStyle = WINE; c.lineWidth = 2;
    [[-0.3, 0], [0.3, 0.1]].forEach(function (p) { c.beginPath(); c.arc(x + p[0] * s, y + p[1] * s, s * 0.3, 0, 7); c.fill(); c.stroke(); });
  }

  function burst(x, y, w) {
    var n = calm ? 2 : 9, k, a, s, t;
    parts.push({ t: 'bar', x: x, y: y, w: Math.max(w || 14, 10), h: 36 + Math.random() * 50, vy: -5 - Math.random() * 3, life: 1, col: rnd(FILLS) });
    for (k = 0; k < n; k++) {
      a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2; s = 2 + Math.random() * 6; t = Math.random();
      parts.push({ t: t < 0.4 ? 'star' : t < 0.7 ? 'cherry' : 'dot', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, s: 7 + Math.random() * 9, col: rnd(FILLS) });
    }
    run();
  }

  function confetti() {
    var n = calm ? 24 : 120, k, t;
    for (k = 0; k < n; k++) {
      t = Math.random();
      parts.push({ t: t < 0.3 ? 'cstar' : t < 0.5 ? 'ccherry' : 'conf', x: Math.random() * innerWidth, y: -20 - Math.random() * 240, vx: Math.random() * 2 - 1, vy: 2 + Math.random() * 4, rot: Math.random() * 6, life: 1.6, s: 9 + Math.random() * 10, col: rnd(FILLS) });
    }
    run();
  }

  function run() { if (!running) { running = true; requestAnimationFrame(tick); } }

  function tick() {
    c.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(function (p) { return p.life > 0 && p.y > -300 && p.y < innerHeight + 60; });
    parts.forEach(function (p) {
      var a = Math.max(Math.min(p.life, 1), 0);
      c.globalAlpha = a; c.strokeStyle = WINE; c.lineWidth = 2; c.fillStyle = p.col;
      if (p.t === 'bar') {
        p.y += p.vy; p.life -= 0.016;
        c.beginPath();
        if (c.roundRect) c.roundRect(p.x - p.w / 2, p.y - p.h, p.w, p.h, p.w / 2); else c.rect(p.x - p.w / 2, p.y - p.h, p.w, p.h);
        c.fill(); c.stroke();
      } else if (p.t === 'conf' || p.t === 'cstar' || p.t === 'ccherry') {
        p.x += p.vx + Math.sin(p.rot) * 1.2; p.y += p.vy; p.rot += 0.15; p.life -= 0.004;
        if (p.t === 'conf') { c.fillRect(p.x, p.y, p.s, p.s * 0.6); }
        else if (p.t === 'cstar') { star(p.x, p.y, p.s); c.fill(); c.stroke(); }
        else cherry(p.x, p.y, p.s);
      } else {
        p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.02;
        if (p.t === 'star') { star(p.x, p.y, p.s * a); c.fill(); c.stroke(); }
        else if (p.t === 'cherry') cherry(p.x, p.y, p.s * 0.9 * a);
        else { c.beginPath(); c.arc(p.x, p.y, p.s * 0.4 * a, 0, 7); c.fill(); }
      }
    });
    c.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(tick); else running = false;
  }

  window.FX = { burst: burst, confetti: confetti };
})();
