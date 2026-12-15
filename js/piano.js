/* 키보드 피아노: 실제 피아노처럼 "흰 건반 줄" 바로 위 줄이 검은 건반이다.
 *
 * 아랫단 (C4 ~ E5)
 *   흰 건반   Z  X  C  V  B  N  M  ,  .  /      = C D E F G A B C D E
 *   검은 건반  S  D     G  H  J     L  ;         = C# D#  F# G# A#  C# D#
 * 윗단 (C5 ~ G6)
 *   흰 건반   Q  W  E  R  T  Y  U  I  O  P  [  ]  = C D E F G A B C D E F G
 *   검은 건반  2  3     5  6  7     9  0     =    = C# D#  F# G# A#  C# D#  F#
 * 스페이스 = 누르는 동안 서스테인, 왼쪽 Shift = 서스테인 고정/해제
 *
 * 녹음: 녹음 중에는 표시 칸이 피아노 롤로 바뀐다. 테이크는 이 브라우저(localStorage)에 저장된다.
 * 겹쳐 녹음(Rec over): 저장된 테이크를 틀면서 그 위에 연주를 얹어 새 테이크로 만든다.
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
  var STORE_KEY = 'playground.takes.v1';

  function whiteMidi(i) { return 60 + Math.floor(i / 7) * 12 + STEPS[i % 7]; }
  function noteName(n) { return NAMES[n % 12] + (Math.floor(n / 12) - 1); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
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

  /* ───────────── 소리 ───────────── */
  var VOICES = [
    ['piano', 'Piano', 0.07], ['epiano', 'E-Piano', 0.12], ['organ', 'Organ', 0.06], ['musicbox', 'Music box', 0.3],
    ['marimba', 'Marimba', 0.12], ['harp', 'Harp', 0.18], ['strings', 'Strings', 0.35], ['brass', 'Brass', 0.12],
    ['flute', 'Flute', 0.14], ['synth', 'Synth', 0.1], ['chip', '8-bit', 0.04], ['bell', 'Bell', 0.4]
  ];
  var REL = {}; VOICES.forEach(function (v) { REL[v[0]] = v[2]; });

  var ctx, master, dry, wet, vol = 0.7, reverb = 0.25, voice = 'piano', pedalHold = false, pedalLatch = false, active = {};
  function pedalOn() { return pedalHold || pedalLatch; }

  function ensure() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = vol * 0.55;
      var comp = ctx.createDynamicsCompressor(), conv = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 1.9), buf = ctx.createBuffer(2, len, ctx.sampleRate), ch, i, d;
      for (ch = 0; ch < 2; ch++) { d = buf.getChannelData(ch); for (i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
      conv.buffer = buf; dry = ctx.createGain(); wet = ctx.createGain();
      master.connect(dry); dry.connect(comp); master.connect(conv); conv.connect(wet); wet.connect(comp); comp.connect(ctx.destination);
      setReverb();
    }
    if (ctx.state === 'suspended') ctx.resume();
  }
  function setReverb() { if (wet) { var t = ctx.currentTime; wet.gain.setTargetAtTime(reverb * 1.1, t, 0.04); dry.gain.setTargetAtTime(1 - reverb * 0.35, t, 0.04); } }

  // src: 'u' = 내가 누른 것, 'p' = 재생되는 녹음. 같은 음이라도 따로 울린다.
  function noteOn(n, src, vname) {
    ensure();
    var key = n + ':' + src;
    if (active[key]) { if (!active[key].pending) return; hardStop(key); }
    var f = 440 * Math.pow(2, (n - 69) / 12), t = ctx.currentTime, nodes = [];
    var g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.connect(master);
    function osc(type, fr, gain, det, dest) {
      var o = ctx.createOscillator(), og = ctx.createGain();
      o.type = type; o.frequency.value = fr; o.detune.value = det || 0; og.gain.value = gain;
      o.connect(og); og.connect(dest || g); o.start(t); nodes.push(o); return o;
    }
    function lowpass(f0, f1, tc) {
      var fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(f0, t);
      if (tc) fl.frequency.setTargetAtTime(f1, t, tc); else fl.frequency.linearRampToValueAtTime(f1, t + 0.12);
      fl.connect(g); return fl;
    }
    function fm(carrier, ratio, idx, tc, floor) {
      var mod = ctx.createOscillator(), mg = ctx.createGain(); mod.frequency.value = f * ratio;
      mg.gain.setValueAtTime(f * idx, t); mg.gain.setTargetAtTime(f * (floor || 0), t, tc);
      mod.connect(mg); mg.connect(carrier.frequency); mod.start(t); nodes.push(mod);
    }
    var v = vname || 'piano', fl, car;
    if (v === 'piano') {
      osc('sine', f, 1); osc('triangle', f * 2, 0.35); osc('sine', f * 3, 0.12); osc('sine', f * 4, 0.05);
      g.gain.linearRampToValueAtTime(0.55, t + 0.005); g.gain.setTargetAtTime(0.02, t + 0.01, 1.3);
    } else if (v === 'epiano') {
      car = osc('sine', f, 1); fm(car, 1, 1.8, 0.45, 0.15);
      var tg = ctx.createGain(), tine = ctx.createOscillator(); tg.gain.setValueAtTime(0.22, t); tg.gain.setTargetAtTime(0, t, 0.06);
      tine.frequency.value = f * 7; tine.connect(tg); tg.connect(g); tine.start(t); nodes.push(tine);
      g.gain.linearRampToValueAtTime(0.5, t + 0.004); g.gain.setTargetAtTime(0.06, t + 0.01, 1.2);
    } else if (v === 'organ') {
      osc('sine', f, 1); osc('sine', f * 2, 0.7); osc('sine', f * 3, 0.35); osc('sine', f * 4, 0.25); osc('sine', f / 2, 0.5);
      g.gain.linearRampToValueAtTime(0.28, t + 0.012);
    } else if (v === 'musicbox') {
      osc('sine', f * 2, 1); osc('sine', f * 4, 0.3);
      g.gain.linearRampToValueAtTime(0.42, t + 0.002); g.gain.setTargetAtTime(0, t + 0.003, 0.4);
    } else if (v === 'marimba') {
      osc('sine', f, 1); osc('sine', f * 4, 0.3);
      g.gain.linearRampToValueAtTime(0.6, t + 0.002); g.gain.setTargetAtTime(0, t + 0.003, 0.22);
    } else if (v === 'harp') {
      fl = lowpass(5200, 700, 0.12); osc('triangle', f, 1, 0, fl); osc('sawtooth', f, 0.35, 0, fl);
      g.gain.linearRampToValueAtTime(0.5, t + 0.003); g.gain.setTargetAtTime(0, t + 0.01, 0.55);
    } else if (v === 'strings') {
      fl = lowpass(900, 2200); osc('sawtooth', f, 0.4, -14, fl); osc('sawtooth', f, 0.4, 0, fl); osc('sawtooth', f, 0.4, 14, fl);
      g.gain.linearRampToValueAtTime(0.32, t + 0.3);
    } else if (v === 'brass') {
      fl = lowpass(450, 2800); osc('sawtooth', f, 0.55, -5, fl); osc('sawtooth', f, 0.55, 5, fl);
      g.gain.linearRampToValueAtTime(0.36, t + 0.07);
    } else if (v === 'flute') {
      var main = osc('sine', f, 1); osc('triangle', f * 2, 0.12);
      var lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.2; lg.gain.value = f * 0.007;
      lfo.connect(lg); lg.connect(main.frequency); lfo.start(t); nodes.push(lfo);
      g.gain.linearRampToValueAtTime(0.4, t + 0.08);
    } else if (v === 'synth') {
      fl = lowpass(500, 3200); osc('sawtooth', f, 0.5, -9, fl); osc('sawtooth', f, 0.5, 9, fl);
      g.gain.linearRampToValueAtTime(0.32, t + 0.03);
    } else if (v === 'chip') {
      osc('square', f, 1); g.gain.linearRampToValueAtTime(0.2, t + 0.003); g.gain.setTargetAtTime(0.12, t + 0.05, 0.3);
    } else {
      car = osc('sine', f, 1); osc('sine', f * 2, 0.25); fm(car, 3.5, 2.2, 0.7, 0);
      g.gain.linearRampToValueAtTime(0.5, t + 0.004); g.gain.setTargetAtTime(0, t + 0.01, 1.6);
    }
    active[key] = { g: g, nodes: nodes, pending: false, rel: REL[v] || 0.08, user: src === 'u' };
  }
  function hardStop(key) {
    var a = active[key]; if (!a) return; var t = ctx.currentTime;
    a.g.gain.cancelScheduledValues(t); a.g.gain.setValueAtTime(a.g.gain.value, t); a.g.gain.setTargetAtTime(0, t, a.rel);
    a.nodes.forEach(function (o) { try { o.stop(t + 2.4); } catch (e) {} });
    delete active[key];
  }
  function noteOff(n, src) {
    var key = n + ':' + src, a = active[key]; if (!a) return;
    if (a.user && pedalOn()) { a.pending = true; return; }
    hardStop(key);
  }
  function releasePending() {
    if (pedalOn()) return;
    Object.keys(active).forEach(function (k) { if (active[k].pending) hardStop(k); });
  }

  /* ───────────── 상태 ───────────── */
  var screenEl = document.getElementById('screen'), msg = document.getElementById('msg');
  var rc = document.getElementById('roll'), rcx = rc.getContext('2d');
  var down = {}, pc = {}; // down: 내가 누르는 키, pc: 재생 중인 음 개수
  var guided = null, guidedName = '', gi = 0, miss = 0, hits = 0, pianoVisible = true;
  var recOn = false, counting = false, recStart = 0, cur = [], liveOpen = {}, layerLive = 0, backingRef = null;
  var playing = null, ptimers = [], ctimers = [], progRaf = 0;
  var rollMode = 'off', reviewRef = null, rollRaf = 0;
  var takes = [];

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { pianoVisible = es[0].isIntersecting; }, { threshold: 0.1 }).observe(kb);
  }

  function vis(n) {
    els[n].classList.toggle('on', !!down[n]);
    els[n].classList.toggle('ghost', !down[n] && !!pc[n]);
  }
  function sparkle(n) {
    if (!window.FX) return;
    var r = els[n].getBoundingClientRect(), x, y, w;
    if (r.bottom < 0 || r.top > innerHeight) { x = (n - LO) / (HI - LO) * innerWidth; y = innerHeight; w = 24; } // 건반이 화면 밖이면 아래에서 솟음
    else { x = r.left + r.width / 2; y = r.top; w = Math.max(r.width * 0.7, 10); }
    FX.burst(x, y, w);
  }
  function emit(n) { window.dispatchEvent(new CustomEvent('piano:note', { detail: { midi: n, on: !!down[n] || !!pc[n] } })); }
  function setMsg(html) { msg.innerHTML = html; }
  function showNote(n) {
    hits++;
    setMsg(noteName(n) + '<small>키 ' + (LABELS[n] || []).join(' / ') + ' · ' + FUN[hits % FUN.length] + '</small>');
  }

  /* ───────────── 내가 치는 키 ───────────── */
  function press(n) {
    if (down[n]) return;
    down[n] = 1; noteOn(n, 'u', voice); vis(n); sparkle(n); emit(n);
    if (recOn) { var nt = { m: n, s: performance.now() - recStart, e: null, l: layerLive, v: voice }; cur.push(nt); liveOpen[n] = nt; }
    if (guided) { guidedHit(n); return; }
    if (recOn || counting) return;               // 녹음 중에는 표시 칸이 롤이라 건드리지 않는다
    if (rollMode === 'review') leaveRoll();
    if (!playing) showNote(n);
  }
  function lift(n) {
    if (!down[n]) return;
    delete down[n]; noteOff(n, 'u'); vis(n); emit(n);
    if (recOn && liveOpen[n]) { liveOpen[n].e = performance.now() - recStart; delete liveOpen[n]; }
  }

  /* ───────────── 재생되는 녹음 (초록 고스트 건반) ───────────── */
  function pressP(n, v) { pc[n] = (pc[n] || 0) + 1; noteOn(n, 'p', v); vis(n); sparkle(n); emit(n); }
  function liftP(n) {
    if (!pc[n]) return;
    pc[n]--; if (!pc[n]) { delete pc[n]; noteOff(n, 'p'); }
    vis(n); emit(n);
  }
  function stopPlayback() {
    ptimers.forEach(clearTimeout); ptimers = []; cancelAnimationFrame(progRaf);
    Object.keys(pc).forEach(function (k) { delete pc[k]; hardStop(k + ':p'); vis(+k); emit(+k); });
    playing = null; renderTakes();
  }
  function schedule(notes) { // 지금 시각을 0 으로 해서 노트들을 예약
    notes.forEach(function (n) {
      ptimers.push(setTimeout(function () { pressP(n.m, n.v); }, n.s));
      ptimers.push(setTimeout(function () { liftP(n.m); }, Math.max(n.e, n.s + 30)));
    });
  }
  function playTake(t) {
    stopEverything(); endGuided();
    playing = { take: t, start: performance.now() };
    schedule(t.notes);
    ptimers.push(setTimeout(function () { playing = null; cancelAnimationFrame(progRaf); setMsg('The end!<small>또 쳐봐</small>'); renderTakes(); }, t.len + 350));
    setMsg('Playing<small>' + esc(t.name) + '</small><div class="prog"><i style="width:0%"></i></div>');
    (function f() {
      if (!playing) return;
      var i = msg.querySelector('.prog i'); if (i) i.style.width = Math.min(100, (performance.now() - playing.start) / t.len * 100) + '%';
      progRaf = requestAnimationFrame(f);
    })();
    renderTakes();
  }

  /* ───────────── 피아노 롤 (녹음 중 표시 칸) ───────────── */
  var LAYER = ['#f0127f', '#4d6b1b', '#5a0d2b', '#ff3ea1'];
  function sizeRoll() {
    var r = window.devicePixelRatio || 1, w = rc.clientWidth, h = rc.clientHeight; if (!w || !h) return;
    rc.width = w * r; rc.height = h * r; rcx.setTransform(r, 0, 0, r, 0, 0);
  }
  function showRoll(on) { screenEl.classList.toggle('rolling', on); if (on) sizeRoll(); }
  function leaveRoll() { cancelAnimationFrame(rollRaf); rollMode = 'off'; reviewRef = null; showRoll(false); }
  addEventListener('resize', function () { if (rollMode !== 'off') { sizeRoll(); drawRoll(); } });
  function rrect(x, y, w, h, r) { rcx.beginPath(); if (rcx.roundRect) rcx.roundRect(x, y, w, h, r); else rcx.rect(x, y, w, h); rcx.fill(); }

  function drawRoll() {
    var W = rc.clientWidth, H = rc.clientHeight; if (!W || !H) return;
    rcx.clearRect(0, 0, W, H);
    var rows = HI - LO + 1, top = 6, rh = (H - top * 2) / rows, k, n;
    function y(mm) { return H - top - (mm - LO + 1) * rh; }
    for (n = LO; n <= HI; n++) {
      if (BLACK[n % 12]) { rcx.fillStyle = 'rgba(255,199,222,.6)'; rcx.fillRect(0, y(n), W, rh); }
      else if (n % 12 === 0) { rcx.fillStyle = 'rgba(90,13,43,.2)'; rcx.fillRect(0, y(n) + rh - 1, W, 1); }
    }
    var live = rollMode === 'live', now = live ? performance.now() - recStart : 0, notes, tx, playX = W * 0.7, pps = 110;
    if (live) {
      notes = (backingRef ? backingRef.notes : []).concat(cur);
      tx = function (t) { return playX + (t - now) * pps / 1000; };
      for (k = Math.floor((now - playX / pps * 1000) / 1000); tx(k * 1000) < W; k++) { if (tx(k * 1000) < 0) continue; rcx.fillStyle = 'rgba(90,13,43,.14)'; rcx.fillRect(tx(k * 1000), 0, 1, H); }
    } else {
      notes = reviewRef ? reviewRef.notes : [];
      var len = Math.max(reviewRef ? reviewRef.len : 1, 1000), sc = (W - 56) / len;
      tx = function (t) { return 28 + t * sc; };
      for (k = 0; k * 1000 <= len; k++) { rcx.fillStyle = 'rgba(90,13,43,.14)'; rcx.fillRect(tx(k * 1000), 0, 1, H); }
    }
    notes.forEach(function (nt) {
      var x1 = tx(nt.s), x2 = tx(nt.e == null ? now : nt.e);
      if (x2 < 0 || x1 > W) return;
      rcx.fillStyle = LAYER[nt.l % LAYER.length]; rrect(x1, y(nt.m) + 0.5, Math.max(x2 - x1, 4), Math.max(rh - 1.5, 3), 3);
    });
    rcx.font = '700 10px "Pretendard Variable", sans-serif'; rcx.fillStyle = 'rgba(90,13,43,.6)';
    for (n = LO; n <= HI; n += 12) rcx.fillText(noteName(n), 4, y(n) + rh - 2);
    if (live) {
      rcx.fillStyle = '#5a0d2b'; rcx.fillRect(playX - 1, 0, 2, H);
      rcx.beginPath(); rcx.moveTo(playX - 6, 0); rcx.lineTo(playX + 6, 0); rcx.lineTo(playX, 8); rcx.fill();
      rcx.fillStyle = '#f0127f'; rcx.beginPath(); rcx.arc(W - 22, 18, 6, 0, 7); rcx.fill();
      rcx.fillStyle = '#5a0d2b'; rcx.textAlign = 'right'; rcx.font = '800 12px "Pretendard Variable", sans-serif'; rcx.fillText('REC', W - 34, 22); rcx.textAlign = 'left';
    } else if (reviewRef) {
      rcx.fillStyle = '#5a0d2b'; rcx.textAlign = 'right'; rcx.font = '800 12px "Pretendard Variable", sans-serif';
      rcx.fillText(reviewRef.name + ' · ' + (reviewRef.len / 1000).toFixed(1) + 's · ' + reviewRef.notes.length + ' notes', W - 10, 18); rcx.textAlign = 'left';
    }
  }
  function rollLoop() { cancelAnimationFrame(rollRaf); (function f() { if (rollMode !== 'live') return; drawRoll(); rollRaf = requestAnimationFrame(f); })(); }
  function reviewTake(t) { cancelAnimationFrame(rollRaf); rollMode = 'review'; reviewRef = t; showRoll(true); drawRoll(); }

  /* ───────────── 녹음 ───────────── */
  var recBtn = document.getElementById('rec'), stopBtn = document.getElementById('stop');
  function maxLayer(t) { return t.notes.reduce(function (a, n) { return Math.max(a, n.l); }, 0); }
  function recUI(on) { recBtn.setAttribute('aria-pressed', on); recBtn.textContent = on ? 'Stop rec' : 'Rec'; }

  function startRec(backing) {
    stopEverything(); endGuided(); leaveRoll();
    function begin() {
      counting = false; recOn = true; cur = []; liveOpen = {}; backingRef = backing || null;
      layerLive = backing ? Math.min(maxLayer(backing) + 1, LAYER.length - 1) : 0;
      recStart = performance.now(); rollMode = 'live'; showRoll(true); rollLoop();
      if (backing) schedule(backing.notes);
    }
    recUI(true);
    if (backing) { // 3, 2, 1 카운트인
      counting = true;
      [3, 2, 1].forEach(function (c, i) { ctimers.push(setTimeout(function () { setMsg(c + '<small>' + esc(backing.name) + ' 위에 겹쳐 녹음</small>'); }, i * 600)); });
      ctimers.push(setTimeout(begin, 1800));
    } else begin();
  }
  function stopRec() {
    if (!recOn && !counting) return;
    var was = recOn; ctimers.forEach(clearTimeout); ctimers = []; counting = false; recOn = false; recUI(false);
    var now = performance.now() - recStart;
    Object.keys(liveOpen).forEach(function (k) { liveOpen[k].e = now; }); liveOpen = {};
    var bk = backingRef; backingRef = null; stopPlayback();
    if (!was) { leaveRoll(); setMsg('Press any key!'); return; }
    if (!cur.length) { leaveRoll(); setMsg('Nothing yet<small>아무것도 안 쳤네</small>'); return; }
    var notes = (bk ? bk.notes.map(function (n) { return { m: n.m, s: n.s, e: n.e, l: n.l, v: n.v }; }) : []).concat(cur);
    var len = notes.reduce(function (a, n) { return Math.max(a, n.e); }, 0);
    var t = { id: Date.now(), name: bk ? bk.name + ' +' : 'Take ' + (takes.length + 1), notes: notes, len: len, saved: false };
    cur = []; takes.unshift(t); renderTakes(); reviewTake(t);
  }
  function stopEverything() {
    if (recOn || counting) stopRec();
    stopPlayback(); cancelAnimationFrame(progRaf);
  }

  /* ───────────── 저장된 테이크 ───────────── */
  function persist() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(takes.filter(function (t) { return t.saved; }).map(function (t) {
        return { id: t.id, name: t.name, len: t.len, notes: t.notes.map(function (n) { return [n.m, Math.round(n.s), Math.round(n.e), n.l, n.v]; }) };
      })));
    } catch (e) {}
  }
  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      takes = raw.map(function (t) {
        return { id: t.id, name: t.name, len: t.len, saved: true, notes: t.notes.map(function (a) { return { m: a[0], s: a[1], e: a[2], l: a[3], v: a[4] }; }) };
      });
    } catch (e) { takes = []; }
  }
  var box = document.getElementById('takes');
  function mini(text, cls, fn) {
    var b = document.createElement('button'); b.className = 'mini' + (cls ? ' ' + cls : ''); b.textContent = text; b.addEventListener('click', function () { fn(b); b.blur(); }); return b;
  }
  function renderTakes() {
    box.innerHTML = '';
    if (!takes.length) { var p = document.createElement('p'); p.className = 'empty'; p.textContent = '아직 녹음이 없어. Rec 을 누르고 쳐봐. 끝나면 여기에 쌓여.'; box.appendChild(p); return; }
    takes.forEach(function (t) {
      var row = document.createElement('div'), nm = document.createElement('span'), meta = document.createElement('span'), layers = maxLayer(t) + 1;
      row.className = 'take';
      nm.className = 'tname'; nm.contentEditable = 'true'; nm.spellcheck = false; nm.textContent = t.name; nm.title = '눌러서 이름 바꾸기';
      nm.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); nm.blur(); } });
      nm.addEventListener('blur', function () { t.name = (nm.textContent.trim() || 'Take').slice(0, 40); nm.textContent = t.name; if (t.saved) persist(); });
      meta.className = 'tmeta'; meta.textContent = (t.len / 1000).toFixed(1) + 's · ' + t.notes.length + ' notes' + (layers > 1 ? ' · ' + layers + ' layers' : '');
      row.appendChild(nm); row.appendChild(meta);
      if (!t.saved) { var tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = 'unsaved'; row.appendChild(tag); }
      row.appendChild(mini('View', '', function () { stopEverything(); reviewTake(t); }));
      var isPlaying = playing && playing.take === t;
      row.appendChild(mini(isPlaying ? 'Stop' : 'Play', 'mini--go', function () { if (isPlaying) { stopPlayback(); setMsg('Press any key!'); } else playTake(t); }));
      row.appendChild(mini('Rec over', '', function () { startRec(t); }));
      if (!t.saved) row.appendChild(mini('Save', 'mini--save', function () { t.saved = true; persist(); renderTakes(); }));
      row.appendChild(mini(t.saved ? 'Delete' : 'Discard', '', function () {
        if (playing && playing.take === t) stopPlayback();
        if (reviewRef === t) { leaveRoll(); setMsg('Press any key!'); }
        takes = takes.filter(function (x) { return x !== t; }); persist(); renderTakes();
      }));
      box.appendChild(row);
    });
  }
  load(); renderTakes();

  /* ───────────── 키보드/포인터 입력 ───────────── */
  var pedalChip = document.getElementById('pedal');
  function pedalUI() { var on = pedalOn(); pedalChip.setAttribute('aria-pressed', on); pedalChip.textContent = pedalLatch ? 'Pedal locked' : on ? 'Pedal on' : 'Pedal'; pedalChip.classList.toggle('latched', pedalLatch); }
  function setLatch(on) { pedalLatch = on; pedalUI(); releasePending(); }
  pedalChip.addEventListener('click', function () { setLatch(!pedalLatch); pedalChip.blur(); });

  function typing(e) {
    var t = e.target;
    return t && (t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox'));
  }
  function yields() { return window.Toy && (Toy.active === 'slot' || Toy.active === 'gacha' || Toy.active === 'layout'); }
  addEventListener('keydown', function (e) {
    if (typing(e)) return;
    if (e.code === 'Space') { if (pianoVisible && !yields()) { e.preventDefault(); if (!e.repeat) { pedalHold = true; pedalUI(); } } return; }
    if (e.code === 'ShiftLeft') { if (pianoVisible && !e.repeat) setLatch(!pedalLatch); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var n = KEYMAP[e.code]; if (n === undefined) return;
    e.preventDefault(); if (e.repeat) return; press(n);
  });
  addEventListener('keyup', function (e) {
    if (e.code === 'Space') { if (pianoVisible && !yields()) e.preventDefault(); pedalHold = false; pedalUI(); releasePending(); return; }
    var n = KEYMAP[e.code]; if (n !== undefined) lift(n);
  });
  addEventListener('blur', function () { pedalHold = false; pedalUI(); releasePending(); Object.keys(down).forEach(function (k) { lift(+k); }); });

  Array.prototype.forEach.call(kb.children, function (k) {
    var n = +k.dataset.m;
    k.addEventListener('pointerdown', function (e) { e.preventDefault(); try { k.releasePointerCapture(e.pointerId); } catch (_) {} press(n); });
    k.addEventListener('pointerenter', function (e) { if (e.buttons & 1) press(n); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (ev) { k.addEventListener(ev, function () { lift(n); }); });
  });

  /* ───────────── 음색, 볼륨, 리버브 ───────────── */
  var vbox = document.getElementById('voices');
  VOICES.forEach(function (v, idx) {
    var b = document.createElement('button'); b.className = 'chip'; b.textContent = v[1]; b.setAttribute('aria-pressed', idx === 0);
    b.addEventListener('click', function () {
      voice = v[0];
      Array.prototype.forEach.call(vbox.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b); });
      b.blur();
    });
    vbox.appendChild(b);
  });
  document.getElementById('vol').addEventListener('input', function (e) { vol = e.target.value / 100; if (master) master.gain.value = vol * 0.55; });
  document.getElementById('rev').addEventListener('input', function (e) { reverb = e.target.value / 100; setReverb(); });

  /* ───────────── 따라치기 ───────────── */
  // 곡은 전부 C4~D5 안이라 아랫단 흰 건반(Z ~ .)과 검은 건반(G)으로 칠 수 있다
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
    setMsg('<span>' + noteName(n) + ' <b>' + LABELS[n][0] + '</b></span><div class="prog"><i style="width:' + (gi / guided.length * 100) + '%"></i></div><small>' + gi + ' / ' + guided.length + ' · 틀린 횟수 ' + miss + '</small>');
  }
  function setSongButtons(a) { Array.prototype.forEach.call(sbox.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === a); }); }
  function endGuided() { guided = null; setSongButtons(null); showNext(); }
  function startSong(arr, btn) {
    stopEverything(); leaveRoll(); guided = arr; guidedName = btn ? btn.textContent : ''; gi = 0; miss = 0; setSongButtons(arr ? btn : null);
    if (!arr) setMsg('Play freely!');
    showNext();
  }
  function guidedHit(n) {
    if (n === guided[gi]) {
      gi++;
      if (gi >= guided.length) {
        var nm = guidedName, len = guided.length, perfect = miss === 0;
        endGuided();
        if (perfect && window.Game) {
          var rw = Game.songReward(nm, len);
          setMsg('Perfect!<small>한 번도 안 틀렸어. +' + rw.coins + ' coins' + (rw.first ? ' (첫 클리어 2배)' : '') + '</small>');
        } else setMsg('Bravo!<small>틀린 횟수 ' + miss + '번. 안 틀리고 치면 코인을 줘.</small>');
        if (window.FX) FX.confetti();
        return;
      }
    } else {
      miss++; msg.classList.remove('shake'); void msg.offsetWidth; msg.classList.add('shake');
    }
    showNext();
  }
  SONGS.forEach(function (s) {
    var b = document.createElement('button'); b.className = 'chip chip--song'; b.textContent = s[0]; b.setAttribute('aria-pressed', false);
    b.addEventListener('click', function () { if (b.getAttribute('aria-pressed') === 'true') startSong(null, b); else startSong(s[1], b); b.blur(); });
    sbox.appendChild(b);
  });

  recBtn.addEventListener('click', function () { if (recOn || counting) stopRec(); else startRec(null); recBtn.blur(); });
  stopBtn.addEventListener('click', function () { stopEverything(); leaveRoll(); endGuided(); setMsg('Press any key!'); stopBtn.blur(); });

  // 다른 섹션에서 쓸 수 있게 열어둔다 (히어로 미니 건반)
  window.Piano = {
    tap: function (n) { if (!els[n]) return; press(n); setTimeout(function () { lift(n); }, 280); }
  };
})();
