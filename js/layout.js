/* Toy 05 : Layout Shuffle.  제목 / 이미지 / 캡션 블록을 던지면 6×8 그리드에 랜덤으로 앉힌다.
   블록을 누르거나 Lock 하면 그 자리를 지키고, 나머지만 다시 섞인다. 캔버스로 그려서 PNG 로 저장할 수 있어 */
(function () {
  'use strict';
  var cv = document.getElementById('poster');
  if (!cv) return;
  var ctx = cv.getContext('2d'), W = cv.width, H = cv.height, C = 6, R = 8, CW = W / C, CH = H / R, GAP = 7;
  var listEl = document.getElementById('blocks'), hint = document.getElementById('layHint');
  var palBtn = document.getElementById('layPal'), gridBtn = document.getElementById('layGrid');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BRAND = ['#f0127f', '#e5ef7b', '#ffc7de', '#4d6b1b', '#5a0d2b'], CREAM = '#fffbe9';
  var FONT_T = '900 italic %spx Fraunces, "Noto Serif KR", Georgia, serif';
  var FONT_C = '600 %spx "Pretendard Variable", Pretendard, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  var LABEL = { title: 'Title', image: 'Image', caption: 'Caption' };

  var blocks = [], uid = 0, usePal = false, showGrid = false, raf = 0, exporting = false;

  function rint(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ── 색 ── */
  function lum(x) {
    var n = parseInt(x.slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrast(a, b) { var la = lum(a), lb = lum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05); }
  function theme() {
    var p = (usePal && window.Palette) ? Palette.get() : BRAND.slice();
    var sorted = p.slice().sort(function (a, b) { return lum(a) - lum(b); });
    var dark = sorted[0], light = sorted[sorted.length - 1];
    if (usePal && window.Palette) return { bg: light, fills: p.filter(function (c) { return c !== light; }), dark: dark, light: light };
    return { bg: CREAM, fills: p, dark: dark, light: CREAM };
  }
  var T = theme();
  function recolor(list) {
    T = theme();
    var pool = T.fills.slice().sort(function () { return Math.random() - 0.5; });
    list.forEach(function (b, i) {
      b.fill = pool[i % pool.length];
      b.ink = contrast(b.fill, T.dark) >= contrast(b.fill, T.light) ? T.dark : T.light;
    });
  }

  /* ── 블록 ── */
  function add(type, text) {
    if (blocks.length >= 12) { say('블록은 12개까지야.'); return null; }
    var b = { id: ++uid, type: type, text: text === undefined ? (type === 'title' ? 'Big idea' : type === 'caption' ? 'A tiny caption goes here.' : '') : text,
      img: null, locked: false, x: 0, y: 0, w: 1, h: 1, r: 0, fill: '#fff', ink: '#000', c: null, f: null, tg: null, t0: 0 };
    blocks.push(b); return b;
  }

  /* ── 자리 정하기 ── */
  var occ;
  function clearOcc() { occ = []; for (var r = 0; r < R; r++) occ.push(new Array(C).fill(false)); }
  function mark(b) { for (var y = b.y; y < b.y + b.h; y++) for (var x = b.x; x < b.x + b.w; x++) occ[y][x] = true; }
  function fits(x, y, w, h) {
    if (x < 0 || y < 0 || x + w > C || y + h > R) return false;
    for (var j = y; j < y + h; j++) for (var i = x; i < x + w; i++) if (occ[j][i]) return false;
    return true;
  }
  function sizeOf(type) {
    if (type === 'title') return [rint(3, 6), rint(1, 3)];
    if (type === 'image') return [rint(2, 4), rint(2, 4)];
    return [rint(2, 3), rint(1, 2)];
  }
  function place(b) {
    var s = sizeOf(b.type), w = s[0], h = s[1], t, x, y;
    for (;;) {
      for (t = 0; t < 60; t++) {
        x = rint(0, C - w); y = rint(0, R - h);
        if (fits(x, y, w, h)) { b.x = x; b.y = y; b.w = w; b.h = h; mark(b); return; }
      }
      if (w >= h && w > 1) w--; else if (h > 1) h--; else break;
    }
    for (y = 0; y < R; y++) for (x = 0; x < C; x++) if (fits(x, y, 1, 1)) { b.x = x; b.y = y; b.w = 1; b.h = 1; mark(b); return; }
    b.x = rint(0, C - 1); b.y = rint(0, R - 1); b.w = 1; b.h = 1;     // 자리가 꽉 찼으면 겹쳐서라도
  }
  function target(b) { return { x: b.x * CW + GAP, y: b.y * CH + GAP, w: b.w * CW - GAP * 2, h: b.h * CH - GAP * 2 }; }

  function shuffle(first) {
    var free = blocks.filter(function (b) { return !b.locked; });
    if (!free.length) { say(blocks.length ? '전부 잠겨 있어. 하나라도 풀어줘!' : '먼저 블록을 던져줘.'); return; }
    clearOcc();
    blocks.forEach(function (b) { if (b.locked) mark(b); });
    free.sort(function (a, b) { return ({ title: 0, image: 1, caption: 2 }[a.type] + Math.random() * 0.8) - ({ title: 0, image: 1, caption: 2 }[b.type] + Math.random() * 0.8); });
    recolor(free);
    var now = performance.now();
    free.forEach(function (b) {
      place(b);
      b.r = b.type === 'caption' ? pick([0, 16]) : pick([0, 30, 'pill']);
      var tg = target(b); b.tg = tg;
      if (first || reduce || !b.c) b.c = { x: tg.x, y: tg.y, w: tg.w, h: tg.h };
      else { b.f = { x: b.c.x, y: b.c.y, w: b.c.w, h: b.c.h }; b.t0 = now; }
    });
    blocks.forEach(function (b) { if (b.locked && !b.c) { b.tg = target(b); b.c = { x: b.tg.x, y: b.tg.y, w: b.tg.w, h: b.tg.h }; } });
    start();
    if (!first) { Sfx.pop(); Game.stat('shuffles'); say(''); }
  }

  /* ── 그리기 ── */
  function rr(x, y, w, h, r) {
    if (r === 'pill') r = Math.min(w, h) / 2;
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function wrap(text, bw) {
    var out = [], cur = '', sp = -1, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (ch === '\n') { out.push(cur); cur = ''; sp = -1; continue; }
      cur += ch; if (ch === ' ') sp = cur.length - 1;
      if (ctx.measureText(cur).width > bw && cur.length > 1) {
        if (sp > 0) { out.push(cur.slice(0, sp)); cur = cur.slice(sp + 1); } else { out.push(cur.slice(0, -1)); cur = ch; }
        sp = cur.lastIndexOf(' ');
      }
    }
    out.push(cur); return out;
  }
  function fit(text, bw, bh, font, max, lh) {
    var size, lines;
    for (size = max; size >= 14; size -= 2) {
      ctx.font = font.replace('%s', size); lines = wrap(text, bw);
      if (lines.length * size * lh <= bh && lines.every(function (l) { return ctx.measureText(l).width <= bw; })) return { size: size, lines: lines };
    }
    ctx.font = font.replace('%s', 14); return { size: 14, lines: wrap(text, bw) };
  }

  function drawBlock(b) {
    var c = b.c, pad = 22;
    ctx.save();
    rr(c.x, c.y, c.w, c.h, b.r); ctx.fillStyle = b.fill; ctx.fill();
    ctx.clip();
    if (b.type === 'image') {
      if (b.img) {
        var s = Math.max(c.w / b.img.width, c.h / b.img.height), iw = b.img.width * s, ih = b.img.height * s;
        ctx.drawImage(b.img, c.x + (c.w - iw) / 2, c.y + (c.h - ih) / 2, iw, ih);
      } else {
        ctx.strokeStyle = b.ink; ctx.globalAlpha = 0.16; ctx.lineWidth = 9;
        for (var k = -c.h; k < c.w; k += 34) { ctx.beginPath(); ctx.moveTo(c.x + k, c.y + c.h); ctx.lineTo(c.x + k + c.h, c.y); ctx.stroke(); }
        ctx.globalAlpha = 1;
        var m = Math.min(c.w, c.h), cr = m * 0.11, cx = c.x + c.w / 2, cy = c.y + c.h / 2 + cr * 0.4;
        ctx.fillStyle = b.ink; ctx.strokeStyle = b.ink; ctx.lineWidth = Math.max(3, cr * 0.18); ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(cx - cr * 1.05, cy, cr, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(cx + cr * 1.05, cy + cr * 0.15, cr, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.moveTo(cx - cr * 1.05, cy - cr); ctx.quadraticCurveTo(cx - cr * 0.5, cy - cr * 2.4, cx + cr * 0.2, cy - cr * 2.8); ctx.moveTo(cx + cr * 1.05, cy - cr * 0.85); ctx.quadraticCurveTo(cx + cr * 0.7, cy - cr * 2.2, cx + cr * 0.2, cy - cr * 2.8); ctx.stroke();
        if (!exporting) { ctx.font = '800 20px "Pretendard Variable", sans-serif'; ctx.textAlign = 'center'; ctx.fillText('IMAGE', cx, c.y + c.h - 18); }
      }
    } else if (b.text) {
      var title = b.type === 'title', f = title ? FONT_T : FONT_C;
      var t = fit(b.text, c.w - pad * 2, c.h - pad * 2, f, title ? 240 : 44, title ? 0.95 : 1.3);
      ctx.font = f.replace('%s', t.size); ctx.fillStyle = b.ink; ctx.textAlign = title ? 'center' : 'left'; ctx.textBaseline = 'top';
      var lh = t.size * (title ? 0.95 : 1.3), total = lh * t.lines.length, y0 = title ? c.y + (c.h - total) / 2 + t.size * 0.04 : c.y + pad;
      t.lines.forEach(function (l, i) { ctx.fillText(l, title ? c.x + c.w / 2 : c.x + pad, y0 + i * lh); });
    }
    ctx.restore();
    rr(c.x, c.y, c.w, c.h, b.r); ctx.lineWidth = 4; ctx.strokeStyle = T.dark; ctx.stroke();
    if (b.locked && !exporting) {
      ctx.fillStyle = '#5a0d2b'; rr(c.x + 12, c.y + 12, 104, 34, 17); ctx.fill();
      ctx.fillStyle = '#e5ef7b'; ctx.font = '800 17px "Pretendard Variable", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('LOCKED', c.x + 64, c.y + 30);
    }
  }

  function draw() {
    ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
    if (showGrid && !exporting) {
      ctx.strokeStyle = T.dark; ctx.globalAlpha = 0.16; ctx.lineWidth = 2; ctx.setLineDash([8, 8]);
      for (var i = 1; i < C; i++) { ctx.beginPath(); ctx.moveTo(i * CW, 0); ctx.lineTo(i * CW, H); ctx.stroke(); }
      for (var j = 1; j < R; j++) { ctx.beginPath(); ctx.moveTo(0, j * CH); ctx.lineTo(W, j * CH); ctx.stroke(); }
      ctx.setLineDash([]); ctx.globalAlpha = 1;
    }
    blocks.forEach(function (b) { if (b.c) drawBlock(b); });
  }
  function tick(now) {
    var any = false;
    blocks.forEach(function (b) {
      if (!b.f) return;
      var k = Math.min(1, (now - b.t0) / 380), e = 1 - Math.pow(1 - k, 3);
      b.c = { x: b.f.x + (b.tg.x - b.f.x) * e, y: b.f.y + (b.tg.y - b.f.y) * e, w: b.f.w + (b.tg.w - b.f.w) * e, h: b.f.h + (b.tg.h - b.f.h) * e };
      if (k < 1) any = true; else b.f = null;
    });
    draw(); raf = any ? requestAnimationFrame(tick) : 0;
  }
  function start() { if (!raf) raf = requestAnimationFrame(tick); }

  /* ── 오른쪽 블록 목록 ── */
  function say(t) { hint.textContent = t || '블록을 직접 눌러도 잠기고 풀려.'; }
  function renderList() {
    listEl.innerHTML = '';
    blocks.forEach(function (b) {
      var li = document.createElement('li'); li.className = 'blk'; li.dataset.id = b.id;
      var tag = '<span class="btag">' + LABEL[b.type] + '</span>';
      var body = b.type === 'image'
        ? '<label class="file">' + (b.img ? 'Change image' : 'Choose image') + '<input type="file" accept="image/*" hidden></label>'
        : '<input class="btext" type="text" maxlength="90" value="" aria-label="' + LABEL[b.type] + ' 문구">';
      li.innerHTML = tag + body + '<button class="lk" aria-pressed="' + b.locked + '">' + (b.locked ? 'Locked' : 'Lock') + '</button><button class="rm" aria-label="지우기">×</button>';
      var inp = li.querySelector('.btext'); if (inp) inp.value = b.text;
      listEl.appendChild(li);
    });
    if (!blocks.length) { var e = document.createElement('li'); e.className = 'empty'; e.textContent = '위 버튼으로 블록을 던져봐.'; listEl.appendChild(e); }
  }
  function byId(el) { var li = el.closest('.blk'); if (!li) return null; return blocks.filter(function (b) { return b.id === +li.dataset.id; })[0]; }
  listEl.addEventListener('input', function (e) { var b = byId(e.target); if (b && e.target.classList.contains('btext')) { b.text = e.target.value; draw(); } });
  listEl.addEventListener('change', function (e) {
    var b = byId(e.target); if (!b || e.target.type !== 'file' || !e.target.files[0]) return;
    var img = new Image(), url = URL.createObjectURL(e.target.files[0]);
    img.onload = function () { b.img = img; draw(); renderList(); };
    img.src = url;
  });
  listEl.addEventListener('click', function (e) {
    var b = byId(e.target); if (!b) return;
    if (e.target.classList.contains('lk')) { b.locked = !b.locked; Sfx.lock(b.locked); renderList(); draw(); }
    else if (e.target.classList.contains('rm')) { blocks.splice(blocks.indexOf(b), 1); renderList(); draw(); }
  });

  // 캔버스의 블록을 눌러도 잠금
  cv.addEventListener('click', function (e) {
    var r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * H / r.height, i, b, c;
    for (i = blocks.length - 1; i >= 0; i--) {
      b = blocks[i]; c = b.c; if (!c) continue;
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) { b.locked = !b.locked; Sfx.lock(b.locked); renderList(); draw(); return; }
    }
  });

  /* ── 버튼 ── */
  Array.prototype.forEach.call(document.querySelectorAll('[data-add]'), function (btn) {
    btn.addEventListener('click', function () {
      var b = add(btn.dataset.add); if (!b) return;
      clearOcc(); blocks.forEach(function (x) { if (x !== b && x.c) mark(x); });
      place(b); b.r = b.type === 'caption' ? 0 : pick([0, 30, 'pill']);
      recolor([b]); b.tg = target(b); b.c = { x: b.tg.x, y: b.tg.y, w: b.tg.w, h: b.tg.h };
      Sfx.pop(); renderList(); draw();
    });
  });
  document.getElementById('shuffle').addEventListener('click', function () { shuffle(false); });
  palBtn.addEventListener('click', function () {
    usePal = !usePal; palBtn.setAttribute('aria-pressed', String(usePal)); palBtn.textContent = usePal ? 'Colors: Gacha' : 'Colors: Brand';
    recolor(blocks); Sfx.pop(); draw();
  });
  gridBtn.addEventListener('click', function () { showGrid = !showGrid; gridBtn.setAttribute('aria-pressed', String(showGrid)); draw(); });
  document.getElementById('layPng').addEventListener('click', function () {
    exporting = true; draw();
    cv.toBlob(function (blob) {
      exporting = false; draw();
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'playground-layout.png';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    });
  });
  document.getElementById('layClear').addEventListener('click', function () { blocks = []; renderList(); draw(); });

  addEventListener('keyup', function (e) { if (e.code === 'Space' && window.Toy && Toy.active === 'layout' && !(e.target && e.target.tagName === 'INPUT')) e.preventDefault(); });
  addEventListener('keydown', function (e) {
    if (e.code !== 'Space' || !window.Toy || Toy.active !== 'layout') return;
    var t = e.target; if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
    e.preventDefault(); if (!e.repeat) shuffle(false);
  });

  /* ── 시작 상태 ── */
  add('title', 'Playground!'); add('image'); add('image'); add('caption', 'keys on, worries off.'); add('caption', 'a tiny poster for a tiny party');
  shuffle(true); renderList(); say(''); draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
})();
