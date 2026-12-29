/* pages/js/tennis-tracking-whole.js — viz-whole: Watch, iPhone, máy chủ, web và hai đường dữ liệu. Hình tĩnh.
   Nét liền: trọn gói, là bản chuẩn. Nét đứt: trực tiếp, chỉ để xem (tennis-tracking/docs/SPEC.md, mục 3, 7, 8). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-whole');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div');
  stage.append(box, Kit.h('ul', { class: 'k-legend', style: 'margin-top: var(--s2)' }, [['c1', 'Full package'], ['c2', 'Live, to watch only']].map(function (l, i) {
    return Kit.h('li', null, [Kit.h('span', { 'aria-hidden': 'true', style: 'display: inline-block; width: 26px; border-top: 2.5px ' + (i ? 'dashed' : 'solid') + ' var(--' + l[0] + ')' }), l[1]]);
  })));
  var NODES = [
    ['Watch', ['Motion, 100 a second', 'Heart rate']],
    ['iPhone', ['Video and sound', 'All the analysis', 'Raw data stays here']],
    ['Server', ['Numbers only', 'Needs an account']],
    ['Web', ['Charts and questions']]
  ];
  var LINKS = [['One file a minute', '5 packets a second'], ['Finished sessions', 'Last 12 strokes'], ['Asks every 20 s', 'Asks every 0.5 s']];

  function draw() {
    V.clear(box);
    var w = V.innerW(stage), wide = w >= 640, LH = 18, CW = wide ? 142 : w - 2;
    var svg = V.svg(box, { w: w, h: wide ? 262 : 560, label: V.ui.text(fig, 'label').textContent, minFont: true });
    function text(x, y, s, cls, anchor) { V.text(svg, x, y, s, { class: cls, 'text-anchor': anchor || 'middle' }); }
    function arrow(x1, y1, x2, y2, live) {
      var c = 'var(--' + (live ? 'c2' : 'c1') + ')', across = y1 === y2;
      V.el('line', { x1: x1, y1: y1, x2: across ? x2 - 7 : x2, y2: across ? y2 : y2 - 7, stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': live ? '6 5' : null }, svg);
      head(x2, y2, across ? 'e' : 's', c);
    }
    function head(x, y, to, c) { V.el('path', { d: 'M' + x + ',' + y + (to === 'e' ? 'l-9,-5v10Z' : to === 'n' ? 'l-5,9h10Z' : 'l-5,-9h10Z'), fill: c }, svg); }
    var at = [], y = 1, gap = (w - 2 - 4 * CW) / 3;
    NODES.forEach(function (n, i) {
      var h = wide ? 104 : 42 + n[1].length * LH, x = wide ? 1 + i * (CW + gap) : 1, top = wide ? 62 : y;
      V.card(svg, x, top, CW, h, { r: 12 });
      text(x + 14, top + 24, n[0], 'k-t-strong', 'start');
      n[1].forEach(function (s, k) { text(x + 14, top + 45 + k * LH, s, 'k-t-muted', 'start'); });
      at.push({ x: x, y: top, h: h });
      y += h + 68;
    });
    LINKS.forEach(function (l, i) {
      var a = at[i], b = at[i + 1];
      if (!wide) {
        var x1 = w * 0.25, x2 = w * 0.75, y0 = a.y + a.h;
        [[x1, l[0], false], [x2, l[1], true]].forEach(function (t) {      // nét ngắt ở chỗ đặt chữ
          V.el('line', { x1: t[0], y1: y0 + 5, x2: t[0], y2: y0 + 20, stroke: 'var(--' + (t[2] ? 'c2' : 'c1') + ')', 'stroke-width': 2.5, 'stroke-dasharray': t[2] ? '6 5' : null }, svg);
          text(t[0], y0 + 36, t[1], '');
          arrow(t[0], y0 + 43, t[0], b.y - 3, t[2]);
        });
        return;
      }
      var from = a.x + CW + 4, to = b.x - 4;
      arrow(from, 96, to, 96); arrow(from, 132, to, 132, true);
      // chữ nằm trên và dưới hàng thẻ, vì khe giữa hai thẻ hẹp hơn chữ
      text((from + to) / 2, 26, l[0], ''); V.el('line', { x1: (from + to) / 2, x2: (from + to) / 2, y1: 34, y2: 90, stroke: 'var(--viz-axis)', 'stroke-width': 1 }, svg);
      text((from + to) / 2, 194, l[1], ''); V.el('line', { x1: (from + to) / 2, x2: (from + to) / 2, y1: 138, y2: 180, stroke: 'var(--viz-axis)', 'stroke-width': 1 }, svg);
    });
    if (wide) {
      var p = at[1].x + CW / 2, q = at[3].x + CW / 2;
      V.el('path', { d: 'M' + p + ',170V236H' + q + 'V178', fill: 'none', stroke: 'var(--c1)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, svg);
      head(q, 170, 'n', 'var(--c1)');
      text((p + q) / 2, 255, 'Or export a file from the iPhone, no account', '');
    } else text(w / 2, y - 68 + 22, 'Or export a file from the iPhone, no account', '');
  }
  V.onResize(stage, draw);
});
