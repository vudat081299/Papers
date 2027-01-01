/* components/tabs.js — <div class="k-tabs"><div class="k-tabs__list"><button class="k-tabs__tab">A</button>…</div>
   <div class="k-tabs__panel">…</div>…</div>. Tab thứ n ↔ panel thứ n. Kit gắn role, aria, phím ← → Home End.
   data-k-tab-default="2" chọn tab mở đầu (đếm từ 1). Link #id trỏ tới một panel hay thứ nằm trong panel đang ẩn thì tab ấy tự mở, kể cả tab lồng nhau.
   Hàng tab rộng hơn khung thì cuộn ngang, tab đang chọn luôn nằm trong tầm nhìn. Link tới thứ đứng đầu một panel thì dừng ở hàng tab (--k-tabs-head, tabs.css). Back, Forward: chỉ mở lại tab, trình duyệt giữ chỗ đọc.
   Phát k:tabs {index, el}. Xuất: Kit.tabs.select(root, index), Kit.tabs.reveal(el) → có phải mở tab nào không. */
Kit.define('tabs', function (Kit) {
  'use strict';
  function parts(root) {
    var list = Kit.$('.k-tabs__list', root);
    return {
      tabs: Kit.$$('.k-tabs__tab', list).filter(function (t) { return t.closest('.k-tabs') === root; }),
      panels: Kit.$$('.k-tabs__panel', root).filter(function (p) { return p.closest('.k-tabs') === root; })
    };
  }
  function select(root, i, focus) {
    var p = parts(root);
    p.tabs.forEach(function (t, j) {
      var on = j === i;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (p.panels[j]) p.panels[j].hidden = !on;
      if (on && focus) t.focus();
    });
    center(Kit.$('.k-tabs__list', root), p.tabs[i]);
    Kit.emit('tabs', { index: i, el: root });
    dispatchEvent(new Event('resize'));
  }
  /** Cuộn ngang hàng tab cho tab đang chọn vào giữa; không đụng tới chỗ cuộn của trang. */
  function center(list, t) {
    if (!t || list.scrollWidth <= list.clientWidth) return;
    var a = list.getBoundingClientRect(), b = t.getBoundingClientRect();
    list.scrollLeft += b.left + b.width / 2 - a.left - a.width / 2;
  }
  /** Mở mọi tab đang che el, từ ngoài vào trong. */
  function reveal(el) {
    var list = [], p = el && el.closest('.k-tabs__panel');
    while (p) { if (p.hidden) list.unshift(p); p = p.parentElement.closest('.k-tabs__panel'); }
    list.forEach(function (p) { var root = p.closest('.k-tabs'); select(root, parts(root).panels.indexOf(p)); });
    return list.length > 0;
  }
  function follow() {
    var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* hash hỏng */ }
    var t = id && document.getElementById(id);
    if (t && reveal(t) && !(Kit.anchor && Kit.anchor.returned())) { t.scrollIntoView(); if (Kit.anchor) Kit.anchor.start(1500); }      // hình trong tab vừa mở còn vẽ lại: giữ đích đứng yên
  }
  return {
    select: select, reveal: reveal,
    init: function () {
      this.mount(document); follow();
      addEventListener('hashchange', follow);
      document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a && a.hash === location.hash) follow(); });      // bấm lại link của neo đang mở
    },
    mount: function (scope) {
      Kit.$$('.k-tabs', scope).filter(function (r) { return !Kit.$('.k-tabs__list[role]', r); }).forEach(function (root) {
        var p = parts(root), list = Kit.$('.k-tabs__list', root);
        if (Kit.lint && p.tabs.length !== p.panels.length) Kit.lint('tabs', p.tabs.length + ' tabs but ' + p.panels.length + ' panels; tab n shows panel n', root);
        list.setAttribute('role', 'tablist');
        p.tabs.forEach(function (t, i) {
          var panel = p.panels[i];
          t.type = 'button';
          t.setAttribute('role', 'tab');
          t.id = t.id || Kit.uid('k-tab');
          if (panel) {
            panel.id = panel.id || Kit.uid('k-panel');
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', t.id);
            panel.tabIndex = 0;
            panel.setAttribute('data-label', t.textContent.trim());   // tên tab, hiện khi in (utilities/print.css)
            t.setAttribute('aria-controls', panel.id);
          }
          t.addEventListener('click', function () { select(root, i); });
        });
        list.addEventListener('keydown', function (e) {
          var i = p.tabs.indexOf(document.activeElement), n = p.tabs.length;
          if (i < 0) return;
          var j = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
          if (j === undefined) return;
          e.preventDefault();
          select(root, (j + n) % n, true);
        });
        select(root, Math.max(0, (parseInt(root.getAttribute('data-k-tab-default'), 10) || 1) - 1));
      });
    }
  };
});
