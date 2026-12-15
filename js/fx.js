/* 반짝이 캔버스. 어느 섹션에서든 FX.burst(x, y, hue, width) / FX.confetti() 로 쓸 수 있어. */
(function () {
  'use strict';
  var cv = document.createElement('canvas');
  cv.id = 'fx';
  cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:100';
  document.body.appendChild(cv);

  var c = cv.getContext('2d'), parts = [], running = false;
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var INK = '#3b0d17';
  var CONFETTI = ['#d92d20', '#ff8fb8', '#ffd84d', '#a5d3f6', '#cdb9f6', '#ff7a3d', '#d9ec7a'];

  function size() {
    var r = window.devicePixelRatio || 1;
    cv.width = innerWidth * r; cv.height = innerHeight * r;
    c.setTransform(r, 0, 0, r, 0, 0);
  }
  size(); addEventListener('resize', size);

  function burst(x, y, hue, w) {
    var n = calm ? 3 : 14, k, a, s;
    parts.push({ t: 'bar', x: x, y: y, w: Math.max(w || 14, 10), h: 40 + Math.random() * 50, vy: -5 - Math.random() * 3, life: 1, hue: hue });
    for (k = 0; k < n; k++) {
      a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2; s = 2 + Math.random() * 6;
      parts.push({ t: 'dot', x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, s: 3 + Math.random() * 6, hue: hue + Math.random() * 40 - 20 });
    }
    run();
  }

  function confetti() {
    var n = calm ? 30 : 160, k;
    for (k = 0; k < n; k++) {
      parts.push({ t: 'conf', x: Math.random() * innerWidth, y: -20 - Math.random() * 240, vx: Math.random() * 2 - 1, vy: 2 + Math.random() * 4, rot: Math.random() * 6, life: 1.6, s: 7 + Math.random() * 9, col: CONFETTI[k % CONFETTI.length] });
    }
    run();
  }

  function run() { if (!running) { running = true; requestAnimationFrame(tick); } }

  function tick() {
    c.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(function (p) { return p.life > 0 && p.y > -300 && p.y < innerHeight + 60; });
    parts.forEach(function (p) {
      var a = Math.max(Math.min(p.life, 1), 0);
      c.globalAlpha = a;
      if (p.t === 'bar') {
        p.y += p.vy; p.life -= 0.016;
        c.fillStyle = 'hsl(' + p.hue + ',95%,62%)'; c.strokeStyle = INK; c.lineWidth = 2.5;
        c.beginPath();
        if (c.roundRect) c.roundRect(p.x - p.w / 2, p.y - p.h, p.w, p.h, p.w / 2); else c.rect(p.x - p.w / 2, p.y - p.h, p.w, p.h);
        c.fill(); c.stroke();
      } else if (p.t === 'dot') {
        p.x += p.vx; p.y += p.vy; p.vy += 0.12; p.life -= 0.02;
        c.fillStyle = 'hsl(' + p.hue + ',100%,66%)';
        c.beginPath(); c.arc(p.x, p.y, p.s * a, 0, 7); c.fill();
      } else {
        p.x += p.vx + Math.sin(p.rot) * 1.2; p.y += p.vy; p.rot += 0.15; p.life -= 0.004;
        c.fillStyle = p.col; c.fillRect(p.x, p.y, p.s, p.s * 0.6);
      }
    });
    c.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(tick); else running = false;
  }

  window.FX = { burst: burst, confetti: confetti };
})();
