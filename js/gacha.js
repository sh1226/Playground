/* Toy 03 : Palette Gacha.  Roll 한 번에 5색, 마음에 드는 색은 Lock, 누르면 HEX 복사 */
(function () {
  'use strict';
  var box = document.getElementById('swatches');
  if (!box) return;

  var KEY = 'playground.palettes.v1';
  var sws = Array.prototype.slice.call(box.querySelectorAll('.sw'));
  var rarityEl = document.getElementById('rarity'), nameEl = document.getElementById('gname');
  var rollBtn = document.getElementById('gRoll'), favsEl = document.getElementById('favs');
  var toastEl = document.getElementById('toast'), toastT = 0, bonusEl = document.getElementById('gbonus');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var BRAND = ['#f0127f', '#e5ef7b', '#ffc7de', '#4d6b1b', '#5a0d2b'];
  var cols = BRAND.slice(), locked = [false, false, false, false, false], rolling = false, rolls = 0;

  /* ── 색 도우미 ── */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function wrap(h) { return ((h % 360) + 360) % 360; }
  function hsl2hex(h, s, l) {
    h = wrap(h); s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
    var k = function (n) { return (n + h / 30) % 12; }, a = s * Math.min(l, 1 - l);
    var f = function (n) { var v = l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return Math.round(v * 255); };
    return '#' + [f(0), f(8), f(4)].map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
  }
  function hex2rgb(x) { var n = parseInt(x.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function hueOf(x) {
    var c = hex2rgb(x).map(function (v) { return v / 255; }), mx = Math.max.apply(0, c), mn = Math.min.apply(0, c), d = mx - mn, h = 0;
    if (d) { h = mx === c[0] ? ((c[1] - c[2]) / d) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; }
    return wrap(h * 60);
  }
  function lum(x) {
    var c = hex2rgb(x).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  var byLight = function (a, b) { return lum(a) - lum(b); };

  /* ── 5색 만드는 방법들 (rarity 마다 다른 가방에서 뽑는다) ── */
  var GEN = {
    analogous: function (h) { var st = rnd(14, 28), s = rnd(55, 90), out = []; for (var i = 0; i < 5; i++) out.push(hsl2hex(h + (i - 2) * st, s + rnd(-10, 8), 30 + i * 12 + rnd(-4, 4))); return out; },
    mono: function (h) { var s = rnd(40, 85), out = []; for (var i = 0; i < 5; i++) out.push(hsl2hex(h + rnd(-6, 6), s - i * 4, 18 + i * 17)); return out; },
    complement: function (h) { return [hsl2hex(h, rnd(70, 95), rnd(45, 58)), hsl2hex(h + 180, rnd(70, 95), rnd(48, 62)), hsl2hex(h + 12, rnd(30, 50), rnd(85, 93)), hsl2hex(h - 10, rnd(40, 60), rnd(18, 28)), hsl2hex(h + 190, rnd(40, 70), rnd(75, 85))]; },
    pastel: function (h) { var out = []; for (var i = 0; i < 5; i++) out.push(hsl2hex(h + i * rnd(38, 70), rnd(62, 88), rnd(80, 90))); return out; },
    triad: function (h) { return [hsl2hex(h, rnd(75, 95), 52), hsl2hex(h + 120, rnd(65, 90), 55), hsl2hex(h + 240, rnd(65, 90), 58), hsl2hex(h + 60, rnd(40, 70), rnd(88, 94)), hsl2hex(h + 20, rnd(40, 60), rnd(14, 22))]; },
    vivid: function (h) { var out = [], g = rnd(55, 85); for (var i = 0; i < 5; i++) out.push(hsl2hex(h + i * g, rnd(88, 100), rnd(46, 60))); return out; },
    kitsch: function () {
      var pool = ['#f0127f', '#ff3ea1', '#ffc7de', '#e5ef7b', '#4d6b1b', '#5a0d2b', '#fffbe9', '#b9f0d3', '#c9b6ff', '#ffe88a', '#9fd6ff', '#ff7a45', '#d6001c', '#2a2a8f'];
      var out = []; while (out.length < 5) { var c = pick(pool); if (out.indexOf(c) < 0) out.push(c); } return out;
    }
  };
  var TIERS = [
    { id: 'common', label: 'Common', w: 62, bag: ['analogous', 'mono'] },
    { id: 'rare', label: 'Rare', w: 24, bag: ['complement', 'pastel'] },
    { id: 'super', label: 'Super rare', w: 10, bag: ['triad', 'vivid'] },
    { id: 'legend', label: 'Legend', w: 4, bag: ['kitsch'] }
  ];
  function tierRoll() { var r = Math.random() * 100, a = 0; for (var i = 0; i < TIERS.length; i++) { a += TIERS[i].w; if (r < a) return TIERS[i]; } return TIERS[0]; }

  var ADJ = ['Sticky', 'Candy', 'Sleepy', 'Glossy', 'Bubblegum', 'Fizzy', 'Velvet', 'Jelly', 'Sunday', 'Midnight', 'Sugar', 'Retro', 'Dizzy', 'Peachy', 'Minty', 'Sweet'];
  var NOUN = ['Cherry', 'Soda', 'Sticker', 'Pop', 'Diner', 'Arcade', 'Cola', 'Ribbon', 'Pudding', 'Disco', 'Cream', 'Picnic', 'Lollipop', 'Parfait', 'Sundae', 'Jukebox'];

  /* ── 뽑기 ── */
  function make(tier) {
    var anchor = null;
    for (var i = 0; i < 5; i++) if (locked[i]) { anchor = cols[i]; break; }
    var h = anchor ? hueOf(anchor) : rnd(0, 360);
    var fresh = GEN[pick(tier.bag)](h);
    if (tier.id !== 'legend' && !anchor) fresh.sort(byLight);   // 어두운 색 → 밝은 색
    return fresh;
  }

  function paintSw(i, flick) {
    var el = sws[i], c = cols[i];
    el.style.setProperty('--c', c);
    el.style.setProperty('--ink', lum(c) > 0.42 ? '#5a0d2b' : '#fffbe9');
    el.querySelector('.hex').textContent = c.toUpperCase();
    if (!flick) el.querySelector('.swc').setAttribute('aria-label', c.toUpperCase() + ' 복사');
  }

  function roll() {
    if (rolling) return;
    rolling = true; rolls++;
    var tier = tierRoll(), fresh = make(tier), t0 = 0;
    rollBtn.disabled = true;
    Sfx.pop();
    var steps = reduce ? 1 : 9;
    var iv = setInterval(function () {
      t0++;
      if (t0 < steps) {
        for (var i = 0; i < 5; i++) if (!locked[i]) { cols[i] = hsl2hex(rnd(0, 360), rnd(60, 95), rnd(40, 80)); paintSw(i, true); }
        sws.forEach(function (s, i) { if (!locked[i]) s.classList.add('shake'); });
        return;
      }
      clearInterval(iv);
      for (var j = 0; j < 5; j++) if (!locked[j]) cols[j] = fresh[j];
      sws.forEach(function (s, j) {
        paintSw(j);
        if (!locked[j]) { s.classList.remove('shake', 'pop'); void s.offsetWidth; s.style.animationDelay = (j * 70) + 'ms'; s.classList.add('pop'); }
      });
      rarityEl.textContent = tier.label; rarityEl.className = 'rarity r-' + tier.id;
      nameEl.textContent = pick(ADJ) + ' ' + pick(NOUN);
      Game.stat('rolls'); bonusEl.textContent = ''; bonusEl.classList.remove('on');
      if (tier.id === 'super' || tier.id === 'legend') {
        Game.stat('rare');
        var bn = Game.gachaBonus(tier.id);
        bonusEl.textContent = bn.coins ? 'Bonus +' + bn.coins + ' coins!' : '보너스 충전 중…'; bonusEl.classList.add('on');
        Sfx.rare();
        var r = rarityEl.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + r.height / 2, 22);
        if (tier.id === 'legend') setTimeout(FX.confetti, 150);
      }
      rolling = false; rollBtn.disabled = false; syncFav();
    }, reduce ? 10 : 65);
  }

  /* ── 복사 ── */
  function toast(t) {
    toastEl.textContent = t; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 1500);
  }
  function copy(text, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta); done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { done(true); }, fallback);
    else fallback();
  }
  function copied(text, shown) { copy(text, function (ok) { if (ok) { Sfx.copy(); toast('Copied ' + shown); } else toast('복사가 막혔어. 직접 드래그해서 복사해줘'); }); }

  sws.forEach(function (el, i) {
    el.querySelector('.swc').addEventListener('click', function () { copied(cols[i].toUpperCase(), cols[i].toUpperCase()); });
    var lk = el.querySelector('.lock');
    lk.addEventListener('click', function () {
      locked[i] = !locked[i]; lk.setAttribute('aria-pressed', String(locked[i])); lk.textContent = locked[i] ? 'Locked' : 'Lock';
      el.classList.toggle('is-locked', locked[i]); Sfx.lock(locked[i]);
    });
    paintSw(i);
  });
  document.getElementById('copyAll').addEventListener('click', function () { copied(cols.map(function (c) { return c.toUpperCase(); }).join(', '), '5 colors'); });
  document.getElementById('copyCss').addEventListener('click', function () {
    copied(':root {\n' + cols.map(function (c, i) { return '  --c' + (i + 1) + ': ' + c.toUpperCase() + ';'; }).join('\n') + '\n}', 'CSS variables');
  });
  rollBtn.addEventListener('click', roll);

  /* ── 저장 (이 브라우저의 localStorage) ── */
  var favs = [];
  try { favs = JSON.parse(localStorage.getItem(KEY) || '[]').filter(function (f) { return f && f.c && f.c.length === 5; }); } catch (e) { favs = []; }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(favs)); } catch (e) {} }
  var saveBtn = document.getElementById('savePal');
  function same(a, b) { return a.join() === b.join(); }
  function syncFav() {
    var on = favs.some(function (f) { return same(f.c, cols); });
    saveBtn.setAttribute('aria-pressed', String(on)); saveBtn.textContent = on ? 'Saved' : 'Save';
  }
  saveBtn.addEventListener('click', function () {
    var idx = -1; favs.forEach(function (f, i) { if (same(f.c, cols)) idx = i; });
    if (idx >= 0) favs.splice(idx, 1);
    else { favs.unshift({ c: cols.slice(), n: nameEl.textContent }); favs = favs.slice(0, 12); Sfx.pop(); }
    persist(); renderFavs(); syncFav();
  });
  function renderFavs() {
    favsEl.innerHTML = '';
    if (!favs.length) { var e = document.createElement('p'); e.className = 'empty'; e.textContent = '마음에 드는 팔레트는 Save 를 눌러 여기에 모아둬. 이 브라우저에 저장돼.'; favsEl.appendChild(e); return; }
    favs.forEach(function (f, i) {
      var w = document.createElement('div'); w.className = 'fav';
      var b = document.createElement('button'); b.className = 'fav-go'; b.setAttribute('aria-label', f.n + ' 불러오기');
      b.innerHTML = f.c.map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('');
      b.addEventListener('click', function () {
        cols = f.c.slice(); for (var k = 0; k < 5; k++) paintSw(k);
        nameEl.textContent = f.n; rarityEl.textContent = 'Saved'; rarityEl.className = 'rarity r-saved'; syncFav(); Sfx.pop();
      });
      var x = document.createElement('button'); x.className = 'fav-x'; x.setAttribute('aria-label', f.n + ' 지우기'); x.textContent = '×';
      x.addEventListener('click', function () { favs.splice(i, 1); persist(); renderFavs(); syncFav(); });
      var l = document.createElement('span'); l.className = 'fav-n'; l.textContent = f.n;
      w.appendChild(b); w.appendChild(l); w.appendChild(x); favsEl.appendChild(w);
    });
  }
  renderFavs(); syncFav();

  addEventListener('keyup', function (e) { if (e.code === 'Space' && window.Toy && Toy.active === 'gacha') e.preventDefault(); });
  window.Palette = { get: function () { return cols.slice(); } };

  addEventListener('keydown', function (e) {
    if (e.code !== 'Space' || !window.Toy || Toy.active !== 'gacha') return;
    var t = e.target; if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
    e.preventDefault(); if (!e.repeat) roll();
  });
})();
