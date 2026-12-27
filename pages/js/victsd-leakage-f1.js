/* pages/js/victsd-leakage-f1.js — hình viz-f1: 100 bình luận, 11 toxic (tỉ lệ thật của ViCTSD); kéo số câu bắt được và số câu báo nhầm, tính accuracy, F1 lớp toxic, macro F1. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-f1');
  if (!fig) return;
  var POS = 11, NEG = 89, st = { tp: 5, fp: 6 };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Flag nothing', act: 'none' }, { label: 'Flag everything', act: 'all' }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([V.ui.range({ label: 'Toxic bắt được', output: '5', min: 0, max: POS, step: 1, value: 5, attrs: { 'data-tp': '' } }),
      V.ui.range({ label: 'Báo nhầm', output: '6', min: 0, max: NEG, step: 1, value: 6, attrs: { 'data-fp': '' } })]),
      V.ui.readouts([['acc', 'Accuracy'], ['f1', 'F1 toxic'], ['macro', 'Macro F1']])]
  });
  var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(Kit.h('div'));
  V.legend(stage, [{ label: 'Flagged as toxic', kind: 'dot', color: 'c2' }, { label: 'Not flagged', kind: 'dot', color: 'viz-3' }, { label: 'Truly toxic', kind: 'diamond', color: 'ink-3' }]);
  var note = stage.appendChild(Kit.h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm); line-height: 22px' }));
  function put(k, v) { fig.querySelector('[data-k=' + k + ']').textContent = v; }
  function draw() {
    var w = V.innerW(stage, 260, 620), cols = w >= 480 ? 20 : 12, step = Math.min(29, w / cols), rows = Math.ceil(100 / cols), pad = (w - cols * step) / 2;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: rows * step + 4, label: V.ui.text(fig, 'label').textContent });
    for (var i = 0; i < 100; i++) {
      var toxic = i < POS, flag = toxic ? i < st.tp : i - POS < st.fp;
      V.marker(svg, toxic ? 'diamond' : 'dot', pad + (i % cols + 0.5) * step, 2 + (Math.floor(i / cols) + 0.5) * step, { r: Math.min(8, step * 0.31), color: flag ? 'c2' : 'viz-3' });
    }
    var fn = POS - st.tp, tn = NEG - st.fp, f1 = 2 * st.tp / (2 * st.tp + st.fp + fn), f0 = 2 * tn / (2 * tn + st.fp + fn), acc = (st.tp + tn) / 100;
    put('acc', (acc * 100).toFixed(0) + '%'); put('f1', f1.toFixed(3)); put('macro', ((f1 + f0) / 2).toFixed(3));
    note.replaceChildren(V.ui.text(fig, st.tp + st.fp === 0 ? 'none' : st.tp + st.fp === 100 ? 'all' : acc < 0.89 ? 'below' : acc > 0.89 ? 'above' : 'same'));
  }
  var ready = false;
  function live(key) { return function (v) { st[key] = v; if (ready) draw(); }; }
  var tp = V.bind(fig.querySelector('[data-tp]'), live('tp'), { fmt: function (v) { return v + ' / ' + POS; } });
  var fp = V.bind(fig.querySelector('[data-fp]'), live('fp'), { fmt: function (v) { return v + ' / ' + NEG; } });
  function set(act, a, b) { fig.querySelector('[data-act=' + act + ']').addEventListener('click', function () { tp.set(a); fp.set(b); }); }
  set('none', 0, 0); set('all', POS, NEG); set('reset', 5, 6);
  ready = true;
  V.onResize(stage, draw);
  draw();
  V.hold(note, ['none', 'all', 'below', 'above', 'same'].map(function (q) { return V.ui.text(fig, q).textContent; }));
});
