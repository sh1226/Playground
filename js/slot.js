/* Toy 02 : Cherry Slot.  Game(코인, 확률, 아이템)과 연결된 슬롯.
   스페이스 / Pull / 레버로 돌리고, 가운데 줄에 세 개가 같으면 그 심볼의 코인이 들어온다 */
(function () {
  'use strict';
  var reelsEl = document.getElementById('reels');
  if (!reelsEl) return;

  var SYMS = ['cherry', 'star', 'heart', 'seven', 'lime'];   // 릴에 늘어선 순서 (확률과는 무관)
  var N = SYMS.length, REPEAT = 4;
  var strips = Array.prototype.slice.call(reelsEl.querySelectorAll('.strip'));
  var msg = document.getElementById('slotMsg');
  var pull = document.getElementById('pull'), lever = document.getElementById('lever'), autoBtn = document.getElementById('auto');
  var sSpins = document.getElementById('sSpins'), sWins = document.getElementById('sWins'), sStreak = document.getElementById('sStreak');
  var menuList = document.getElementById('menuList');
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

  var spinning = false, streak = 0, raf = 0, autoOn = false, result = [0, 0, 0];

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
      if (t >= 1) {
        r.run = false; r.p = r.to; paint(r); Sfx.stop(i);
        reelsEl.children[i].classList.add('thunk');
        (function (el) { setTimeout(function () { el.classList.remove('thunk'); }, 220); })(reelsEl.children[i]);
      } else live = true;
    });
    if (live) raf = requestAnimationFrame(frame);
    else { raf = 0; settle(); }
  }

  /* ── 결과 뽑기: 잭팟이 터질지 먼저 굴리고, 터지면 어떤 심볼인지 비중대로 뽑는다 ── */
  function pickW(w) {
    var sum = 0, k; for (k in w) sum += w[k];
    var r = Math.random() * sum;
    for (k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'lime';
  }
  function pickResult(o) {
    var res, s;
    if (Math.random() < o.jp) { s = SYMS.indexOf(pickW(o.w)); res = [s, s, s]; }
    else {
      do { res = [0, 0, 0].map(function () { return SYMS.indexOf(pickW(o.reel)); }); }
      while (res[0] === res[1] && res[1] === res[2]);
    }
    return res;
  }

  function say(html, cls) { msg.innerHTML = html; msg.className = 'slot-msg ' + (cls || ''); }
  function coinsTxt(n) { return '<span class="cn">+' + n + '</span>'; }

  function blocked(why) {
    Sfx.deny();
    say({ coins: '코인이 모자라서 못 돌려. 피아노나 가챠에서 벌어와!', due: '마감 시간이야. 먼저 ATM 정산을 해줘.', over: '계정이 닫혔어. 새 판을 시작해줘.', won: '전부 갚았어! 다음 판을 시작해줘.' }[why] || '지금은 못 돌려.', 'is-near');
  }
  function spin() {
    if (spinning) return;
    var can = Game.canSpin();
    if (!can.ok) { blocked(can.reason); return; }
    var o = Game.odds();
    Game.spend(o.cost);
    spinning = true; Game.stat('spins');
    result = pickResult(o);
    say('…');
    reelsEl.classList.remove('win', 'jack');
    pull.disabled = true;
    lever.classList.add('pulled'); setTimeout(function () { lever.classList.remove('pulled'); }, 420);
    Sfx.pull();
    var now = performance.now();
    reels.forEach(function (r, i) {
      var cur = r.p % N; if (cur < 0) cur += N;
      var base = r.p - cur;
      var turns = reduce ? 0 : 3 + i * 2;
      r.from = r.p; r.to = base + N * (turns + 1) + result[i]; r.t0 = now + i * 90; r.dur = reduce ? 200 : 1000 + i * 520;
      r.lastInt = Math.floor(r.p); r.run = true;
    });
    raf = requestAnimationFrame(frame);
  }

  function settle() {
    spinning = false;
    var a = result[0], b = result[1], c = result[2];
    var cherries = result.filter(function (x) { return x === 0; }).length;
    var o = Game.odds();
    if (a === b && b === c) {
      var sym = SYMS[a], pay = Game.payout(sym), jack = sym === 'cherry';
      streak++; Game.stat('wins'); if (jack) Game.stat('cherryWins'); Game.notePay(pay);
      reelsEl.classList.add(jack ? 'jack' : 'win');
      say((jack ? 'Cherry jackpot! ' : Game.NAME[sym] + ' triple! ') + coinsTxt(pay), 'is-win');
      Sfx.win(jack); Game.add(pay);
      var box = reelsEl.getBoundingClientRect();
      [0.2, 0.5, 0.8].forEach(function (f, i) { setTimeout(function () { FX.burst(box.left + box.width * f, box.top + box.height * 0.5, 22); }, i * 110); });
      if (jack) setTimeout(FX.confetti, 250);
    } else {
      streak = 0;
      if (cherries === 2) { say('Two cherries! ' + coinsTxt(o.tea), 'is-near'); Sfx.meh(); Game.add(o.tea); }
      else say(['Try again!', 'Once more?', 'Almost, maybe.', 'The cherries are shy.'][Game.getStat('spins') % 4]);
    }
    Game.afterSpin();
    refresh();
    if (autoOn) setTimeout(function () {
      if (!autoOn) return;
      if (Toy.active !== 'slot' || !Game.canSpin().ok) { autoOn = false; refresh(); return; }
      spin();
    }, 900);
  }

  /* ── 메뉴판 / 버튼 문구 ── */
  function renderMenu() {
    if (!menuList) return;
    var o = Game.odds(), html = '';
    Game.SYMS.forEach(function (s) {
      html += '<li><svg class="msym" aria-hidden="true"><use href="#i-' + s + '"/></svg><span class="mname">' + Game.NAME[s] +
        '</span><b class="mpay">' + Game.payout(s) + '</b><span class="mshare">' + Math.round(o.share[s] * 100) + '%</span></li>';
    });
    menuList.innerHTML = html;
    document.getElementById('menuTea').textContent = o.tea;
    document.getElementById('menuJp').textContent = (o.jp * 100).toFixed(1) + '%';
    document.getElementById('menuCost').textContent = o.cost;
  }
  function refresh() {
    var o = Game.odds(), can = Game.canSpin();
    pull.disabled = spinning || !can.ok;
    pull.innerHTML = can.ok ? 'Pull! <small>−' + o.cost + '</small>' : { coins: 'Need coins', due: 'Deadline!', over: 'Game over', won: 'Cleared!' }[can.reason];
    sSpins.textContent = Game.getStat('spins'); sWins.textContent = Game.getStat('wins'); sStreak.textContent = streak;
    autoBtn.hidden = !Game.lvl('auto');
    autoBtn.setAttribute('aria-pressed', String(autoOn)); autoBtn.textContent = autoOn ? 'Auto on' : 'Auto off';
    renderMenu();
  }
  window.addEventListener('game:change', refresh);

  pull.addEventListener('click', spin);
  lever.addEventListener('click', spin);
  autoBtn.addEventListener('click', function () { autoOn = !autoOn; refresh(); if (autoOn && !spinning) spin(); });

  // 스페이스는 화면 가운데에 이 장난감이 있을 때만
  addEventListener('keyup', function (e) { if (e.code === 'Space' && window.Toy && Toy.active === 'slot') e.preventDefault(); });
  addEventListener('keydown', function (e) {
    if (e.code !== 'Space' || !window.Toy || Toy.active !== 'slot') return;
    var t = e.target; if (t && (t.isContentEditable || t.tagName === 'TEXTAREA' || t.tagName === 'INPUT')) return;
    e.preventDefault(); if (!e.repeat) spin();
  });

  addEventListener('resize', paintAll);
  refresh(); paintAll();
  addEventListener('load', paintAll);
})();
