/* Level check (chương 01): tick việc làm được → mức CEFR, số giờ tới mức kế.
   Đạt một mức khi tick ≥ 2/3 việc và mọi mức dưới cũng đạt. Giờ: trung điểm khoảng giờ có hướng dẫn (Cambridge). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-level-check');
  if (!fig) return;
  var LEVELS = [['A1', 95], ['A2', 190], ['B1', 375], ['B2', 550], ['C1', 750], ['C2', 1100]], TASKS = 3, NEED = 2;
  var note = Kit.h('p', { 'aria-live': 'polite' });
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.readouts([['level', 'Your level'], ['next', 'Next level'], ['hours', 'Hours to go'], ['months', 'At 1 hour a day']]), ['div.k-viz__body', note]]
  });
  var grid = Kit.h('div', { class: 'k-grid-2', style: 'align-items: start' }, LEVELS.map(function (lv) {
    var set = Kit.h('fieldset', { class: 'k-choices' }, [Kit.h('legend', null, lv[0])]);
    for (var i = 1; i <= TASKS; i++) {
      set.appendChild(Kit.h('label', { class: 'k-choice' }, [Kit.h('input', { type: 'checkbox', 'data-level': lv[0] }), Kit.h('span', null, [V.ui.text(fig, lv[0].toLowerCase() + '-' + i)])]));
    }
    return set;
  }));
  fig.querySelector('[data-stage]').appendChild(grid);
  function put(k, s) { fig.querySelector('[data-k=' + k + ']').textContent = s; }
  function say(key) { note.replaceChildren(V.ui.text(fig, 'next-' + key)); }
  function draw() {
    var at = 0;      // số mức đã đạt liên tiếp từ dưới lên
    while (at < LEVELS.length && fig.querySelectorAll('input[data-level=' + LEVELS[at][0] + ']:checked').length >= NEED) at++;
    var next = LEVELS[at], hours = next ? next[1] - (at ? LEVELS[at - 1][1] : 0) : 0;
    put('level', at ? LEVELS[at - 1][0] : 'Below A1');
    put('next', next ? next[0] : '—');
    put('hours', next ? '≈ ' + hours : '—');
    put('months', next ? '≈ ' + Math.round(hours / 30) + ' months' : '—');
    say(at ? LEVELS[at - 1][0] : 'none');
  }
  V.hold(note, function (snap) {
    ['none'].concat(LEVELS.map(function (l) { return l[0]; })).forEach(function (k) { say(k); snap(); });
    draw();
  });
  V.hold(fig.querySelector('.k-readouts'), { level: 'Below A1', next: 'A1', hours: '≈ 350', months: '≈ 12 months' });
  fig.addEventListener('change', draw);
  fig.querySelector('[data-act=reset]').addEventListener('click', function () {
    fig.querySelectorAll('input[data-level]').forEach(function (b) { b.checked = false; });
    draw();
  });
  draw();
});
