/* pages/js/phone-elo-ranking-matches.js — hình viz-matches: máy M có một số đo, gặp 11 đối thủ; đổi số đo ấy thì nhiều trận đổi kết quả cùng lúc.
   OPP: tốc độ tự đặt của 11 đối thủ. START: số đo đầu của M. Measure again: đo lại M với nhiễu log chuẩn, SD 10%. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-matches');
  if (!fig) return;
  var OPP = [19, 20.3, 21.5, 22.7, 23.8, 24.6, 25.6, 26.7, 27.9, 29.2, 30.6], START = 25, LO = 18, HI = 32, m = START, ready = false, r = V.rng(11), run = 0;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Measure again', act: 'again' }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Số đo của máy M', output: '25.0', min: LO, max: HI, step: 0.1, value: START, attrs: { 'data-m': '' } })]),
      V.ui.readouts([['won', 'M thắng'], ['flip', 'Trận đổi kết quả'], ['new', 'Số đo đã đổi']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div'));
  V.legend(stage, [{ label: 'M wins', kind: 'line', color: 'viz-3' }, { label: 'M loses', kind: 'dash', color: 'viz-axis' }, { label: 'Result changed', kind: 'line', color: 'c2' }]);
  var note = stage.appendChild(Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 22px' }));
  function draw() {
    var w = V.innerW(stage, 260, 640), top = 40, low = 158, H = 214, x = V.linear([LO, HI], [16, w - 16]), won = 0, flip = 0;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: H, minFont: true, label: V.ui.text(fig, 'label').textContent });
    var list = OPP.map(function (s, i) { var a = m > s; won += a; var f = a !== (START > s); flip += f; return { s: s, win: a, flip: f, name: 'ABCDEFGHIJK'[i] }; });
    list.slice().sort(function (a, b) { return a.flip - b.flip; }).forEach(function (o) {
      var a = { x1: x(m), y1: top + 9, x2: x(o.s), y2: low - 9, stroke: V.css(o.flip ? 'c2' : o.win ? 'viz-3' : 'viz-axis'), 'stroke-width': o.flip ? 2.5 : 1.5 };
      if (!o.win) a['stroke-dasharray'] = '4 4';
      V.el('line', a, svg);
    });
    V.el('line', { x1: 8, x2: w - 8, y1: low, y2: low, class: 'k-axis', stroke: 'var(--viz-axis)' }, svg);
    list.forEach(function (o) {
      V.marker(svg, o.win ? 'dot' : 'ring', x(o.s), low, { r: 5.5, color: o.flip ? 'c2' : o.win ? 'viz-3' : 'ink-3' });
      V.text(svg, x(o.s), low + 21, o.name, { class: o.flip ? 'k-t-strong' : 'k-t-muted', 'text-anchor': 'middle' });
    });
    V.halo(svg, x(m), top, { r: 7, color: 'c1' });
    V.marker(svg, 'diamond', x(m), top, { r: 7.5, color: 'c1' });
    V.text(svg, Math.max(44, Math.min(w - 44, x(m))), 18, 'M · ' + m.toFixed(1), { class: 'k-t-strong', 'text-anchor': 'middle' });
    V.text(svg, 8, H - 8, 'slower', { class: 'k-t-muted' });
    V.text(svg, w / 2, H - 8, 'tokens per second', { class: 'k-t-muted', 'text-anchor': 'middle' });
    V.text(svg, w - 8, H - 8, 'faster', { class: 'k-t-muted', 'text-anchor': 'end' });
    fig.querySelector('[data-k=won]').textContent = won + ' / 11';
    fig.querySelector('[data-k=flip]').textContent = flip + ' / 11';
    fig.querySelector('[data-k=new]').textContent = Math.abs(m - START) < 0.05 ? '0' : '1';
    note.replaceChildren(V.ui.text(fig, Math.abs(m - START) < 0.05 ? 'zero' : flip === 0 ? 'none' : flip === 1 ? 'one' : 'many'));
  }
  var s = V.bind(fig.querySelector('[data-m]'), function (v) { m = v; if (ready) draw(); }, { fmt: function (v) { return v.toFixed(1); } });
  function to(v) {
    var id = ++run;
    if (V.reduced) { s.set(v); return; }
    V.tween(m, v, 360, function (q) { if (id === run) s.set(Math.round(q * 10) / 10); });
  }
  fig.querySelector('[data-m]').addEventListener('pointerdown', function () { run++; });
  fig.querySelector('[data-act=again]').addEventListener('click', function () { to(Math.round(Math.max(LO, Math.min(HI, START * Math.exp(0.1 * V.randn(r)))) * 10) / 10); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { to(START); });
  ready = true;
  V.onResize(stage, draw);
  draw();
  V.hold(note, ['zero', 'none', 'one', 'many'].map(function (q) { return V.ui.text(fig, q).textContent; }));
});
