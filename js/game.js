/* 코인 경제 + 데드라인(ATM) 게임. 슬롯 · 가챠 · 피아노 · 상점 · 은행이 같이 쓰는 저장소.
   저장 위치는 이 브라우저의 localStorage (키 playground.game.v2). 규칙 숫자는 전부 여기 맨 위에서 고쳐. */
(function () {
  'use strict';
  var KEY = 'playground.game.v2';

  /* ── 규칙 숫자 ── */
  var START_COINS = 40;
  var DUES = 5;                          // 마감 횟수. 다 넘기면 승리
  var ROUNDS = 3, ROUND_SPINS = 12;      // 마감 하나 = 3라운드, 라운드 하나 = 슬롯 12번
  var TARGETS = [50, 130, 320, 900, 2400];
  var LOOP_UP = 0.8;                     // 승리 후 다음 판은 목표가 이만큼씩 커져
  var INTEREST = 0.07;                   // ATM 잔고에 라운드마다 붙는 이자
  var CLEAR_BONUS = 20;                  // 마감 클리어 보너스 = 이 값 × 마감 번호
  var EARLY_BONUS = 10;                  // 일찍 끝내면 남은 라운드마다

  /* ── 슬롯 심볼: 이름, 3개 일치 배당, 잭팟이 이 심볼로 터질 기본 비중 ── */
  var SYMS = ['cherry', 'seven', 'star', 'heart', 'lime'];            // 비싼 순서
  var NAME = { cherry: 'Cherry', seven: 'Seven', star: 'Star', heart: 'Heart', lime: 'Lime' };
  var PAY  = { cherry: 240, seven: 100, star: 50, heart: 30, lime: 16 };
  var BASE = { cherry: 0.08, seven: 0.12, star: 0.20, heart: 0.25, lime: 0.35 };
  var JP0 = 0.20, COST0 = 3, TEA0 = 2, CLOVER_UP = 0.03;

  /* ── 상점 아이템. fx(레벨) 은 카드에 보여줄 현재 값 ── */
  function spray(s, base) {
    return { id: 'spray_' + s, name: NAME[s] + ' Repellent', icon: s, slash: true, base: base, growth: 1.8, max: 3,
      desc: NAME[s] + ' 가 나올 비중을 줄여. 싼 심볼을 줄이면 비싼 심볼 쪽으로 잭팟이 몰려.',
      label: NAME[s] + ' 비중', fx: function (l) { return '×' + Math.pow(0.55, l).toFixed(2); } };
  }
  var ITEMS = [
    { id: 'clover', name: 'Lucky Clover', icon: 'clover', base: 24, growth: 1.6, max: 6, desc: '매 스핀 잭팟이 터질 확률 자체를 올려줘.', label: '잭팟 확률', fx: function (l) { return ((JP0 + CLOVER_UP * l) * 100).toFixed(0) + '%'; } },
    { id: 'magnet', name: 'Cherry Magnet', icon: 'cherry', base: 36, growth: 1.7, max: 5, desc: '잭팟이 터질 때 체리일 비중을 키워. 체리 잭팟이 제일 비싸니까.', label: '체리 비중', fx: function (l) { return '×' + Math.pow(1.35, l).toFixed(2); } },
    spray('lime', 18), spray('heart', 22), spray('star', 29),
    { id: 'piggy', name: 'Golden Piggy', icon: 'coin', base: 54, growth: 1.7, max: 5, desc: '잭팟 코인이 레벨마다 15% 늘어나.', label: '배당', fx: function (l) { return '+' + 15 * l + '%'; } },
    { id: 'golden', name: 'Golden Lever', icon: 'coin', base: 360, growth: 1, max: 1, desc: '모든 잭팟 코인이 두 배. 끝판왕 아이템.', label: '배당', fx: function (l) { return l ? '×2' : '×1'; } },
    { id: 'coupon', name: 'Spin Coupon', icon: 'ticket', base: 30, growth: 2, max: 2, desc: '한 번 돌리는 값이 1코인씩 싸져.', label: '스핀 값', fx: function (l) { return (COST0 - l) + ' coins'; } },
    { id: 'tea', name: 'Cherry Tea', icon: 'cherry', base: 15, growth: 1.8, max: 4, desc: '체리 두 개가 나왔을 때 위로금을 더 줘.', label: '체리 2개', fx: function (l) { return (TEA0 + 2 * l) + ' coins'; } },
    { id: 'auto', name: 'Auto Pull', icon: 'star', base: 72, growth: 1, max: 1, desc: '슬롯에 Auto 버튼이 생겨. 켜두면 알아서 돌려줘.', label: 'Auto', fx: function (l) { return l ? 'On' : 'Off'; } },
    { id: 'gacha', name: 'Gacha Charm', icon: 'star', base: 36, growth: 1.8, max: 3, desc: '팔레트 가챠 Super rare / Legend 보너스가 커져.', label: '가챠 보너스', fx: function (l) { return '+' + 50 * l + '%'; } },
    { id: 'sheet', name: 'Sheet Music', icon: 'note', base: 30, growth: 1.8, max: 3, desc: '피아노 무실수 클리어 코인이 늘어나.', label: '연주 코인', fx: function (l) { return '+' + 25 * l + '%'; } }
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

  /* ── 저장 상태 ── */
  function freshRun(loop) {
    return { due: 1, round: 1, spin: 0, atm: 0, phase: 'play', loop: loop || 1, phone: null, symMult: {}, symW: {}, earned: 0, bestPay: 0, warned: false };
  }
  function fresh() {
    return { coins: START_COINS, items: {}, stats: {}, claimed: {}, songs: {}, gift: '', run: freshRun(1), life: { runs: 0, wins: 0, bestDue: 0 } };
  }
  var D = fresh();
  try {
    var r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (r && typeof r.coins === 'number' && r.run) {
      D.coins = r.coins; D.items = r.items || {}; D.stats = r.stats || {}; D.claimed = r.claimed || {}; D.songs = r.songs || {}; D.gift = r.gift || '';
      D.run = Object.assign(freshRun(1), r.run); D.life = Object.assign(D.life, r.life || {});
    } else {                                  // 예전 규칙(v1) 저장은 이어받지 않고 새 판으로, 데일리 선물 날짜만 유지
      var old = JSON.parse(localStorage.getItem('playground.game.v1') || 'null'); if (old && old.gift) D.gift = old.gift;
    }
  } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
  function emit() { window.dispatchEvent(new CustomEvent('game:change')); }
  function lvl(id) { return D.items[id] || 0; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function rnd(a) { return a[Math.floor(Math.random() * a.length)]; }

  /* ── 목표와 진행 ── */
  function target() { return Math.round(TARGETS[Math.min(D.run.due, DUES) - 1] * (1 + LOOP_UP * (D.run.loop - 1)) / 5) * 5; }

  /* ── 지금 내 확률 ── */
  function odds() {
    var w = {}, reel = {}, sum = 0, share = {}, s, i;
    for (i = 0; i < SYMS.length; i++) {
      s = SYMS[i];
      w[s] = BASE[s]; reel[s] = 1;
      if (s === 'cherry') { w[s] *= Math.pow(1.35, lvl('magnet')); reel[s] *= Math.pow(1.1, lvl('magnet')); }
      w[s] *= Math.pow(0.55, lvl('spray_' + s)) * (D.run.symW[s] || 1);
      reel[s] *= Math.pow(0.7, lvl('spray_' + s)) * Math.pow(D.run.symW[s] || 1, 0.5);
      sum += w[s];
    }
    for (i = 0; i < SYMS.length; i++) share[SYMS[i]] = w[SYMS[i]] / sum;
    return {
      jp: JP0 + CLOVER_UP * lvl('clover'), w: w, reel: reel, share: share,
      mult: (1 + 0.15 * lvl('piggy')) * (lvl('golden') ? 2 : 1),
      cost: Math.max(1, COST0 - lvl('coupon')), tea: TEA0 + 2 * lvl('tea')
    };
  }
  function payout(s) { return Math.round(PAY[s] * (D.run.symMult[s] || 1) * odds().mult); }

  /* ── 상단바 코인과 ATM 칩 ── */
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

  /* ── 전화 보너스(마감 클리어 보상): 셋 중 하나 ── */
  function makePerks() {
    var pool = [], byKind = {};
    SYMS.forEach(function (s) {
      pool.push({ id: 'mult:' + s, kind: 'mult', sym: s, label: NAME[s] + ' 코인 ×2', desc: NAME[s] + ' 잭팟 코인이 두 배가 돼. 이번 판 내내.' });
      pool.push({ id: 'more:' + s, kind: 'more', sym: s, label: NAME[s] + ' 더 자주', desc: '잭팟 때 ' + NAME[s] + ' 가 나올 비중 ×1.5.' });
      if (s !== 'cherry') pool.push({ id: 'less:' + s, kind: 'less', sym: s, label: NAME[s] + ' 덜 나오게', desc: NAME[s] + ' 비중이 절반. 나머지 심볼이 더 자주 나와.' });
    });
    ITEMS.forEach(function (it) { if (lvl(it.id) < it.max && it.id !== 'auto') pool.push({ id: 'free:' + it.id, kind: 'free', item: it.id, icon: it.icon, label: it.name + ' +1', desc: '상점 아이템 레벨을 공짜로 하나 올려줘.' }); });
    pool.sort(function () { return Math.random() - 0.5; });
    var out = [];
    pool.forEach(function (p) { if (out.length < 3 && !byKind[p.kind]) { byKind[p.kind] = 1; out.push(p); } });
    pool.forEach(function (p) { if (out.length < 3 && out.indexOf(p) < 0) out.push(p); });
    return out;
  }

  var G = {
    SYMS: SYMS, NAME: NAME, PAY: PAY, ITEMS: ITEMS, MISSIONS: MISSIONS, JP0: JP0, DUES: DUES, ROUNDS: ROUNDS, ROUND_SPINS: ROUND_SPINS, INTEREST: INTEREST,
    coins: function () { return D.coins; },
    run: function () { return D.run; }, life: function () { return D.life; },
    target: target, lvl: lvl, odds: odds, payout: payout,
    getStat: function (k) { return D.stats[k] || 0; },
    stat: function (k, n) { D.stats[k] = (D.stats[k] || 0) + (n === undefined ? 1 : n); save(); emit(); },
    add: function (n) {
      if (!n) return; D.coins += n; if (n > 0) D.run.earned += n; save(); emit(); fly(n);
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

    /* 슬롯을 돌릴 수 있나? reason: 'coins' | 'due' | 'over' | 'won' */
    canSpin: function () {
      var ph = D.run.phase;
      if (ph !== 'play') return { ok: false, reason: ph };
      if (D.coins < odds().cost) return { ok: false, reason: 'coins' };
      return { ok: true };
    },
    // 슬롯 결과가 다 나온 뒤에 부른다. 라운드, 이자, 마감 시계를 굴린다
    afterSpin: function () {
      var R = D.run, ev = {};
      if (R.phase !== 'play') return ev;
      R.spin++;
      if (R.spin >= ROUND_SPINS) {
        R.spin = 0;
        var gain = Math.floor(R.atm * INTEREST); if (gain) { R.atm += gain; ev.interest = gain; }
        if (R.round >= ROUNDS) { R.phase = 'due'; ev.due = true; }
        else {
          R.round++; ev.round = R.round;
          if (R.round === ROUNDS && R.atm < target()) ev.warn = true;
        }
      }
      save(); emit();
      if (ev.warn) window.dispatchEvent(new CustomEvent('game:warn'));
      return ev;
    },
    deposit: function (n) {
      var R = D.run; if (R.phase !== 'play' && R.phase !== 'due') return 0;
      n = Math.min(Math.floor(n), D.coins); if (n <= 0) return 0;
      D.coins -= n; R.atm += n; save(); emit(); fly(-n); return n;
    },
    canClear: function () { return (D.run.phase === 'play' || D.run.phase === 'due') && D.run.atm >= target(); },
    // 목표를 채웠을 때 마감을 넘긴다. 일찍 하면 남은 라운드만큼 보너스
    clear: function () {
      var R = D.run; if (!G.canClear()) return null;
      var early = R.phase === 'play' ? (ROUNDS - R.round) * EARLY_BONUS : 0, bonus = CLEAR_BONUS * R.due + early, cleared = R.due;
      R.atm -= target();
      if (R.phone && R.phone.exp <= cleared) R.phone = null;             // 안 고른 전화 보너스는 이 마감과 함께 사라져
      R.due++; R.round = 1; R.spin = 0; R.warned = false;
      D.life.bestDue = Math.max(D.life.bestDue, cleared);
      var won = R.due > DUES;
      if (won) { R.phase = 'won'; D.life.wins++; D.life.runs++; }
      else { R.phase = 'play'; R.phone = { offers: makePerks(), exp: R.due }; }
      save(); G.add(bonus);
      return { bonus: bonus, early: early, cleared: cleared, won: won };
    },
    // 마감 시간이 끝났는데 목표를 못 채우면 게임 오버
    settle: function () {
      var R = D.run; if (R.phase !== 'due') return null;
      if (G.canClear()) return { ok: true, res: G.clear() };
      R.phase = 'over'; D.life.runs++; D.life.bestDue = Math.max(D.life.bestDue, R.due - 1); save(); emit();
      return { ok: false };
    },
    pickPerk: function (id) {
      var R = D.run, p = R.phone && R.phone.offers.filter(function (x) { return x.id === id; })[0]; if (!p) return false;
      if (p.kind === 'mult') R.symMult[p.sym] = (R.symMult[p.sym] || 1) * 2;
      else if (p.kind === 'more') R.symW[p.sym] = (R.symW[p.sym] || 1) * 1.5;
      else if (p.kind === 'less') R.symW[p.sym] = (R.symW[p.sym] || 1) * 0.5;
      else if (p.kind === 'free') D.items[p.item] = lvl(p.item) + 1;
      R.phone = null; save(); emit(); return true;
    },
    notePay: function (n) { if (n > D.run.bestPay) { D.run.bestPay = n; save(); } },
    newRun: function (nextLoop) {
      var loop = nextLoop ? D.run.loop + 1 : 1;
      D.coins = START_COINS; shown = D.coins; D.items = {}; D.stats = {}; D.claimed = {}; D.songs = {}; D.run = freshRun(loop);
      save(); emit();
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
