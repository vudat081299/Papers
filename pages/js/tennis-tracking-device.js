/* pages/js/tennis-tracking-device.js — phần chung của hai máy bấm thử (tennis-tracking-watch.js, tennis-tracking-phone.js): window.TENNIS.device.
   Ký hiệu, dấu của loại cú, thanh chia, mặt sân: vẽ theo tennis-tracking/app/Shared/Design. Màu --tt-*: pages/css/tennis-tracking.css. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, D = T.device = {};
  var ICON = {
    check: 'm5 12.5 4.5 4.5L19 7.5', net: 'M4 4h16v16H4zM9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16', out: 'M4 12h12M11 6.5l5.5 5.5-5.5 5.5M20.5 5v14', ask: 'M8.5 9a3.6 3.6 0 1 1 5 3.3c-1 .5-1.5 1.1-1.5 2.3M12 18.4v.2',
    back: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7', video: 'M3.5 7.5h11v9h-11zM14.5 11l6-3.5v9l-6-3.5', phone: 'M8 3h8v18H8zM11 18h2', play: 'M8 5.5v13l10.5-6.5z', pause: 'M8.5 6v12M15.5 6v12',
    flag: 'M6 21V4h11l-2.2 4 2.2 4H6', racket: 'M14.8 3.6a5.6 5.6 0 0 1 5.6 5.6c0 3.4-3 5.8-6.4 5.2L9.6 10c-.6-3.4 1.8-6.4 5.2-6.4zM10.5 13.5 4 20', bubble: 'M4 5h16v11.5h-8L7.5 20.5v-4H4zM10 9.2a2 2 0 1 1 2.8 1.9c-.5.3-.8.6-.8 1.1M12 13.9v.1',
    wait: 'M7 4h10M7 20h10M8 4c0 4 3 5.5 4 8-1 2.5-4 4-4 8M16 4c0 4-3 5.5-4 8 1 2.5 4 4 4 8', trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7'
  };
  D.icon = function (name, size, width) { return V.el('svg', { viewBox: '0 0 24 24', width: size || 18, height: size || 18, fill: name === 'play' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': width || 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }).appendChild(V.el('path', { d: ICON[name] })).parentNode; };

  D.KINDS = ['forehand', 'backhand', 'fvolley', 'bvolley', 'overhead', 'unknown'];
  /** Đường viền của dấu loại cú: tròn, vuông, thoi, tam giác, sao, vòng rỗng; s là cạnh. */
  D.shape = function (kind, x, y, s) {
    var r = s / 2, n = { fvolley: 4, bvolley: 3, overhead: 10 }[kind], p = [], i, a, q;
    if (kind === 'backhand') return 'M' + (x - r * 0.88) + ',' + (y - r * 0.88) + 'h' + r * 1.76 + 'v' + r * 1.76 + 'h' + -r * 1.76 + 'z';
    if (!n) { if (kind === 'unknown') r *= 0.72; return 'M' + (x - r) + ',' + y + 'a' + r + ',' + r + ' 0 1 0 ' + 2 * r + ',0a' + r + ',' + r + ' 0 1 0 ' + -2 * r + ',0z'; }
    for (i = 0; i < n; i++) { a = (kind === 'bvolley' ? Math.PI : 0) - Math.PI / 2 + i / n * 2 * Math.PI; q = (kind === 'overhead' ? (i % 2 ? 0.52 : 1.18) : 1.08) * r; p.push((x + Math.cos(a) * q).toFixed(2) + ',' + (y + Math.sin(a) * q).toFixed(2)); }
    return 'M' + p.join('L') + 'Z';
  };
  function paint(kind) { return kind === 'unknown' ? { fill: 'none', stroke: 'var(--tt-mark, var(--tt-unknown))', 'stroke-width': 2.4 } : { fill: 'var(--tt-mark, var(--tt-' + kind + '))' }; }
  D.mark = function (kind, size) { var s = V.el('svg', { viewBox: '0 0 14 14', width: size || 14, height: size || 14, 'aria-hidden': 'true' }); V.el('path', Object.assign({ d: D.shape(kind, 7, 7, 12) }, paint(kind)), s); return s; };
  /** Thanh chia phần: [[số, 'tên màu'], …]. */
  D.split = function (parts, thin) { return h('div', { class: 'tt-split' + (thin ? ' tt-split--thin' : ''), 'aria-hidden': 'true' }, parts.filter(function (p) { return p[0]; }).map(function (p) { return h('i', { style: '--n:' + p[0] + '; --c: var(--tt-' + p[1] + ')' }); })); };

  /** Nửa sân gần máy, lưới ở trên. list: [{x, y, kind}]; o: {w, size, label, words, onPick}. */
  D.court = function (list, o) {
    var top = T.L / 2 - 0.9, end = T.L + 4.4, left = -1.6, m = o.w / (T.W + 3.2), H = Math.round((end - top) * m);
    var box = h('div', { class: 'tt-court tt-dark' }), svg = V.svg(box, { w: o.w, h: H, label: o.label }), X = function (y) { return (y - left) * m; }, Y = function (x) { return (x - top) * m; }, net = Y(T.L / 2), lw = Math.max(1, m * 0.065);
    V.el('rect', { width: o.w, height: H, fill: 'var(--tt-court-out)' }, svg);
    V.el('rect', { x: X(0), y: net, width: T.W * m, height: Y(T.L) - net, fill: 'var(--tt-court-in)' }, svg);
    T.LINES.concat([[[T.L - 0.35, T.W / 2], [T.L, T.W / 2]]]).forEach(function (l) {
      if (l[1][0] < T.L / 2) return;
      var base = l[0][0] === T.L;
      V.el('line', { x1: X(l[0][1]), y1: Y(Math.max(l[0][0], T.L / 2)), x2: X(l[1][1]), y2: Y(l[1][0]), stroke: 'var(--tt-white)', 'stroke-opacity': 0.9, 'stroke-width': base ? lw * 1.7 : lw, 'stroke-linecap': 'square' }, svg);
    });
    V.el('rect', { width: o.w, height: net, fill: 'var(--tt-black)', 'fill-opacity': 0.25 }, svg);
    V.el('rect', { x: X(-0.9), y: net + 1, width: (T.W + 1.8) * m, height: Math.max(3, m * 0.2), rx: 2, fill: 'var(--tt-black)', 'fill-opacity': 0.35 }, svg);
    V.el('rect', { x: X(-0.9), y: net - 1.5, width: (T.W + 1.8) * m, height: Math.max(2.5, m * 0.17), rx: 1.5, fill: 'var(--tt-white)' }, svg);
    if (o.words) V.text(svg, o.w / 2, net - 6, o.words, { style: '--c: var(--tt-white)', 'fill-opacity': 0.8, 'text-anchor': 'middle', 'font-size': 12 });
    var at = list.map(function (s) { return [X(s.y), Math.min(H - 6, Y(s.x)), s]; });
    at.forEach(function (p) {
      var d = D.shape(p[2].kind, p[0], p[1], p[2].kind === 'overhead' ? o.size * 1.15 : o.size);
      V.el('path', { d: d, fill: 'none', stroke: 'var(--tt-court-out)', 'stroke-width': o.size * 0.36, 'stroke-linejoin': 'round' }, svg);
      V.el('path', Object.assign({ d: d }, paint(p[2].kind)), svg);
    });
    if (o.onPick) svg.addEventListener('click', function (e) {
      var q = V.point(svg, e), best = at.slice().sort(function (a, b) { return Math.hypot(a[0] - q.x, a[1] - q.y) - Math.hypot(b[0] - q.x, b[1] - q.y); })[0];
      if (best && Math.hypot(best[0] - q.x, best[1] - q.y) < 26) o.onPick(best[2]);
    });
    if (o.onPick) svg.style.cursor = 'pointer';
    return box;
  };

  /** Vẽ lại màn hình mà không mất chỗ của bàn phím: nút cùng data-key nhận lại focus, không có thì tới vùng cuộn. */
  D.keepFocus = function (dev, draw) {
    var a = document.activeElement, inside = dev.contains(a), key = inside && a.getAttribute('data-key');
    draw();
    if (!inside) return;
    var next = key && dev.querySelector('[data-key="' + key + '"]:not(:disabled)') || dev.querySelector('[data-home]') || dev.querySelector('button');
    if (next) next.focus({ preventScroll: true });
  };
});
