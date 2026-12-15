/* Toy 02 : Cherry Slot.  Space / Pull / 레버로 돌리고, 가운데 줄에 세 개가 같으면 터진다 */
(function () {
  'use strict';
  var reelsEl = document.getElementById('reels');
  if (!reelsEl) return;

  var SYMS = ['cherry', 'star', 'heart', 'seven', 'lime'];
  var N = SYMS.length, REPEAT = 4;
  var strips = Array.prototype.slice.call(reelsEl.querySelectorAll('.strip'));
  var msg = document.getElementById('slotMsg');
  var pull = document.getElementById('pull'), lever = document.getElementById('lever');
  var sSpins = document.getElementById('sSpins'), sWins = document.getElementById('sWins'), sStreak = document.getElementById('sStreak');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var reels = strips.map(function (s, i) {
    for (var k = 0; k < N * REPEAT; k++) {
      var c = document.createElement('div');
      c.className = 'cell';
      c.innerHTML = '<svg class="sym" aria-hidden="true"><use href="#i-' + SYMS[k % N] + '"/></svg>';
      s.appendChild(c);
    }
    return { el: s, p: i * 2 % N, from: 0, to: 0, t0: 0, dur: 0, run: false, lastInt: 0 };
  });

  var spinning = false, spins = 0, wins = 0, streak = 0, raf = 0;

  function cellH() { return strips[0].firstChild.getBoundingClientRect().height; }

  function paint(r) {
    var q = ((r.p % N) + N) % N;                 // 0..N 사이 소수. 가운데 줄 = 칸 (N + q)
    r.el.style.transform = 'translateY(' + (-(N + q - 1) * cellH()) + 'px)';
  }
  function paintAll() { reels.forEach(paint); }

  // 빠르게 돌다 목표 조금 너머까지 갔다가 톡 하고 제자리로
  function at(r, t) {
    var over = 0.22, u;
    if (t < 0.88) { u = t / 0.88; return r.from + (r.to + over - r.from) * (1 - Math.pow(1 - u, 3)); }
    u = (t - 0.88) / 0.12; return r.to + over * (1 - u * u * (3 - 2 * u));
  }

  function frame(now) {
    var live = false;
    reels.forEach(function (r, i) {
      if (!r.run) return;
      var t = Math.max(0, Math.min(1, (now - r.t0) / r.dur));
      r.p = at(r, t);
      var ip = Math.floor(r.p);
      if (ip !== r.lastInt) { r.lastInt = ip; if (i === 0 || t > 0.6) Sfx.tick(); }
      paint(r);
      if (t >= 1) { r.run = false; r.p = r.to; paint(r); Sfx.stop(i); reelsEl.children[i].classList.add('thunk'); (function (el) { setTimeout(function () { el.classList.remove('thunk'); }, 220); })(reelsEl.children[i]); }
      else live = true;
    });
    if (live) raf = requestAnimationFrame(frame);
    else { raf = 0; settle(); }
  }

  // 가운데 줄 결과를 먼저 정하고 그 칸에 멈추게 한다
  function pickResult() {
    var r = Math.random(), res;
    if (r < 0.2) {                                   // 대략 다섯 번에 한 번은 맞게 해줘야 재밌으니까
      var w = Math.random();
      var s = w < 0.34 ? 0 : 1 + Math.floor(Math.random() * (N - 1));
      res = [s, s, s];
    } else {
      do { res = [0, 0, 0].map(function () { return Math.floor(Math.random() * N); }); }
      while (res[0] === res[1] && res[1] === res[2]);
    }
    return res;
  }

  var result = [0, 0, 0];
  function spin() {
    if (spinning) return;
    spinning = true; spins++; sSpins.textContent = spins;
    result = pickResult();
    msg.textContent = '…'; msg.className = 'slot-msg';
    reelsEl.classList.remove('win', 'jack');
    pull.disabled = true;
    lever.classList.add('pulled'); setTimeout(function () { lever.classList.remove('pulled'); }, 420);
    Sfx.pull();
    var now = performance.now();
    reels.forEach(function (r, i) {
      var cur = r.p % N; if (cur < 0) cur += N;
      var base = r.p - cur;                          // 지금 바퀴의 시작
      var turns = reduce ? 0 : 3 + i * 2;
      var to = base + N * (turns + 1) + result[i];   // 반드시 앞으로 돌아서 목표 칸에
      r.from = r.p; r.to = to; r.t0 = now + i * 90; r.dur = reduce ? 200 : 1000 + i * 520;
      r.lastInt = Math.floor(r.p); r.run = true;
    });
    raf = requestAnimationFrame(frame);
  }

  function say(text, cls) { msg.textContent = text; msg.className = 'slot-msg ' + (cls || ''); }

  function settle() {
    spinning = false; pull.disabled = false;
    var a = result[0], b = result[1], c = result[2];
    var cherries = result.filter(function (x) { return x === 0; }).length;
    if (a === b && b === c) {
      wins++; streak++;
      var jack = a === 0;
      reelsEl.classList.add(jack ? 'jack' : 'win');
      say(jack ? 'Jackpot! Three cherries!' : 'Triple ' + SYMS[a] + '! Nice.', 'is-win');
      Sfx.win(jack);
      var box = reelsEl.getBoundingClientRect();
      [0.2, 0.5, 0.8].forEach(function (f, i) { setTimeout(function () { FX.burst(box.left + box.width * f, box.top + box.height * 0.5, 22); }, i * 110); });
      if (jack) setTimeout(FX.confetti, 250);
    } else {
      streak = 0;
      if (cherries === 2) { say('Two cherries! So close.', 'is-near'); Sfx.meh(); }
      else { say(['Try again!', 'Once more?', 'Almost, maybe.', 'The cherries are shy.'][spins % 4], ''); }
    }
    sWins.textContent = wins; sStreak.textContent = streak;
  }

  pull.addEventListener('click', spin);
  lever.addEventListener('click', spin);

  // 스페이스는 화면 가운데에 이 장난감이 있을 때만
  addEventListener('keyup', function (e) { if (e.code === 'Space' && window.Toy && Toy.active === 'slot') e.preventDefault(); });
  addEventListener('keydown', function (e) {
    if (e.code !== 'Space' || !window.Toy || Toy.active !== 'slot') return;
    var t = e.target; if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
    e.preventDefault(); if (!e.repeat) spin();
  });

  addEventListener('resize', paintAll);
  paintAll();
  // 폰트·레이아웃이 자리 잡은 뒤 한 번 더
  addEventListener('load', paintAll);
})();
