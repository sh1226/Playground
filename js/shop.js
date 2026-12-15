/* Shop : 코인으로 확률 아이템 사기, 미션, 데일리 선물 */
(function () {
  'use strict';
  var itemsEl = document.getElementById('items');
  if (!itemsEl) return;
  var missionsEl = document.getElementById('missions'), oddsEl = document.getElementById('oddsBox');
  var balEl = document.getElementById('shopBal'), giftBtn = document.getElementById('gift'), resetBtn = document.getElementById('resetGame');

  function icon(it) { return '<span class="ibox' + (it.slash ? ' slash' : '') + '"><svg aria-hidden="true"><use href="#i-' + it.icon + '"/></svg></span>'; }

  function renderItems() {
    var html = '';
    Game.ITEMS.forEach(function (it) {
      var l = Game.lvl(it.id), maxed = l >= it.max, price = Game.price(it), can = !maxed && Game.coins() >= price, pips = '';
      for (var k = 0; k < it.max; k++) pips += '<i' + (k < l ? ' class="on"' : '') + '></i>';
      html += '<article class="item' + (maxed ? ' is-max' : '') + '" data-id="' + it.id + '">' + icon(it) +
        '<div class="ibody"><h3>' + it.name + '</h3><p>' + it.desc + '</p>' +
        '<div class="ifx"><span>' + it.label + '</span><b>' + it.fx(l) + '</b>' + (maxed ? '' : '<em>→ ' + it.fx(l + 1) + '</em>') + '</div>' +
        '<div class="ifoot"><span class="pips" aria-label="레벨 ' + l + ' / ' + it.max + '">' + pips + '</span>' +
        (maxed ? '<span class="maxtag">MAX</span>' : '<button class="buy' + (can ? '' : ' cant') + '" data-buy="' + it.id + '"><svg aria-hidden="true"><use href="#i-coin"/></svg>' + price + '</button>') +
        '</div></div></article>';
    });
    itemsEl.innerHTML = html;
  }

  function renderMissions() {
    var html = '';
    Game.missions().forEach(function (m) {
      var cur = Game.missionProg(m), done = Game.missionDone(m), got = Game.missionClaimed(m);
      html += '<li class="' + (got ? 'got' : done ? 'done' : '') + '"><div><b>' + m.name + '</b><small>' + cur + ' / ' + m.goal + '</small></div>' +
        (got ? '<span class="maxtag">DONE</span>' : '<button class="claim" data-claim="' + m.id + '"' + (done ? '' : ' disabled') + '>+' + m.reward + '</button>') + '</li>';
    });
    missionsEl.innerHTML = html;
    var h = document.getElementById('missionH'); if (h) h.textContent = 'Missions · Set ' + Game.missionSet();
  }

  function renderOdds() {
    var o = Game.odds();
    oddsEl.innerHTML = '<dl><dt>잭팟 확률</dt><dd>' + (o.jp * 100).toFixed(1) + '%</dd><dt>배당 배수</dt><dd>×' + o.mult.toFixed(2) + '</dd><dt>스핀 값</dt><dd>' + o.cost + ' coins</dd><dt>체리 2개</dt><dd>' + o.tea + ' coins</dd>' +
      Game.SYMS.map(function (s) { return '<dt>' + Game.NAME[s] + ' 잭팟 비중</dt><dd>' + Math.round(o.share[s] * 100) + '%</dd>'; }).join('') + '</dl>';
  }

  function render() {
    balEl.textContent = Game.coins().toLocaleString('en-US');
    giftBtn.disabled = !Game.giftReady();
    giftBtn.textContent = Game.giftReady() ? 'Daily gift +25' : 'Come back tomorrow';
    renderItems(); renderMissions(); renderOdds();
  }
  window.addEventListener('game:change', render);

  itemsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-buy]'); if (!b) return;
    var card = b.closest('.item');
    if (Game.buy(b.dataset.buy)) { Sfx.buy(); var r = card.getBoundingClientRect(); FX.burst(r.left + r.width / 2, r.top + 30, 20); }
    else { Sfx.deny(); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); }
  });
  missionsEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-claim]'); if (!b) return;
    if (Game.claimMission(b.dataset.claim)) FX.burst(b.getBoundingClientRect().left, b.getBoundingClientRect().top, 18);
  });
  giftBtn.addEventListener('click', function () { if (Game.claimGift()) FX.confetti(); });
  resetBtn.addEventListener('click', function () {
    if (confirm('코인, 아이템, 진행 중인 마감, 최고 기록까지 전부 지우고 처음부터 할까? 되돌릴 수 없어.')) { Game.reset(); }
  });
  render();
})();
