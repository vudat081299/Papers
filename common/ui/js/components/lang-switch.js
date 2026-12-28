/* components/lang-switch.js — nút chuyển ngôn ngữ của trang có nhiều bản dịch (css/components/lang-switch.css).
   Khai báo: <html lang="en" data-k-langs="en vi">, ngôn ngữ đầu là mặc định. kit.js chọn ngôn ngữ trước lần vẽ đầu: ?lang= → localStorage 'hub-lang' → mặc định.
   Nút: <div class="k-btn-group k-lang" role="group" data-k-lang> với các <button data-k-lang-to="vi">.
   Chữ của khung: mỗi bản một phần tử [data-k-in="vi"] (CSS ẩn bản kia); data-k-in-vi="…" trên <title>, <meta>, hoặc phần tử có aria-label: chữ thay thế.
   Bấm nút: nhớ lựa chọn, bỏ ?lang= khỏi địa chỉ (giữ #neo), rồi đổi bài ngay tại chỗ, không tải lại trang. File của bản kia tải sẵn khi trang rảnh.
   Lần đầu dựng bài mới: content → Kit.mount → chạy lại KIT_READY của trang (Kit.rerun), nên hàm KIT_READY chỉ được dựng thứ nằm trong bài. Lần sau tráo hai bài đã dựng: quiz, thanh trượt còn nguyên.
   Chỗ đang đọc giữ theo khối nằm ở mép đọc, nên hai bản phải cùng khung. Khối gập đang mở thì mở theo.
   Trang không đủ điều kiện (nhiều chỗ gắn nội dung, chưa tải xong, lỗi mạng): tải lại trang, giữ chỗ theo hai id gần nhất.
   Phát k:lang {lang}. Phần tử ngoài bài có chữ do JS viết thì nghe sự kiện này để viết lại.
   Xuất: Kit.langSwitch.set('vi'). Ngôn ngữ đang chọn: Kit.lang; danh sách: Kit.langs (không có trên trang một ngôn ngữ). */
Kit.define('lang-switch', function (Kit) {
  'use strict';
  var KEY = 'hub-lang', PLACE = 'hub-lang-place', NEAR = 8;
  var root = document.documentElement;
  var MARKS = '.k-part[id], .k-section[id], .k-article :is(h2, h3, h4, figure, details)[id]';

  function line() { return parseFloat(getComputedStyle(root).scrollPaddingTop) || 0; }
  function top(e) { return e.getBoundingClientRect().top; }
  function shown(e) { return e && e.getClientRects().length > 0; }
  function folds() { return Kit.$$('.k-article details'); }

  /* ---------- chỗ đang đọc ---------- */
  function place(focus) {
    var y = line(), all = Kit.$$(MARKS).filter(shown).map(function (e) { return [e.id, top(e) - y]; }), i = 0;
    while (i < all.length && all[i][1] <= 2) i++;
    var art = Kit.$('.k-article');
    return { path: location.pathname, y: scrollY, before: all.slice(Math.max(0, i - NEAR), i).reverse(), after: all.slice(i, i + NEAR),
      end: art ? art.getBoundingClientRect().bottom - y : 0, open: folds().map(function (d) { return d.open ? 1 : 0; }), focus: focus };
  }
  function find(list) {
    for (var i = 0; i < list.length; i++) { var e = document.getElementById(list[i][0]); if (shown(e)) return { e: e, at: list[i][1] }; }
    return null;
  }
  /** Số px còn phải cuộn để tới đúng chỗ cũ. */
  function gap(p) {
    var a = find(p.before), b = find(p.after), art = Kit.$('.k-article');
    if (!a) return p.y - scrollY;
    var a1 = top(a.e), b0 = b ? b.at : p.end, b1 = b ? top(b.e) : art.getBoundingClientRect().bottom;
    return a1 + (b0 > a.at ? -a.at / (b0 - a.at) * (b1 - a1) : 0) - line();
  }
  function restore() {
    var p = null;
    try { p = JSON.parse(sessionStorage.getItem(PLACE)); sessionStorage.removeItem(PLACE); } catch (e) { /* bộ nhớ bị chặn */ }
    if (!p || p.path !== location.pathname) { root.classList.remove('k-lang-hold'); return; }
    /* Trả lại chế độ thường khi rời trang; trả sớm hơn thì trình duyệt cuộn về số px cũ. */
    addEventListener('pagehide', function () { history.scrollRestoration = 'auto'; }, { once: true });
    Kit.on('content-ready', function () {
      folds().forEach(function (d, i) { if (p.open[i]) d.open = true; });
      Kit.anchor.start(4000, function () { return gap(p); });
    });
    Kit.on('ready', function () {
      Kit.anchor.settle();
      root.classList.remove('k-lang-hold');
      var b = p.focus && Kit.$('[data-k-lang-to="' + Kit.lang + '"]');
      if (b) b.focus({ preventScroll: true });
    });
  }

  /* ---------- chuyển tại chỗ ----------
     Bài của ngôn ngữ kia dựng một lần rồi giữ lại. Bài không hiện nằm trong một shadow root ẩn: vẫn gắn vào trang nên hình không ngừng theo dõi
     cỡ và theme, mà querySelector, getElementById của trang không thấy nó, nên id của hai bài không đụng nhau. */
  var views = {}, files = {}, shell = null, store = null, busy = false, next = null;
  function able() { return shell && document.documentElement.classList.contains('k-ready'); }
  function file(lang) {
    return files[lang] = files[lang] || Kit.content.read(shell.getAttribute('data-k-content').replace('{lang}', lang)).catch(function (e) { delete files[lang]; throw e; });
  }
  function keep(node) {
    if (!store) {
      var host = Kit.h('div', { hidden: '', 'aria-hidden': 'true' });
      document.body.appendChild(host);
      store = host.attachShadow({ mode: 'closed' });
    }
    store.appendChild(node);
  }
  /* Chỗ đang đọc: đường đi từ bài tới khối nhỏ nhất nằm ở mép đọc, tính bằng số thứ tự; hai bản cùng khung nên đi lại được trên bản kia. */
  var WHOLE = 'p, li, tr, h1, h2, h3, h4, blockquote, figure, summary, .k-formula, .k-math';
  function reading(art) {
    var y = line(), n = art, path = [];
    if (scrollY < 8 || top(art) > y) return null;                            // đầu trang: giữ nguyên số px
    while (!n.matches(WHOLE)) {
      var kids = n.children, i = 0, r = null;
      for (; i < kids.length; i++) { r = kids[i].getBoundingClientRect(); if (r.height && r.bottom > y) break; }
      if (i === kids.length) break;
      path.push([i, kids.length]);
      n = kids[i];
      if (r.top > y) break;                                                 // mép đọc nằm ở khoảng trống ngay trên khối này
    }
    var b = n.getBoundingClientRect();
    return { path: path, off: b.top > y ? b.top - y : 0, part: b.top > y || !b.height ? 0 : (y - b.top) / b.height };
  }
  /** Số px còn phải cuộn để khối ấy của bài mới nằm đúng chỗ. */
  function away(art, p) {
    var n = art;
    p.path.every(function (s) { if (n.children.length !== s[1]) return false; n = n.children[s[0]]; return true; });
    var b = n.getBoundingClientRect();
    return b.top + b.height * p.part - p.off - line();
  }
  function sameFolds(from, to) {
    var a = Kit.$$('details', from), b = Kit.$$('details', to);
    if (a.length === b.length) a.forEach(function (d, i) { if (b[i].open !== d.open) b[i].open = d.open; });
  }
  function speak(to) {
    Kit.lang = root.lang = to;
    if (to === 'vi') root.setAttribute('data-k-ui', 'vi'); else root.removeAttribute('data-k-ui');
    words();
    Kit.$$('[data-k-lang]').forEach(function (b) { if (b._kShow) b._kShow(to); });
    Kit.emit('lang', { lang: to });
  }
  /* Nhường cho trình duyệt vẽ một lần: chữ hiện ngay, hình dựng tiếp sau. Tab đang ẩn thì không có lần vẽ nào, nên có hạn giờ. */
  function breath() {
    return new Promise(function (done) {
      var t = setTimeout(done, 100);
      requestAnimationFrame(function () { clearTimeout(t); setTimeout(done, 0); });
    });
  }
  function swap(to, data) {
    var old = Kit.$('.k-article[data-k-content]'), at = reading(old), art = views[to], fresh = !art, y = scrollY;
    if (Kit.tooltip && Kit.tooltip.hide) Kit.tooltip.hide(true);
    if (fresh) art = shell.cloneNode(true);
    views[Kit.lang] = old;
    old.parentNode.insertBefore(art, old);
    keep(old);
    speak(to);
    Kit.anchor.start(fresh ? 4000 : 600, function () { return at ? away(art, at) : y - scrollY; });      // người đọc tự cuộn thì thôi canh
    if (fresh) Kit.content.render(Kit.content.shaped(data, art), art);
    sameFolds(old, art);
    if (Kit.toc) Kit.toc.rebuild();
    if (Kit.expand) Kit.expand.mount();
    Kit.anchor.settle();
    if (!fresh) return Promise.resolve();
    return breath().then(function () { return Kit.mount(art); }).then(breath).then(function () { return Kit.rerun(breath); }).then(function () {
      sameFolds(old, art);
      views[to] = art;
      Kit.anchor.settle();
    });
  }

  function remember(to) {
    var u = new URL(location.href), saved = false;
    Kit.store.set(KEY, to);
    try { saved = !Kit.sandbox && localStorage.getItem(KEY) === to; } catch (e) { /* bộ nhớ bị chặn */ }
    if (saved) u.searchParams.delete('lang'); else u.searchParams.set('lang', to);      // không nhớ được thì ngôn ngữ nằm trong địa chỉ
    return u.href;
  }
  function reload(to, focus) {
    var url = remember(to);
    try { sessionStorage.setItem(PLACE, JSON.stringify(place(focus))); } catch (e) { /* mất chỗ đang đọc, vẫn chuyển được */ }
    addEventListener('pagehide', function () { history.scrollRestoration = 'manual'; });      // sau trình nghe của restore(), nếu có
    if (url !== location.href) history.replaceState(history.state, '', url);
    location.reload();
  }
  function set(to, focus) {
    if (!Kit.langs || Kit.langs.indexOf(to) < 0) return;
    if (busy) { next = to; return; }                                        // đang dựng bài: xong mới chuyển tiếp
    if (to === Kit.lang) return;
    if (!able()) { reload(to, focus); return; }
    busy = true;
    (views[to] ? Promise.resolve() : file(to)).then(function (data) {
      var url = remember(to);
      if (url !== location.href) history.replaceState(history.state, '', url);
      return swap(to, data);
    }).then(function () {
      busy = false;
      var n = next; next = null;
      if (n) set(n, focus);
    }).catch(function (e) {
      console.error('Kit.langSwitch:', e);
      busy = false; next = null;
      if (navigator.onLine === false && Kit.lang !== to) return;             // mất mạng: tải lại chỉ ra trang lỗi, nên ở yên
      reload(to, focus);
    });
  }

  function words() {
    var attr = 'data-k-in-' + Kit.lang;
    Kit.langs.forEach(function (l) {
      Kit.$$('[data-k-in-' + l + ']').forEach(function (e) {
        var name = e.tagName === 'TITLE' ? '' : e.tagName === 'META' ? 'content' : 'aria-label';
        if (e._kWords == null) e._kWords = name ? e.getAttribute(name) : e.textContent;       // chữ viết sẵn trong HTML: bản mặc định
        var t = e.getAttribute(attr); if (t == null) t = e._kWords;
        if (!name) document.title = t; else if (t != null) e.setAttribute(name, t);
      });
    });
  }
  function build(box) {
    if (box._kLang) return;
    box._kLang = true;
    var btns = Kit.$$('[data-k-lang-to]', box);
    function show(to) { btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k-lang-to') === to)); }); }
    box._kShow = show;
    show(Kit.langs ? Kit.lang : btns[0].getAttribute('data-k-lang-to'));
    btns.forEach(function (b) {
      b.addEventListener('click', function (e) {
        var to = b.getAttribute('data-k-lang-to');
        if (Kit.langs) set(to, e.detail === 0); else show(to);       // trang không khai báo data-k-langs (ô mẫu trong kit.html): chỉ đổi nút
      });
    });
  }
  function mount(scope) { Kit.$$('[data-k-lang]', scope).forEach(build); }
  return {
    set: function (to) { set(to); },
    mount: mount,
    init: function () {
      if (Kit.langs) {
        words(); restore();
        var arts = Kit.$$('[data-k-content]');                              // chuyển tại chỗ khi trang có đúng một bài, viết đủ các ngôn ngữ; không thì tải lại
        if (arts.length === 1 && arts[0].matches('.k-article') && /\{lang\}/.test(arts[0].getAttribute('data-k-content'))) shell = arts[0].cloneNode(true);
        Kit.on('ready', function () {
          if (!shell) return;
          (window.requestIdleCallback || setTimeout)(function () { Kit.langs.forEach(function (l) { if (l !== Kit.lang) file(l).catch(function () {}); }); });
        });
      }
      mount(document);
    }
  };
});
