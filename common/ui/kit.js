/* LLM Foundations / Papers — UI kit, file vào (entry + bộ nạp đầu).
   Trang chỉ cần: <script src="<đường-tương-đối>/common/ui/kit.js"></script> (đặt trong <head>; có hay không có defer đều chạy).
   Việc của file này, và chỉ thế:
   1. Tự định vị: lấy thư mục của chính nó từ document.currentScript.src → Kit.base. Không dùng đường dẫn tuyệt đối /…,
      nên chạy được ở file://, python3 -m http.server và GitHub Pages dưới /Papers/.
   2. Đặt theme đã lưu lên <html> ngay (không chớp màu) — chưa lưu thì CSS tự theo hệ điều hành.
      Cột trái người đọc đã ẩn (localStorage 'hub-side') cũng vậy: gắn html.k-side-off trước lần vẽ đầu.
      Trang mẫu trong khung xem thử (html[data-k-sandbox]) không đọc, không ghi lựa chọn của người đọc: core/sandbox.js.
   3. Nạp các file core theo thứ tự; core/loader.js quét trang và chỉ nạp module mà trang có markup tương ứng.
   Module là script thường (không phải ES module) để chạy được cả ở file://. Tài liệu: common/ui/README.md. */
(function () {
  'use strict';
  var me = document.currentScript;
  if (!me) return;
  var Kit = window.Kit = window.Kit || {};
  if (Kit.base) return;                                  // nạp hai lần: bỏ qua
  Kit.version = '1.0.0';
  Kit.base = new URL('.', me.src).href;                  // …/common/ui/
  var box = Kit.sandbox = document.documentElement.hasAttribute('data-k-sandbox');
  try {
    var t = localStorage.getItem('hub-theme');           // khoá chung của mọi page
    if (!box && localStorage.getItem('hub-side') === 'off') document.documentElement.classList.add('k-side-off');   // người đọc đã ẩn cột trái
  } catch (e) { /* bộ nhớ bị chặn: theo hệ điều hành */ }
  /* Chưa chọn (và trang không tự ghi class="dark" / "light") mà hệ điều hành tối: gắn html.dark, để màu trang ghi đè ở html.dark { … } cũng ăn. theme.js theo dõi tiếp. */
  if (t === 'dark' || t === 'light') { document.documentElement.classList.remove('dark', 'light'); document.documentElement.classList.add(t); }
  else if (!/(^| )(dark|light)( |$)/.test(document.documentElement.className) && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.classList.add('dark');
  var dev = /^(localhost|127\.0\.0\.1|\[::1\]|)$/.test(location.hostname);   // mở ở máy: thêm bộ báo lỗi viết (core/lint.js)
  ['js/core/dom.js', 'js/core/tex.js', 'js/core/strings.js', 'js/core/base-url.js', 'js/core/sidenav.js', 'js/core/input-mode.js', 'js/core/libs.js', 'js/core/events.js', 'js/core/storage.js', 'js/core/follow.js', 'js/core/print.js'].concat(dev ? 'js/core/lint.js' : [], box ? 'js/core/sandbox.js' : [], 'js/core/anchor.js', 'js/core/loader.js').forEach(function (f) {
    var s = document.createElement('script');
    s.src = Kit.base + f;
    s.async = false;                                     // script chèn động mà async=false chạy đúng thứ tự chèn
    document.head.appendChild(s);
  });
})();
