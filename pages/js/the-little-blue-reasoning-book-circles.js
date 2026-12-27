/* Ba cách đặt hai vòng tròn (tất cả, một số, không), rồi câu “nếu… thì” vẽ bằng vòng tròn với ba vật thử. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-circles');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), S = function (k) { return V.ui.text(fig, k).textContent; }, MID = { 'text-anchor': 'middle' };
  function put(g, x, y, s, cls, at) { return V.text(g, x, y, s, Object.assign({ class: cls || 'k-t-plain' }, at)); }
  function ring(g, x, y, r, on) { V.el('circle', { cx: x, cy: y, r: r, fill: V.tint(on ? 'c2' : 'viz-4', on ? 20 : 12), stroke: 'var(--' + (on ? 'c2' : 'viz-4') + ')', 'stroke-width': 1.5 }, g); }
  V.onResize(stage, function () {
    V.clear(stage);
    var W = V.innerW(stage), narrow = W < 560, gap = 14, pw = narrow ? W : (W - 2 * gap) / 3, ph = narrow ? 128 : 208, top4 = narrow ? 3 * (ph + 10) : ph + gap, H = top4 + 232;
    var svg = V.svg(stage, { w: W, h: H, minFont: true, label: [1, 2, 3, 4].map(function (i) { return S('s' + i); }).join('. ') });
    [1, 2, 3].forEach(function (i) {
      var x = narrow ? 0 : (i - 1) * (pw + gap), y = narrow ? (i - 1) * (ph + 10) : 0, cx = narrow ? W - 92 : x + pw / 2, cy = narrow ? y + 63 : y + 76, a = S('a' + i), b = S('b' + i);
      V.card(svg, x + 1, y + 1, pw - 2, ph - 2);
      if (i === 1) { ring(svg, cx, cy, 56); ring(svg, cx, cy + 20, 27, true); put(svg, cx, cy - 24, b, 'k-t-plain', MID); put(svg, cx, cy + 24, a, 'k-t-strong', MID); }
      if (i === 2) {
        ring(svg, cx - 32, cy, 46); ring(svg, cx + 32, cy, 46);
        var h = Math.sqrt(46 * 46 - 32 * 32);
        V.el('path', { d: 'M' + cx + ',' + (cy - h) + 'A46,46 0 0 1 ' + cx + ',' + (cy + h) + 'A46,46 0 0 1 ' + cx + ',' + (cy - h) + 'Z', fill: V.tint('c2', 45), stroke: 'var(--c2)', 'stroke-width': 1.5 }, svg);
        put(svg, cx - 45, cy + 4, a, 'k-t-plain', MID);
        var two = b.split(' '); put(svg, cx + 46, cy - 3, two[0], 'k-t-plain', MID); put(svg, cx + 46, cy + 12, two.slice(1).join(' '), 'k-t-plain', MID);
      }
      if (i === 3) { ring(svg, cx - 40, cy, 34); ring(svg, cx + 40, cy, 34); put(svg, cx - 40, cy + 4, a, 'k-t-strong', MID); put(svg, cx + 40, cy + 4, b, 'k-t-strong', MID); }
      if (narrow) {
        put(svg, 16, cy - 12, S('t' + i), 'k-t-strong');
        var w = S('s' + i).split(' '), cut = Math.ceil(w.length / 2);
        put(svg, 16, cy + 8, w.slice(0, cut).join(' '), 'k-t-muted'); put(svg, 16, cy + 25, w.slice(cut).join(' '), 'k-t-muted');
      } else { put(svg, cx, y + 166, S('t' + i), 'k-t-strong', MID); put(svg, cx, y + 187, S('s' + i), 'k-t-muted', MID); }
    });
    /* Khung chính: tiền Mỹ nằm trong màu xanh; ba vật thử. */
    var y4 = top4, wide = Math.min(W, 560), x0 = (W - wide) / 2, rx = narrow ? W * .34 : 150, ex = narrow ? 14 + rx : x0 + 168, ey = y4 + 130;
    V.card(svg, 1, y4 + 1, W - 2, 230, { stroke: 'var(--viz-4)', width: 1.5 });
    put(svg, W / 2, y4 + 26, S('s4'), 'k-t-strong', MID);
    V.el('ellipse', { cx: ex, cy: ey, rx: rx, ry: 86, fill: V.tint('viz-4', 12), stroke: 'var(--viz-4)', 'stroke-width': 1.5 }, svg);
    put(svg, ex, ey - 62, S('b4'), 'k-t-plain', MID);
    ring(svg, ex - rx * .32, ey + 6, narrow ? 46 : 52, true);
    put(svg, ex - rx * .32, ey - 14, S('a4'), 'k-t-strong', MID);
    [[ex - rx * .32, ey + 12, 'p1'], [ex + rx * .5, ey + 12, 'p2'], [narrow ? W - 46 : x0 + wide - 110, ey + 12, 'p3']].forEach(function (p) {
      V.marker(svg, 'dot', p[0], p[1], { r: 5, color: p[2] === 'p3' ? 'viz-axis' : p[2] === 'p1' ? 'c2' : 'viz-4' });
      var s = S(p[2]).split(' ');
      if (narrow && p[2] === 'p3') { put(svg, p[0], p[1] + 21, s.slice(0, 2).join(' '), 'k-t-plain', MID); put(svg, p[0], p[1] + 37, s.slice(2).join(' '), 'k-t-plain', MID); }
      else put(svg, p[0], p[1] + 21, s.join(' '), 'k-t-plain', MID);
    });
  });
});
