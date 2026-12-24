/* components/tabs.js — <div class="k-tabs"><div class="k-tabs__list"><button class="k-tabs__tab">A</button>…</div>
   <div class="k-tabs__panel">…</div>…</div>. Tab thứ n ↔ panel thứ n. Kit gắn role, aria, phím ← → Home End.
   data-k-tab-default="2" chọn tab mở đầu (đếm từ 1). Phát k:tabs {index, el}. Xuất: Kit.tabs.select(root, index). */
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
    Kit.emit('tabs', { index: i, el: root });
    dispatchEvent(new Event('resize'));
  }
  return {
    select: select,
    init: function () { this.mount(document); },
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
