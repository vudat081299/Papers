/* ch04-tense-grid.js — lưới 4 cách nhìn × 3 thời gian (chương 04, mục #verbs). Lời từng ô: texts "<khoá>-e" (ví dụ), "<khoá>-n" (khi nào dùng). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-tense-grid');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h, TIMES = ['Past', 'Present', 'Future'];
  var ROWS = [
    ['simple', 'Simple', ['V2', 'V / V-s', 'will + V']],
    ['cont', 'Continuous', ['was/were + V‑ing', 'am/is/are + V‑ing', 'will be + V‑ing']],
    ['perf', 'Perfect', ['had + V3', 'have/has + V3', 'will have + V3']],
    ['pc', 'Perfect continuous', ['had been + V‑ing', 'have/has been + V‑ing', 'will have been + V‑ing']]
  ];
  var USED = ['simple-past', 'simple-present', 'simple-future', 'perf-present'], START = 'perf-present';
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Used in papers', act: 'used', pressed: true }]),
    ui: [['div.k-viz__body', { 'data-out': '', 'aria-live': 'polite' },
      ['p.k-label', { 'data-name': '' }], ['p.k-mb-0', { 'data-ex': '' }], ['p.k-muted.k-mb-0', { 'data-note': '' }]]]
  });
  var q = function (s) { return fig.querySelector(s); }, stage = q('[data-stage]'), used = q('[data-act=used]'), cells = {}, cur = START;
  function head(t) { return h('span', { class: 'k-muted', style: 'align-self: center; font-size: var(--fs-xs); font-weight: 600' }, t); }
  var grid = h('div', { role: 'group', 'aria-label': 'Tense grid', lang: 'en', style: 'display: grid; grid-template-columns: minmax(0, .9fr) repeat(3, minmax(0, 1fr)); gap: var(--s2)' }, [h('span')].concat(TIMES.map(head)));
  ROWS.forEach(function (r) {
    grid.appendChild(head(r[1]));
    TIMES.forEach(function (t, i) {
      var key = r[0] + '-' + t.toLowerCase();
      var b = h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false', 'aria-label': t + ' ' + r[1].toLowerCase() + ': ' + r[2][i],
        style: 'min-width: 0; padding: var(--s1); white-space: normal; line-height: 1.25; text-align: center' }, r[2][i]);
      b.addEventListener('click', function () { cur = key; paint(); });
      cells[key] = { el: b, name: t + ' ' + r[1].toLowerCase() };
      grid.appendChild(b);
    });
  });
  stage.appendChild(grid);
  function show(key) {
    q('[data-name]').textContent = cells[key].name;
    q('[data-ex]').replaceChildren(V.ui.text(fig, key + '-e'));
    q('[data-note]').replaceChildren(V.ui.text(fig, key + '-n'));
  }
  function paint() {
    var on = used.getAttribute('aria-pressed') === 'true';
    Object.keys(cells).forEach(function (k) {
      cells[k].el.setAttribute('aria-pressed', String(k === cur));
      cells[k].el.classList.toggle('is-dim', on && k !== cur && USED.indexOf(k) < 0);
    });
    show(cur);
  }
  used.addEventListener('click', function () { used.setAttribute('aria-pressed', String(used.getAttribute('aria-pressed') !== 'true')); paint(); });
  paint();
  V.hold(q('[data-out]'), function (snap) { Object.keys(cells).forEach(function (k) { show(k); snap(); }); show(cur); });
});
