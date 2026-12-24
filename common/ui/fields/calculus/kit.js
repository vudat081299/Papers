/* Bộ UI Calculus — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-calc-<tên>; base (expr.js đọc biểu thức, analysis.js phần tính, base.js phần giao diện chung) nạp theo. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'calculus', prefix: 'calc', src: document.currentScript.src,
  modules: [{ name: 'base', files: ['js/expr.js', 'js/analysis.js', 'js/base.js'], deps: ['math'] }].concat(['limit', 'graphs', 'variation', 'riemann', 'taylor', 'revolve', 'slope', 'contour', 'steps'].map(function (n) { return { name: n, deps: ['calc-base'] }; })),
  thumbs: true
});
