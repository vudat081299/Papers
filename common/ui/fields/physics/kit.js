/* Bộ UI Physics — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-phys-<tên>; base (js/calc.js phần tính, js/base.js phần dùng chung) nạp theo. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'physics', prefix: 'phys', src: document.currentScript.src,
  modules: [{ name: 'base', files: ['js/calc.js', 'js/base.js'] }].concat(['forces', 'motion', 'projectile', 'energy', 'circuit', 'field', 'rays', 'wave'].map(function (n) { return { name: n, deps: ['phys-base'] }; })),
  thumbs: true
});
