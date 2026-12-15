/* Cherry Bank (ATM): 마감(Due) 카드, 상단바 칩, 팝업(마감 정산 / 전화 보너스 / 게임 오버 / 승리) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  if (!$('atm')) return;
  var modal = $('modal'), mcard = $('mcard'), toastEl = $('toast'), toastT = 0;
  var kind = null, lastPhase = Game.run().phase;
  function fmt(n) { return n.toLocaleString('en-US'); }

  function toast(t) {
    toastEl.textContent = t; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2600);
  }

  /* ── ATM 카드 ── */
  function render() {
    var R = Game.run(), T = Game.target(), coins = Game.coins(), pct = Math.min(100, Math.round(R.atm / T * 100)), need = Math.max(0, T - R.atm), ph = R.phase;
    $('atmDue').textContent = ph === 'won' ? 'All cleared!' : ph === 'over' ? 'Closed' : 'Due ' + R.due + ' / ' + Game.DUES + (R.loop > 1 ? ' · Loop ' + R.loop : '');
    $('atmTarget').textContent = fmt(T); $('atmBal').textContent = fmt(R.atm); $('atmWallet').textContent = fmt(coins);
    $('atmRound').textContent = ph === 'due' ? 'Deadline' : R.round + ' / ' + Game.ROUNDS;
    $('atmSpins').textContent = ph === 'play' ? (Game.ROUND_SPINS - R.spin) + ' spins left' : '';
    $('atmFill').style.width = pct + '%'; $('atmPct').textContent = pct + '%';
    $('atm').classList.toggle('is-due', ph === 'due'); $('atm').classList.toggle('is-met', Game.canClear());

    var m;
    if (ph === 'over') m = '계정이 닫혔어. New run 으로 처음부터 다시 해봐.';
    else if (ph === 'won') m = '다섯 번의 마감을 전부 넘겼어! 다음 판은 목표가 더 커져.';
    else if (ph === 'due') m = need ? '마감이야! ' + fmt(need) + ' 코인이 모자라. 입금하거나 피아노, 가챠로 더 벌어와.' : '목표 충족! Settle 을 눌러서 마감을 넘겨.';
    else if (!need) m = '목표를 채웠어. 지금 Pay now 하면 남은 라운드만큼 보너스야.';
    else if (R.round === Game.ROUNDS) m = '마지막 라운드야! 아직 ' + fmt(need) + ' 코인이 모자라.';
    else m = fmt(need) + ' 코인 더 넣으면 돼. 입금한 건 못 꺼내지만 라운드가 끝날 때마다 이자 ' + Math.round(Game.INTEREST * 100) + '%가 붙어' + (R.atm ? ' (다음 이자 +' + Math.max(1, Math.round(R.atm * Game.INTEREST)) + ').' : '.');
    var me = $('atmMsg'); me.textContent = m; me.className = 'atm-msg' + ((ph === 'due' && need) || (ph === 'play' && R.round === Game.ROUNDS && need) ? ' warn' : '');

    var playing = ph === 'play' || ph === 'due';
    Array.prototype.forEach.call(document.querySelectorAll('[data-dep]'), function (b) { b.disabled = !playing || coins <= 0; });
    var pay = $('payNow'); pay.hidden = !(ph === 'due' || Game.canClear());
    pay.textContent = ph === 'due' ? 'Settle' : 'Pay now';
    $('phoneBtn').hidden = !R.phone;
    $('newRun').hidden = !(ph === 'over' || ph === 'won'); $('newRun').textContent = ph === 'won' ? 'Next loop' : 'New run';

    var nav = $('navAtm'); if (nav) { nav.querySelector('b').textContent = ph === 'over' ? 'Closed' : ph === 'won' ? 'Clear!' : fmt(R.atm) + ' / ' + fmt(T); nav.classList.toggle('is-due', ph === 'due'); nav.classList.toggle('is-met', Game.canClear()); }
    if (kind === 'due') drawDue();
    if (lastPhase !== ph) {
      var prev = lastPhase; lastPhase = ph;
      if (ph === 'due') setTimeout(function () { open('due'); }, 1100);
      else if (ph === 'over') setTimeout(function () { open('over'); }, 700);
      else if (ph === 'won') setTimeout(function () { open('won'); }, 700);
      else if (prev === 'over' || prev === 'won') close();
    }
  }

  /* ── 팝업 ── */
  function icon(p) { return '<span class="ibox"><svg aria-hidden="true"><use href="#i-' + (p.kind === 'free' ? p.icon : p.sym) + '"/></svg></span>'; }
  function perksHtml(R) {
    if (!R.phone) return '';
    return '<div class="perks">' + R.phone.offers.map(function (p) {
      return '<button class="perk" data-perk="' + p.id + '">' + icon(p) + '<b>' + p.label + '</b><small>' + p.desc + '</small></button>';
    }).join('') + '</div><p class="mnote">하나만 고를 수 있어. 안 고르면 다음 마감을 넘길 때 사라져.</p>';
  }
  function summary() {
    var R = Game.run(), L = Game.life();
    var rows = [['도착한 마감', Math.min(R.due, Game.DUES) + (R.phase === 'won' ? ' (전부 클리어)' : '')], ['슬롯 돌린 횟수', Game.getStat('spins')], ['잭팟', Game.getStat('wins') + ' (체리 ' + Game.getStat('cherryWins') + ')'], ['제일 큰 한 방', fmt(R.bestPay) + ' coins'], ['이번 판에 번 코인', fmt(R.earned)], ['산 업그레이드', Game.getStat('bought')], ['내 최고 기록', 'Due ' + L.bestDue]];
    return '<dl class="msum">' + rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>';
  }
  function drawDue() {
    var R = Game.run(), T = Game.target(), need = Math.max(0, T - R.atm), coins = Game.coins();
    mcard.innerHTML = '<p class="meyebrow">Cherry Bank</p><h2>Deadline!</h2>' +
      '<p>Due ' + R.due + ' 마감 시간이야. ATM 에 <b>' + fmt(T) + '</b> 코인이 있어야 넘어가.</p>' +
      '<div class="mnums"><div><span>Target</span><b>' + fmt(T) + '</b></div><div><span>In ATM</span><b>' + fmt(R.atm) + '</b></div><div><span>Wallet</span><b>' + fmt(coins) + '</b></div></div>' +
      '<p class="mwarn">' + (need ? fmt(need) + ' 코인이 모자라. 이대로 정산하면 계정이 닫혀.' : '목표를 채웠어!') + '</p>' +
      '<div class="mbtns"><button class="chip" data-dep="10"' + (coins ? '' : ' disabled') + '>+10</button><button class="chip" data-dep="50"' + (coins ? '' : ' disabled') + '>+50</button><button class="chip" data-dep="all"' + (coins ? '' : ' disabled') + '>All</button></div>' +
      '<div class="mbtns"><button class="pill" data-act="settle">Settle</button><button class="chip chip--stop" data-act="close">Go earn coins</button></div>';
  }
  function open(k, data) {
    kind = k; var R = Game.run();
    if (k === 'due') drawDue();
    else if (k === 'clear') {
      mcard.innerHTML = '<p class="meyebrow">Cherry Bank</p><h2>' + (data ? 'Due ' + data.cleared + ' cleared!' : 'Phone bonus') + '</h2>' +
        (data ? '<p>마감을 넘겼어. 보너스 <b class="cn">+' + fmt(data.bonus) + '</b>' + (data.early ? ' (일찍 끝낸 보너스 포함)' : '') + '</p>' : '<p>전화가 왔어. 하나 골라봐.</p>') +
        (data && R.due === 3 ? '<p class="mwarn">Due 3부터 Bandit 이 나와! Bandit 잭팟이 걸리면 지갑 코인을 뺏겨. ATM 에 넣어둔 건 안전해.</p>' : '') +
        perksHtml(R) + '<div class="mbtns"><button class="chip chip--stop" data-act="close">' + (R.phone ? 'Later' : 'Continue') + '</button></div>';
    } else if (k === 'over') {
      mcard.innerHTML = '<p class="meyebrow">Cherry Bank</p><h2>Account closed!</h2><p>Due ' + R.due + ' 마감에 ATM 이 삐- 소리를 내고 닫혀버렸어. 오늘은 여기까지!</p>' + summary() + '<div class="mbtns"><button class="pill" data-act="newrun">Try again</button></div>';
    } else if (k === 'won') {
      mcard.innerHTML = '<p class="meyebrow">Cherry Bank</p><h2>All paid off!</h2><p>다섯 번의 마감을 전부 넘겼어. 이제 Playground! 는 네 거야.</p>' + summary() + '<div class="mbtns"><button class="pill" data-act="nextloop">Next loop</button><button class="chip chip--stop" data-act="close">Stay here</button></div>';
      if (window.FX) FX.confetti(); Sfx.win(true);
    }
    modal.hidden = false; document.body.classList.add('modal-open');
    var f = mcard.querySelector('.pill, .perk'); if (f) f.focus();
  }
  function close() { modal.hidden = true; kind = null; document.body.classList.remove('modal-open'); }

  function pulse() { var b = $('phoneBtn'); b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  function clearFlow(res) {
    if (!res) return;
    Sfx.win(false); if (window.FX) FX.confetti();
    if (res.won) return;                       // 승리 팝업은 phase 변화로 열려
    open('clear', res);
  }

  mcard.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.dataset.dep) { depositBtn(b); return; }
    if (b.dataset.perk) { if (Game.pickPerk(b.dataset.perk)) { Sfx.buy(); close(); toast('전화 보너스 적용!'); } return; }
    var a = b.dataset.act;
    if (a === 'close') { var later = kind === 'clear' && Game.run().phone; close(); if (later) { toast('Phone bonus 버튼으로 다시 열 수 있어. 다음 마감을 넘기면 사라져!'); pulse(); } }
    else if (a === 'settle') { close(); var r = Game.settle(); if (r && r.ok) clearFlow(r.res); }
    else if (a === 'newrun') { Game.newRun(false); close(); }
    else if (a === 'nextloop') { Game.newRun(true); close(); }
  });
  modal.addEventListener('click', function (e) { if (e.target === modal && (kind === 'due' || kind === 'clear')) close(); });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && (kind === 'due' || kind === 'clear')) close(); });

  function depositBtn(b) {
    var n = b.dataset.dep === 'all' ? Game.coins() : +b.dataset.dep, got = Game.deposit(n);
    if (got) Sfx.pop(); else Sfx.deny();
  }
  Array.prototype.forEach.call(document.querySelectorAll('#atm [data-dep]'), function (b) { b.addEventListener('click', function () { depositBtn(b); }); });
  $('payNow').addEventListener('click', function () {
    if (Game.run().phase === 'due') { var r = Game.settle(); if (r && r.ok) clearFlow(r.res); }
    else { var res = Game.clear(); clearFlow(res); }
  });
  $('phoneBtn').addEventListener('click', function () { open('clear', null); });
  $('newRun').addEventListener('click', function () { Game.newRun(Game.run().phase === 'won'); });

  window.addEventListener('game:warn', function () {
    Sfx.deny(); toast('마지막 라운드야! 목표 코인이 아직 모자라.');
    var c = $('atm'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
  });
  window.addEventListener('game:interest', function (e) {
    toast('이자 +' + e.detail + ' (ATM)');
    var f = $('atmBal'); f.classList.remove('bump'); void f.offsetWidth; f.classList.add('bump');
  });
  window.addEventListener('game:newmissions', function (e) { toast('미션 완료! 새 미션 Set ' + e.detail + ' 도착'); });
  window.addEventListener('game:change', render);
  render();
  var p0 = Game.run().phase; if (p0 === 'due' || p0 === 'over' || p0 === 'won') setTimeout(function () { open(p0); }, 600);
})();
