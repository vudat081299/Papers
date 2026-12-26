/* Mô hình 6 — hình một chiều: số liệu gấp k lần. scale: phóng cả hình (diện tích k², thể tích k³); area: phóng theo diện tích (chiều cao √k); repeat: xếp nhiều hình cùng cỡ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var F = window.LIE_FMT, mode = 'scale', MODES = [['scale', 'Phóng cả hình'], ['area', 'Phóng theo diện tích'], ['repeat', 'Xếp nhiều hình']];
  function times(v) { return '×' + F(v, v < 10 ? 1 : 0); }
  function wall(x, y, w, h) { return 'M' + x + ' ' + y + 'V' + (y - 0.6 * h) + 'L' + (x + w / 2) + ' ' + (y - h) + 'L' + (x + w) + ' ' + (y - 0.6 * h) + 'V' + y + 'Z'; }
  function house(V, parent, x, y, w, h, fill) {
    V.el('path', { d: wall(x, y, w, h), fill: fill, 'stroke-linejoin': 'round' }, parent);
    V.el('rect', { x: x + w * 0.4, y: y - 0.3 * h, width: w * 0.2, height: 0.3 * h, fill: V.css('viz-card') }, parent);
  }
  var lab = window.LIE_LAB(Kit, 'lab-pic', {
    buttons: MODES.map(function (m) { return { label: m[1], pressed: m[0] === mode, attrs: { 'data-pc': m[0] } }; }),
    ranges: [['k', 'Số liệu gấp', 10, 30, 1, 20, function (v) { return '×' + F(v / 10, 1); }]],
    reads: [['data', 'Số liệu'], ['h', 'Chiều cao hình'], ['a', 'Diện tích mắt thấy', '', 1], ['v', 'Nếu là vật khối']],
    draw: function (o, w) {
      var V = o.V, k = o.v.k / 10, hs = mode === 'scale' ? k : (mode === 'area' ? Math.sqrt(k) : 1), area = mode === 'scale' ? k * k : k, vol = mode === 'scale' ? k * k * k : (mode === 'area' ? Math.pow(k, 1.5) : k);
      o.out('data', '×' + F(k, 1)); o.out('h', times(hs)); o.out('a', times(area)); o.out('v', times(vol));
      var u = Math.min(74, (w - 60) / 4.4), hu = u * 1.18, s = o.svg(w, Math.ceil(3 * hu + 66)), base = s.H - 26, gap = 34, x0 = Math.max(8, (w - (u + gap + 3 * u + 12)) / 2), rx = x0 + u + gap, tone = V.tone(s, 'c1', 'y');
      V.el('line', { x1: 4, x2: w - 4, y1: base, y2: base, stroke: V.css('viz-axis'), 'stroke-width': 1.25 }, s);
      house(V, s, x0, base, u, hu, V.tint('viz-mute', 60));
      V.text(s, x0 + u / 2, base + 17, 'mốc', { class: 'k-t-muted', 'text-anchor': 'middle' });
      if (mode === 'repeat') {
        var full = Math.floor(k + 1e-9), frac = k - full, x = rx;
        for (var i = 0; i < full; i++) { house(V, s, x, base, u, hu, tone); x += u + 6; }
        if (frac > 0.001) {
          V.el('path', { d: wall(x, base, u, hu), fill: 'none', stroke: V.css('viz-mute'), 'stroke-dasharray': '3 3' }, s);
          house(V, V.clip(s, { x: x, y: 0, width: u * frac, height: s.H }), x, base, u, hu, tone);
          x += u;
        } else x -= 6;
        V.text(s, (rx + x) / 2, base + 17, F(k, 1) + ' ngôi nhà cùng cỡ', { class: 'k-t-muted', 'text-anchor': 'middle' });
      } else {
        house(V, s, rx, base, u * hs, hu * hs, tone);
        V.text(s, rx + Math.max(u * hs / 2, 62), base + 17, mode === 'scale' ? 'cao ×' + F(hs, 1) + ', rộng ×' + F(hs, 1) : 'cao ×' + F(hs, 2) + ' (= √' + F(k, 1) + ')', { class: 'k-t-muted', 'text-anchor': 'middle' });
      }
      V.text(s, 4, 16, 'mắt so diện tích: ' + times(area), { class: 'k-t-strong' });
    }
  });
  if (!lab) return;
  var bs = Kit.$$('[data-pc]', lab.fig);
  bs.forEach(function (b) { b.addEventListener('click', function () { mode = b.getAttribute('data-pc'); bs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); lab.redraw(); }); });
});
