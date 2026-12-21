/* components/theme.js — sáng / tối. Lần đầu theo hệ điều hành; bấm nút [data-k-theme] thì lựa chọn được lưu
   (localStorage 'hub-theme', chung cả site) và thắng. Xuất: Kit.theme.isDark(), Kit.theme.set('dark'|'light'|null), toggle().
   Phát k:theme {dark} mỗi khi theme thật sự đổi (viz vẽ lại theo đó).
   Nút là công tắc: tên cố định "Dark theme", trạng thái ở aria-pressed (không đổi nhãn theo trạng thái, tránh báo hai lần). */
Kit.define('theme', function (Kit) {
  'use strict';
  var KEY = 'hub-theme';
  var root = document.documentElement;
  var mq = window.matchMedia('(prefers-color-scheme: dark)');
  function isDark() { return root.classList.contains('dark') || (!root.classList.contains('light') && mq.matches); }
  var last = null;
  function sync() {
    var d = isDark();
    Kit.$$('[data-k-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(d));
      b.setAttribute('aria-label', 'Dark theme');
      b.title = 'Dark theme';
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim();
    if (last !== null && last !== d) Kit.emit('theme', { dark: d });
    last = d;
  }
  function set(t) {
    root.classList.remove('dark', 'light');
    if (t === 'dark' || t === 'light') { root.classList.add(t); Kit.store.set(KEY, t); }
    else Kit.store.remove(KEY);
    sync();
  }
  function toggle() { set(isDark() ? 'light' : 'dark'); }
  return {
    isDark: isDark, set: set, toggle: toggle,
    init: function () {
      Kit.$$('[data-k-theme]').forEach(function (b) {
        if (!b.innerHTML.trim()) b.innerHTML = Kit.icon('moon', 'k-ic-moon') + Kit.icon('sun', 'k-ic-sun');
        b.addEventListener('click', toggle);
      });
      mq.addEventListener('change', sync);
      window.addEventListener('storage', function (e) {
        if (e.key === KEY || e.key === null) { root.classList.remove('dark', 'light'); var t = Kit.store.get(KEY); if (t) root.classList.add(t); sync(); }
      });
      sync();
    }
  };
});
