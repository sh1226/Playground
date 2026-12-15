/* 키보드 피아노
 * 아랫줄  Z X C V B N M ,     = 도 레 미 파 솔 라 시 도   (Z가 맨 아래 도, C4)
 * 가운뎃줄 A S D F G H J K (L ;) = 한 옥타브 위 도부터   (, 와 A 는 같은 도)
 * 윗줄    Q W E R T Y U I O P [ ] = 전부 검은 건반, 낮은 음부터 순서대로
 */
(function () {
  'use strict';
  var kb = document.getElementById('kb');
  if (!kb) return;

  var ROW_LOW = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma'];
  var ROW_MID = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon'];
  var ROW_BLK = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'];
  var LO = 60, HI = 88, BLACK = { 1: 1, 3: 1, 6: 1, 8: 1, 10: 1 }, STEPS = [0, 2, 4, 5, 7, 9, 11];
  var NAMES = ['도', '도#', '레', '레#', '미', '파', '파#', '솔', '솔#', '라', '라#', '시'];
  var FUN = ['좋아, 계속!', '손이 풀리네', '연주회 가자', '리듬 탄다', '분위기 오른다', '이거 재밌다'];

  function whiteMidi(i) { return 60 + Math.floor(i / 7) * 12 + STEPS[i % 7]; }
  function label(code) {
    if (code.indexOf('Key') === 0) return code.slice(3);
    return { Comma: ',', Semicolon: ';', BracketLeft: '[', BracketRight: ']' }[code];
  }

  // 키 코드 → 음. e.code 를 쓰니까 한글 입력 상태에서도 된다.
  var KEYMAP = {}, LABELS = {}, i, m;
  function bind(code, midi) { KEYMAP[code] = midi; (LABELS[midi] = LABELS[midi] || []).push(label(code)); }
  ROW_LOW.forEach(function (c, k) { bind(c, whiteMidi(k)); });
  ROW_MID.forEach(function (c, k) { bind(c, whiteMidi(7 + k)); });
  var bi = 0;
  for (m = LO; m <= HI; m++) if (BLACK[m % 12]) bind(ROW_BLK[bi++], m);

  // 건반 그리기
  var els = {}, whiteList = [];
  for (m = LO; m <= HI; m++) if (!BLACK[m % 12]) whiteList.push(m);
  function hueOf(n) { return ((n % 12) * 30 + 340) % 360; }
  function mk(n, cls) {
    var d = document.createElement('div');
    d.className = cls; d.dataset.m = n; d.style.setProperty('--h', hueOf(n));
    var L = LABELS[n] || [];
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
    FX.burst(x, y, hueOf(n), w);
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
    msg.innerHTML = NAMES[n % 12] + '<small>' + (LABELS[n] ? '키 ' + LABELS[n].join(' / ') + ' · ' : '') + FUN[hits % FUN.length] + '</small>';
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
  [['piano', '피아노'], ['synth', '신스'], ['chip', '8비트'], ['bell', '종소리']].forEach(function (v, idx) {
    var b = document.createElement('button'); b.className = 'chip'; b.textContent = v[1]; b.setAttribute('aria-pressed', idx === 0);
    b.addEventListener('click', function () {
      voice = v[0];
      Array.prototype.forEach.call(vbox.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === b); });
      b.blur();
    });
    vbox.appendChild(b);
  });
  document.getElementById('vol').addEventListener('input', function (e) { vol = e.target.value / 100; if (master) master.gain.value = vol * 0.55; });

  // 따라치기: 곡은 C4 기준으로 적고 한 옥타브 올려서 가운뎃줄에 오게 한다
  var SONGS = [
    ['반짝반짝 작은별', [60,60,67,67,69,69,67,65,65,64,64,62,62,60,67,67,65,65,64,64,62,67,67,65,65,64,64,62,60,60,67,67,69,69,67,65,65,64,64,62,62,60]],
    ['환희의 송가', [64,64,65,67,67,65,64,62,60,60,62,64,64,62,62,64,64,65,67,67,65,64,62,60,60,62,64,62,60,60]],
    ['징글벨', [64,64,64,64,64,64,64,67,60,62,64,65,65,65,65,65,64,64,64,64,62,62,64,62,67,64,64,64,64,64,64,64,67,60,62,64,65,65,65,65,65,64,64,64,67,67,65,62,60]],
    ['생일 축하', [62,62,64,62,67,66,62,62,64,62,69,67,62,62,74,71,67,66,64,72,72,71,67,69,67]]
  ].map(function (s) { return [s[0], s[1].map(function (n) { return n + 12; })]; });
  var sbox = document.getElementById('songs');

  function showNext() {
    Array.prototype.forEach.call(kb.children, function (k) { k.classList.remove('next-key'); });
    if (!guided) return;
    var n = guided[gi], L = LABELS[n];
    els[n].classList.add('next-key');
    msg.innerHTML = '<span>' + NAMES[n % 12] + ' <b>' + L[L.length - 1] + '</b></span><div class="prog"><i style="width:' + (gi / guided.length * 100) + '%"></i></div><small>' + gi + ' / ' + guided.length + ' · 틀린 횟수 ' + miss + '</small>';
  }
  function setSongButtons(active) {
    Array.prototype.forEach.call(sbox.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', x === active); });
  }
  function startSong(arr, btn) {
    stopAll(); guided = arr; gi = 0; miss = 0; setSongButtons(arr ? btn : null);
    if (!arr) msg.textContent = '자유롭게 쳐봐!';
    showNext();
  }
  function guidedHit(n) {
    if (n === guided[gi]) {
      gi++;
      if (gi >= guided.length) {
        guided = null; showNext(); setSongButtons(null);
        msg.innerHTML = '완주!<small>틀린 횟수 ' + miss + '번. 곡을 다시 누르면 한 번 더.</small>';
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
      recOn = true; rec = []; t0 = performance.now(); recBtn.setAttribute('aria-pressed', true); recBtn.textContent = '녹음 끝내기';
      msg.innerHTML = '녹음 중<small>마음껏 쳐봐</small>';
    } else {
      recOn = false; Object.keys(down).forEach(function (k) { lift(+k); });
      recBtn.setAttribute('aria-pressed', false); recBtn.textContent = '녹음'; tape = rec;
      msg.innerHTML = tape.length ? '녹음 끝<small>재생 버튼으로 들어봐</small>' : '아무것도 안 쳤네';
    }
    recBtn.blur();
  });
  playBtn.addEventListener('click', function () {
    if (recOn) recBtn.click();
    stopAll(); playBtn.blur();
    if (!tape.length) { msg.innerHTML = '녹음한 게 없어<small>녹음 먼저!</small>'; return; }
    guided = null; setSongButtons(null); showNext(); playing = true; msg.innerHTML = '재생 중<small>내 연주</small>';
    tape.forEach(function (ev) { timers.push(setTimeout(function () { if (ev.d) press(ev.m, true); else lift(ev.m, true); }, ev.t)); });
    timers.push(setTimeout(function () { playing = false; msg.innerHTML = '끝!<small>또 쳐봐</small>'; }, tape[tape.length - 1].t + 400));
  });
  stopBtn.addEventListener('click', function () {
    if (recOn) recBtn.click();
    stopAll(); startSong(null, null); stopBtn.blur(); msg.textContent = '아무 키나 눌러봐!';
  });

  // 다른 섹션에서 쓸 수 있게 열어둔다 (히어로 미니 건반)
  window.Piano = {
    tap: function (n) { if (!els[n]) return; press(n); setTimeout(function () { lift(n); }, 280); }
  };
})();
