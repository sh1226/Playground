/* 코인 경제: 슬롯 · 가챠 · 피아노 · 상점이 같이 쓰는 저장소.
   저장 위치는 이 브라우저의 localStorage (키 playground.game.v1). 규칙 숫자는 전부 여기서만 고치면 돼. */
(function () {
  'use strict';
  var KEY = 'playground.game.v1';

  /* ── 슬롯 심볼: 이름, 3개 일치 배당, 잭팟이 이 심볼로 터질 기본 비중 ── */
  var SYMS = ['cherry', 'seven', 'star', 'heart', 'lime'];            // 비싼 순서
  var NAME = { cherry: 'Cherry', seven: 'Seven', star: 'Star', heart: 'Heart', lime: 'Lime' };
  var PAY  = { cherry: 150, seven: 60, star: 30, heart: 18, lime: 10 };
  var BASE = { cherry: 0.08, seven: 0.12, star: 0.20, heart: 0.25, lime: 0.35 };
  var JP0 = 0.12, COST0 = 4, TEA0 = 2;

  /* ── 상점 아이템. fx(레벨) 은 카드에 보여줄 현재 값 ── */
  function spray(s, base) {
    return { id: 'spray_' + s, name: NAME[s] + ' Repellent', icon: s, slash: true, base: base, growth: 1.8, max: 3,
      desc: NAME[s] + ' 가 나올 비중을 줄여. 싼 심볼을 줄이면 비싼 심볼 쪽으로 잭팟이 몰려.',
      label: NAME[s] + ' 비중', fx: function (l) { return '×' + Math.pow(0.55, l).toFixed(2); } };
  }
  var ITEMS = [
    { id: 'clover', name: 'Lucky Clover', icon: 'clover', base: 40, growth: 1.6, max: 6, desc: '매 스핀 잭팟이 터질 확률 자체를 올려줘.', label: '잭팟 확률', fx: function (l) { return (JP0 * 100 + 2.5 * l).toFixed(1) + '%'; } },
    { id: 'magnet', name: 'Cherry Magnet', icon: 'cherry', base: 60, growth: 1.7, max: 5, desc: '잭팟이 터질 때 체리일 비중을 키워. 체리 잭팟이 제일 비싸니까.', label: '체리 비중', fx: function (l) { return '×' + Math.pow(1.35, l).toFixed(2); } },
    spray('lime', 30), spray('heart', 36), spray('star', 48),
    { id: 'piggy', name: 'Golden Piggy', icon: 'coin', base: 90, growth: 1.7, max: 5, desc: '잭팟 코인이 레벨마다 15% 늘어나.', label: '배당', fx: function (l) { return '+' + 15 * l + '%'; } },
    { id: 'golden', name: 'Golden Lever', icon: 'coin', base: 600, growth: 1, max: 1, desc: '모든 잭팟 코인이 두 배. 끝판왕 아이템.', label: '배당', fx: function (l) { return l ? '×2' : '×1'; } },
    { id: 'coupon', name: 'Spin Coupon', icon: 'ticket', base: 50, growth: 2, max: 3, desc: '한 번 돌리는 값이 1코인씩 싸져.', label: '스핀 값', fx: function (l) { return (COST0 - l) + ' coins'; } },
    { id: 'tea', name: 'Cherry Tea', icon: 'cherry', base: 25, growth: 1.8, max: 4, desc: '체리 두 개가 나왔을 때 위로금을 더 줘.', label: '체리 2개', fx: function (l) { return (TEA0 + 2 * l) + ' coins'; } },
    { id: 'auto', name: 'Auto Pull', icon: 'spark', base: 120, growth: 1, max: 1, desc: '슬롯에 Auto 버튼이 생겨. 켜두면 알아서 돌려줘.', label: 'Auto', fx: function (l) { return l ? 'On' : 'Off'; } },
    { id: 'gacha', name: 'Gacha Charm', icon: 'star', base: 60, growth: 1.8, max: 3, desc: '팔레트 가챠 Super rare / Legend 보너스가 커져.', label: '가챠 보너스', fx: function (l) { return '+' + 50 * l + '%'; } },
    { id: 'sheet', name: 'Sheet Music', icon: 'note', base: 50, growth: 1.8, max: 3, desc: '피아노 무실수 클리어 코인이 늘어나.', label: '연주 코인', fx: function (l) { return '+' + 25 * l + '%'; } }
  ];
  var MISSIONS = [
    { id: 'm1', name: '첫 잭팟', stat: 'wins', goal: 1, reward: 20 },
    { id: 'm2', name: '체리 잭팟!', stat: 'cherryWins', goal: 1, reward: 60 },
    { id: 'm3', name: '슬롯 25번 돌리기', stat: 'spins', goal: 25, reward: 20 },
    { id: 'm4', name: '팔레트 10번 뽑기', stat: 'rolls', goal: 10, reward: 15 },
    { id: 'm5', name: 'Super rare 이상 뽑기', stat: 'rare', goal: 1, reward: 30 },
    { id: 'm6', name: '노래 무실수로 치기', stat: 'perfects', goal: 1, reward: 25 },
    { id: 'm7', name: '레이아웃 5번 섞기', stat: 'shuffles', goal: 5, reward: 15 },
    { id: 'm8', name: '업그레이드 3번 사기', stat: 'bought', goal: 3, reward: 40 }
  ];

  var D = fresh();
  function fresh() { return { coins: 40, items: {}, stats: {}, claimed: {}, gift: '', songs: {} }; }
  try {
    var r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (r && typeof r.coins === 'number') { D = fresh(); D.coins = r.coins; D.items = r.items || {}; D.stats = r.stats || {}; D.claimed = r.claimed || {}; D.gift = r.gift || ''; D.songs = r.songs || {}; }
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
  function emit() { window.dispatchEvent(new CustomEvent('game:change')); }
  function lvl(id) { return D.items[id] || 0; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }

  /* ── 지금 내 확률 ── */
  function odds() {
    var w = {}, reel = {}, sum = 0, share = {}, s, i;
    for (i = 0; i < SYMS.length; i++) {
      s = SYMS[i];
      w[s] = BASE[s]; reel[s] = 1;
      if (s === 'cherry') { w[s] *= Math.pow(1.35, lvl('magnet')); reel[s] *= Math.pow(1.1, lvl('magnet')); }
      w[s] *= Math.pow(0.55, lvl('spray_' + s)); reel[s] *= Math.pow(0.7, lvl('spray_' + s));
      sum += w[s];
    }
    for (i = 0; i < SYMS.length; i++) share[SYMS[i]] = w[SYMS[i]] / sum;
    return {
      jp: JP0 + 0.025 * lvl('clover'), w: w, reel: reel, share: share,
      mult: (1 + 0.15 * lvl('piggy')) * (lvl('golden') ? 2 : 1),
      cost: Math.max(1, COST0 - lvl('coupon')), tea: TEA0 + 2 * lvl('tea')
    };
  }

  /* ── 상단바 코인 ── */
  var pill = document.getElementById('coinPill'), numEl = document.getElementById('coinNum');
  var shown = D.coins, animRaf = 0;
  function paintNum() {
    if (!numEl) return;
    cancelAnimationFrame(animRaf);
    var from = shown, to = D.coins, t0 = performance.now();
    (function step(now) {
      var k = Math.min(1, (now - t0) / 450); shown = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      numEl.textContent = shown.toLocaleString('en-US');
      if (k < 1) animRaf = requestAnimationFrame(step);
    })(t0);
  }
  function fly(n) {
    if (!pill) return;
    var b = pill.getBoundingClientRect(), f = document.createElement('span');
    f.className = 'coinfly' + (n < 0 ? ' neg' : ''); f.textContent = (n > 0 ? '+' : '') + n;
    f.style.left = (b.left + b.width / 2 + (Math.random() * 30 - 15)) + 'px'; f.style.top = (b.bottom + 4) + 'px';
    document.body.appendChild(f); setTimeout(function () { f.remove(); }, 1250);
    pill.classList.remove('bump'); void pill.offsetWidth; pill.classList.add('bump');
  }
  window.addEventListener('game:change', paintNum);

  var G = {
    SYMS: SYMS, NAME: NAME, PAY: PAY, ITEMS: ITEMS, MISSIONS: MISSIONS, JP0: JP0,
    coins: function () { return D.coins; },
    lvl: lvl, odds: odds,
    payout: function (s) { return Math.round(PAY[s] * odds().mult); },
    getStat: function (k) { return D.stats[k] || 0; },
    stat: function (k, n) { D.stats[k] = (D.stats[k] || 0) + (n === undefined ? 1 : n); save(); emit(); },
    add: function (n) {
      if (!n) return; D.coins += n; save(); emit(); fly(n);
      if (window.Sfx) Sfx.coin(n);
    },
    spend: function (n) { if (D.coins < n) return false; D.coins -= n; save(); emit(); if (n > 0) fly(-n); return true; },
    price: function (it) { return Math.round(it.base * Math.pow(it.growth || 1, lvl(it.id))); },
    buy: function (id) {
      var it = ITEMS.filter(function (x) { return x.id === id; })[0]; if (!it) return false;
      var l = lvl(id), p = G.price(it);
      if (l >= it.max || D.coins < p) return false;
      D.coins -= p; D.items[id] = l + 1; D.stats.bought = (D.stats.bought || 0) + 1; save(); emit(); fly(-p);
      return true;
    },
    missionDone: function (m) { return (D.stats[m.stat] || 0) >= m.goal; },
    missionClaimed: function (m) { return !!D.claimed[m.id]; },
    claimMission: function (id) {
      var m = MISSIONS.filter(function (x) { return x.id === id; })[0];
      if (!m || D.claimed[id] || !G.missionDone(m)) return 0;
      D.claimed[id] = 1; save(); G.add(m.reward); return m.reward;
    },
    giftReady: function () { return D.gift !== today(); },
    claimGift: function () { if (!G.giftReady()) return 0; D.gift = today(); save(); G.add(25); return 25; },
    // 노래를 한 번도 안 틀리고 끝냈을 때. 처음엔 2배, 그다음엔 25%
    songReward: function (name, len) {
      var base = Math.round(len * 0.7), first = !D.songs[name];
      var c = first ? base * 2 : Math.max(3, Math.round(base * 0.25));
      c = Math.round(c * (1 + 0.25 * lvl('sheet')));
      D.songs[name] = (D.songs[name] || 0) + 1; G.stat('perfects'); G.add(c);
      return { coins: c, first: first };
    },
    // 팔레트 가챠 Super rare / Legend 보너스. 연타로 노려도 8초에 한 번만
    _lastBonus: 0,
    gachaBonus: function (tier) {
      var base = tier === 'legend' ? 60 : tier === 'super' ? 15 : 0, now = Date.now();
      if (!base) return { coins: 0 };
      if (now - G._lastBonus < 8000) return { coins: 0, cooling: true };
      G._lastBonus = now; var c = Math.round(base * (1 + 0.5 * lvl('gacha'))); G.add(c); return { coins: c };
    },
    reset: function () { D = fresh(); shown = D.coins; save(); emit(); }
  };
  window.Game = G;
  if (numEl) numEl.textContent = D.coins.toLocaleString('en-US');
})();
