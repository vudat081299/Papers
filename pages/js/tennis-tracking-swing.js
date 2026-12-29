/* pages/js/tennis-tracking-swing.js — viz-swing: đường cẳng tay trung bình của một người, chiếu lên ba mặt.
   PATHS: hướng khuỷu → bàn tay (sang phải, theo hướng tay đi, lên trời), dài 1, từ -0.6 tới +0.4 giây quanh đỉnh vung, mỗi 0.02 giây.
   Trung bình các cú trong pages/data/tennis-dashboard-real.json (Silent Impact, Park và cs., UIST 2024, CC BY 4.0). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-swing'), FROM = -0.6, STEP = 0.02;
  var PATHS = {
    forehand: { n: 283, p: [[0.84,-0.35,0.42],[0.77,-0.42,0.48],[0.69,-0.49,0.53],[0.61,-0.55,0.57],[0.51,-0.61,0.6],[0.41,-0.67,0.62],[0.3,-0.72,0.63],[0.19,-0.76,0.62],[0.07,-0.8,0.6],[-0.04,-0.83,0.56],[-0.13,-0.85,0.5],[-0.22,-0.87,0.44],[-0.3,-0.88,0.37],[-0.36,-0.89,0.29],[-0.4,-0.89,0.2],[-0.43,-0.9,0.11],[-0.44,-0.9,0.03],[-0.43,-0.9,-0.05],[-0.41,-0.91,-0.12],[-0.36,-0.92,-0.18],[-0.3,-0.93,-0.21],[-0.22,-0.95,-0.23],[-0.12,-0.97,-0.22],[0,-0.98,-0.19],[0.14,-0.98,-0.13],[0.31,-0.95,-0.04],[0.5,-0.86,0.1],[0.68,-0.68,0.27],[0.78,-0.44,0.44],[0.8,-0.16,0.58],[0.73,0.12,0.68],[0.57,0.34,0.75],[0.35,0.49,0.8],[0.11,0.59,0.8],[-0.13,0.65,0.75],[-0.36,0.68,0.64],[-0.55,0.67,0.5],[-0.69,0.62,0.36],[-0.79,0.56,0.23],[-0.86,0.49,0.13],[-0.9,0.42,0.05],[-0.93,0.36,-0.01],[-0.95,0.3,-0.06],[-0.96,0.26,-0.1],[-0.96,0.23,-0.13],[-0.96,0.22,-0.16],[-0.96,0.22,-0.19],[-0.95,0.23,-0.21],[-0.94,0.26,-0.22],[-0.93,0.3,-0.22],[-0.91,0.35,-0.23]] },
    backhand: { n: 46, p: [[-0.76,0.27,-0.6],[-0.77,0.22,-0.6],[-0.78,0.16,-0.61],[-0.78,0.11,-0.61],[-0.78,0.05,-0.62],[-0.78,-0.01,-0.63],[-0.77,-0.08,-0.63],[-0.76,-0.16,-0.63],[-0.74,-0.24,-0.63],[-0.71,-0.31,-0.63],[-0.68,-0.38,-0.63],[-0.64,-0.44,-0.63],[-0.6,-0.51,-0.62],[-0.56,-0.57,-0.6],[-0.52,-0.62,-0.59],[-0.48,-0.67,-0.57],[-0.44,-0.71,-0.55],[-0.41,-0.74,-0.54],[-0.38,-0.76,-0.52],[-0.37,-0.78,-0.51],[-0.37,-0.79,-0.49],[-0.39,-0.78,-0.49],[-0.43,-0.76,-0.48],[-0.5,-0.72,-0.48],[-0.58,-0.66,-0.49],[-0.67,-0.55,-0.49],[-0.78,-0.4,-0.49],[-0.86,-0.21,-0.47],[-0.9,0.02,-0.44],[-0.88,0.28,-0.39],[-0.82,0.49,-0.3],[-0.73,0.65,-0.2],[-0.66,0.75,-0.09],[-0.56,0.83,0.03],[-0.47,0.87,0.14],[-0.41,0.88,0.24],[-0.35,0.88,0.33],[-0.31,0.85,0.42],[-0.28,0.83,0.49],[-0.25,0.79,0.56],[-0.25,0.75,0.61],[-0.26,0.71,0.65],[-0.28,0.67,0.68],[-0.31,0.64,0.7],[-0.33,0.61,0.72],[-0.36,0.6,0.72],[-0.38,0.6,0.71],[-0.41,0.6,0.69],[-0.42,0.61,0.67],[-0.43,0.63,0.64],[-0.43,0.66,0.61]] },
    overhead: { n: 226, p: [[0.95,-0.27,0.13],[0.95,-0.26,0.18],[0.94,-0.26,0.22],[0.93,-0.25,0.25],[0.93,-0.24,0.29],[0.92,-0.24,0.31],[0.91,-0.24,0.34],[0.9,-0.24,0.36],[0.89,-0.25,0.39],[0.87,-0.26,0.41],[0.85,-0.29,0.44],[0.82,-0.32,0.48],[0.77,-0.37,0.51],[0.71,-0.43,0.56],[0.62,-0.49,0.61],[0.5,-0.56,0.66],[0.34,-0.64,0.69],[0.15,-0.7,0.7],[-0.05,-0.75,0.66],[-0.26,-0.78,0.57],[-0.44,-0.79,0.42],[-0.57,-0.79,0.24],[-0.63,-0.77,0.03],[-0.61,-0.77,-0.18],[-0.48,-0.82,-0.32],[-0.26,-0.91,-0.33],[-0.03,-0.99,-0.13],[0.1,-0.96,0.26],[0.07,-0.72,0.69],[-0.05,-0.34,0.94],[-0.18,0.07,0.98],[-0.2,0.35,0.92],[-0.25,0.51,0.82],[-0.33,0.64,0.7],[-0.4,0.75,0.52],[-0.45,0.84,0.31],[-0.48,0.88,0.08],[-0.48,0.86,-0.15],[-0.48,0.81,-0.35],[-0.47,0.72,-0.52],[-0.45,0.6,-0.65],[-0.44,0.48,-0.76],[-0.43,0.36,-0.83],[-0.42,0.24,-0.88],[-0.41,0.13,-0.9],[-0.41,0.03,-0.91],[-0.41,-0.06,-0.91],[-0.41,-0.13,-0.9],[-0.42,-0.2,-0.88],[-0.43,-0.26,-0.86],[-0.44,-0.32,-0.84]] }
  };
  if (!fig) return;
  /* Mỗi mặt: [tên, trục ngang, trục đứng, chữ cuối trục ngang, chữ cuối trục đứng] */
  var PLANES = [['Behind', 0, 2, 'right', 'up'], ['Side', 1, 2, 'ahead', 'up'], ['Above', 0, 1, 'right', 'ahead']];
  var kind = 'forehand', t = 0;
  V.ui(fig, {
    head: V.ui.btns([['forehand', 'Forehand'], ['backhand', 'Backhand'], ['overhead', 'Serve, smash']].map(function (b) { return { label: b[1], pressed: b[0] === kind, attrs: { 'data-kind': b[0] } }; })),
    ui: V.ui.controls([V.ui.range({ label: 'Seconds from peak', output: '0.00', min: FROM, max: 0.4, step: STEP, value: 0, attrs: { 'data-t': '' } })])
  });
  var stage = fig.querySelector('[data-stage]'), note = Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  var boxes = PLANES.map(function () { return Kit.h('div'); });
  stage.append(Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 200px' }, PLANES.map(function (p, i) { return Kit.h('div', { class: 'k-viz__panel' }, [Kit.h('p', { class: 'k-label' }, p[0]), boxes[i]]); })), note);
  function draw() {
    var P = PATHS[kind].p, now = Math.round((t - FROM) / STEP);
    PLANES.forEach(function (pl, n) {
      var box = boxes[n], w = Math.max(180, Math.round(box.clientWidth)), H = Math.min(w, 260), R = Math.min(H / 2 - 26, w / 2 - 8), cx = w / 2, cy = H / 2 + 4;
      V.clear(box);
      var svg = V.svg(box, { w: w, h: H, label: V.ui.text(fig, 'label').textContent + ' ' + pl[0], minFont: true });
      function X(q) { return cx + q[pl[1]] * R; }
      function Y(q) { return cy - q[pl[2]] * R; }
      function line(a, b, at) {
        at.d = 'M' + P.slice(a, b + 1).map(function (q) { return X(q).toFixed(1) + ' ' + Y(q).toFixed(1); }).join('L');
        at.fill = 'none'; at['stroke-linecap'] = at['stroke-linejoin'] = 'round';
        V.el('path', at, svg);
      }
      V.el('circle', { cx: cx, cy: cy, r: R, fill: 'var(--surface)', stroke: 'var(--viz-axis)' }, svg);
      V.el('path', { d: 'M' + (cx - R) + ' ' + cy + 'H' + (cx + R) + 'M' + cx + ' ' + (cy + R) + 'V' + (cy - R), stroke: 'var(--viz-axis)', fill: 'none' }, svg);
      V.text(svg, cx, cy - R - 7, pl[4], { class: 'k-t-muted', 'text-anchor': 'middle' });
      V.text(svg, cx + R - 5, cy + 15, pl[3], { class: 'k-t-muted', 'text-anchor': 'end', style: 'paint-order: stroke; stroke: var(--surface); stroke-width: 4px' });
      if (now < P.length - 1) line(now, P.length - 1, { stroke: 'var(--viz-3)', 'stroke-width': 2, 'stroke-dasharray': '3 4' });
      if (now) line(0, now, { stroke: 'var(--c2)', 'stroke-width': 3 });
      V.el('line', { x1: cx, y1: cy, x2: X(P[now]), y2: Y(P[now]), stroke: 'var(--ink)', 'stroke-width': 6, 'stroke-linecap': 'round' }, svg);
      V.el('circle', { cx: cx, cy: cy, r: 4.5, fill: 'var(--surface)', stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
      V.el('circle', { cx: X(P[now]), cy: Y(P[now]), r: 6, fill: 'var(--c2)', stroke: 'var(--surface)', 'stroke-width': 2 }, svg);
    });
    note.replaceChildren(V.ui.text(fig, kind));
  }
  Kit.$$('[data-kind]', fig).forEach(function (b, i, all) { b.addEventListener('click', function () { kind = b.getAttribute('data-kind'); all.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); draw(); }); });
  V.bind(fig.querySelector('[data-t]'), function (v) { t = v; draw(); }, { fmt: function (v) { return (v > 0 ? '+' : '') + V.minus(v.toFixed(2)); } });
  V.onResize(boxes[0], draw);
  V.hold(note, Object.keys(PATHS).map(function (q) { return V.ui.text(fig, q).textContent; }));
});
