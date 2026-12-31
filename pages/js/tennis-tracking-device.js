/* pages/js/tennis-tracking-device.js — phần chung của hai máy bấm thử (tennis-tracking-watch.js, tennis-tracking-phone*.js): window.TENNIS.device.
   Ký hiệu, dấu của loại cú, vòng buổi chơi, bóng: vẽ theo tennis-tracking/app/Shared/Design. Màu --tt-*: pages/css/tennis-tracking.css. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, D = window.TENNIS.device = {}, SIDE = 300, MINUTES = 60;
  var ICON = {
    check: 'm5 12.5 4.5 4.5L19 7.5', out: 'M4 12h11M10.5 7l5 5-5 5M20 5v14', net: 'M4 4h16v16H4zM9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16', unsure: 'M8.5 9a3.6 3.6 0 1 1 5 3.3c-1 .5-1.5 1.1-1.5 2.3M12 18.4v.2',
    back: 'm15 5-7 7 7 7', next: 'm9 5 7 7-7 7', down: 'm5 9 7 7 7-7', close: 'M6 6l12 12M18 6 6 18', phone: 'M8 3h8v18H8zM11 18h2',
    play: 'M8 5.5v13l10.5-6.5z', pause: 'M8.5 6v12M15.5 6v12', stepback: 'M17 6v12l-8-6zM5.5 6v12', step: 'M7 6v12l8-6zM18.5 6v12', closer: 'M14 5h5v5M10 19H5v-5M19 5l-6 6M5 19l6-6', wider: 'M19 10h-5V5M5 14h5v5M14 10l6-6M10 14l-6 6',
    flag: 'M6 21V4h11l-2.2 4 2.2 4H6', list: 'M8 6h12M8 12h12M8 18h12M4 6h.1M4 12h.1M4 18h.1', ring: 'M12 4a8 8 0 1 1-.01 0', bubble: 'M4 5h16v11.5h-8L7.5 20.5v-4H4zM8 9h8M8 12.5h5', swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
    warn: 'M12 4 21 19.5H3zM12 10v4.2M12 17v.1', moon: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z', video: 'M3.5 7h11v10h-11zM14.5 10.5 20.5 7v10l-6-3.5z',
    heart: 'M12 20C5 15 3.5 11.5 3.5 8.8A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 8.5 1.2C20.5 11.5 19 15 12 20', cloud: 'M7 18.5a4.3 4.3 0 0 1-.4-8.6 5.6 5.6 0 0 1 10.8-.6A4.6 4.6 0 0 1 17 18.5zM9 13.5l2.2 2.2 4-4.4', watch: 'M8.5 6.5 9.3 3h5.4l.8 3.5M8.5 17.5 9.3 21h5.4l.8-3.5M7 6.5h10v11H7zM20 9.5a4.5 4.5 0 0 1 0 5M4 9.5a4.5 4.5 0 0 0 0 5', reel: 'M4 7h16v12H4zM7 4h10M10.5 10.3v5.4l4.5-2.7z',
    gear: 'M12 8.7a3.3 3.3 0 1 1-.01 0M12 3v2.6M12 18.4V21M3 12h2.6M18.4 12H21M5.6 5.6l1.9 1.9M16.5 16.5l1.9 1.9M18.4 5.6l-1.9 1.9M7.5 16.5l-1.9 1.9', branch: 'M4 12h5l4-6h7M17 3l3 3-3 3M9 12l4 6h7M17 15l3 3-3 3', shuffle: 'M3 7h4l9 10h5M18 14l3 3-3 3M3 17h4l3-3.3M13 10.3 16 7h5M18 4l3 3-3 3'
  };
  D.icon = function (name, size, width) {
    var svg = V.el('svg', { viewBox: '0 0 24 24', width: size || 18, height: size || 18, fill: name === 'play' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': width || 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    V.el('path', { d: ICON[name], 'stroke-dasharray': name === 'ring' ? '.1 4.9' : null }, svg);
    return svg;
  };
  D.btn = function (cls, label, fn, key, more) { return h('button', Object.assign({ type: 'button', class: cls, 'data-key': key, onclick: fn }, more), label); };
  D.clock = function (s) { s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  D.spoken = function (s) { var m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' phút' : Math.floor(m / 60) + ' giờ' + (m % 60 ? ' ' + m % 60 + ' phút' : ''); };
  D.count = function (n) { return n.toLocaleString('en-US'); };
  D.bar = function (share, cls) { return h('span', { class: 'tt-bar' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }, h('i', { style: '--w: ' + (Math.min(1, share) * 100).toFixed(1) + '%' })); };

  /* ---------- Loại cú: tròn, vuông, thoi, tam giác, sao, vòng rỗng ---------- */
  D.KINDS = ['forehand', 'backhand', 'fvolley', 'bvolley', 'overhead', 'unknown'];
  D.mark = function (kind, size) {
    var svg = V.el('svg', { viewBox: '0 0 14 14', width: size || 12, height: size || 12, 'aria-hidden': 'true' }), paint = { fill: 'var(--tt-mark, var(--tt-' + kind + '))' };
    var n = { fvolley: 4, bvolley: 3, overhead: 10 }[kind], turn = kind === 'bvolley' ? Math.PI : 0;
    if (kind === 'unknown') V.el('circle', { cx: 7, cy: 7, r: 4.8, fill: 'none', stroke: 'var(--tt-mark, var(--tt-faint))', 'stroke-width': 2.4 }, svg);
    else if (kind === 'forehand') V.el('circle', Object.assign({ cx: 7, cy: 7, r: 6 }, paint), svg);
    else if (kind === 'backhand') V.el('rect', Object.assign({ x: 1.7, y: 1.7, width: 10.6, height: 10.6, rx: 1.4 }, paint), svg);
    else V.el('polygon', Object.assign({ points: V.range(n).map(function (i) {
      var r = kind === 'overhead' && i % 2 ? 3.1 : 6.8, a = turn + 2 * Math.PI * i / n;
      return (7 + r * Math.sin(a)).toFixed(2) + ',' + (7 - r * Math.cos(a)).toFixed(2);
    }).join(' ') }, paint), svg);
    return svg;
  };

  /* ---------- Vòng: một giờ là một vòng, mỗi vạch một phút ---------- */
  function polar(r, a) { return (SIDE / 2 + r * Math.sin(a)).toFixed(1) + ' ' + (SIDE / 2 - r * Math.cos(a)).toFixed(1); }
  function ringSvg() { return V.el('svg', { viewBox: '0 0 ' + SIDE + ' ' + SIDE, class: 'tt-ring', 'aria-hidden': 'true' }); }
  /** Quả bóng tennis có hai đường chỉ. */
  D.ball = function (svg, x, y, r) {
    var id = Kit.uid('tt-ball'), clip = V.el('clipPath', { id: id }, V.defs(svg));
    V.el('circle', { cx: x, cy: y, r: r }, clip);
    V.el('circle', { cx: x, cy: y, r: r, fill: 'var(--tt-ball)' }, svg);
    var seams = V.el('g', { 'clip-path': 'url(#' + id + ')', fill: 'none', stroke: 'var(--tt-white)', 'stroke-width': Math.max(1, r * 0.1) }, svg);
    [-1, 1].forEach(function (side) { V.el('circle', { cx: x + side * r * 1.18, cy: y + side * r * 0.28, r: r * 0.92 }, seams); });
  };
  /** o.ticks: [{n, miss}] mỗi vạch; o.reach: vạch dài nhất, theo bề rộng; o.marks: vạch có Mark; o.live: vạch cuối sáng; o.newMark: bóng cuối to; o.rest: độ mờ của chấm chờ. */
  D.ring = function (o) {
    var svg = ringSvg(), w = SIDE * 0.0185, reach = SIDE * o.reach, base = SIDE / 2 - w / 2 - reach, most = Math.max.apply(null, o.ticks.map(function (t) { return t.n; }).concat(1));
    function angle(i) { return (i + 0.5) / MINUTES * 2 * Math.PI; }
    function line(i, from, to, color) { V.el('path', { d: 'M' + polar(base + reach * from, angle(i)) + 'L' + polar(Math.max(base + reach * from + 0.4, to), angle(i)), stroke: 'var(--tt-' + color + ')', 'stroke-width': w, 'stroke-linecap': 'round' }, svg); }
    V.range(MINUTES).forEach(function (i) {
      var t = o.ticks[i], all = t && t.n / most, good = t && (t.n - t.miss) / most;
      if (!t) { var p = polar(base + w / 2, angle(i)).split(' '); V.el('circle', { cx: p[0], cy: p[1], r: Math.max(0.7, w * 0.28), fill: 'var(--tt-white)', 'fill-opacity': o.rest || (i % 5 ? 0.28 : 0.5) }, svg); return; }
      line(i, 0, base + reach * good - (t.miss ? w * 1.3 : 0), o.live && i === o.ticks.length - 1 ? 'white' : 'night-jade');      // khe hở để đầu hỏng đọc được cả khi không thấy màu
      if (t.miss) line(i, good, base + reach * all, 'night-coral');
    });
    (o.marks || []).forEach(function (i, k, a) { var p = polar(base + w * 0.3, angle(i)).split(' '); D.ball(svg, +p[0], +p[1], SIDE * (o.newMark && k === a.length - 1 ? 0.038 : 0.021)); });
    return svg;
  };
  /** Vòng chia đoạn: colors là màu từng đoạn. */
  D.segments = function (colors) {
    var svg = ringSvg(), w = SIDE * 0.045, r = (SIDE - w * 1.8) / 2, step = 2 * Math.PI / colors.length, gap = Math.min(step * 0.42, (w * 0.5 + SIDE * 0.014) / r);
    colors.forEach(function (c, i) { V.el('path', { d: 'M' + polar(r, i * step + gap) + 'A' + r + ' ' + r + ' 0 0 1 ' + polar(r, (i + 1) * step - gap), fill: 'none', stroke: 'var(--tt-' + c + ')', 'stroke-width': w, 'stroke-linecap': 'round' }, svg); });
    return svg;
  };

  /** Vẽ lại màn hình mà không mất chỗ của bàn phím: nút cùng data-key nhận lại focus, không có thì tới vùng cuộn, rồi tới nút đầu, rồi tới cả máy. */
  D.keepFocus = function (dev, draw) {
    var a = document.activeElement, inside = dev.contains(a), key = inside && a.getAttribute('data-key');
    draw();
    if (!inside) return;
    (key && dev.querySelector('[data-key="' + key + '"]:not(:disabled)') || dev.querySelector('[data-home]') || dev.querySelector('button') || dev).focus({ preventScroll: true });
  };
});
