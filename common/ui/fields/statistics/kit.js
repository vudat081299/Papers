/* Bộ UI Statistics — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-stat-<tên>; base (js/calc.js phần tính, js/base.js phần dùng chung) nạp theo. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'statistics', prefix: 'stat', src: document.currentScript.src,
  modules: [{ name: 'base', files: ['js/calc.js', 'js/base.js'] }].concat(['tree', 'frequency', 'venn', 'distribution', 'sampling', 'intervals', 'power', 'test', 'bayes', 'resample'].map(function (n) { return { name: n, deps: ['stat-base'] }; })),
  thumbs: true
});
