/* components/math.js — công thức bằng KaTeX, nạp lười qua Kit.lib('katex') (CDN khai báo ở js/core/libs.js).
   Chỉ nạp khi trang có .k-formula / .k-math / [data-k-math] hoặc chữ có $…$, \(…\), \[…\].
   Cú pháp: $x$ trong câu, $$…$$ hoặc \[…\] thành khối. Viết \$ để có dấu $ thường. Bỏ qua trong code, pre, .k-nomath.
   KaTeX không nạp được (mất mạng, CDN chặn): giữ nguyên nguồn TeX, báo một dòng .k-callout--warn đầu bài và ở console.
   Xuất: Kit.math.render(el) — vẽ lại vùng mới chèn; Kit.math.tex(src, el, display) — vẽ một chuỗi vào el; Kit.math.ready (Promise). */
Kit.define('math', function (Kit) {
  'use strict';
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
      ready = Kit.lib('katex');
      ready.catch(notice);
    }
    return ready;
  }
  /* Lùi khi KaTeX không có: chữ TeX vẫn đọc được, chỉ báo một lần đầu bài. */
  function notice() {
    if (document.querySelector('.k-math-off')) return;
    var host = document.querySelector('main .k-article') || document.querySelector('main') || document.body;
    host.insertBefore(Kit.h('div', { class: 'k-callout k-callout--warn k-math-off', role: 'status' },
      Kit.h('p', null, 'Math renderer could not load; formulas are shown as TeX source.')), host.firstChild);
  }
  function render(el) {
    if (!window.renderMathInElement) return load().then(function () { render(el); }, function () { /* đã báo */ });
    window.renderMathInElement(el || document.body, OPTS);
    return Promise.resolve();
  }
  function tex(src, el, display) {
    return load().then(function () {
      window.katex.render(src, el, { displayMode: !!display, throwOnError: false, strict: 'ignore', macros: OPTS.macros });
    }, function () { el.textContent = src; });
  }
  var api = { render: render, tex: tex, load: load, ready: Promise.resolve() };
  api.init = function () {
    // Không trả Promise: các module khác không phải chờ KaTeX (~280 KB). Cần chờ thì dùng Kit.math.ready.
    // Lỗi nạp đã được Kit.lib báo ở console và notice() báo trên trang.
    api.ready = load().then(function () { return render(document.body); }, function () { /* lùi: giữ TeX */ });
  };
  return api;
});
