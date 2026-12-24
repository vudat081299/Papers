/* components/scroll-progress.js — chỉ báo cuộn: --k-progress (0–1) cho .k-progress__bar; vòng tiến độ của nút .k-fab.
   Nút .k-fab do kit tự thêm khi trang có [data-k-toc] ngoài cột trái (cột trái đã là mục lục thì không cần): đặt trong thanh trên, ngay trước nút Menu (< 1100px; bấm mở mục lục).
   Trang không có .k-nav: nút nổi góc phải dưới, hiện sau khi cuộn 240px. Xuất: Kit.scrollProgress.value(). */
Kit.define('scroll-progress', function (Kit) {
  'use strict';
  var v = 0, fab, ring, txt, inNav = false, C = 2 * Math.PI * 17;
  function measure() {
    var d = document.documentElement, max = d.scrollHeight - d.clientHeight;
    v = max > 0 ? Kit.clamp(d.scrollTop / max, 0, 1) : 0;
    d.style.setProperty('--k-progress', v.toFixed(4));
    if (fab) {
      ring.style.strokeDashoffset = String(C * (1 - v));
      txt.textContent = Math.round(v * 100) + '%';
      fab.setAttribute('aria-label', 'On this page (' + Math.round(v * 100) + '% read)');
      fab.classList.toggle('is-on', inNav || d.scrollTop > 240);
    }
  }
  return {
    value: function () { return v; },
    init: function () {
      var toc = Kit.$('[data-k-toc]');
      if (toc && !toc.closest('.k-sidebar') && !Kit.$('.k-fab')) {
        fab = Kit.h('button', { class: 'k-fab', type: 'button', 'aria-label': 'On this page', title: 'On this page', 'data-k-toc-open': '' });
        fab.innerHTML = '<svg viewBox="0 0 38 38" aria-hidden="true"><circle class="k-fab__track" cx="19" cy="19" r="17"/><circle class="k-fab__val" cx="19" cy="19" r="17"/></svg><span class="k-fab__txt">0%</span>';
        var bar = Kit.$('.k-nav__in'), menu = bar && Kit.$('.k-nav__menu-btn', bar);
        if (bar) { inNav = true; bar.insertBefore(fab, menu || null); } else document.body.appendChild(fab);
      } else { fab = Kit.$('.k-fab'); inNav = !!(fab && fab.closest('.k-nav')); }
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
