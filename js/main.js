/* 사이트 공통: 띠 복제, 히어로 미니 건반, 색종이 */
(function () {
  'use strict';

  // 흐르는 띠는 내용을 한 번 더 복제해야 끊김 없이 돈다
  Array.prototype.forEach.call(document.querySelectorAll('.track'), function (t) {
    var seq = t.querySelector('.seq');
    if (seq) t.appendChild(seq.cloneNode(true));
  });

  // 히어로 동그라미: 누르면 소리, 컴퓨터 키로 치면 같은 음 동그라미가 같이 튄다
  var pads = Array.prototype.slice.call(document.querySelectorAll('.pad'));
  pads.forEach(function (p) {
    p.addEventListener('click', function () { if (window.Piano) Piano.tap(+p.dataset.m); });
  });
  window.addEventListener('piano:note', function (e) {
    pads.forEach(function (p) { if (+p.dataset.m === e.detail.midi) p.classList.toggle('pop', e.detail.on); });
  });

  // 화면 가운데 줄에 걸친 섹션이 지금 '켜진' 장난감. 스페이스를 누가 쓸지 정한다
  window.Toy = { active: 'top' };
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) Toy.active = e.target.id; });
    }, { rootMargin: '-50% 0px -50% 0px', threshold: 0 });
    Array.prototype.forEach.call(document.querySelectorAll('main > section[id]'), function (s) { io.observe(s); });
  }

  // 스티커를 누르면 색종이
  ['badge', 'bigplay'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener('click', function () { if (window.FX) FX.confetti(); });
  });
})();
