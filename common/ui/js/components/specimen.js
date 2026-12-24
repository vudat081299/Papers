/* components/specimen.js — mẫu chạy + đoạn HTML để chép, cho trang tài liệu của kit (css/components/specimen.css).
   Đứng đầu MANIFEST: lấy HTML khi component khác chưa dựng gì, nên đoạn chép ra đúng thứ tác giả viết.
   Thuộc tính data-demo-* là móc riêng của trang mẫu: bị bỏ khỏi đoạn chép; phần tử có data-demo-only thì bỏ cả phần tử.
   data-with="a.js b.js": file dữ liệu / JS mà mẫu cần; thêm thành <script src> cuối đoạn chép. */
Kit.define('specimen', function (Kit) {
  'use strict';
  /* Bỏ thụt lề chung; dòng nằm trong <pre> giữ nguyên. */
  function dedent(s) {
    var inPre = false, min = Infinity;
    var lines = s.replace(/^\s*\n|\s+$/g, '').split('\n').map(function (l) {
      var o = { l: l, pre: inPre };
      if (l.indexOf('<pre') >= 0) inPre = true;
      if (l.indexOf('</pre>') >= 0) inPre = false;
      if (!o.pre && l.trim()) min = Math.min(min, l.match(/^ */)[0].length);
      return o;
    });
    return lines.map(function (o) { return o.pre ? o.l : o.l.slice(min); }).join('\n');
  }
  function snippet(box) {
    var c = box.cloneNode(true);
    Kit.$$('[data-demo-only]', c).forEach(function (el) { el.parentNode.removeChild(el); });
    Kit.$$('*', c).forEach(function (el) {
      Array.prototype.slice.call(el.attributes).forEach(function (a) { if (a.name.indexOf('data-demo-') === 0) el.removeAttribute(a.name); });
    });
    Kit.$$('[data-k-content]', c).forEach(function (el) { el.textContent = ''; });   // content.js dựng trước: chỉ chép chỗ gắn
    var js = (box.getAttribute('data-with') || '').split(/\s+/).filter(Boolean).map(function (f) { return '\n<script src="' + f + '"></' + 'script>'; }).join('');
    return dedent(c.innerHTML.replace(/ (?!value|alt)([a-z][\w-]*)=""/g, ' $1')) + js;   // thuộc tính không giá trị: data-stage, không phải data-stage=""
  }
  /* Màn hẹp chỉ hiện tên file (thư mục nằm trong .k-specimen__dir). */
  function paths(s) {
    return (s || '').split(/((?:[\w-]+\/)+)/).filter(Boolean).map(function (t) { return /\/$/.test(t) ? Kit.h('span', { class: 'k-specimen__dir' }, t) : t; });
  }
  function build(box) {
    if (Kit.$(':scope > .k-specimen__stage', box)) return;
    var off = box.getAttribute('data-snippet') === 'off', text = off ? '' : snippet(box);
    var files = box.getAttribute('data-files'), name = box.getAttribute('data-label');
    var stage = Kit.h('div', { class: 'k-specimen__stage' });
    while (box.firstChild) stage.appendChild(box.firstChild);
    if (name) box.appendChild(Kit.h('p', { class: 'k-specimen__name', lang: 'en' }, name));
    box.appendChild(stage);
    var bar = Kit.h('div', { class: 'k-specimen__bar' }, Kit.h('span', { class: 'k-specimen__files', title: files }, paths(files)));
    box.appendChild(bar);
    if (off) return;
    var id = Kit.uid('k-spec'), code;
    var btn = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-expanded': 'false', 'aria-controls': id, html: 'HTML' + Kit.icon('chev') });
    var panel = Kit.h('div', { class: 'k-specimen__code', id: id, hidden: true });
    btn.addEventListener('click', function () {
      if (!code) { code = Kit.h('pre', { tabindex: 0 }, Kit.h('code', null, text)); panel.appendChild(code); }
      panel.hidden = !panel.hidden;
      btn.setAttribute('aria-expanded', String(!panel.hidden));
      box.classList.toggle('is-open', !panel.hidden);
    });
    bar.appendChild(btn);
    bar.appendChild(Kit.codeBlock.copyButton(function () { return text; }));
    box.appendChild(panel);
  }
  function all(root) { Kit.$$('.k-specimen', root).forEach(build); }
  return { init: function () { all(); }, mount: all, build: build };
});
