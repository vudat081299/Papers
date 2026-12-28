/* components/theme.js — sáng / tối. Lần đầu theo hệ điều hành; bấm nút [data-k-theme] thì lựa chọn được lưu
   (localStorage 'hub-theme', chung cả site) và thắng. Xuất: Kit.theme.isDark(), Kit.theme.set('dark'|'light'|null), toggle().
   Chưa chọn mà hệ điều hành tối: kit.js và file này cũng gắn html.dark, nên trang ghi đè màu tối ở một chỗ: html.dark { … }.
   Phát k:theme {dark} mỗi khi theme thật sự đổi (viz vẽ lại theo đó).
   Nút là công tắc: tên cố định "Dark theme", trạng thái ở aria-pressed (không đổi nhãn theo trạng thái, tránh báo hai lần). */
Kit.define('theme', function (Kit) {
  'use strict';
  var KEY = 'hub-theme';
  var root = document.documentElement;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function isDark() { return root.classList.contains('dark') || (!root.classList.contains('light') && mq.matches); }
  var last = null;
  Kit.on('lang', sync);
  function sync() {
    var d = isDark();
    Kit.$$('[data-k-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(d));
      b.setAttribute('aria-label', Kit.t('Dark theme'));
      b.title = Kit.t('Dark theme');
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (last !== null && last !== d) Kit.emit('theme', { dark: d });
    last = d;
  }
  var chosen = Kit.store.get(KEY) || root.classList.contains('light') || root.classList.contains('dark') && !mq.matches;   // không phải do hệ điều hành
  function put(t) {
    chosen = t === 'dark' || t === 'light' ? t : null;
    root.classList.remove('dark', 'light');
    if (chosen || mq.matches) root.classList.add(chosen || 'dark');
    sync();
  }
  function set(t) {
    if (t === 'dark' || t === 'light') Kit.store.set(KEY, t); else Kit.store.remove(KEY);
    put(t);
  }
  function toggle() { set(isDark() ? 'light' : 'dark'); }
  return {
    isDark: isDark, set: set, toggle: toggle,
    init: function () {
      Kit.$$('[data-k-theme]').forEach(function (b) {
        if (!b.innerHTML.trim()) b.innerHTML = Kit.icon('moon', 'k-ic-moon') + Kit.icon('sun', 'k-ic-sun');
        b.addEventListener('click', toggle);
      });
      mq.addEventListener('change', function () { if (chosen) sync(); else put(null); });
      window.addEventListener('storage', function (e) {
        if (e.key === KEY || e.key === null) put(Kit.store.get(KEY));
      });
      sync();
    }
  };
});
