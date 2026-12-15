/* 장난감들이 같이 쓰는 작은 효과음. Sfx.tick() / stop() / win(big) / pop() / copy() / lock() ,  Sfx.muted */
(function () {
  'use strict';
  var ctx = null, lastTick = 0;
  var S = { muted: false };

  function ac() {
    if (!ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  // 음 하나: 주파수, 길이(초), 파형, 볼륨, 시작 지연(초), 끝 주파수(선택)
  function tone(f, d, type, v, at, f2) {
    var a = ac(); if (!a || S.muted) return;
    var t = a.currentTime + (at || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v || 0.1, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + d + 0.03);
  }
  var N = { C5: 523.25, E5: 659.25, G5: 783.99, C6: 1046.5, E6: 1318.5, G6: 1568, A5: 880, D6: 1174.7 };

  S.tick = function () {
    var n = performance.now(); if (n - lastTick < 45) return; lastTick = n;
    tone(1500, 0.025, 'square', 0.025);
  };
  S.stop = function (i) { tone(220 - i * 20, 0.12, 'sine', 0.16, 0, 90); tone(900 + i * 150, 0.05, 'triangle', 0.05); };
  S.pull = function () { tone(300, 0.18, 'sawtooth', 0.04, 0, 120); };
  S.win = function (big) {
    var seq = big ? [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6, N.E6, N.C6] : [N.C5, N.E5, N.G5, N.C6];
    seq.forEach(function (f, i) { tone(f, big ? 0.3 : 0.22, 'triangle', 0.13, i * (big ? 0.09 : 0.08)); tone(f * 2, 0.12, 'sine', 0.04, i * (big ? 0.09 : 0.08)); });
  };
  S.meh = function () { tone(392, 0.16, 'triangle', 0.07); tone(330, 0.22, 'triangle', 0.06, 0.12); };
  S.pop = function () { tone(520, 0.09, 'sine', 0.12, 0, 980); };
  S.rare = function () { [N.G5, N.C6, N.E6].forEach(function (f, i) { tone(f, 0.25, 'triangle', 0.1, i * 0.07); }); };
  S.copy = function () { tone(N.A5, 0.1, 'sine', 0.1); tone(N.D6, 0.16, 'sine', 0.1, 0.07); };
  S.coin = function (n) {
    if (n < 0) { tone(440, 0.12, 'triangle', 0.06, 0, 300); return; }
    tone(N.E6, 0.09, 'square', 0.035); tone(N.G6, 0.16, 'square', 0.035, 0.07);
    if (n >= 50) tone(N.C6 * 2, 0.25, 'triangle', 0.05, 0.15);
  };
  S.buy = function () { tone(N.G5, 0.08, 'triangle', 0.1); tone(N.C6, 0.1, 'triangle', 0.1, 0.07); tone(N.E6, 0.2, 'triangle', 0.1, 0.14); };
  S.deny = function () { tone(180, 0.18, 'sawtooth', 0.06, 0, 120); };
  S.lock = function (on) { tone(on ? 700 : 500, 0.07, 'square', 0.04, 0, on ? 900 : 380); };

  // 소리 켜기/끄기 칩: data-sfx 가 달린 버튼은 전부 같이 움직인다
  function label() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-sfx]'), function (b) {
      b.setAttribute('aria-pressed', String(!S.muted));
      b.textContent = S.muted ? 'Sound off' : 'Sound on';
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-sfx]'), function (b) {
    b.addEventListener('click', function () { S.muted = !S.muted; label(); if (!S.muted) S.pop(); });
  });
  label();

  window.Sfx = S;
})();
