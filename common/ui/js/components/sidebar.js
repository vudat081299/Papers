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
   Cột trái của cả trang (body > aside.k-sidebar[data-k-page], dựng ở js/core/sidenav.js) dùng cùng nút, tấm trượt và hàm: đủ chỗ (--k-dock ở sidebar.css)
   thì ẩn / hiện cột và nhớ ở localStorage 'hub-side'; chật thì mở tấm trượt, không đổi lựa chọn đã nhớ. Phím: Ctrl / ⌘ + B.
   Ô lọc của danh sách link: data-k-filter="Filter lessons…"; thêm data-k-filter-key="Core only" thì có nút chỉ hiện li[data-key]. Lọc không dấu, theo tên, data-find và tên nhóm.
   Xuất: Kit.sidebar.toggle(id | el), open, close, width(id, px?), state(id) → {open, narrow, width}. Phát k:sidebar {el, open, narrow, width}. */
Kit.define('sidebar', function (Kit) {
  'use strict';
  var EASE = 'cubic-bezier(.32,.72,0,1)', all = [], bound = false, NARROW = matchMedia('(max-width: 760px)');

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
    if (s.page) return;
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
    if (s.page) return pageOff(s, off);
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

  /* ---------- cột trái của cả trang ---------- */
  function docked() { return getComputedStyle(document.body).getPropertyValue('--k-dock').trim() === '1'; }
  /* Dòng đang đọc ở đầu màn: cột ẩn / hiện làm chữ xuống dòng lại, giữ đúng dòng ấy ở chỗ cũ tới khi hình vẽ lại xong. Trả về hàm canh lại. */
  function pin() {
    if (scrollY < 8) return function () { /* đang ở đầu trang */ };
    var art = Kit.$('main .k-article') || Kit.$('main'), box = art && art.getBoundingClientRect(), y = Math.max(box ? box.top : 0, Kit.$('.k-nav') ? Kit.$('.k-nav').offsetHeight : 0) + 12, spot = null, part = 0;
    // Đầu màn là một hình: hình co giãn theo bề rộng, nên giữ đúng tỉ lệ của hình ở chỗ ấy.
    var fig = box && document.elementFromPoint(box.left + box.width / 2, y);
    fig = fig && fig.closest('.k-viz');
    if (fig) { spot = fig; part = (y - fig.getBoundingClientRect().top) / fig.offsetHeight; }
    function at() { var b = spot.getBoundingClientRect(); return b.top + part * b.height; }
    for (; box && !spot && y < innerHeight * .6; y += 14) {
      var r = document.caretRangeFromPoint ? document.caretRangeFromPoint(box.left + 24, y) : null, n = r && r.startContainer;
      if (n && n.nodeType === 3 && art.contains(n) && n.data.trim()) spot = r;
      else if (!document.caretRangeFromPoint) { n = document.elementFromPoint(box.left + 24, y); if (n && n !== art && art.contains(n) && n.offsetHeight < innerHeight) spot = n; }
    }
    if (!spot) return function () { /* không có chữ để giữ */ };
    var was = at(), end = performance.now() + 500, evs = ['wheel', 'touchstart', 'keydown', 'mousedown'];
    function stop() { end = 0; evs.forEach(function (t) { removeEventListener(t, stop, true); }); }
    return function fix() {
      if (!end) return;
      if (performance.now() > end) return stop();
      var d = at() - was;
      if (Math.abs(d) >= 1) scrollTo({ top: scrollY + d, behavior: 'instant' });
      requestAnimationFrame(fix);
      if (!fix.on) { fix.on = true; setTimeout(function () { evs.forEach(function (t) { if (end) addEventListener(t, stop, { capture: true, passive: true }); }); }); }
    };
  }
  /* Bố cục đổi một lần duy nhất (hình chỉ vẽ lại một lần), rồi nội dung trượt từ chỗ cũ sang chỗ mới. */
  function pageOff(s, off) {
    var still = matchMedia('(prefers-reduced-motion: reduce)').matches, html = document.documentElement, inside = s.el.contains(document.activeElement);
    var parts = Kit.$$('body > .k-page, body > main, body > .k-footer > .k-footer__in');
    function left(p) { return p.getBoundingClientRect().left; }
    var was = parts.map(left), hold = pin();
    s.off = off;
    clearTimeout(s.timer);
    parts.concat(s.el).forEach(function (p) { if (p._kSlide) { p._kSlide.cancel(); p._kSlide = null; } });
    s.el.classList.toggle('is-leaving', off && !still);
    html.classList.toggle('k-side-off', off);
    hold();
    if (!still) {
      html.classList.add('k-side-moving');
      parts.forEach(function (p, i) { var d = was[i] - left(p); if (d) p._kSlide = p.animate([{ transform: 'translateX(' + d + 'px)' }, { transform: 'none' }], { duration: 260, easing: EASE }); });
      var a = { transform: 'none' }, b = { transform: 'translateX(-100%)' };
      s.el._kSlide = s.el.animate(off ? [a, b] : [b, a], { duration: 260, easing: EASE, fill: off ? 'forwards' : 'none' });
      s.timer = setTimeout(function () {
        s.el.classList.remove('is-leaving'); html.classList.remove('k-side-moving');
        if (s.el._kSlide) s.el._kSlide.cancel();
      }, 270);
    }
    Kit.store.set('hub-side', off ? 'off' : 'on');
    if (!off) Kit.sidenav.reveal(s.el);
    announce(s);
    if (inside && off) focusToggle(s);
  }
  function focusToggle(s) { var b = toggles(s).filter(function (x) { return x.getClientRects().length; })[0]; if (b) b.focus({ preventScroll: true }); }
  function buildPage(el) {
    var s = el._kSidebar = { el: el, box: document.body, page: true, off: document.documentElement.classList.contains('k-side-off'), w: 0 };
    var key = /Mac|iP(hone|ad|od)/.test(navigator.platform) ? '⌘B' : 'Ctrl+B', head = Kit.$(':scope > .k-sidebar__head', el), name = el.getAttribute('data-title') || el.getAttribute('aria-label') || 'Pages';
    if (!head) { head = Kit.h('div', { class: 'k-sidebar__head' }, Kit.h('p', { class: 'k-sidebar__title' }, name)); el.insertBefore(head, el.firstChild); }
    s.fold = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost', type: 'button', onclick: function () { toggle(s, false); } });
    head.insertBefore(s.fold, head.firstChild);
    foldIcon(s);
    finder(el);
    toggles(s).forEach(function (b) {
      b.setAttribute('aria-controls', el.id);
      if (!b.hasAttribute('aria-label') && !b.textContent.trim()) b.setAttribute('aria-label', 'Sidebar');
      if (!b.title) b.title = 'Toggle sidebar (' + key + ')';
      b.setAttribute('aria-keyshortcuts', 'Control+B Meta+B');
    });
    el.addEventListener('click', function (e) { if (s.narrow && e.target.closest('a[href]') && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey) toggle(s, false); });
    function fit() {
      var narrow = !docked();
      if (narrow === s.narrow) return;
      s.narrow = narrow;
      if (!narrow && s.dialog && s.dialog.open) { home(s); s.dialog.close(); }
      if (!narrow) Kit.sidenav.reveal(el);
      announce(s);
    }
    fit();
    addEventListener('resize', fit);
    document.addEventListener('keydown', function (e) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.repeat || (e.key || '').toLowerCase() !== 'b') return;
      var open = Kit.$('dialog[open]:not(.is-closing)');
      if (open && open !== s.dialog || e.target.isContentEditable) return;
      e.preventDefault();
      toggle(s);
    });
    /* Trang quay lại từ bộ nhớ đệm, hoặc tab khác vừa đổi lựa chọn. */
    function sync() { var off = Kit.store.get('hub-side') === 'off'; if (off === s.off) return; s.off = off; document.documentElement.classList.toggle('k-side-off', off); announce(s); }
    addEventListener('storage', function (e) { if (e.key === 'hub-side') sync(); });
    addEventListener('pageshow', function (e) { if (e.persisted) sync(); });
    all.push(s);
  }

  /* ---------- lọc danh sách link ---------- */
  function fold(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' '); }
  function finder(el) {
    var hint = el.getAttribute('data-k-filter'), only = el.getAttribute('data-k-filter-key'), body = Kit.$('.k-sidebar__body', el);
    if (!hint || !body || Kit.$('.k-sidenav__find', el)) return;
    var input = Kit.h('input', { class: 'k-input k-input--sm', type: 'search', placeholder: hint, 'aria-label': hint.replace(/…$/, ''), autocomplete: 'off', spellcheck: 'false' });
    var clear = Kit.h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost k-tree__clear', type: 'button', 'aria-label': Kit.t('Clear filter'), hidden: true, html: Kit.icon('close') });
    var key = only && Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false' }, [Kit.h('i', { class: 'k-sidenav__key', 'aria-hidden': 'true' }), only]);
    var count = Kit.h('span', { class: 'k-sidenav__count', role: 'status' });
    el.insertBefore(Kit.h('div', { class: 'k-sidenav__find' }, [Kit.h('div', { class: 'k-tree__find' }, [Kit.h('span', { html: Kit.icon('search') }).firstChild, input, clear]), Kit.h('div', { class: 'k-sidenav__only' }, [key, count])]), body);
    function run() {
      var words = fold(input.value).split(/\s+/).filter(Boolean), core = !!key && key.getAttribute('aria-pressed') === 'true', on = core || words.length > 0, hits = 0, total = 0;
      function text(li) { return fold([li.getAttribute('data-find') || '', (Kit.$(':scope > .k-sidenav__row, :scope > .k-sidenav__label', li) || li).textContent].join(' ')); }
      Kit.$$('.k-sidenav', body).forEach(function (ul) {
        ul.classList.toggle('is-filtering', on);
        (function walk(box, above) {
          return Array.prototype.reduce.call(box.children, function (any, li) {
            var sub = Kit.$(':scope > ul', li), t = above + ' ' + text(li), show;
            if (sub) {
              show = walk(sub, t);
              var btn = Kit.$(':scope > [aria-expanded]', li);      // đang lọc thì nhóm nào cũng mở; thôi lọc thì về như cũ
              if (btn) btn.setAttribute('aria-expanded', String(on || !sub.hidden));
            }
            else { show = (!core || li.hasAttribute('data-key')) && words.every(function (w) { return t.indexOf(w) >= 0; }); total++; if (show) hits++; }
            li.hidden = !show;
            return any || show;
          }, false);
        })(ul, '');
      });
      clear.hidden = !input.value;
      count.textContent = on ? hits ? hits + ' / ' + total : Kit.t('No matches') : '';
      if (!on) Kit.sidenav.reveal(el); else body.scrollTop = 0;
    }
    input.addEventListener('input', run);
    input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;              // phím của bộ gõ tiếng Việt
      var first = Kit.$$('.k-sidenav a[href]', body).filter(function (a) { return a.getClientRects().length; })[0];
      if (e.key === 'Escape' && input.value) { input.value = ''; run(); }
      else if (e.key === 'ArrowDown' && first) first.focus();
      else if (e.key === 'Enter' && first && input.value) first.click();
      else return;
      e.preventDefault(); e.stopPropagation();
    });
    clear.addEventListener('click', function () { input.value = ''; run(); input.focus(); });
    if (key) key.addEventListener('click', function () { key.setAttribute('aria-pressed', String(key.getAttribute('aria-pressed') !== 'true')); run(); });
  }

  /* ---------- tấm trượt ---------- */
  function drawer(s) {
    if (!s.dialog) {
      s.dialog = Kit.h('dialog', { class: 'k-modal k-modal--side', 'data-k-modal': 'sheet', 'aria-label': s.el.getAttribute('aria-label') || 'Sidebar' }, Kit.h('div', { class: 'k-modal__panel' }));
      document.body.appendChild(s.dialog);
      s.dialog.addEventListener('close', function () { home(s); announce(s); if (s.page && document.activeElement === document.body) focusToggle(s); });
    }
    if (s.dialog.open) return;
    scrolls(s, function () { if (s.page) s.el.replaceWith(s.mark = Kit.h('aside', { class: 'k-sidebar', 'data-k-page': '', hidden: true })); s.dialog.firstChild.appendChild(s.el); });
    if (!s.page) s.fold.innerHTML = Kit.icon('close');
    s.fold.setAttribute('aria-label', 'Close'); s.fold.title = 'Close';
    Kit.modal.open(s.dialog);
    if (s.page) requestAnimationFrame(function () { Kit.sidenav.reveal(s.el); });      // sau khi trả lại chỗ cuộn
    announce(s);
  }
  function home(s) {
    if (s.el.parentNode === s.box) return;
    scrolls(s, function () { if (s.page) s.mark.replaceWith(s.el); else s.box.insertBefore(s.el, s.box.firstChild); });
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
    if (el._kSidebar) return;
    if (el.hasAttribute('data-k-page') && box === document.body) return el.hidden ? undefined : buildPage(el);   // hidden: phần tử giữ chỗ lúc cột đang ở trong tấm trượt, để CSS của trang không đổi
    if (!box.classList.contains('k-sidebar-layout')) return;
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
  function mount(root) { Kit.$$('.k-sidenav', root).forEach(Kit.sidenav.build); Kit.$$('.k-sidebar', root).forEach(build); }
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
