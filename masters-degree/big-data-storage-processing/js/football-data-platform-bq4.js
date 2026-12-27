/* masters-degree/big-data-storage-processing/js/football-data-platform-bq4.js — hình viz-bq4: phạt góc đưa vào đâu, so với mức chung. Mọi quả lật về phía trái. Phần chung: football-data-platform-core.js (FDP.duo). */
FDP.figure('viz-bq4', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, E = [0, 18, 36, 44, 80], SHORT = ['ngắn', 'cột gần', 'trước gôn', 'cột xa'], at = [9, 27, 40, 55], names = FDP.CORNERS;
  FDP.duo(fig, D, ctx, {
    bq: 'BQ4', key: 'corners', n: 4, names: names, unit: 'quả', mid: function (j) { return at[Math.min(j, 3)]; }, base: [25, 33, 40, 48, 57],
    plan: function (s) { return s.level && !s.top ? [12, 31, 40, 48, 57] : FDP.shift(this.base, at[Math.min(s.top, 3)], s.level); },
    H: function (w) { return 28 + 52 * w / 80 + 40; },
    draw: function (svg, w, t, s, open) {
      var p = FDP.pitch(svg, { x: 0, y: 28, w: w, from: 68, to: 120 }), k = p.k, y0 = p.Y(69), up = function (v) { return y0 - v * 55 * k; };
      [0, 1, 2, 3].forEach(function (j) {
        var hot = s.level > 0 && j === s.top, x = p.X(at[j]), x0 = p.X(E[j]), lw = p.X(E[j + 1]) - x0, g = FDP.hit(svg, [x0 + 1, 29, lw - 2, p.h + 36], names[j] + ': ' + FDP.pct(s.rows[j][1]) + ', giải ' + FDP.pct(s.rows[j][2]), function () { open(j); });
        if (hot) V.el('rect', { x: x0 + 1, y: 29, width: lw - 2, height: p.h - 2, fill: 'var(--viz-hot-soft)' }, g);
        if (j) V.el('line', { x1: x0, x2: x0, y1: 29, y2: 27 + p.h, stroke: 'var(--viz-axis)', 'stroke-dasharray': '3 4', 'stroke-opacity': .7 }, g);
        FDP.riser(g, x, y0, up(t[j]), Math.min(lw - 5, 44), hot);
        V.el('line', { x1: x - Math.min(lw / 2 - 2, 24), x2: x + Math.min(lw / 2 - 2, 24), y1: up(t[5 + j]), y2: up(t[5 + j]), stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, g);
        V.text(g, x, 28 + p.h + 18, FDP.pct(t[j]), { class: 'fdp-big' + (hot ? ' is-hot' : ''), 'text-anchor': 'middle' });
        V.text(g, x, 28 + p.h + 34, (w < 300 ? '' : 'giải ') + FDP.pct(t[5 + j]), { class: 'k-t-muted', 'text-anchor': 'middle' });
        V.text(svg, j === 0 ? p.X(10) : x, 13, SHORT[j], { class: hot ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle' });
      });
      V.el('path', { d: 'M' + p.X(0) + ' ' + (p.Y(120) + 9) + 'A9 9 0 0 0 9 ' + p.Y(120), fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2 }, svg);
      if (s.level) {                                                       // đường bóng từ cột cờ góc tới vùng bị báo
        var ex = p.X(at[s.top]), ey = p.Y(s.top ? 113 : 106);
        V.el('path', { class: 'k-dash-flow', d: 'M4 ' + (p.Y(120) + 3) + 'Q' + (ex * .55) + ' ' + (p.Y(120) + (s.top ? 46 : 8)) + ' ' + ex + ' ' + ey, fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2.5, 'stroke-dasharray': '7 5', 'marker-end': V.arrow(svg, { color: 'c2', size: 5 }) }, svg);
      }
      FDP.men(svg, t.slice(10), function (v) { return p.Y(v < 18 ? 99 : 108); }, p.X);
    }
  });
  V.legend(ctx.stage, [{ label: 'Số quả tới vùng ấy', color: 'viz-2' }, { label: 'Mức chung của giải', kind: 'dash', color: 'ink' }, { label: 'Người của ta (gợi ý)', kind: 'dot', color: 'viz-4' }]);
});
