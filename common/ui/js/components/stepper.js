/* components/stepper.js — đi từng bước.
   <div class="k-stepper" aria-label="Tên"><ol class="k-stepper__steps"><li class="k-stepper__step"><h4>…</h4><p>…</p></li>…</ol></div>
   Kit thêm thanh trên (Step n / N + vạch bấm được) và chân (Previous · Show all · Next). Phím ← → khi focus trong stepper (trừ lúc Show all).
   Trong .k-viz: không có Show all (hình vẽ theo một bước). Khối bước cao bằng bước cao nhất, nên nút và hình bên dưới không nhảy;
   ngoài .k-viz thì chỉ khi các bước cao gần bằng nhau (lệch ≤ 96px), để bước ngắn không có khoảng trống lớn.
   Show all là nút bật / tắt: nhãn cố định, trạng thái ở aria-pressed. Nút đang focus bị khoá (Next ở bước cuối…) thì focus sang nút kia.
   Phát k:step {index, total, el} — viz đồng bộ theo bước: Kit.on('step', d => { if (d.el.id === 'x') … }).
   Xuất: Kit.stepper.go(el, index). */
Kit.define('stepper', function (Kit) {
  'use strict';
  function setup(root) {
    var steps = Kit.$$('.k-stepper__step', root);
    var n = steps.length, i = 0, all = false;
    if (!n || Kit.$('.k-stepper__count', root)) return;
    var count = Kit.h('span', { class: 'k-stepper__count', 'aria-live': 'polite' });
    var dots = Kit.h('div', { class: 'k-stepper__dots' });
    var dotEls = steps.map(function (s, j) {
      var t = (Kit.$('.k-stepper__title, h4, h3, b', s) || {}).textContent || Kit.t('Step {n}', { n: j + 1 });
      var d = Kit.h('button', { class: 'k-stepper__dot', type: 'button', 'aria-label': Kit.t('Step {n}: {title}', { n: j + 1, title: t }), title: t });
      d.addEventListener('click', function () { go(j); });
      dots.appendChild(d);
      return d;
    });
    var prev = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button' }, Kit.t('← Previous'));
    var toggle = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-pressed': 'false' }, Kit.t('Show all'));
    var next = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button' }, Kit.t('Next →'));
    root.insertBefore(Kit.h('div', { class: 'k-stepper__bar' }, [count, dots]), root.firstChild);
    var inViz = !!root.closest('.k-viz');
    root.appendChild(Kit.h('div', { class: 'k-stepper__nav' }, inViz ? [prev, next] : [prev, toggle, next]));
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
      count.textContent = all ? Kit.t('All {total} steps', { total: n }) : Kit.t('Step {n} / {total}', { n: i + 1, total: n });
      var had = document.activeElement;
      prev.disabled = all || i === 0;
      next.disabled = all || i === n - 1;
      if ((had === prev || had === next) && had.disabled) (had === next ? (prev.disabled && !inViz ? toggle : prev) : (next.disabled && !inViz ? toggle : next)).focus();
      if (!quiet) Kit.emit('step', { index: i, total: n, el: root });
    }
    root._kGo = go;
    prev.addEventListener('click', function () { go(i - 1); });
    next.addEventListener('click', function () { go(i + 1); });
    toggle.addEventListener('click', function () {
      all = !all;
      root.classList.toggle('is-all', all);
      toggle.setAttribute('aria-pressed', String(all));
      go(i, true);
    });
    root.addEventListener('keydown', function (e) {
      if (all || e.target.matches('input, textarea, select')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(i + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(i - 1); }
    });
    go(0, true);
    reserve(root, steps, inViz ? Infinity : 96);
    Kit.emit('step', { index: 0, total: n, el: root, initial: true });
  }
  /* Giữ chỗ theo bước cao nhất: đo lại khi đổi bề rộng, khi KaTeX vẽ xong, khi font tải xong. */
  function reserve(root, steps, spread) {
    var box = steps[0].parentNode, w = -1;
    function measure() {
      var hid = steps.map(function (s) { return s.hidden; });
      box.style.minHeight = '';
      var max = 0, min = Infinity;
      steps.forEach(function (s) { s.hidden = false; });
      steps.forEach(function (s) { max = Math.max(max, s.offsetHeight); min = Math.min(min, s.offsetHeight); });
      steps.forEach(function (s, k) { s.hidden = hid[k]; });
      if (max && max - min <= spread) box.style.minHeight = max + 'px';
    }
    new ResizeObserver(function () { if (box.clientWidth !== w) { w = box.clientWidth; measure(); } }).observe(box);
    if (Kit.math && Kit.math.ready) Kit.math.ready.then(measure);
    root._kMeasure = measure;
  }
  return {
    go: function (el, j) { if (el && el._kGo) el._kGo(j); },
    init: function () {
      Kit.$$('.k-stepper').forEach(setup);
      // Một listener cho cả trang: stepper đã gỡ khỏi trang không bị document.fonts giữ lại.
      if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { Kit.$$('.k-stepper').forEach(function (r) { if (r._kMeasure) r._kMeasure(); }); });
    },
    mount: function (root) { Kit.$$('.k-stepper', root).forEach(setup); }
  };
});
