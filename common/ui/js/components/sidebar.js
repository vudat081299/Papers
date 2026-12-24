/* components/sidebar.js — cột bên thu gọn được (css/components/sidebar.css).
   <div class="k-sidebar-layout"><aside class="k-sidebar" id="files" aria-label="Files">
     <div class="k-sidebar__head"><p class="k-sidebar__title">Files</p></div><div class="k-sidebar__body">…</div></aside>
     <div class="k-sidebar-layout__main">…</div></div>
   Kit thêm: nút thu gọn ở đầu cột, thanh hẹp, mép kéo đổi bề rộng, và khi màn hẹp mà trang không có nút mở nào thì một nút ở đầu phần chính.
   aside: data-k-sidebar="rail | hide" (thu gọn còn thanh hẹp, hay ẩn hẳn: cần một nút data-k-sidebar-toggle, thiếu thì lùi về rail), data-k-off (bắt đầu ở dạng thu gọn),
   data-k-store="khoá" (nhớ bề rộng, trạng thái), data-k-min="180", data-k-max="420", data-k-resize="off".
   button[data-k-sidebar-toggle="id"] ở bất kỳ đâu: thu gọn / mở; màn hẹp thì mở tấm trượt trái.
   Mép kéo: chuột, chạm, ← → (Shift: bước lớn), Home End, bấm đúp về bề rộng ban đầu.
   Tấm trượt dùng Kit.modal: bẫy focus, Esc, bấm lớp mờ. Chọn file trong cây hoặc bấm link trong cột thì tấm tự đóng.
   Xuất: Kit.sidebar.toggle(id | el), open, close, width(id, px?), state(id) → {open, narrow, width}. Phát k:sidebar {el, open, narrow, width}. */
Kit.define('sidebar', function (Kit) {
  'use strict';
  var all = [], bound = false, NARROW = matchMedia('(max-width: 760px)');

  function get(x) { x = typeof x === 'string' ? document.getElementById(x) : x; return x && x._kSidebar; }
  function toggles(s) { return Kit.$$('[data-k-sidebar-toggle]').filter(function (b) { return b.getAttribute('data-k-sidebar-toggle') === s.el.id; }); }
  function shown(s) { return s.narrow ? !!(s.dialog && s.dialog.open) : !s.off; }
  function save(s) { if (s.store) Kit.store.set(s.store, JSON.stringify({ w: s.w, off: s.off })); }
  function maxW(s) { return Math.max(s.min, Math.min(s.max, Math.round(s.box.clientWidth * .6))); }
  function announce(s) {
    var o = shown(s);
    toggles(s).forEach(function (b) { b.setAttribute('aria-expanded', String(o)); });
    Kit.emit('sidebar', { el: s.el, open: o, narrow: s.narrow, width: s.w });
  }
  function draw(s) {
    s.box.classList.toggle('is-off', s.off);
    s.box.classList.toggle('is-narrow', s.narrow);
    if (s.w) s.box.style.setProperty('--k-sidebar-w', Math.min(s.w, maxW(s)) + 'px');
    else s.box.style.removeProperty('--k-sidebar-w');
    if (s.grip && !s.narrow && !s.off) {
      var w = Math.round(s.el.offsetWidth);
      s.grip.setAttribute('aria-valuemin', s.min);
      s.grip.setAttribute('aria-valuemax', maxW(s));
      s.grip.setAttribute('aria-valuenow', w);
      s.grip.setAttribute('aria-valuetext', w + ' pixels');
    }
  }
  function setOff(s, off) {
    if (s.off === off) return;
    var inside = s.el.contains(document.activeElement);
    s.off = off;
    clearTimeout(s.timer);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {      // chuyển bề rộng chỉ lúc này: kéo mép, đổi cỡ màn không bị trễ
      s.el.classList.add('is-moving');
      void s.el.offsetWidth;
      s.timer = setTimeout(function () { s.el.classList.remove('is-moving'); }, 280);
    }
    draw(s); save(s); announce(s);
    /* Nút vừa bấm biến mất: đưa focus sang nút làm việc ngược lại. */
    var to = off ? (s.hide ? toggles(s).filter(function (b) { return b.getClientRects().length; })[0] : s.expand) : s.fold;
    if (inside && to) requestAnimationFrame(function () { to.focus({ preventScroll: true }); });
  }

  /* ---------- tấm trượt ---------- */
  function drawer(s) {
    if (!s.dialog) {
      s.dialog = Kit.h('dialog', { class: 'k-modal k-modal--side', 'data-k-modal': 'sheet', 'aria-label': s.el.getAttribute('aria-label') || 'Sidebar' }, Kit.h('div', { class: 'k-modal__panel' }));
      document.body.appendChild(s.dialog);
      s.dialog.addEventListener('close', function () { home(s); announce(s); });
    }
    if (s.dialog.open) return;
    scrolls(s, function () { s.dialog.firstChild.appendChild(s.el); });
    s.fold.innerHTML = Kit.icon('close');
    s.fold.setAttribute('aria-label', 'Close'); s.fold.title = 'Close';
    Kit.modal.open(s.dialog);
    announce(s);
  }
  function home(s) {
    if (s.el.parentNode === s.box) return;
    scrolls(s, function () { s.box.insertBefore(s.el, s.box.firstChild); });
    foldIcon(s);
  }
  /* Dời phần tử thì chỗ cuộn về 0: nhớ rồi trả lại. */
  function scrolls(s, move) {
    var at = Kit.$$('.k-sidebar__body, .k-tree__body', s.el).map(function (e) { return [e, e.scrollTop || +e.dataset.kTop || 0]; });
    move();
    at.forEach(function (a) { a[0].dataset.kTop = a[1]; });
    requestAnimationFrame(function () { at.forEach(function (a) { if (a[0].clientHeight) { a[0].scrollTop = a[1]; delete a[0].dataset.kTop; } }); });
  }
  function foldIcon(s) { s.fold.innerHTML = Kit.icon('sidebar'); s.fold.setAttribute('aria-label', 'Collapse sidebar'); s.fold.title = 'Collapse sidebar'; }

  function toggle(s, want) {
    var o = shown(s);
    if (want === o) return;
    if (!s.narrow) setOff(s, o);
    else if (o) Kit.modal.close(s.dialog);
    else drawer(s);
  }

  /* ---------- mép kéo ---------- */
  function grip(s) {
    var g = s.grip = Kit.h('div', { class: 'k-sidebar__grip', role: 'separator', tabindex: 0, 'aria-orientation': 'vertical', 'aria-label': 'Resize sidebar', 'aria-controls': s.el.id, title: 'Drag to resize, double-click to reset' }), from = null;
    function to(w) { s.w = Math.round(Kit.clamp(w, s.min, maxW(s))); draw(s); }
    function end() { if (!from) return; from = null; g.classList.remove('is-drag'); s.box.classList.remove('is-drag'); save(s); announce(s); }
    g.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      from = { x: e.clientX, w: s.el.offsetWidth };
      g.setPointerCapture(e.pointerId);
      g.classList.add('is-drag'); s.box.classList.add('is-drag');
    });
    g.addEventListener('pointermove', function (e) { if (from) to(from.w + e.clientX - from.x); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { g.addEventListener(n, end); });
    g.addEventListener('dblclick', function () { s.w = 0; draw(s); save(s); announce(s); });
    g.addEventListener('keydown', function (e) {
      var w = s.el.offsetWidth, d = e.shiftKey ? 64 : 16, k = { ArrowLeft: w - d, ArrowRight: w + d, Home: s.min, End: s.max }[e.key];
      if (k == null) return;
      e.preventDefault();
      to(k); save(s); announce(s);
    });
    s.el.appendChild(g);
  }

  function build(el) {
    var box = el.parentElement;
    if (el._kSidebar || !box.classList.contains('k-sidebar-layout')) return;
    el.id = el.id || Kit.uid('k-sidebar');
    var s = el._kSidebar = { el: el, box: box, store: el.getAttribute('data-k-store'), off: el.hasAttribute('data-k-off'), w: 0, min: +el.getAttribute('data-k-min') || 180, max: +el.getAttribute('data-k-max') || 420 };
    var saved = {}, head = Kit.$(':scope > .k-sidebar__head', el), title = Kit.$('.k-sidebar__title', el), name = el.getAttribute('aria-label') || (title && title.textContent.trim()) || 'Sidebar';
    if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', name);
    if (s.store) try { saved = JSON.parse(Kit.store.get(s.store)) || {}; } catch (e) { /* dữ liệu cũ hỏng: bỏ qua */ }
    if (typeof saved.off === 'boolean') s.off = saved.off;
    if (saved.w > 0) s.w = Kit.clamp(+saved.w, s.min, s.max);
    var btns = toggles(s);
    s.hide = el.getAttribute('data-k-sidebar') === 'hide' && btns.length > 0;
    if (!s.hide) el.setAttribute('data-k-sidebar', 'rail');
    btns.forEach(function (b) {
      b.setAttribute('aria-controls', el.id);
      if (!b.childElementCount && !b.textContent.trim()) b.innerHTML = Kit.icon('sidebar');
      if (!b.textContent.trim() && !b.hasAttribute('aria-label')) b.setAttribute('aria-label', 'Toggle sidebar');
    });
    if (!head) { head = Kit.h('div', { class: 'k-sidebar__head' }, Kit.h('p', { class: 'k-sidebar__title' }, name)); el.insertBefore(head, el.firstChild); }
    s.fold = Kit.h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', onclick: function () { toggle(s); } });
    head.appendChild(s.fold);
    foldIcon(s);
    if (!s.hide) {
      var rail = Kit.$(':scope > .k-sidebar__rail', el), own = !!rail;
      if (!rail) { rail = Kit.h('div', { class: 'k-sidebar__rail' }); el.appendChild(rail); }
      s.expand = Kit.h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'aria-label': 'Expand sidebar', title: 'Expand sidebar', html: Kit.icon('sidebar'), onclick: function () { toggle(s, true); } });
      rail.insertBefore(s.expand, rail.firstChild);
      if (!own) rail.appendChild(Kit.h('span', { class: 'k-sidebar__spine', 'aria-hidden': 'true' }, name));
    }
    if (el.getAttribute('data-k-resize') !== 'off') grip(s);
    var main = Kit.$(':scope > .k-sidebar-layout__main', box);
    if (!btns.length && main) main.insertBefore(Kit.h('button', { class: 'k-btn k-btn--sm k-sidebar__open', type: 'button', 'data-k-sidebar-toggle': el.id, 'aria-controls': el.id, 'aria-haspopup': 'dialog', html: Kit.icon('sidebar') }, name), main.firstChild);
    /* Trong tấm trượt: chọn xong thì đóng. */
    el.addEventListener('click', function (e) { if (s.narrow && e.target.closest('.k-sidebar__body a[href]') && !e.defaultPrevented) toggle(s, false); });
    function fit() {
      var narrow = NARROW.matches || box.clientWidth > 0 && box.clientWidth < 480;
      if (narrow !== s.narrow) {
        s.narrow = narrow;
        if (!narrow && s.dialog && s.dialog.open) s.dialog.close();
        draw(s); announce(s);
      } else draw(s);
    }
    fit();
    new ResizeObserver(fit).observe(box);
    NARROW.addEventListener('change', fit);
    all.push(s);
  }
  function mount(root) { Kit.$$('.k-sidebar', root).forEach(build); }
  function api(fn) { return function (x, v) { var s = get(x); if (!s) { console.warn('Kit.sidebar: not a sidebar', x); return undefined; } return fn(s, v); }; }
  return {
    mount: mount,
    toggle: api(function (s) { toggle(s); }), open: api(function (s) { toggle(s, true); }), close: api(function (s) { toggle(s, false); }),
    width: api(function (s, px) { if (px != null) { s.w = px ? Kit.clamp(Math.round(px), s.min, s.max) : 0; draw(s); save(s); } return s.el.offsetWidth; }),
    state: api(function (s) { return { open: shown(s), narrow: s.narrow, width: s.el.offsetWidth }; }),
    init: function () {
      mount(document);
      if (bound) return;
      bound = true;
      document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k-sidebar-toggle]'), s = b && get(b.getAttribute('data-k-sidebar-toggle'));
        if (s) toggle(s);
      });
      Kit.on('tree', function (d) { if (d.type === 'select') all.forEach(function (s) { if (s.narrow && s.el.contains(d.el)) toggle(s, false); }); });
    }
  };
});
