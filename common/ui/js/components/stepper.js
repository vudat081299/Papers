/* components/stepper.js — đi từng bước.
   <div class="k-stepper" aria-label="Tên"><ol class="k-stepper__steps"><li class="k-stepper__step"><h4>…</h4><p>…</p></li>…</ol></div>
   Kit thêm thanh trên (Step n / N + vạch bấm được) và chân (Previous · Show all · Next). Phím ← → khi focus trong stepper.
   Phát k:step {index, total, el} — viz đồng bộ theo bước: Kit.on('step', d => { if (d.el.id === 'x') … }).
   Xuất: Kit.stepper.go(el, index). */
Kit.define('stepper', function (Kit) {
  'use strict';
  function setup(root) {
    var steps = Kit.$$('.k-stepper__step', root);
    var n = steps.length, i = 0, all = false;
    if (!n) return;
    var count = Kit.h('span', { class: 'k-stepper__count', 'aria-live': 'polite' });
    var dots = Kit.h('div', { class: 'k-stepper__dots' });
    var dotEls = steps.map(function (s, j) {
      var t = (Kit.$('.k-stepper__title, h4, h3, b', s) || {}).textContent || ('Step ' + (j + 1));
      var d = Kit.h('button', { class: 'k-stepper__dot', type: 'button', 'aria-label': 'Step ' + (j + 1) + ': ' + t, title: t });
      d.addEventListener('click', function () { go(j); });
      dots.appendChild(d);
      return d;
    });
    var prev = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button' }, '← Previous');
    var toggle = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-pressed': 'false' }, 'Show all');
    var next = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button' }, 'Next →');
    root.insertBefore(Kit.h('div', { class: 'k-stepper__bar' }, [count, dots]), root.firstChild);
    root.appendChild(Kit.h('div', { class: 'k-stepper__nav' }, [prev, toggle, next]));
    root.setAttribute('role', 'group');
    function go(j, quiet) {
      i = Kit.clamp(j, 0, n - 1);
      steps.forEach(function (s, k) {
        s.hidden = !all && k !== i;
        s.classList.toggle('is-enter', !all && k === i && !quiet);
      });
      dotEls.forEach(function (d, k) {
        d.classList.toggle('is-on', k === i);
        d.classList.toggle('is-done', k < i);
        d.setAttribute('aria-current', k === i ? 'step' : 'false');
      });
      count.textContent = all ? 'All ' + n + ' steps' : 'Step ' + (i + 1) + ' / ' + n;
      prev.disabled = all || i === 0;
      next.disabled = all || i === n - 1;
      if (!quiet) Kit.emit('step', { index: i, total: n, el: root });
    }
    root._kGo = go;
    prev.addEventListener('click', function () { go(i - 1); });
    next.addEventListener('click', function () { go(i + 1); });
    toggle.addEventListener('click', function () {
      all = !all;
      root.classList.toggle('is-all', all);
      toggle.setAttribute('aria-pressed', String(all));
      toggle.textContent = all ? 'One at a time' : 'Show all';
      go(i, true);
    });
    root.addEventListener('keydown', function (e) {
      if (e.target.matches('input, textarea, select')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
    });
    go(0, true);
    Kit.emit('step', { index: 0, total: n, el: root, initial: true });
  }
  return {
    go: function (el, j) { if (el && el._kGo) el._kGo(j); },
    init: function () { Kit.$$('.k-stepper').forEach(setup); }
  };
});
