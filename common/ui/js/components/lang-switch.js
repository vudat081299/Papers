/* components/lang-switch.js — nút chuyển ngôn ngữ của trang có nhiều bản dịch (css/components/lang-switch.css).
   Khai báo: <html lang="en" data-k-langs="en vi">, ngôn ngữ đầu là mặc định. kit.js chọn ngôn ngữ trước lần vẽ đầu: ?lang= → localStorage 'hub-lang' → mặc định.
   Nút: <div class="k-btn-group k-lang" role="group" data-k-lang> với các <button data-k-lang-to="vi">.
   Chữ của khung: mỗi bản một phần tử [data-k-in="vi"] (CSS ẩn bản kia); data-k-in-vi="…" trên <title>, <meta>, hoặc phần tử có aria-label: chữ thay thế.
   Bấm nút: nhớ lựa chọn, bỏ ?lang= khỏi địa chỉ (giữ #neo), rồi tải lại trang. Tải lại để mọi module, hình của trang chạy lại từ đầu bằng ngôn ngữ mới.
   Chỗ đang đọc giữ theo id: vị trí tính theo tỉ lệ giữa hai id gần nhất, nên hai bản phải dùng cùng id. Khối gập đang mở thì mở lại, theo thứ tự.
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

  function set(to, focus) {
    if (!Kit.langs || Kit.langs.indexOf(to) < 0 || to === Kit.lang) return;
    var u = new URL(location.href), saved = false;
    Kit.store.set(KEY, to);
    try { saved = !Kit.sandbox && localStorage.getItem(KEY) === to; } catch (e) { /* bộ nhớ bị chặn */ }
    if (saved) u.searchParams.delete('lang'); else u.searchParams.set('lang', to);      // không nhớ được thì ngôn ngữ nằm trong địa chỉ
    try { sessionStorage.setItem(PLACE, JSON.stringify(place(focus))); } catch (e) { /* mất chỗ đang đọc, vẫn chuyển được */ }
    addEventListener('pagehide', function () { history.scrollRestoration = 'manual'; });      // sau trình nghe của restore(), nếu có
    if (u.href !== location.href) history.replaceState(history.state, '', u.href);
    location.reload();
  }

  function words() {
    var attr = 'data-k-in-' + Kit.lang;
    Kit.$$('[' + attr + ']').forEach(function (e) {
      var t = e.getAttribute(attr);
      if (e.tagName === 'TITLE') document.title = t; else if (e.tagName === 'META') e.content = t; else e.setAttribute('aria-label', t);
    });
  }
  function build(box) {
    if (box._kLang) return;
    box._kLang = true;
    var btns = Kit.$$('[data-k-lang-to]', box);
    function show(to) { btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-k-lang-to') === to)); }); }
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
      if (Kit.langs) { words(); restore(); }
      mount(document);
    }
  };
});
