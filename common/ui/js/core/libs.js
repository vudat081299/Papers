/* core/libs.js — một chỗ duy nhất khai báo thư viện ngoài (CDN) và font ngoài, kèm adapter nạp chúng.
   Page và component không ghi URL ngoài: thêm mục ở LIBS / FONTS dưới đây rồi gọi Kit.lib(name) / Kit.font(name).
   Thêm thư viện: ghim version, URL đúng bản đó, SRI sha384 của từng file:
     curl -sL <url> | openssl dgst -sha384 -binary | openssl base64 -A
   Xuất: Kit.lib(name) → Promise (nạp css + js một lần, js theo thứ tự, có integrity; xong khi mọi global có mặt),
         Kit.libs (registry, chỉ đọc), Kit.font(name) (preconnect + stylesheet), Kit.fonts, Kit.embeds (nơi nhúng video được phép).
   Node (common/ui/tools/smoke.cjs) require file này để lấy danh sách host được phép: require(...).hosts. */
(function (root) {
  'use strict';
  var JSD = 'https://cdn.jsdelivr.net/npm/';
  /* name: { version, provider, css: [{url, integrity}], js: [{url, integrity}] (nạp theo thứ tự), globals: tên trên window phải có sau khi nạp }.
     Font của KaTeX nằm theo đường tương đối trong katex.min.css, nên tự tải từ cùng CDN. */
  var LIBS = {
    katex: {
      version: '0.19.1',
      provider: 'jsdelivr',
      license: 'MIT',
      css: [
        { url: JSD + 'katex@0.19.1/dist/katex.min.css', integrity: 'sha384-WwGtaC6ywCHxA5cstpj/3+xIZvTez8dq2IcBQaXRkenHZ7FVVq1ZROtURwfbtTlG' }
      ],
      js: [
        { url: JSD + 'katex@0.19.1/dist/katex.min.js', integrity: 'sha384-a1WQdjRj162i159OYq041X6I4K8NenkrI09LlPmiHg0YOb7CR+wJOraXwK9abpnE' }
      ],
      globals: ['katex']
    },
    marked: {
      version: '18.4.4',
      provider: 'jsdelivr',
      license: 'MIT',
      js: [
        { url: JSD + 'marked@18.4.4/lib/marked.umd.js', integrity: 'sha384-jNEnTuqSGgoM4cVRjeXME34uTqvv20hwdAqBzDjqmbTZwzOIJeKLFnuBpgC8yIYU' }
      ],
      globals: ['marked']
    },
    dompurify: {
      version: '3.5.2',
      provider: 'jsdelivr',
      license: 'MPL-2.0 OR Apache-2.0',
      js: [
        { url: JSD + 'dompurify@3.5.2/dist/purify.min.js', integrity: 'sha384-Zde7GXYEqivtf6MDEdlJYlSvFw8HvMuFNe97MxA/ZaALvsMNSB/+vUheqcIZyTlL' }
      ],
      globals: ['DOMPurify']
    },
    xlsx: {   /* SheetJS. Gói xlsx trên npm dừng ở 0.18.5, còn CVE-2023-30533 và CVE-2024-22363; @e965/xlsx đăng lại bản chính thức 0.20.3 đã vá. */
      version: '0.20.3',
      provider: 'jsdelivr',
      license: 'Apache-2.0',
      js: [
        { url: JSD + '@e965/xlsx@0.20.3/dist/xlsx.full.min.js', integrity: 'sha384-EnyY0/GSHQGSxSgMwaIPzSESbqoOLSexfnSMN2AP+39Ckmn92stwABZynq1JyzdT' }
      ],
      globals: ['XLSX']
    }
  };
  /* name: { provider: 'google', family: '<tham số family của css2>' }. Google Fonts trả CSS động nên không có SRI.
     Ví dụ: inter: { provider: 'google', family: 'Inter:wght@400;600;700' } → Kit.font('inter'). */
  var FONTS = {
    'be-vietnam-pro': { provider: 'google', family: 'Be Vietnam Pro:wght@400;500;600' },
    'space-grotesk': { provider: 'google', family: 'Space Grotesk:wght@600;700' },
    'jetbrains-mono': { provider: 'google', family: 'JetBrains Mono:wght@500' }
  };
  var FONT_HOSTS = { google: ['fonts.googleapis.com', 'fonts.gstatic.com'] };

  /* Video nhúng (figure.k-media[data-k-embed]): chỉ tải khi người đọc bấm, nên host không nằm trong hosts() — smoke báo lỗi nếu trang tự tải.
     name: { host, url: hàm(id) }. Dùng: js/components/media.js. */
  var EMBEDS = {
    youtube: { host: 'youtube-nocookie.com', url: function (id) { return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0'; } },
    vimeo: { host: 'player.vimeo.com', url: function (id) { return 'https://player.vimeo.com/video/' + encodeURIComponent(id) + '?autoplay=1&dnt=1'; } }
  };

  function hosts() {
    var out = {};
    Object.keys(LIBS).forEach(function (k) {
      (LIBS[k].css || []).concat(LIBS[k].js || []).forEach(function (f) { out[new URL(f.url).host] = 1; });
    });
    Object.keys(FONTS).forEach(function (k) { (FONT_HOSTS[FONTS[k].provider] || []).forEach(function (h) { out[h] = 1; }); });
    return Object.keys(out);
  }

  if (typeof module === 'object' && module.exports) { module.exports = { libs: LIBS, fonts: FONTS, embeds: EMBEDS, hosts: hosts() }; return; }

  var Kit = root.Kit;
  var freeze = function (o) {
    Object.keys(o).forEach(function (k) { if (o[k] && typeof o[k] === 'object') freeze(o[k]); });
    return Object.freeze(o);
  };
  Kit.libs = freeze(LIBS);
  Kit.fonts = freeze(FONTS);
  Kit.embeds = freeze(EMBEDS);

  /* Một thẻ <script> / <link> ngoài, có integrity + crossorigin; lỗi mạng hoặc sai SRI → reject.
     Script async = true: CDN chậm không chặn hàng đợi script của kit (base-url.js nạp module async = false);
     thứ tự các file của một thư viện giữ bằng chuỗi promise trong Kit.lib. Tải xong một url thì nhớ, lỗi thì quên để thử lại. */
  var tags = {};
  function tag(kind, f) {
    if (tags[f.url]) return tags[f.url];
    return (tags[f.url] = new Promise(function (ok, fail) {
      var el = document.createElement(kind === 'css' ? 'link' : 'script');
      if (kind === 'css') { el.rel = 'stylesheet'; el.href = f.url; } else { el.src = f.url; el.async = true; }
      if (f.integrity) el.integrity = f.integrity;
      el.crossOrigin = 'anonymous';
      el.referrerPolicy = 'no-referrer';
      el.onload = function () { ok(); };
      el.onerror = function () {
        delete tags[f.url];
        if (el.parentNode) el.parentNode.removeChild(el);
        fail(new Error('cannot load ' + f.url));
      };
      document.head.appendChild(el);
    }));
  }
  function present(globals) { return (globals || []).every(function (g) { return !!root[g]; }); }

  var loading = {};
  /** Kit.lib('katex', {timeout}).then(…): nạp một lần; reject (kèm console.error) khi không nạp được, trang tự chọn cách lùi.
      timeout (ms, mặc định 8000; 0 = đợi mãi): CDN treo quá hạn thì reject với e.timeout = true, việc nạp vẫn chạy tiếp.
      Muốn dùng khi nó tới muộn: Kit.lib(name, {timeout: 0}).then(…).
      Promise bị reject không được nhớ: gọi lại sau khi mạng trở lại thì nạp lại. */
  Kit.lib = function (name, o) {
    var L = LIBS[name], ms = o && o.timeout != null ? o.timeout : 8000;
    if (!L) return Promise.reject(new Error('Kit.lib: unknown library "' + name + '" (declare it in common/ui/js/core/libs.js)'));
    var p = fetchLib(name, L);
    if (!ms || present(L.globals)) return p;
    return new Promise(function (ok, fail) {
      var t = setTimeout(function () {
        var e = new Error('no answer from the CDN after ' + ms / 1000 + ' s');
        e.timeout = true;
        console.error('Kit.lib(' + name + '@' + L.version + '): ' + e.message);
        fail(e);
      }, ms);
      p.then(function (v) { clearTimeout(t); ok(v); }, function (e) { clearTimeout(t); fail(e); });
    });
  };
  function fetchLib(name, L) {
    if (loading[name]) return loading[name];
    if (present(L.globals)) return (loading[name] = Promise.resolve(L));
    var css = (L.css || []).map(function (f) { return tag('css', f); });
    var js = (L.js || []).reduce(function (p, f) { return p.then(function () { return tag('js', f); }); }, Promise.resolve());
    loading[name] = Promise.all(css.concat(js)).then(function () {
      if (!present(L.globals)) throw new Error('globals missing: ' + L.globals.join(', '));
      return L;
    }).catch(function (e) {
      console.error('Kit.lib(' + name + '@' + L.version + '): ' + e.message);
      delete loading[name];
      throw e;
    });
    return loading[name];
  }

  var fontDone = {};
  /** Kit.font('inter'): chèn preconnect + stylesheet một lần. Font lỗi thì trình duyệt dùng font dự phòng của token. */
  Kit.font = function (name) {
    var F = FONTS[name];
    if (!F) { console.error('Kit.font: unknown font "' + name + '" (declare it in common/ui/js/core/libs.js)'); return; }
    if (fontDone[name]) return;
    fontDone[name] = true;
    if (F.provider === 'google') {
      FONT_HOSTS.google.forEach(function (h) {
        if (document.querySelector('link[rel="preconnect"][href="https://' + h + '"]')) return;
        var p = document.createElement('link');
        p.rel = 'preconnect'; p.href = 'https://' + h;
        if (h === 'fonts.gstatic.com') p.crossOrigin = 'anonymous';
        document.head.appendChild(p);
      });
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = 'https://fonts.googleapis.com/css2?family=' + F.family.replace(/ /g, '+') + '&display=swap';
      document.head.appendChild(l);
    }
  };
  /* <html data-k-font="be-vietnam-pro space-grotesk">: nạp ngay từ <head>; token chữ đổi theo ở css/tokens/typography.css. */
  (document.documentElement.getAttribute('data-k-font') || '').split(/\s+/).filter(Boolean).forEach(Kit.font);
})(typeof window !== 'undefined' ? window : this);
