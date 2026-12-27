/* masters-degree/big-data-storage-processing/js/football-data-platform-bq2.js — hình viz-bq2: ép khi bóng cách khung thành họ bao xa thì lợi.
   Cột = phần ta được thêm khi ép trừ phần đối thủ được thêm, trên 100 đường chuyền; râu = khoảng tin cậy 95%. */
FDP.figure('viz-bq2', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, mode = 'main', on = 1, box = h('div'), note = h('p', { class: 'fdp-note', 'aria-live': 'polite' });
  var MODES = [['main', 'Cú sút'], ['xg', 'Cơ hội thành bàn'], ['again', 'Kiểm lại ở ' + D.matches.other.toLocaleString('en-US') + ' trận khác']];
  V.ui(fig, { ui: [['div.k-btns', {}, ['div.k-btn-group', { role: 'group', 'aria-label': 'Measure' }].concat(MODES.map(function (m) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-m': m[0], 'aria-pressed': String(m[0] === mode) }, m[1]]; }))]] });
  ctx.stage.append(box, note);
  function m(z) { return Math.round(z * 10 * FDP.M); }
  function f1(v) { return V.minus(V.fmt(+v.toFixed(mode === 'xg' ? 2 : 1), mode === 'xg' ? 2 : 1)); }
  function words() {
    var z = D.press[mode][on];
    ctx.say(note, mode === 'xg' ? 'zone-xg' : 'zone', { from: m(on), to: m(on + 1), up: f1(z.us_pressed), uf: f1(z.us_free), op: f1(z.opp_pressed), of: f1(z.opp_free) });
  }
  function draw() {
    var w = V.innerW(box, 280, 720), P = D.press[mode], xg = mode === 'xg', H = 336, f = { x0: 34, x1: w - 6, y0: 218, y1: 60 };
    V.clear(box);
    var svg = V.svg(box, { w: w, h: H, minFont: true, label: P.map(function (z, i) { return m(i) + '–' + m(i + 1) + ' m: ' + f1(z.net); }).join(', ') });
    var x = V.linear([0, 8], [f.x0, f.x1]), y = V.linear(xg ? [-.15, .4] : [-.5, 3], [f.y0, f.y1]), bw = x(1) - x(0), T = f.y0 + 14, B = T + 76, u = bw / 10;
    // dải nền nối biểu đồ với mặt sân: vùng nên ép
    V.el('rect', { x: x(0), y: f.y1 - 16, width: 2 * bw, height: B - f.y1 + 16, fill: 'var(--viz-hot-soft)' }, svg);
    V.el('rect', { x: x(2), y: f.y1 - 16, width: bw, height: B - f.y1 + 16, fill: 'var(--viz-hot-soft)', opacity: .5 }, svg);
    // mặt sân, khung thành đối thủ ở bên trái
    var s = V.el('g', { 'aria-hidden': 'true' }, svg), cy = (T + B) / 2;
    V.el('rect', { class: 'fdp-line', x: x(0), y: T, width: 8 * bw, height: B - T }, s);
    V.el('rect', { class: 'fdp-line', x: x(0), y: cy - 27, width: 18 * u, height: 54 }, s);
    V.el('rect', { class: 'fdp-line', x: x(0), y: cy - 13, width: 6 * u, height: 26 }, s);
    V.el('line', { class: 'fdp-line', x1: x(6), x2: x(6), y1: T, y2: B }, s);
    V.el('path', { d: 'M' + x(0) + ' ' + (cy - 8) + 'h-8v16h8', fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2.5 }, s);
    var step = w < 480 ? [0, 2, 3, 5, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8];
    step.forEach(function (i) { V.text(svg, x(i), B + 16, m(i) + (i === 8 ? ' m' : ''), { class: 'k-t-muted', 'text-anchor': i === 8 ? 'end' : 'middle' }); });
    V.text(svg, x(0), B + 31, 'Khung thành họ', { class: 'k-t-strong' });
    V.text(svg, x(8), B + 31, 'về phía khung thành ta →', { class: 'k-t-muted', 'text-anchor': 'end' });
    // số
    (xg ? [0, .1, .2, .3] : [0, 1, 2]).forEach(function (v) { V.el('line', { x1: x(0), x2: x(8), y1: y(v), y2: y(v), stroke: v ? 'var(--viz-grid)' : 'var(--ink)', 'stroke-width': v ? 1 : 1.75 }, svg); V.text(svg, x(0) - 7, y(v) + 4, V.fmt(v, xg ? 1 : 0), { class: 'k-t-muted', 'text-anchor': 'end' }); });
    P.forEach(function (z, i) {
      var sure = z.net_lo > 0, act = i < 2 || i === 2 && !xg, c = x(i) + bw / 2, g = FDP.hit(svg, [x(i) + 1, f.y1 - 14, bw - 2, B - f.y1 + 14], m(i) + '–' + m(i + 1) + ' m: ' + f1(z.net), function () { on = i; words(); draw(); });
      V.el('rect', { x: c - bw * .31, y: Math.min(y(z.net), y(0)), width: bw * .62, height: Math.max(1.5, Math.abs(y(z.net) - y(0))), rx: 2, fill: sure && act ? 'var(--viz-hot)' : 'var(--viz-mute)', 'fill-opacity': !sure ? .55 : act && i === 2 ? .45 : 1 }, g);
      V.el('path', { d: 'M' + c + ' ' + y(z.net_lo) + 'V' + y(z.net_hi) + 'm-4 0h8M' + (c - 4) + ' ' + y(z.net_lo) + 'h8', fill: 'none', stroke: 'var(--ink-2)', 'stroke-width': 1.5 }, g);
      if (i === on) V.el('rect', { x: x(i) + 2, y: T + 2, width: bw - 4, height: B - T - 4, rx: 3, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2 }, g);
    });
    var wide = w > 560;
    V.text(svg, x(1), f.y1 - 22, wide ? 'Ép ở đây: lợi rõ' : 'Ép: lợi rõ', { class: 'k-t-strong', 'text-anchor': 'middle' });
    // 18–26 m: cú sút chắc (vạch sai số nằm trên 0), cơ hội thành bàn thì chưa
    if (xg) { if (wide) V.text(svg, x(2.5), f.y1 - 22, 'chưa chắc', { class: 'k-t-muted', 'text-anchor': 'middle' }); }
    else if (wide) V.text(svg, x(2.5), f.y1 - 22, 'chỉ chắc phần cú sút', { class: 'k-t-muted', 'text-anchor': 'middle' });
    else ['chỉ chắc', 'cú sút'].forEach(function (t, i) { V.text(svg, x(2.62), f.y1 - 35 + 13 * i, t, { class: 'k-t-muted', 'text-anchor': 'middle' }); });
    V.text(svg, x(wide ? 5 : 5.4), f.y1 - 22, mode === 'again' ? 'ở tập này lại có lợi' : xg ? 'chưa thấy lợi' : 'chưa kết luận', { class: 'k-t-muted', 'text-anchor': 'middle' });
    if (wide) V.text(svg, x(7.5), f.y1 - 22, 'sát gôn ta', { class: 'k-t-muted', 'text-anchor': 'middle' });
    V.text(svg, 0, 11, (xg ? 'Bàn mong đợi được thêm' : 'Cú sút được thêm') + ' trên 100 lần ép', { class: 'k-t-muted' });
    if (wide) V.text(svg, x(8), 11, '0: ép cũng như không ép', { class: 'k-t-muted', 'text-anchor': 'end' });
  }
  ctx.stage.append(note);
  Kit.$$('[data-m]', fig).forEach(function (b) { b.addEventListener('click', function () { mode = b.getAttribute('data-m'); Kit.$$('[data-m]', fig).forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); }); words(); draw(); }); });
  words(); draw(); V.onResize(box, draw);
  V.hold(note, function (snap) { var a = on, b = mode; MODES.forEach(function (q) { mode = q[0]; for (on = 0; on < 8; on++) { words(); snap(); } }); on = a; mode = b; words(); });
});
