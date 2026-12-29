/* pages/js/tennis-tracking-account.js — viz-account: iPhone gửi, máy chủ giữ mỗi dòng cho một tài khoản, web chỉ thấy dòng của người đang đăng nhập. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-account');
  if (!fig) return;
  var ROWS = [['A', 1], ['A', 2], ['A', 3], ['B', 1], ['B', 2]], who = 'A';
  V.ui(fig, { head: V.ui.btns([['A', 'Sign in as A'], ['B', 'Sign in as B'], ['', 'Signed out']].map(function (b) { return { label: b[1], pressed: b[0] === who, attrs: { 'data-who': b[0] } }; })) });
  var stage = fig.querySelector('[data-stage]'), box = Kit.h('div'), note = Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  stage.append(box, note);
  function draw() {
    V.clear(box);
    var w = V.innerW(stage), gap = Math.max(26, w * 0.09), col = (w - 2 * gap - 2) / 3, X = [1, 1 + col + gap, 1 + 2 * (col + gap)], TOP = 96, ROW = 34;
    var svg = V.svg(box, { w: w, h: 318, label: V.ui.text(fig, 'label').textContent, minFont: true });
    function head(i, s, y) { V.text(svg, X[i] + 10, y, s, { class: 'k-t-strong' }); }
    function row(i, y, s, on) {
      V.el('rect', { x: X[i] + 8, y: y, width: col - 16, height: 26, rx: 6, fill: on ? 'var(--viz-hot-soft)' : 'var(--viz-1)', stroke: on ? 'var(--c2)' : 'var(--viz-axis)', 'stroke-width': on ? 1.75 : 1 }, svg);
      V.text(svg, X[i] + col / 2, y + 17, s, { 'text-anchor': 'middle' });
    }
    function rowY(n) { return TOP + 34 + n * ROW; }
    function title(r) { return (w < 480 ? '' : 'Session ') + r[0] + r[1]; }
    V.card(svg, X[0], 6, col, 40, { r: 10 }); V.text(svg, X[0] + col / 2, 24, 'Watch', { class: 'k-t-strong', 'text-anchor': 'middle' }); V.text(svg, X[0] + col / 2, 39, 'no sign-in', { class: 'k-t-muted', 'text-anchor': 'middle' });
    V.bez(svg, X[0] + col / 2, 48, X[0] + col / 2, 72, { vertical: true, color: 'viz-axis', head: true });
    V.card(svg, X[0], 74, col, 128, { r: 14 }); head(0, 'iPhone A', TOP); V.card(svg, X[0], 214, col, 96, { r: 14 }); head(0, 'iPhone B', 236);
    V.card(svg, X[1], 74, col, 236, { r: 14 }); head(1, 'Server', TOP);
    V.card(svg, X[2], 74, col, 236, { r: 14 }); head(2, 'Web', TOP);
    var phoneY = [106, 137, 168, 244, 275], shown = 0;
    ROWS.forEach(function (r, n) {
      var mine = r[0] === who, y = rowY(n);
      V.bez(svg, X[0] + col - 6, phoneY[n] + 13, X[1] + 6, y + 13, { color: 'viz-3', head: true });
      row(0, phoneY[n], title(r)); row(1, y, title(r), mine);
      if (!mine) return;
      var to = rowY(shown++);
      V.bez(svg, X[1] + col - 6, y + 13, X[2] + 6, to + 13, { color: 'c2', head: true });
      row(2, to, title(r), true);
    });
    if (!shown) V.text(svg, X[2] + col / 2, 180, 'Nothing', { class: 'k-t-muted', 'text-anchor': 'middle' });
    note.replaceChildren(V.ui.text(fig, who || 'out'));
  }
  Kit.$$('[data-who]', fig).forEach(function (b, i, all) { b.addEventListener('click', function () { who = b.getAttribute('data-who'); all.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); }); draw(); }); });
  V.hold(note, ['A', 'B', 'out'].map(function (key) { return V.ui.text(fig, key).textContent; }));
  V.onResize(stage, draw);
});
