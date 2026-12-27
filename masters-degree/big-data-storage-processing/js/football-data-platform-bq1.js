/* masters-degree/big-data-storage-processing/js/football-data-platform-bq1.js — hình viz-bq1: đối thủ vào vòng cấm từ làn nào, so với mức chung của giải. Phần chung: football-data-platform-core.js (FDP.duo). */
FDP.figure('viz-bq1', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, E = FDP.LANE_Y, mid = function (j) { return (E[j] + E[j + 1]) / 2; };
  FDP.duo(fig, D, ctx, {
    bq: 'BQ1', key: 'lanes', n: 5, names: FDP.LANES, unit: 'lượt', mid: mid, base: [9, 24, 40, 56, 71],
    H: function (w) { return 11 + 58 * w / 80 + 40; },
    draw: function (svg, w, t, s, open) {
      var p = FDP.pitch(svg, { x: 0, y: 11, w: w, from: 62, to: 120 }), k = p.k, y0 = p.Y(63), up = function (v) { return y0 - v * 66 * k; };
      E.slice(1, 5).forEach(function (y) { V.el('line', { x1: p.X(y), x2: p.X(y), y1: p.Y(102), y2: p.Y(62), stroke: 'var(--viz-axis)', 'stroke-dasharray': '3 4', 'stroke-opacity': .7 }, svg); });
      [0, 1, 2, 3, 4].forEach(function (j) {
        var hot = s.level > 0 && j === s.top, x = p.X(mid(j)), lw = (E[j + 1] - E[j]) * k, g = FDP.hit(svg, [p.X(E[j]) + 1, 12, lw - 2, p.h + 38], FDP.LANES[j] + ': ' + FDP.pct(s.rows[j][1]) + ', giải ' + FDP.pct(s.rows[j][2]), function () { open(j); });
        if (hot) V.el('rect', { x: p.X(E[j]) + 1, y: p.Y(120) + 1, width: lw - 2, height: p.h - 2, fill: 'var(--viz-hot-soft)' }, g);
        FDP.riser(g, x, y0, up(t[j]), Math.min(lw - 8, 44), hot);
        V.el('line', { x1: x - lw / 2 + 5, x2: x + lw / 2 - 5, y1: up(t[5 + j]), y2: up(t[5 + j]), stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, g);
        V.text(g, x, 11 + p.h + 18, FDP.pct(t[j]), { class: 'fdp-big' + (hot ? ' is-hot' : ''), 'text-anchor': 'middle' });
        V.text(g, x, 11 + p.h + 34, 'giải ' + FDP.pct(t[5 + j]), { class: 'k-t-muted', 'text-anchor': 'middle' });
      });
      FDP.men(svg, t.slice(10), p.Y(107), p.X);
    }
  });
  V.legend(ctx.stage, [{ label: 'Số lượt qua làn ấy', color: 'viz-2' }, { label: 'Mức chung của giải', kind: 'dash', color: 'ink' }, { label: 'Người của ta (gợi ý)', kind: 'dot', color: 'viz-4' }]);
});
