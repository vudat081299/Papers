/* components/math.js — công thức bằng KaTeX, nạp lười qua Kit.lib('katex') (CDN khai báo ở js/core/libs.js).
   Chỉ nạp khi trang có .k-formula / .k-math / [data-k-math] hoặc chữ có $…$, \(…\), \[…\].
   Cú pháp: $x$ trong câu, $$…$$ hoặc \[…\] thành khối; luật nhận biết ở js/core/tex.js ("$5 và $6" là chữ). Viết \$ để có dấu $ thường.
   Bỏ qua trong code, pre, .k-nomath. Trang chỉ có \$, không có công thức: không tải KaTeX.
   KaTeX không nạp được (mất mạng, CDN chặn): giữ nguyên nguồn TeX, báo một dòng .k-callout--warn đầu bài và ở console.
   Xuất: Kit.math.render(el) — vẽ lại vùng mới chèn; Kit.math.tex(src, el, display) — vẽ một chuỗi vào el; Kit.math.ready (Promise). */
Kit.define('math', function (Kit) {
  'use strict';
  var MACROS = { '\\R': '\\mathbb{R}', '\\E': '\\mathbb{E}', '\\softmax': '\\operatorname{softmax}', '\\mid': '\\;\\vert\\;' };
  ['Var', 'Cov', 'Corr', 'SD', 'SE', 'logit'].forEach(function (n) { MACROS['\\' + n] = '\\operatorname{' + n + '}'; });
  function draw(src, el, display) { window.katex.render(src, el, { displayMode: !!display, throwOnError: false, strict: 'ignore', macros: MACROS }); }
  var ready = null;
  function load() {
    if (!ready) {
      ready = Kit.lib('katex');
      ready.catch(function (e) {
        notice();
        ready = null;      // lần sau thử lại
        if (e.timeout) Kit.lib('katex', { timeout: 0 }).then(function () {   // CDN chậm chứ không hỏng: vẽ khi nó tới
          Kit.$$('.k-math-off').forEach(function (n) { n.parentNode.removeChild(n); });
          render(document.body);
        }, function () { /* đã báo */ });
      });
    }
    return ready;
  }
  /* Lùi khi KaTeX không có: chữ TeX vẫn đọc được, chỉ báo một lần đầu bài. */
  function notice() {
    if (document.querySelector('.k-math-off')) return;
    var host = document.querySelector('main .k-article') || document.querySelector('main') || document.body;
    host.insertBefore(Kit.h('div', { class: 'k-callout k-callout--warn k-math-off', role: 'status' },
      Kit.h('p', null, Kit.t('Math renderer could not load; formulas are shown as TeX source.'))), host.firstChild);
  }
  function render(el) {
    el = el || document.body;
    var t = Kit.tex.scan(el);
    if (t.esc) walk(el, false);
    if (!t.math) return Promise.resolve();
    if (!window.katex) return load().then(function () { render(el); }, function () { /* đã báo */ });
    walk(el, true);
    glue(el);
    short(el);
    return Promise.resolve();
  }
  /* Thay công thức trong từng đoạn chữ của el bằng <span> đã vẽ; \$ thành dấu $ trong span.k-nomath (lần quét sau không đọc lại). math = false: chỉ đổi \$. */
  function walk(el, math) {
    if (el.matches(Kit.tex.SKIP)) return;
    var n = el.firstChild;
    while (n) {
      var next = n.nextSibling;
      if (n.nodeType === 1) walk(n, math);
      else if (n.nodeType === 3) {
        while (next && next.nodeType === 3) { n.data += next.data; el.removeChild(next); next = n.nextSibling; }   // chữ bị cắt thành nhiều nút liền nhau
        if (/\$|\\[(\[]/.test(n.data)) text(n, math);
      }
      n = next;
    }
  }
  function text(n, math) {
    var parts = Kit.tex.split(n.data), frag = document.createDocumentFragment(), src = n.data, at = 0;
    if (!parts.some(function (p) { return p.dollar || math && p.tex != null; })) return;
    parts.forEach(function (p) {
      var len = p.dollar ? 2 : p.tex != null ? p.tex.length + (p.display || src[at] === '\\' ? 4 : 2) : p.text.length, raw = src.substr(at, len);
      at += len;
      if (p.dollar) frag.appendChild(Kit.h('span', { class: 'k-nomath' }, '$'));
      else if (p.tex != null && math) { var s = document.createElement('span'); draw(p.tex, s, p.display); frag.appendChild(s); }
      else frag.appendChild(document.createTextNode(raw));
    });
    n.parentNode.replaceChild(frag, n);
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
      draw(src, el, display);
    }, function () { el.textContent = src; });
  }
  var api = { render: render, mount: function (root) { return api.ready.then(function () { return render(root); }); }, tex: tex, load: load, ready: Promise.resolve() };
  api.init = function () {
    // Không trả Promise: các module khác không phải chờ KaTeX (~280 KB). Cần chờ thì dùng Kit.math.ready.
    // Lỗi nạp đã được Kit.lib báo ở console và notice() báo trên trang.
    api.ready = render(document.body);
  };
  return api;
});
