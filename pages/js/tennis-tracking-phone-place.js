/* pages/js/tennis-tracking-phone-place.js — viz-phone-app: sân nhỏ nhìn từ trên, kéo hình iPhone tới chỗ đặt máy; phím mũi tên dời 1 m.
   P.spotPart(): cả ô “Chỗ đặt máy”; P.spotWords(): tên chỗ đang đặt. Toạ độ mét như app: x = 0 là vạch cuối phía người chơi, y = 0 là biên trái.
   Vẽ và gọi tên theo tennis-tracking/app/Phone/Features/Common/Lines/PhoneOnCourt và CourtGuide. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, P = T.phone;
  if (!P) return;
  var st = P.st, L = T.L, W = T.W, BEHIND = 8, BESIDE = 4.5, GAP = 0.5, EDGE = 2.2, M = 10, AIM = [2, W / 2];
  function X(x) { return (x + BEHIND + EDGE) * M; }
  function Y(y) { return (y + BESIDE + EDGE) * M; }

  /** Chỗ gần nhất ở cạnh sân: nằm trên sân thì máy vướng người chơi. */
  function beside(p) {
    var x = Kit.clamp(p[0], -BEHIND, L + BEHIND), y = Kit.clamp(p[1], -BESIDE, W + BESIDE);
    var way = [[x + GAP, [-GAP, y]], [L + GAP - x, [L + GAP, y]], [y + GAP, [x, -GAP]], [W + GAP - y, [x, W + GAP]]].sort(function (a, b) { return a[0] - b[0]; })[0];
    return way[0] > 0 ? way[1] : [x, y];
  }
  P.spotWords = function () {
    var x = st.spot[0], y = st.spot[1], side = y < W / 2 ? 'trái' : 'phải', away = Math.max(1, Math.round(-x));
    if (x < 0) return Math.abs(y - W / 2) < W / 6 ? P.say('spot-middle', away) : P.say('spot-corner', side, away);
    if (Math.abs(x - L / 2) <= 1.5) return P.say('spot-post', side);
    return x < L / 2 ? P.say('spot-beside', side) : x <= L ? P.say('spot-over', side) : P.say('spot-far');
  };
  /** Điều cần biết về chỗ ấy; chỗ tốt thì không có gì để nói. */
  function remark() { return st.spot[0] > L / 2 + 1.5 ? P.say('spot-away') : st.spot[0] > AIM[0] ? P.say('spot-front') : ''; }

  P.spotPart = function () {
    var box = h('div', { class: 'tt-spotcourt' }), svg = V.svg(box, { w: X(L + BEHIND + EDGE), h: Y(W + BESIDE + EDGE), label: P.say('spot-label') }), words = h('b'), note = P.small('');
    V.el('rect', { x: X(0), y: Y(0), width: L / 2 * M, height: W * M, class: 'tt-spotcourt__own' }, svg);
    var cone = V.el('path', { class: 'tt-spotcourt__view' }, svg);
    V.el('path', { class: 'tt-spotcourt__lines', d: T.LINES.map(function (l) { return 'M' + X(l[0][0]) + ' ' + Y(l[0][1]) + 'L' + X(l[1][0]) + ' ' + Y(l[1][1]); }).join('') }, svg);
    V.el('path', { class: 'tt-spotcourt__net', d: 'M' + X(L / 2) + ' ' + Y(-0.9) + 'V' + Y(W + 0.9) }, svg);
    V.text(svg, X(2.75), Y(W / 2) + 7, 'Bạn', { 'text-anchor': 'middle' });
    var phone = V.el('g', { class: 'tt-spotcourt__phone', role: 'slider', tabindex: 0, 'data-key': 'spot', 'aria-label': P.say('spot-label'), 'aria-valuemin': -BEHIND, 'aria-valuemax': Math.round(L + BEHIND) }, svg);
    V.el('circle', { r: 42, class: 'tt-spotcourt__touch' }, phone); V.el('circle', { r: 26, class: 'tt-spotcourt__halo' }, phone);
    var body = V.el('rect', { x: -7, y: -16, width: 14, height: 32, rx: 4, class: 'tt-spotcourt__body' }, phone);
    function draw() {
      var x = X(st.spot[0]), y = Y(st.spot[1]), turn = Math.atan2(Y(AIM[1]) - y, X(AIM[0]) - x), half = 0.904, R = 240;      // nửa góc nhìn của ống kính 0,5×
      function rim(a) { return (x + R * Math.cos(a)).toFixed(1) + ' ' + (y + R * Math.sin(a)).toFixed(1); }
      phone.setAttribute('transform', 'translate(' + x + ' ' + y + ')'); body.setAttribute('transform', 'rotate(' + (turn * 57.296).toFixed(1) + ')');
      cone.setAttribute('d', 'M' + x + ' ' + y + 'L' + rim(turn - half) + 'A' + R + ' ' + R + ' 0 0 1 ' + rim(turn + half) + 'Z');
      words.textContent = P.spotWords(); note.textContent = remark(); note.hidden = !remark();
      phone.setAttribute('aria-valuenow', Math.round(st.spot[0])); phone.setAttribute('aria-valuetext', words.textContent);
    }
    function put(p) { st.spot = beside(p); draw(); }
    var from = null;
    /* Phần tử trong SVG không nhận touch-action: chặn ở đây thì kéo máy không làm cuộn màn. */
    phone.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    phone.addEventListener('pointerdown', function (e) { var q = V.point(svg, e); from = [q.x, q.y, st.spot[0], st.spot[1]]; phone.setPointerCapture(e.pointerId); });
    phone.addEventListener('pointermove', function (e) { if (!from) return; var q = V.point(svg, e); put([from[2] + (q.x - from[0]) / M, from[3] + (q.y - from[1]) / M]); });
    ['pointerup', 'pointercancel'].forEach(function (t) { phone.addEventListener(t, function () { from = null; }); });
    phone.addEventListener('keydown', function (e) {
      var step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!step) return;
      e.preventDefault(); put([st.spot[0] + step[0], st.spot[1] + step[1]]);
    });
    draw();
    return P.part([box, h('div', null, [words, P.small(P.say('spot-drag'))]), note], 'Chỗ đặt máy');
  };
});
