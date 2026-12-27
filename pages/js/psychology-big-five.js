/* Hình lab-big5 — 10 câu, mỗi nét một câu thuận và một câu ngược (đảo điểm: 6 − x). Số hiện ra: trung bình hai câu trên thang 1–5, không phải thứ hạng so với người khác.
   Câu hỏi và tên nét ở texts: "q-<nét>-1" (thuận), "q-<nét>-2" (ngược), "n-<nét>". */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('lab-big5');
  if (!fig) return;
  var ORDER = ['E1', 'A2', 'C1', 'N2', 'O1', 'E2', 'A1', 'C2', 'N1', 'O2'], TRAITS = ['O', 'C', 'E', 'A', 'N'], ans = {}, T = function (k) { return V.ui.text(fig, k).textContent; };
  var stage = fig.querySelector('[data-stage]'), chart = h('div'), note = h('p', { class: 'k-viz__body k-mb-0', 'aria-live': 'polite' });
  ORDER.forEach(function (id, i) {
    stage.appendChild(h('fieldset', { class: 'k-choices k-choices--row' }, [h('legend', null, (i + 1) + '. ' + T('q-' + id[0] + '-' + id[1]))].concat([1, 2, 3, 4, 5].map(function (v) {
      return h('label', { class: 'k-choice' }, [h('input', { type: 'radio', name: 'psy-' + id, value: v, onchange: function () { ans[id] = v; update(); } }), h('span', null, String(v))]);
    }))));
  });
  V.ui(fig, { head: V.ui.btns([{ label: 'Clear', act: 'reset', ghost: true }]), ui: [note, h('div', { class: 'k-viz__body' }, [chart])] });
  var bars = V.bars(chart, [0, 0, 0, 0, 0], { labels: TRAITS.map(function (t) { return T('n-' + t); }), max: 5, fmt: function (v) { return v ? v.toFixed(1) : '—'; } });
  function update() {
    bars.update(TRAITS.map(function (t) { return ans[t + 1] && ans[t + 2] ? (ans[t + 1] + 6 - ans[t + 2]) / 2 : 0; }));
    var n = Object.keys(ans).length;
    V.clear(note).append(n + ' / 10. ', V.ui.text(fig, n < 10 ? 'wait' : 'done'));
  }
  fig.querySelector('[data-act="reset"]').addEventListener('click', function () { ans = {}; fig.querySelectorAll('input:checked').forEach(function (i) { i.checked = false; }); update(); });
  update();
});
