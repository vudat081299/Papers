/* components/specimen.js — mẫu chạy + đoạn HTML để chép, cho trang tài liệu của kit (css/components/specimen.css).
   Đứng đầu MANIFEST: lấy HTML khi component khác chưa dựng gì, nên đoạn chép ra đúng thứ tác giả viết.
   Thuộc tính data-demo-* là móc riêng của trang mẫu: bị bỏ khỏi đoạn chép; phần tử có data-demo-only thì bỏ cả phần tử.
   Nhiều biến thể trong một khung: các con .k-variant[data-label="Sizes"]; mỗi hàng có nút xem HTML và nút chép riêng, thanh dưới chỉ còn tên file.
   data-with="a.js b.js": file dữ liệu / JS mà mẫu cần; thêm thành <script src> cuối đoạn chép.
   data-code="common/ui/demo/snippets/gd.html": một trang mẫu tối giản chạy được. Thanh dưới có hai nút HTML, JS (khung trang | đoạn JS của nó) mở chung một khung;
   Khung code nổi trên mẫu, không chiếm chỗ: mở, đóng không đẩy gì, không đổi chiều cao tấm (hàm place).
   Copy chép cả trang. Mẫu không có data-with (HTML tự đủ) thì HTML vẫn là markup của mẫu; Copy chép cả trang khi đang mở JS. Không tải được trang mẫu: lùi về markup của mẫu. */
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
    var c = (box._kRaw || box).cloneNode(true);   // _kRaw: gallery.js giữ trước khi chèn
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
  var CODE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8.5 7-5 5 5 5M15.5 7l5 5-5 5"/></svg>';
  /* Khung code là lớp nổi trong khung mẫu, như danh sách xổ: mở xuống dưới hàng nút khi còn đủ chỗ nhìn thấy; không thì mở về phía rộng hơn
     (thường là lên trên, đè lên mẫu). Vì thế thấy code ngay, nút đứng yên, trang không cuộn. Mỗi lúc một khung; Esc đóng khung trước, tấm sau. */
  var GAP = 6, shown = null;   // shown: {panel, bar, close} của khung đang mở
  function place() {
    if (!shown || !shown.panel.isConnected || !shown.panel.offsetParent) return;
    var p = shown.panel, box = p.parentNode, r = box.getBoundingClientRect(), bar = shown.bar.getBoundingClientRect();
    var body = box.closest('.k-modal__body'), view = body && body.getBoundingClientRect(), css = p.style;
    var top = view ? view.top : parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, end = view ? view.top + body.clientHeight : innerHeight;
    css.maxHeight = css.top = css.bottom = '';
    var most = Math.min(p.offsetHeight, innerHeight * .6), up = bar.top - top - 2 * GAP;
    var from = end - r.bottom - 2 * GAP >= most ? r.bottom : bar.bottom, down = end - from - 2 * GAP, below = down >= most || down >= up;   // cả khung mẫu còn thấy và đủ chỗ dưới nó: đừng đè lên mẫu
    css.maxHeight = Math.max(120, Math.min(most, below ? down : up)) + 'px';
    if (below) css.top = from - r.top - box.clientTop + GAP + 'px'; else css.bottom = r.bottom - bar.top - box.clientTop + GAP + 'px';
  }
  function show(panel, bar, close) {
    if (shown && shown.panel !== panel) shown.close();
    shown = { panel: panel, bar: bar, close: close };
    panel.hidden = false;
    place();
  }
  function hide(panel) { panel.hidden = true; if (shown && shown.panel === panel) shown = null; }
  addEventListener('resize', place);
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || e.defaultPrevented || !shown || !shown.panel.offsetParent) return;
    e.preventDefault();
    var btn = Kit.$('[aria-expanded=true]', shown.bar);
    shown.close();
    if (btn) btn.focus({ preventScroll: true });
  });

  /* Khung code đóng mở bằng btn; chữ chỉ dựng khi mở lần đầu. text: chuỗi, hoặc hàm khi chữ còn đổi (panel._kSync dựng lại). */
  function codePanel(btn, bar, text) {
    var id = Kit.uid('k-spec'), code, now = typeof text === 'function' ? text : function () { return text; };
    var panel = Kit.h('div', { class: 'k-specimen__code', id: id, hidden: true, 'data-lines': now().split('\n').length });
    panel._kSync = function () { if (code) { code.firstChild.textContent = now(); code.scrollTop = 0; place(); } };
    function toggle(on) {
      if (on) show(panel, bar, function () { toggle(false); }); else hide(panel);
      btn.setAttribute('aria-expanded', String(on));
    }
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', id);
    btn.addEventListener('click', function () {
      if (!code) { code = Kit.h('pre', { tabindex: 0 }, Kit.h('code', null, now())); panel.appendChild(code); }
      toggle(panel.hidden);
    });
    return panel;
  }
  function variant(v, off) {
    var name = v.getAttribute('data-label') || 'Example', text = off ? '' : snippet(v);
    var body = Kit.h('div', { class: 'k-variant__body' });
    while (v.firstChild) body.appendChild(v.firstChild);
    v.appendChild(Kit.h('p', { class: 'k-variant__name', lang: 'en' }, name));
    v.appendChild(body);
    if (off) return;
    var btn = Kit.h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'aria-label': 'HTML: ' + name, title: 'HTML', html: CODE });
    var copy = Kit.codeBlock.copyButton(function () { return text; });
    copy.setAttribute('aria-label', 'Copy HTML: ' + name); copy.title = 'Copy';
    var bar = v.appendChild(Kit.h('div', { class: 'k-variant__tools' }, [btn, copy]));
    v.appendChild(codePanel(btn, bar, text));
  }
  function build(box) {
    if (Kit.$(':scope > .k-specimen__stage', box)) return;
    var rows = Kit.$$(':scope > .k-variant', box);
    var off = box.getAttribute('data-snippet') === 'off', text = off || rows.length ? '' : snippet(box);
    rows.forEach(function (v) { variant(v, off); });
    var files = box.getAttribute('data-files'), name = box.getAttribute('data-label');
    var stage = Kit.h('div', { class: 'k-specimen__stage' });
    while (box.firstChild) stage.appendChild(box.firstChild);
    if (name) box.appendChild(Kit.h('p', { class: 'k-specimen__name', lang: 'en' }, name));
    box.appendChild(stage);
    var bar = Kit.h('div', { class: 'k-specimen__bar' }, Kit.h('span', { class: 'k-specimen__files', title: files }, paths(files)));
    box.appendChild(bar);
    if (off || rows.length) return;
    if (box.hasAttribute('data-code')) pageTools(box, bar, text); else tools(box, bar, text);
  }
  /* Nút HTML, nút Copy ở cuối thanh dưới, khung code dưới thanh. Trả về khung code. */
  function tools(box, bar, text) {
    var btn = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', html: 'HTML' + Kit.icon('chev') });
    var panel = codePanel(btn, bar, text);
    bar.appendChild(btn);
    bar.appendChild(Kit.codeBlock.copyButton(function () { return typeof text === 'function' ? text() : text; }));
    box.appendChild(panel);
    return panel;
  }
  /* data-code: tải trang mẫu ngay lúc dựng, để Copy chép được trong đúng cú bấm. Hai <pre> chồng cùng một ô lưới: đổi HTML / JS không đổi cỡ khung. */
  function pageTools(box, bar, own) {
    var src = box.getAttribute('data-code'), fixed = !box.hasAttribute('data-with'), page = '', cur = null;
    var part = { HTML: own, JS: '' }, pres = {}, btns = {};
    var panel = Kit.h('div', { class: 'k-specimen__code k-specimen__code--tabs', id: Kit.uid('k-spec'), hidden: true, 'data-lines': 40 });
    function paint() { Object.keys(pres).forEach(function (k) { pres[k].firstChild.textContent = part[k]; }); place(); }
    function open(k) {
      if (!pres[k]) {
        ['HTML', 'JS'].forEach(function (n) { pres[n] = panel.appendChild(Kit.h('pre', { tabindex: 0, 'aria-label': n }, Kit.h('code'))); });
        paint();
      }
      cur = cur === k ? null : k;
      Object.keys(btns).forEach(function (n) { btns[n].setAttribute('aria-expanded', String(n === cur)); if (cur) pres[n].classList.toggle('is-off', n !== cur); });
      if (cur) show(panel, bar, function () { if (cur) open(cur); }); else hide(panel);
    }
    ['HTML', 'JS'].forEach(function (n) {
      btns[n] = bar.appendChild(Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-expanded': 'false', 'aria-controls': panel.id, html: n + Kit.icon('chev'), onclick: function () { open(n); } }));
    });
    btns.JS.disabled = true;
    bar.appendChild(Kit.codeBlock.copyButton(function () { return page && (!fixed || cur === 'JS') ? page : own; }));
    box.appendChild(panel);
    fetch(src).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); }).then(function (t) {
      page = t.replace(/\.\.\/\.\.\//g, src.replace(/demo\/snippets\/.*/, ''));   // đường dẫn tính từ trang mẫu → từ trang của người chép
      var js = /<script>\n([\s\S]*?)<\/script>/.exec(page);
      part.JS = js[1].replace(/\s+$/, '');
      if (!fixed) part.HTML = page.replace(js[0], '<script>\n/* JS */\n</' + 'script>').replace(/\s+$/, '');
      btns.JS.disabled = false;
      paint();
    }).catch(function (e) { console.warn('[Kit] specimen: ' + src + ' — ' + e.message); });
  }
  function all(root) { Kit.$$('.k-specimen', root).forEach(build); }
  return { init: function () { all(); }, mount: all, build: build, tools: tools, paths: paths };
});
