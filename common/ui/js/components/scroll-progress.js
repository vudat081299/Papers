/* components/scroll-progress.js — chỉ báo cuộn: --k-progress (0–1) cho .k-progress__bar; vòng tiến độ của nút .k-fab.
   Nút .k-fab do kit tự thêm khi trang có [data-k-toc] (điện thoại: bấm mở mục lục). Xuất: Kit.scrollProgress.value(). */
Kit.define('scroll-progress', function (Kit) {
  'use strict';
  var v = 0, fab, ring, txt, C = 2 * Math.PI * 17;
  function measure() {
    var d = document.documentElement, max = d.scrollHeight - d.clientHeight;
    v = max > 0 ? Kit.clamp(d.scrollTop / max, 0, 1) : 0;
    d.style.setProperty('--k-progress', v.toFixed(4));
    if (fab) {
      ring.style.strokeDashoffset = String(C * (1 - v));
      txt.textContent = Math.round(v * 100) + '%';
      fab.classList.toggle('is-on', d.scrollTop > 240);
    }
  }
  return {
    value: function () { return v; },
    init: function () {
      if (Kit.$('[data-k-toc]') && !Kit.$('.k-fab')) {
        fab = Kit.h('button', { class: 'k-fab', type: 'button', 'aria-label': 'On this page', title: 'On this page', 'data-k-toc-open': '' });
        fab.innerHTML = '<svg viewBox="0 0 38 38" aria-hidden="true"><circle class="k-fab__track" cx="19" cy="19" r="17"/><circle class="k-fab__val" cx="19" cy="19" r="17"/></svg><span class="k-fab__txt">0%</span>';
        document.body.appendChild(fab);
      } else fab = Kit.$('.k-fab');
      if (fab) { ring = Kit.$('.k-fab__val', fab); txt = Kit.$('.k-fab__txt', fab); if (ring) ring.style.strokeDasharray = String(C); }
      if (fab && (!ring || !txt)) fab = null;
      var raf = 0;
      function on() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; measure(); }); }
      addEventListener('scroll', on, { passive: true });
      addEventListener('resize', on);
      new ResizeObserver(on).observe(document.body);
      measure();
    }
  };
});
