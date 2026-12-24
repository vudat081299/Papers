/* components/gallery.js — lưới hình thu nhỏ; bấm một ô thì mở chi tiết trong tấm đáy (css/components/gallery.css).
   Viết: div[data-k-gallery="tên bộ"] > template[id][data-title][data-thumb="network"] > nội dung đầy đủ (figure.k-viz, .k-specimen, chữ…).
     data-thumb: tên trong ui-thumbs.js hoặc gallery-thumbs.js; hoặc tự vẽ: đặt <svg data-thumb viewBox="0 0 200 128"> làm con đầu của template.
     data-keywords="nut bam cta": chữ thêm cho ô tìm (gallery-find.js).
     data-alias="id-cu id-khac": link #id cũ cũng mở ô này. Nhiều lưới cùng tên bộ dùng chung một tấm, Previous / Next đi qua hết các lưới.
   Nội dung nằm trong <template> nên không chạy gì khi tải trang. Mở lần đầu mới dựng (Kit.mount), lúc tấm đã hiện nên hình đo đúng bề rộng;
   các lần sau hiện lại đúng trạng thái đang dở. Link sâu: #id mở thẳng tấm.
   JS của hình: nghe Kit.on('mount', ({root}) => …) để vẽ những hình nằm trong root.
   Xuất: Kit.gallery.open(id), close(). Phát k:gallery {open, id, view}. */
Kit.define('gallery', function (Kit) {
  'use strict';
  var ROOM = 240, sets = {}, byId = {}, last = null;

  function pic(name) { return (Kit.uiThumbs && Kit.uiThumbs.svg(name)) || Kit.thumbs.svg(name) || ''; }
  function item(tpl, set) {
    var id = tpl.id || Kit.uid('k-item'), title = tpl.getAttribute('data-title') || id, art = tpl.content.firstElementChild;
    if (!art || !art.matches('svg[data-thumb]')) art = null;
    if (art) art.parentNode.removeChild(art);
    var box = Kit.h('span', { class: 'k-gallery__pic', 'aria-hidden': 'true', html: art ? art.outerHTML : pic(tpl.getAttribute('data-thumb')) });
    var btn = Kit.h('button', { class: 'k-gallery__item', type: 'button', id: id, lang: 'en', 'aria-haspopup': 'dialog', 'data-keywords': tpl.getAttribute('data-keywords') }, [box, Kit.h('span', { class: 'k-gallery__name' }, title)]);
    var it = { id: id, title: title, tpl: tpl, btn: btn, set: set, view: null, stale: false };
    tpl.removeAttribute('id');
    tpl.parentNode.replaceChild(btn, tpl);
    btn.addEventListener('click', function () { show(it); });
    set.items.push(it); byId[id] = it;
    (tpl.getAttribute('data-alias') || '').split(/\s+/).filter(Boolean).forEach(function (a) { byId[a] = it; });
  }

  function side(dir) {
    return Kit.h('button', { class: 'k-btn k-btn--ghost k-gallery__' + dir, type: 'button' }, [Kit.h('span', { 'aria-hidden': 'true' }, dir === 'prev' ? '←' : '→'), Kit.h('span', { class: 'k-gallery__to' })]);
  }
  function sheet(set) {
    if (set.dlg) return set.dlg;
    set.prev = side('prev'); set.next = side('next');
    set.count = Kit.h('span', { class: 'k-gallery__count', 'aria-live': 'polite' });
    set.prev.addEventListener('click', function () { step(set, -1); });
    set.next.addEventListener('click', function () { step(set, 1); });
    set.dlg = Kit.modal.create({ title: ' ', wide: true, sheet: true, fixed: true, foot: [set.prev, set.count, set.next] });
    set.dlg.classList.add('k-gallery-sheet');
    set.title = Kit.$('.k-modal__title', set.dlg); set.title.lang = 'en';
    set.body = Kit.$('.k-modal__body', set.dlg);
    set.body.addEventListener('click', function () { hold(set); }, true);
    set.body.addEventListener('scroll', function () { if (set.cur && set.cur.view && set.cur.view.style.minHeight) hold(set); }, { passive: true });
    // Bề rộng của khung, không phải của phần chữ: thanh cuộn hiện ra khi mở khối gập không được tính là đổi cỡ màn.
    new ResizeObserver(function () { if (set.w && set.dlg.open && set.w !== set.body.offsetWidth) fit(set); }).observe(set.body);
    return set.dlg;
  }
  /** Tấm cao vừa nội dung của hình đang xem (tối thiểu, tối đa ở gallery.css), đo một lần cho mỗi hình ở mỗi bề rộng rồi giữ nguyên.
      Khối gập, tab mở ra thì cuộn trong tấm; khung HTML / JS là lớp nổi (specimen.js). Chừa sẵn chỗ cho khối gập đang đóng và cho khung HTML cuối cùng. */
  function fit(set, again) {
    var it = set.cur, v = it && it.view, card = Kit.$('.k-modal__panel', set.dlg), cs = getComputedStyle(set.body);
    if (!v || !v.offsetHeight) return;
    var kept = v.style.minHeight, top = set.body.scrollTop; v.style.minHeight = '';   // chỗ giữ của hold() không phải nội dung
    set.w = set.body.offsetWidth;
    if (again || it.w !== set.w) {
      var codes = Kit.$$('.k-specimen__code', v), end = codes[codes.length - 1];
      var room = Math.max(Kit.$('details:not([open])', v) ? 160 : 0, end ? Math.min(ROOM, end.getAttribute('data-lines') * 21 + 60) : 0);
      it.w = set.w;
      it.h = Math.ceil(card.offsetHeight - set.body.offsetHeight + v.offsetHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + room) + 'px';
    }
    card.style.setProperty('--k-sheet-fit', it.h);
    if (kept) { v.style.minHeight = kept; set.body.scrollTop = top; }
    if (set.dlg.classList.contains('is-wait')) { card.offsetHeight; set.dlg.classList.remove('is-wait'); }   // đã đúng chiều cao: trồi lên
  }
  /** Gập một khối ở cuối làm nội dung ngắn đi, trình duyệt kéo nội dung xuống và nút vừa bấm trôi khỏi ngón tay. Giữ đủ chiều cao cho chỗ đang xem
      ngay trước khi bấm; cuộn lên thì phần giữ co lại theo, nên không thấy khoảng trống thừa. */
  function hold(set) {
    var v = set.cur && set.cur.view, cs = getComputedStyle(set.body);
    if (v) v.style.minHeight = Math.floor(set.body.scrollTop + set.body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)) + 'px';
  }
  function step(set, d) { var i = set.items.indexOf(set.cur) + d, n = set.items.length; show(set.items[(i + n) % n]); }

  function show(it) {
    var set = it.set, dlg = sheet(set), n = set.items.length, i = set.items.indexOf(it);
    if (set.cur && set.cur !== it && set.cur.view) { set.cur.top = set.body.scrollTop; set.cur.view.hidden = true; set.cur.view.style.minHeight = ''; }
    set.cur = it;
    if (Kit.dropdown) Kit.dropdown.close();   // danh sách đang xổ của hình trước
    set.title.textContent = it.title;
    set.count.textContent = String(i + 1).padStart(String(n).length, '\u2007') + ' / ' + n;   // dấu cách rộng bằng chữ số: nút hai bên không xê dịch khi số thêm chữ số
    [[set.prev, -1, 'Previous'], [set.next, 1, 'Next']].forEach(function (s) {
      var t = set.items[(i + s[1] + n) % n].title;
      Kit.$('.k-gallery__to', s[0]).textContent = t; s[0].setAttribute('aria-label', s[2] + ': ' + t);
    });
    var first = !it.view;
    if (first) {
      it.view = Kit.h('div', { class: 'k-gallery__view k-article' }, it.tpl.content);
      Kit.$$('.k-specimen, .k-variant', it.view).forEach(function (el) { el._kRaw = el.cloneNode(true); });   // Copy HTML chép bản gốc: chèn xong là <select>, .term đã bị kit thêm nút, thuộc tính
      set.body.appendChild(it.view);
    }
    it.view.hidden = false;
    var was = dlg.open;
    if (first && !was) { dlg.classList.add('is-wait'); setTimeout(function () { dlg.classList.remove('is-wait'); }, 250); }   // đợi dựng xong, đo xong mới trồi lên: tấm không đổi chiều cao khi đang hiện
    Kit.modal.open(dlg);
    set.body.scrollTop = it.top || 0;
    if (!was) it.btn.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    if (location.hash !== '#' + it.id) history.replaceState(history.state, '', '#' + it.id);
    if (first) Kit.mount(it.view).then(function () { fit(set); setTimeout(function () { if (set.cur === it) fit(set, true); }, 450); if (!it.top) set.body.scrollTop = 0; Kit.emit('gallery', { open: true, id: it.id, view: it.view }); });
    else {
      if (it.stale) { it.stale = false; Kit.emit('theme', { dark: document.documentElement.getAttribute('data-theme') === 'dark' }); }   // theme đã đổi lúc hình đang ẩn: vẽ lại khi đo được
      fit(set);
      Kit.emit('gallery', { open: true, id: it.id, view: it.view });
    }
    last = set;
  }
  function find() { var id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* hash hỏng */ } return byId[id]; }

  function build(root) {
    Kit.$$('[data-k-gallery]', root).forEach(function (g) {
      if (g.classList.contains('k-gallery')) return;
      var name = g.getAttribute('data-k-gallery');
      g.classList.add('k-gallery');
      sets[name] = sets[name] || { items: [], cur: null, dlg: null };
      Kit.$$(':scope > template', g).forEach(function (t) { item(t, sets[name]); });
    });
  }
  return {
    mount: build,
    open: function (id) { if (byId[id]) show(byId[id]); },
    close: function () { if (last) Kit.modal.close(last.dlg); },
    init: function () {
      build();
      Kit.on('modal', function (d) {
        var set = null, outer = null;
        Object.keys(sets).forEach(function (k) { var s = sets[k]; if (s.dlg && s.dlg === d.el) set = s; else if (s.dlg && s.dlg.open) outer = s; });   // lưới nằm trong một tấm khác: đóng tấm trong thì về tấm ngoài
        if (d.open || !set) return;
        if (byId[location.hash.slice(1)] === set.cur) history.replaceState(history.state, '', outer ? '#' + outer.cur.id : location.pathname + location.search);
        last = outer || set;
        set.cur.btn.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        set.cur.btn.focus({ preventScroll: true });
        Kit.emit('gallery', { open: false, id: set.cur.id, view: set.cur.view });
      });
      Kit.on('theme', function () {
        Object.keys(byId).forEach(function (k) { var it = byId[k]; if (it.view && !it.view.getClientRects().length) it.stale = true; });
      });
      addEventListener('hashchange', function () {
        var it = find();
        if (it) show(it); else if (last && last.dlg.open) Kit.modal.close(last.dlg);
      });
      // Link #id bấm khi hash đang đúng là id ấy (không có hashchange).
      document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="#"]'), it = a && byId[a.getAttribute('href').slice(1)];
        if (it && location.hash === a.getAttribute('href')) show(it);
      });
      // Link sâu: đợi trang chạy xong JS của hình (KIT_READY) rồi mới mở.
      Kit.on('ready', function () {
        var it = find();
        if (it) show(it);
        // Lúc rảnh: nạp sẵn module các hình cần, để lần bấm đầu mở ngay.
        (window.requestIdleCallback || setTimeout)(function () { Object.keys(byId).forEach(function (k) { if (!byId[k].view) Kit.prepare(byId[k].tpl.content); }); });
      });
    }
  };
});
