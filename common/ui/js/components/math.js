/* components/math.js — công thức bằng KaTeX, nạp lười từ common/vendor/katex/ (không CDN).
   Chỉ nạp khi trang có .k-formula / .k-math / [data-k-math] hoặc chữ có $…$, \(…\), \[…\].
   Cú pháp: $x$ trong câu, $$…$$ hoặc \[…\] thành khối. Viết \$ để có dấu $ thường. Bỏ qua trong code, pre, .k-nomath.
   Xuất: Kit.math.render(el) — vẽ lại vùng mới chèn; Kit.math.tex(src, el, display) — vẽ một chuỗi vào el; Kit.math.ready (Promise). */
Kit.define('math', function (Kit) {
  'use strict';
  var dir = Kit.url('../vendor/katex/');
  var OPTS = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '\\[', right: '\\]', display: true },
      { left: '\\(', right: '\\)', display: false },
      { left: '$', right: '$', display: false }
    ],
    ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'option', 'svg'],
    ignoredClasses: ['k-nomath'],
    throwOnError: false,
    strict: 'ignore',
    macros: { '\\R': '\\mathbb{R}', '\\E': '\\mathbb{E}', '\\softmax': '\\operatorname{softmax}' }
  };
  var ready = null;
  function load() {
    if (!ready) {
      ready = Promise.all([
        Kit.loadCss(dir + 'katex.min.css'),
        Kit.loadScript(dir + 'katex.min.js').then(function () { return Kit.loadScript(dir + 'contrib/auto-render.min.js'); })
      ]);
    }
    return ready;
  }
  function render(el) {
    if (!window.renderMathInElement) return load().then(function () { render(el); });
    window.renderMathInElement(el || document.body, OPTS);
    return Promise.resolve();
  }
  function tex(src, el, display) {
    return load().then(function () {
      window.katex.render(src, el, { displayMode: !!display, throwOnError: false, strict: 'ignore', macros: OPTS.macros });
    });
  }
  var api = { render: render, tex: tex, load: load, ready: Promise.resolve() };
  api.init = function () {
    // Không trả Promise: các module khác không phải chờ KaTeX (~280 KB). Cần chờ thì dùng Kit.math.ready.
    api.ready = load().then(function () { return render(document.body); }).catch(function (e) { console.error(e); });
  };
  return api;
});
