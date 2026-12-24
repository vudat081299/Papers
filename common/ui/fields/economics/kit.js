/* Bộ UI Economics — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-econ-<tên>; base (js/calc.js phần tính, js/base.js phần dùng chung) nạp theo. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'economics', prefix: 'econ', src: document.currentScript.src,
  modules: [{ name: 'base', files: ['js/calc.js', 'js/base.js'] }].concat(['market', 'ppf', 'costs', 'payoff', 'lorenz', 'statement', 'cashflow', 'circular'].map(function (n) { return { name: n, deps: ['econ-base'] }; })),
  thumbs: true
});
