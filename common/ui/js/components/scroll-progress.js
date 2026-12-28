/* components/scroll-progress.js — chỉ báo cuộn: --k-progress (0–1) cho .k-progress__bar; vòng tiến độ của nút .k-fab.
   Nút .k-fab do kit tự thêm khi trang có [data-k-toc] ngoài cột trái (cột trái đã là mục lục thì không cần): đặt trong thanh trên, ngay trước nút Menu (< 1100px; bấm mở mục lục).
   Trang không có .k-nav: nút nổi góc phải dưới, hiện sau khi cuộn 240px.
   Mục lục của một vùng (data-k-toc-for) có vòng riêng trong khung của nó, toc.js dựng bằng ring().
   Xuất: Kit.scrollProgress.value(), ring() → {el, set(0–1)}. */
Kit.define('scroll-progress', function (Kit) {
  'use strict';
  var v = 0, fab, ring, txt, inNav = false, C = 2 * Math.PI * 17, FAB = '.k-fab:not(.k-toc-layout > *)';
  function draw(b, r, t, x) {
    var n = Math.round(x * 100) + '%';
    r.style.strokeDashoffset = String(C * (1 - x));
    t.textContent = n;
    b.setAttribute('aria-label', Kit.t('On this page ({n} read)', { n: n }));
  }
  function button(attrs) {
    var b = Kit.h('button', Object.assign({ class: 'k-fab', type: 'button', 'aria-label': Kit.t('On this page'), title: Kit.t('On this page') }, attrs));
    b.innerHTML = '<svg viewBox="0 0 38 38" aria-hidden="true"><circle class="k-fab__track" cx="19" cy="19" r="17"/><circle class="k-fab__val" cx="19" cy="19" r="17"/></svg><span class="k-fab__txt">0%</span>';
    return b;
  }
  function measure() {
    var d = document.documentElement, max = d.scrollHeight - d.clientHeight;
    v = max > 0 ? Kit.clamp(d.scrollTop / max, 0, 1) : 0;
    d.style.setProperty('--k-progress', v.toFixed(4));
    if (fab) {
      draw(fab, ring, txt, v);
      fab.classList.toggle('is-on', inNav || d.scrollTop > 240);
    }
  }
  return {
    value: function () { return v; },
    ring: function () {
      var b = button({ 'aria-haspopup': 'dialog' }), r = Kit.$('.k-fab__val', b), t = Kit.$('.k-fab__txt', b);
      r.style.strokeDasharray = String(C);
      return { el: b, set: function (x) { draw(b, r, t, x); } };
    },
    init: function () {
      var toc = Kit.$('[data-k-toc]:not([data-k-toc-for])');
      if (toc && !toc.closest('.k-sidebar') && !Kit.$(FAB)) {
        fab = button({ 'data-k-toc-open': '' });
        var bar = Kit.$('.k-nav__in'), menu = bar && Kit.$('.k-nav__menu-btn', bar);
        if (bar) { inNav = true; bar.insertBefore(fab, menu || null); } else document.body.appendChild(fab);
      } else { fab = Kit.$(FAB); inNav = !!(fab && fab.closest('.k-nav')); }
      if (fab) { ring = Kit.$('.k-fab__val', fab); txt = Kit.$('.k-fab__txt', fab); if (ring) ring.style.strokeDasharray = String(C); }
      if (fab && (!ring || !txt)) fab = null;
      Kit.on('lang', function () { if (fab) { fab.title = Kit.t('On this page'); measure(); } });
      var raf = 0;
      function on() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; measure(); }); }
      addEventListener('scroll', on, { passive: true });
      addEventListener('resize', on);
      new ResizeObserver(on).observe(document.body);
      measure();
    }
  };
});
