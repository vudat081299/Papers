/* components/preview.js — xem thử cả một trang trong khung, đổi khổ màn (css/components/preview.css).
   Viết: div[data-k-preview] > a[href]… (mỗi link một trang cùng nguồn; chữ của link là tên nút khi có từ hai trang). Không có JS thì vẫn là link mở trang.
     data-size="desktop | tablet | phone": khổ ban đầu; bỏ trống thì chọn khổ rộng nhất mà chữ còn đọc được trong khung.
   Trang nằm trong <iframe>, chỉ nạp khi khung hiện ra. Khổ rộng hơn khung thì thu nhỏ cho vừa: trang vẫn chạy ở bề rộng thật nên bố cục tự đổi đúng như trên máy ấy.
   Thanh dưới: tên file, HTML và Copy lấy từ chính file trang, bỏ phần chỉ dành cho bản mẫu: ghi chú <!-- demo: … -->, data-k-sandbox, data-k-content;
   khối <!-- starter … starter --> thành nội dung khởi đầu; đường dẫn kit đổi cho file nằm trong pages/.
   Trang mẫu nên có <html data-k-sandbox> (core/sandbox.js). Esc trong khung: đóng popup đang chứa khung.
   Phát k:preview {el, size, page}. */
Kit.define('preview', function (Kit) {
  'use strict';
  var SIZES = [{ id: 'desktop', name: 'Desktop', w: 1280, h: 860 }, { id: 'tablet', name: 'Tablet', w: 820, min: 768, h: 1100 }, { id: 'phone', name: 'Phone', w: 390, min: 320, h: 800 }], READABLE = .5;   // min: khung hẹp thì lấy khổ hẹp hơn cùng loại, chưa phải thu nhỏ

  function source(text) {
    return text.replace(/<!-- demo:[\s\S]*?-->\n/g, '').replace(/^ *(<!-- starter|starter -->)\n/gm, '').replace(/ data-k-(sandbox|content="[^"]*")/g, '').replace(/((?:href|src)=")\.\.\/(kit\.(?:css|js)")/g, '$1../common/ui/$2');
  }
  function group(label, list, pick) {
    var g = Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': label }, list.map(function (x) {
      return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false', onclick: function () { pick(x); } }, x.name);
    }));
    g._kSet = function (x) { Kit.$$('button', g).forEach(function (b, i) { b.setAttribute('aria-pressed', String(list[i] === x)); }); };
    return g;
  }

  function build(box) {
    if (box._kPreview) return;
    var pages = Kit.$$('a[href]', box).map(function (a) { return { name: a.textContent.trim(), url: a.href, text: '' }; });
    if (!pages.length) return;
    var s = box._kPreview = { page: pages[0], size: null, frame: null };
    box.textContent = '';
    box.classList.add('k-specimen', 'k-preview');
    var screen = Kit.h('div', { class: 'k-preview__screen' }), area = Kit.h('div', { class: 'k-preview__area' }, screen), info = Kit.h('span', { class: 'k-preview__info' });
    var sizes = group('Screen size', SIZES, size), kinds = pages.length > 1 && group('Page', pages, page);
    var open = Kit.h('a', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', target: '_blank', rel: 'noopener', 'aria-label': 'Open in a new tab', title: 'Open in a new tab', html: Kit.icon('open') });
    var files = Kit.h('span', { class: 'k-specimen__files' }), bar = Kit.h('div', { class: 'k-specimen__bar' }, files);
    box.appendChild(Kit.h('div', { class: 'k-specimen__stage' }, [Kit.h('div', { class: 'k-preview__bar' }, [sizes, kinds, info, open]), area]));
    box.appendChild(bar);
    var code = Kit.specimen.tools(box, bar, function () { return s.page.text; });
    code.setAttribute('data-lines', 90);

    function read(p) {
      if (p.asked) return;
      p.asked = true;
      fetch(p.url).then(function (r) { if (!r.ok) throw new Error(r.status + ' ' + p.url); return r.text(); })
        .then(function (t) { p.text = source(t); if (s.page === p) code._kSync(); }, function (e) { p.asked = false; console.warn('Kit.preview:', e.message); });
    }
    function name() {
      open.href = s.page.url;
      var path = s.page.url.replace(Kit.base, '');
      files.title = path; files.textContent = ''; Kit.specimen.paths(path).forEach(function (n) { files.append(n); });
      if (kinds) kinds._kSet(s.page);
      if (s.frame && s.size) s.frame.title = 'Preview: ' + s.page.name + ', ' + s.size.name.toLowerCase() + ' size';
    }
    /* Mỗi trang một iframe mới: đổi src của iframe cũ thì nút Back của trình duyệt đi qua từng lần đổi. */
    function load() {
      if (s.frame) s.frame.remove();
      var f = s.frame = Kit.h('iframe', { class: 'k-preview__frame' });
      f.addEventListener('load', function () {
        var d = null, done = function () { f.classList.add('is-on'); };
        try { d = f.contentDocument; } catch (e) { /* khác nguồn */ }
        if (!d || !d.documentElement) return done();
        if (d.documentElement.classList.contains('k-ready')) done(); else { d.addEventListener('k:ready', done); setTimeout(done, 2500); }
        f.contentWindow.addEventListener('keydown', function (e) {
          var dlg = box.closest('dialog[open]'), menu = d.querySelector('.k-nav__panel');
          if (e.key !== 'Escape' || !dlg || d.querySelector('dialog[open], [popover]:popover-open') || (menu && !menu.hidden)) return;
          f.blur(); Kit.modal.close(dlg);
        }, true);
      });
      f.src = s.page.url;
      screen.appendChild(f);
      read(s.page); name(); fit();
    }
    function page(p) { if (p === s.page) return; s.page = p; if (s.frame) load(); else name(); code._kSync(); tell(); }
    function size(z) { if (z === s.size) return; s.size = z; sizes._kSet(z); name(); fit(); tell(); }
    function tell() { Kit.emit('preview', { el: box, size: s.size.id, page: s.page.url }); }
    function fit() {
      var pad = 2 * parseFloat(getComputedStyle(area).paddingTop), W = area.clientWidth - pad, H = area.clientHeight - pad, z = s.size;
      if (!W || !z || !s.frame) return;
      var w = z.min ? Kit.clamp(W, z.min, z.w) : z.w, k = Math.min(1, W / w), h = Math.min(z.h, H / k);
      s.frame.style.cssText = 'width:' + w + 'px;height:' + h + 'px;transform:scale(' + k + ')';
      screen.style.width = w * k + 'px'; screen.style.height = h * k + 'px';
      info.textContent = w + ' px' + (k < 1 ? ' · ' + Math.round(k * 100) + '%' : '');
    }
    var want = box.getAttribute('data-size');
    name();
    new IntersectionObserver(function (list, io) {
      if (!list.some(function (x) { return x.isIntersecting; })) return;
      io.disconnect();
      var W = area.clientWidth;
      size(SIZES.filter(function (z) { return want ? z.id === want : W / z.w >= READABLE; })[0] || SIZES[2]);
      load();
      new ResizeObserver(fit).observe(area);
    }).observe(area);
  }
  function mount(root) { Kit.$$('[data-k-preview]', root).forEach(build); }
  return { init: function () { mount(document); }, mount: mount };
});
