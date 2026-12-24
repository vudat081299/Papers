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
    glue(el || document.body);
    short(el || document.body);
    return Promise.resolve();
  }
  /* Công thức trong câu dính với dấu câu, đơn vị ngắn viết liền sau nó (và ngoặc mở trước nó): trình duyệt cho ngắt dòng ở hai bên inline-block của KaTeX, nên
     dấu phẩy, dấu chấm rớt đầu dòng. Bọc cả cụm trong span nowrap; công thức bên trong vẫn được bẻ ở chỗ KaTeX cho phép. */
  function glue(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.katex'), function (k) {
      if (k.closest('.katex-display, .k-math-nb')) return;
      var box = k.parentNode.childNodes.length === 1 && k.parentNode.tagName === 'SPAN' && !k.parentNode.className ? k.parentNode : k;
      var next = box.nextSibling, prev = box.previousSibling;
      var after = next && next.nodeType === 3 ? /^(?:[A-Za-z]{1,3}(?![\wÀ-ỹ]))?[.,;:!?…%)\]}"”’»–]*/.exec(next.data) : null;
      var before = prev && prev.nodeType === 3 ? /[(\[“"«]+$/.exec(prev.data) : null;
      if (after && !after[0]) after = null;
      if (!after && !before) return;
      var nb = Kit.h('span', { class: 'k-math-nb', style: 'white-space: nowrap' });
      box.parentNode.insertBefore(nb, box);
      if (before) { nb.appendChild(document.createTextNode(before[0])); prev.data = prev.data.slice(0, -before[0].length); }
      nb.appendChild(box);
      // Chrome lấy quyền ngắt sau khối cuối từ chỗ chứa nó, nên khối cuối cũng phải nằm trong một span nowrap.
      var parts = k.querySelectorAll('.katex-html > .katex-base, .katex-html > .base');
      if (parts.length > 1) box.style.whiteSpace = 'normal';
      if (after && parts.length > 1) {
        var last = parts[parts.length - 1], hold = Kit.h('span', { style: 'white-space: nowrap' });
        last.parentNode.insertBefore(hold, last); hold.appendChild(last);
      }
      if (after) { nb.appendChild(document.createTextNode(after[0])); next.data = next.data.slice(after[0].length); }
    });
  }
  /* Công thức ngắn trong câu (≤ 200px) không gãy ở dấu = : thành một khối, xuống dòng nguyên cụm; khung hẹp hơn chính nó thì vẫn gãy được. */
  function short(root) {
    Array.prototype.forEach.call(root.querySelectorAll('.katex:not(.k-math-short)'), function (k) {
      var parts = k.querySelectorAll('.katex-html .katex-base, .katex-html .base');
      if (parts.length < 2 || k.closest('.katex-display')) return;
      var w = 0;
      parts.forEach(function (p) { w += p.getBoundingClientRect().width; });
      if (!w) w = k.querySelector('.katex-html').textContent.length * 10;   // đang ẩn (popup, khối gập): ước theo số ký tự
      if (w > 200) return;
      k.classList.add('k-math-short');
      var nb = k.closest('.k-math-nb');   // glue() đã mở ngắt dòng ở vỏ của công thức: đóng lại, kẻo dấu câu rớt đầu dòng
      if (nb) for (var e = k; e !== nb; e = e.parentNode) e.style.whiteSpace = '';
    });
  }
  function tex(src, el, display) {
    return load().then(function () {
      window.katex.render(src, el, { displayMode: !!display, throwOnError: false, strict: 'ignore', macros: OPTS.macros });
    }, function () { el.textContent = src; });
  }
  var api = { render: render, mount: function (root) { return api.ready.then(function () { return render(root); }); }, tex: tex, load: load, ready: Promise.resolve() };
  api.init = function () {
    // Không trả Promise: các module khác không phải chờ KaTeX (~280 KB). Cần chờ thì dùng Kit.math.ready.
    // Lỗi nạp đã được Kit.lib báo ở console và notice() báo trên trang.
    api.ready = load().then(function () { return render(document.body); }, function () { /* lùi: giữ TeX */ });
  };
  return api;
});
