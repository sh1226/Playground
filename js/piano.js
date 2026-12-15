/* 키보드 피아노: 실제 피아노처럼 "흰 건반 줄" 바로 위 줄이 검은 건반이다.
 *
 * 아랫단 (C4 ~ E5)
 *   흰 건반   Z  X  C  V  B  N  M  ,  .  /      = C D E F G A B C D E
 *   검은 건반  S  D     G  H  J     L  ;         = C# D#  F# G# A#  C# D#
 * 윗단 (C5 ~ G6)
 *   흰 건반   Q  W  E  R  T  Y  U  I  O  P  [  ]  = C D E F G A B C D E F G
 *   검은 건반  2  3     5  6  7     9  0     =    = C# D#  F# G# A#  C# D#  F#
 *
 * 자판 윗줄은 아랫줄보다 반 칸 어긋나 있어서, S 는 Z 와 X 사이, 2 는 Q 와 W 사이에 놓인다.
 * 그래서 눈으로 보는 위치 그대로 건반을 짚으면 된다. 두 단은 C5~E5 에서 겹친다(양손용).
 */
(function () {
  'use strict';
  var kb = document.getElementById('kb');
  if (!kb) return;

  var LOWER_WHITE = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash'];
  var LOWER_BLACK = { KeyS: 61, KeyD: 63, KeyG: 66, KeyH: 68, KeyJ: 70, KeyL: 73, Semicolon: 75 };
  var UPPER_WHITE = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'];
  var UPPER_BLACK = { Digit2: 73, Digit3: 75, Digit5: 78, Digit6: 80, Digit7: 82, Digit9: 85, Digit0: 87, Equal: 90 };

  var LO = 60, HI = 91, BLACK = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 }, STEPS = [0, 2, 4, 5, 7, 9, 11];
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  var FUN = ['좋아, 계속!', '소리 예쁘다', '손이 풀리네', '리듬 탄다', '반짝반짝'];

  function whiteMidi(i) { return 60 + Math.floor(i / 7) * 12 + STEPS[i % 7]; }
  function noteName(n) { return NAMES[n % 12] + (Math.floor(n / 12) - 1); }
  function label(code) {
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Digit') === 0) return code.slice(5);
    return { Comma: ',', Period: '.', Slash: '/', Semicolon: ';', BracketLeft: '[', BracketRight: ']', Equal: '=' }[code];
  }

  // 키 코드 → 음. e.code 라서 한글 입력 상태에서도 된다. 아랫단을 먼저 넣으니 LABELS[n][0] 이 아랫단 글자.
  var KEYMAP = {}, LABELS = {}, m;
  function bind(code, n) { KEYMAP[code] = n; (LABELS[n] = LABELS[n] || []).push(label(code)); }
  LOWER_WHITE.forEach(function (c, k) { bind(c, whiteMidi(k)); });
  Object.keys(LOWER_BLACK).forEach(function (c) { bind(c, LOWER_BLACK[c]); });
  UPPER_WHITE.forEach(function (c, k) { bind(c, whiteMidi(7 + k)); });
  Object.keys(UPPER_BLACK).forEach(function (c) { bind(c, UPPER_BLACK[c]); });

  // 건반 그리기
  var els = {}, whiteList = [];
  for (m = LO; m <= HI; m++) if (!BLACK[m % 12]) whiteList.push(m);
  function mk(n, cls) {
    var d = document.createElement('div'), L = LABELS[n] || [];
    d.className = cls; d.dataset.m = n;
    d.innerHTML = L.length ? '<span class="k1">' + L[L.length - 1] + '</span>' + (L.length > 1 ? '<span class="k2">' + L[0] + '</span>' : '') : '';
    kb.appendChild(d); els[n] = d; return d;
  }
  whiteList.forEach(function (n) { mk(n, 'w'); });
  for (m = LO; m <= HI; m++) {
    if (!BLACK[m % 12]) continue;
    var before = whiteList.filter(function (w) { return w < m; }).length, bw = 100 / whiteList.length * 0.62;
    var b = mk(m, 'b'); b.style.width = bw + '%'; b.style.left = (before / whiteList.length * 100 - bw / 2) + '%';
  }

  // 소리
  var ctx, master, vol = 0.7, voice = 'piano', pedal = false, active = {};
  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = vol * 0.55;
      var comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function noteOn(n) {
    ensure();
    if (active[n]) { if (!active[n].pending) return; hardStop(n); }
    var f = 440 * Math.pow(2, (n - 69) / 12), t = ctx.currentTime, nodes = [];
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.connect(master);
    function osc(type, fr, gain, det, dest) {
      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = fr; o.detune.value = det || 0; og.gain.value = gain;
      o.connect(og); og.connect(dest || g); o.start(t); nodes.push(o); return o;
    }
    if (voice === 'piano') {
      osc('sine', f, 1); osc('triangle', f * 2, 0.35); osc('sine', f * 3, 0.12); osc('sine', f * 4, 0.05);
      g.gain.linearRampToValueAtTime(0.55, t + 0.005); g.gain.setTargetAtTime(0.02, t + 0.01, 1.3);
    } else if (voice === 'synth') {
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass';
      fl.frequency.setValueAtTime(500, t); fl.frequency.linearRampToValueAtTime(3200, t + 0.15); fl.connect(g);
      osc('sawtooth', f, 0.5, -9, fl); osc('sawtooth', f, 0.5, 9, fl);
      g.gain.linearRampToValueAtTime(0.32, t + 0.03);
    } else if (voice === 'chip') {
      osc('square', f, 1); g.gain.linearRampToValueAtTime(0.2, t + 0.003); g.gain.setTargetAtTime(0.12, t + 0.05, 0.3);
    } else {
      var car = osc('sine', f, 1); osc('sine', f * 2, 0.25);
      var mod = ctx.createOscillator(), mg = ctx.createGain(); mod.frequency.value = f * 3.5;
      mg.gain.setValueAtTime(f * 2.2, t); mg.gain.setTargetAtTime(0, t, 0.7); mod.connect(mg); mg.connect(car.frequency); mod.start(t); nodes.push(mod);
      g.gain.linearRampToValueAtTime(0.5, t + 0.004); g.gain.setTargetAtTime(0, t + 0.01, 1.6);
    }
    active[n] = { g: g, nodes: nodes, pending: false, v: voice };
  }
  function hardStop(n) {
    var a = active[n]; if (!a) return; var t = ctx.currentTime;
    a.g.gain.cancelScheduledValues(t); a.g.gain.setValueAtTime(a.g.gain.value, t);
    a.g.gain.setTargetAtTime(0, t, a.v === 'bell' ? 0.35 : 0.07);
    a.nodes.forEach(function (o) { try { o.stop(t + 2.2); } catch (e) {} });
    delete active[n];
  }
  function noteOff(n) { var a = active[n]; if (!a) return; if (pedal) { a.pending = true; return; } hardStop(n); }
  function pedalSet(on) {
    pedal = on;
    if (!on) Object.keys(active).forEach(function (k) { if (active[k].pending) hardStop(k); });
  }

  // 눌림 상태, 녹음, 따라치기
  var msg = document.getElementById('msg'), down = {}, rec = [], recOn = false, t0 = 0, tape = [], timers = [];
  var playing = false, guided = null, gi = 0, miss = 0, hits = 0, pianoVisible = true;

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { pianoVisible = es[0].isIntersecting; }, { threshold: 0.1 }).observe(kb);
  }

  function sparkle(n) {
    if (!window.FX) return;
    var r = els[n].getBoundingClientRect(), x, y, w;
    if (r.bottom < 0 || r.top > innerHeight) { x = (n - LO) / (HI - LO) * innerWidth; y = innerHeight; w = 24; } // 건반이 화면 밖이면 아래에서 솟음
    else { x = r.left + r.width / 2; y = r.top; w = Math.max(r.width * 0.7, 10); }
    FX.burst(x, y, w);
  }
  function emit(n, on) { window.dispatchEvent(new CustomEvent('piano:note', { detail: { midi: n, on: on } })); }

  function press(n, quiet) {
    if (down[n]) return;
    down[n] = 1; noteOn(n); els[n].classList.add('on'); sparkle(n); emit(n, true);
    if (quiet) return;
    if (recOn) rec.push({ t: performance.now() - t0, m: n, d: 1 });
    if (guided) guidedHit(n); else if (!playing) showNote(n);
  }
  function lift(n, quiet) {
    if (!down[n]) return;
    delete down[n]; noteOff(n); els[n].classList.remove('on'); emit(n, false);
    if (recOn && !quiet) rec.push({ t: performance.now() - t0, m: n, d: 0 });
  }
  function showNote(n) {
    hits++;
    msg.innerHTML = noteName(n) + '<small>키 ' + (LABELS[n] || []).join(' / ') + ' · ' + FUN[hits % FUN.length] + '</small>';
  }

  function typing(e) {
    var t = e.target;
    return t && (t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox'));
  }
  addEventListener('keydown', function (e) {
    if (typing(e)) return;
    if (e.code === 'Space') { if (pianoVisible) { e.preventDefault(); if (!e.repeat) pedalSet(true); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var n = KEYMAP[e.code]; if (n === undefined) return;
    e.preventDefault(); if (e.repeat) return; press(n);
  });
  addEventListener('keyup', function (e) {
    if (e.code === 'Space') { if (pianoVisible) e.preventDefault(); pedalSet(false); return; }
    var n = KEYMAP[e.code]; if (n !== undefined) lift(n);
  });
  addEventListener('blur', function () { pedalSet(false); Object.keys(down).forEach(function (k) { lift(+k); }); });

  Array.prototype.forEach.call(kb.children, function (k) {
    var n = +k.dataset.m;
    k.addEventListener('pointerdown', function (e) { e.preventDefault(); try { k.releasePointerCapture(e.pointerId); } catch (_) {} press(n); });
    k.addEventListener('pointerenter', function (e) { if (e.buttons & 1) press(n); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { k.addEventListener(ev, function () { lift(n); }); });
  });

  // 음색, 볼륨
  var vbox = document.getElementById('voices');
  [['piano', 'Piano'], ['synth', 'Synth'], ['chip', '8-bit'], ['bell', 'Bell']].forEach(function (v, idx) {
    var b = document.createElement('button'); b.className = 'chip'; b.textContent = v[1]; b.setAttribute('aria-pressed', idx === 0);
    b.addEventListener('click', function () {
      voice = v[0];
      Array.prototype.forEach.call(vbox.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b); });
      b.blur();
    });
    vbox.appendChild(b);
  });
  document.getElementById('vol').addEventListener('input', function (e) { vol = e.target.value / 100; if (master) master.gain.value = vol * 0.55; });

  // 따라치기: 곡은 전부 C4~D5 안이라 아랫단 흰 건반(Z ~ .)과 검은 건반(G)으로 칠 수 있다
  var SONGS = [
    ['Twinkle Twinkle', [60,60,67,67,69,69,67,65,65,64,64,62,62,60,67,67,65,65,64,64,62,67,67,65,65,64,64,62,60,60,67,67,69,69,67,65,65,64,64,62,62,60]],
    ['Ode to Joy', [64,64,65,67,67,65,64,62,60,60,62,64,64,62,62,64,64,65,67,67,65,64,62,60,60,62,64,62,60,60]],
    ['Jingle Bells', [64,64,64,64,64,64,64,67,60,62,64,65,65,65,65,65,64,64,64,64,62,62,64,62,67,64,64,64,64,64,64,64,67,60,62,64,65,65,65,65,65,64,64,64,67,67,65,62,60]],
    ['Happy Birthday', [62,62,64,62,67,66,62,62,64,62,69,67,62,62,74,71,67,66,64,72,72,71,67,69,67]]
  ];
  var sbox = document.getElementById('songs');

  function showNext() {
    Array.prototype.forEach.call(kb.children, function (k) { k.classList.remove('next-key'); });
    if (!guided) return;
    var n = guided[gi];
    els[n].classList.add('next-key');
    msg.innerHTML = '<span>' + noteName(n) + ' <b>' + LABELS[n][0] + '</b></span><div class="prog"><i style="width:' + (gi / guided.length * 100) + '%"></i></div><small>' + gi + ' / ' + guided.length + ' · 틀린 횟수 ' + miss + '</small>';
  }
  function setSongButtons(active) {
    Array.prototype.forEach.call(sbox.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === active); });
  }
  function startSong(arr, btn) {
    stopAll(); guided = arr; gi = 0; miss = 0; setSongButtons(arr ? btn : null);
    if (!arr) msg.textContent = 'Play freely!';
    showNext();
  }
  function guidedHit(n) {
    if (n === guided[gi]) {
      gi++;
      if (gi >= guided.length) {
        guided = null; showNext(); setSongButtons(null);
        msg.innerHTML = 'Bravo!<small>틀린 횟수 ' + miss + '번. 곡을 다시 누르면 한 번 더.</small>';
        if (window.FX) FX.confetti();
        return;
      }
    } else {
      miss++; msg.classList.remove('shake'); void msg.offsetWidth; msg.classList.add('shake');
    }
    showNext();
  }
  SONGS.forEach(function (s) {
    var b = document.createElement('button'); b.className = 'chip'; b.textContent = s[0]; b.setAttribute('aria-pressed', false);
    b.addEventListener('click', function () { if (b.getAttribute('aria-pressed') === 'true') startSong(null, b); else startSong(s[1], b); b.blur(); });
    sbox.appendChild(b);
  });

  // 녹음, 재생, 정지
  var recBtn = document.getElementById('rec'), playBtn = document.getElementById('play'), stopBtn = document.getElementById('stop');
  function stopAll() {
    timers.forEach(clearTimeout); timers = []; playing = false;
    Object.keys(down).forEach(function (k) { lift(+k, true); });
  }
  recBtn.addEventListener('click', function () {
    stopAll();
    if (!recOn) {
      recOn = true; rec = []; t0 = performance.now(); recBtn.setAttribute('aria-pressed', true); recBtn.textContent = 'Stop rec';
      msg.innerHTML = 'Recording<small>마음껏 쳐봐</small>';
    } else {
      recOn = false; Object.keys(down).forEach(function (k) { lift(+k); });
      recBtn.setAttribute('aria-pressed', false); recBtn.textContent = 'Rec'; tape = rec;
      msg.innerHTML = tape.length ? 'Saved!<small>Play 버튼으로 들어봐</small>' : 'Nothing yet<small>아무것도 안 쳤네</small>';
    }
    recBtn.blur();
  });
  playBtn.addEventListener('click', function () {
    if (recOn) recBtn.click();
    stopAll(); playBtn.blur();
    if (!tape.length) { msg.innerHTML = 'Nothing yet<small>녹음 먼저!</small>'; return; }
    guided = null; setSongButtons(null); showNext(); playing = true; msg.innerHTML = 'Playing<small>내 연주</small>';
    tape.forEach(function (ev) { timers.push(setTimeout(function () { if (ev.d) press(ev.m, true); else lift(ev.m, true); }, ev.t)); });
    timers.push(setTimeout(function () { playing = false; msg.innerHTML = 'The end!<small>또 쳐봐</small>'; }, tape[tape.length - 1].t + 400));
  });
  stopBtn.addEventListener('click', function () {
    if (recOn) recBtn.click();
    stopAll(); startSong(null, null); stopBtn.blur(); msg.textContent = 'Press any key!';
  });

  // 다른 섹션에서 쓸 수 있게 열어둔다 (히어로 미니 건반)
  window.Piano = {
    tap: function (n) { if (!els[n]) return; press(n); setTimeout(function () { lift(n); }, 280); }
  };
})();
