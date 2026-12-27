/* Hình "4.54 tỉ năm trong 24 giờ": ba dải (cả ngày, giờ cuối, phút cuối), chọn một mốc bằng thanh trượt. Lời: khối lab-clock trong JSON. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('lab-clock');
  if (!fig) return;
  var AGE = 4.54e9, DAY = 86400, EV = [4.54e9, 4.404e9, 3.48e9, 2.4e9, 5.75e8, 5.388e8, 4.7e8, 3.75e8, 2.519e8, 2.33e8, 6.6e7, 2.8e6, 3.15e5, 1.17e4, 74.7].map(function (y, i) { return { y: y, n: V.ui.text(fig, 'ev' + (i + 1)).textContent }; });   // y: số năm cách nay; tên mốc: texts ev1…ev15
  function sec(y) { return DAY * (1 - y / AGE); }   // giây kể từ nửa đêm đầu ngày
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function clock(t) {
    var left = DAY - t, h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
    if (left < 1) return '23:59:' + V.fmt(59 + (1 - left), left < 0.01 ? 4 : 2);
    if (left < 60) return pad(h) + ':' + pad(m) + ':' + V.fmt(s, 1).replace(/^(\d)\./, '0$1.');
    return pad(h) + ':' + pad(m) + ':' + pad(Math.floor(s));
  }
  function ago(y) {
    if (y >= 1e9) return V.fmt(y / 1e9, 2) + ' tỉ năm';
    if (y >= 1e6) { var v = y / 1e6; return V.fmt(v, Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1) + ' triệu năm'; }
    return V.fmt(y, y >= 1e3 ? 0 : 1) + ' năm';
  }
  function two(l, big, a, b) { var h = Math.floor(l / big), m = Math.round(l % big / (big / 60)); if (m === 60) { h++; m = 0; } return h + a + m + b; }
  function rest(l) {
    if (l >= 3600) return two(l, 3600, ' giờ ', ' phút');
    if (l >= 60) return two(l, 60, ' phút ', ' giây');
    return l >= 1 ? V.fmt(l, 1) + ' giây' : l >= 0.1 ? V.fmt(l, 2) + ' giây' : V.fmt(l * 1000, 1) + ' phần nghìn giây';
  }
  V.ui(fig, { ui: [
    V.ui.controls([V.ui.range({ label: 'Mốc thời gian', min: 0, max: EV.length - 1, step: 1, value: 12, attrs: { 'data-i': '' } })]),
    V.ui.readouts([['t', 'Giờ trên đồng hồ'], ['ago', 'Cách nay'], ['left', 'Còn tới nửa đêm']])
  ] });
  var stage = fig.querySelector('[data-stage]'), alt = fig.querySelector('.k-details__body').textContent.trim(), box = stage.appendChild(Kit.h('div')), at = 12;
  function say(k) { return V.ui.text(fig, k).textContent; }
  function out(k, s) { fig.querySelector('[data-k=' + k + ']').textContent = s; }
  var Z = [[0, DAY, 'viz-grid'], [sec(3.48e9), DAY, 'viz-2'], [sec(5.75e8), DAY, 'viz-3'], [sec(2.33e8), sec(6.6e7), 'viz-5']];
  V.legend(stage, [1, 2].map(function (i) { return { label: say('z' + i), color: Z[i][2] }; }));
  function hms(t) { return t === DAY ? '24:00' : pad(Math.floor(t / 3600)) + ':' + pad(Math.floor(t % 3600 / 60)); }
  var BANDS = [
    { y: 34, t0: 0, name: 'Cả ngày', ticks: [0, 6, 12, 18, 24].map(function (h) { return [h * 3600, h + ' giờ']; }) },
    { y: 126, t0: DAY - 3600, name: 'Giờ cuối', ticks: [0, 10, 20, 30, 40, 50, 60].map(function (m) { var t = DAY - 3600 + m * 60; return [t, hms(t)]; }) },
    { y: 218, t0: DAY - 60, name: 'Phút cuối', ticks: [0, 20, 40, 60].map(function (s) { return [DAY - 60 + s, s === 60 ? '24:00:00' : '23:59:' + pad(s)]; }) }
  ];
  function draw() {
    var ev = EV[at], t = sec(ev.y), BH = 24;
    out('t', clock(t) + ' · ' + ev.n);
    out('ago', ago(ev.y) + ' · ' + say('ago'));
    out('left', (at ? rest(DAY - t) : '24 giờ') + ' · ' + say('left'));
    V.clear(box);
    var W = V.innerW(stage, 260, 760), svg = V.svg(box, { w: W, h: 270, label: alt }), X0 = 8, X1 = W - 8;
    BANDS.forEach(function (b) { b.x = V.linear([b.t0, DAY], [X0, X1]); });
    [0, 1].forEach(function (k) {   // dải dưới là đoạn cuối của dải trên, phóng to
      var up = BANDS[k], dn = BANDS[k + 1];
      V.ribbon(svg, [up.y + BH, up.x(dn.t0), X1], [dn.y, X0, X1], { vertical: true, color: 'viz-3', from: 0.45, to: 0.12 });
    });
    BANDS.forEach(function (b, k) {
      var g = V.clip(svg, { x: X0, y: b.y, width: X1 - X0, height: BH }, svg, 5), last = -99;
      Z.forEach(function (z) {
        var a = b.x(Math.max(z[0], b.t0)), c = b.x(Math.max(z[1], b.t0));
        if (c - a > 0.3) V.el('rect', { x: a, y: b.y, width: c - a, height: BH, fill: V.css(z[2]) }, g);
      });
      EV.forEach(function (o, j) {
        var s = sec(o.y);
        if (s >= b.t0 && j !== at) V.el('line', { x1: b.x(s), x2: b.x(s), y1: b.y, y2: b.y + BH, stroke: 'var(--viz-card)', 'stroke-width': 1.25 }, g);
      });
      if (k === 1) V.text(svg, (b.x(Z[3][0]) + b.x(Z[3][1])) / 2, b.y + BH / 2 + 4.5, say('dino'), { 'text-anchor': 'middle', class: 'k-t-strong', style: { fill: 'var(--viz-card)' } });   // thời khủng long, ghi thẳng lên dải
      b.ticks.forEach(function (q) {
        var x = b.x(q[0]), n = V.text(svg, 0, b.y + BH + 17, q[1], { class: 'k-t-muted k-t-halo' }), w = n.getComputedTextLength(), l = Kit.clamp(x - w / 2, 2, W - 2 - w);
        if (l < last + 8) { n.remove(); return; }
        n.setAttribute('x', l); last = l + w;
        V.el('line', { x1: x, x2: x, y1: b.y + BH, y2: b.y + BH + 4, stroke: 'var(--viz-axis)' }, svg);
      });
      var name = V.text(svg, X0, b.y - 10, b.name, { class: 'k-t-strong k-t-halo' });
      if (t < b.t0) return;
      var mx = b.x(t), finest = k === 2 || t < BANDS[k + 1].t0;
      V.el('line', { x1: mx, x2: mx, y1: b.y - 4, y2: b.y + BH + 4, stroke: V.css('c2'), 'stroke-width': 2.5 }, svg);
      V.marker(svg, 'dot', mx, b.y - 4, { r: finest ? 5 : 4, color: 'c2' });
      if (!finest) return;
      var lx = X0 + name.getComputedTextLength() + 14, lab = V.text(svg, 0, b.y - 14, clock(t) + ' · ' + ev.n, { class: 'k-t-strong k-t-halo', style: { fill: V.textColor('c2') } });
      if (lab.getComputedTextLength() > X1 - lx) lab.textContent = clock(t);
      var w = lab.getComputedTextLength();
      lab.setAttribute('x', Kit.clamp(mx - w / 2, lx, X1 - w));
    });
  }
  V.bind(fig.querySelector('[data-i]'), function (v) { at = v; draw(); }, { fmt: function (v) { return v + 1 + ' / ' + EV.length; } });
  V.onResize(stage, draw);
  V.hold(fig.querySelector('.k-readouts'), { t: '23:39:03 · ' + EV[10].n, ago: '538.8 triệu năm · ' + say('ago'), left: '222.7 phần nghìn giây · ' + say('left') });
});
