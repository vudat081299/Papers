/* glossary/core.js — kho thuật ngữ cho tooltip. Hai tầng: "base" (thuật ngữ chung của kit, glossary/common-terms.js)
   và "page" (thuật ngữ riêng của một page/khoá). Tầng page thắng khi trùng khoá.
   Trang thêm thuật ngữ bằng MỘT trong hai cách, đặt trước hay sau kit.js đều được (tra cứu đọc lại lúc rê chuột):
     window.GLOSSARY = Object.assign(window.GLOSSARY || {}, { "kv-cache": { en: "KV Cache", vi: "…", short: "…" } });
     Kit.glossary.add({ … })      // chỉ khi Kit đã sẵn sàng (trong KIT_READY)
   Trang nhiều ngôn ngữ (html[data-k-langs]): mỗi mục viết đủ các bản, { capital: { en: { en, short }, vi: { en, vi, short } } }; chỉ bản đang chọn được dùng, chuyển ngôn ngữ thì đọc lại.
   Đang ở tiếng khác tiếng Việt: bỏ qua tầng base, vì tầng ấy viết tiếng Việt.
   Khuôn một mục: README.md, mục Glossary. Xuất: Kit.glossary.get(key|text), add(obj), addBase(obj), all("page" = chỉ tầng page), href(entry). */
Kit.define('glossary', function (Kit) {
  'use strict';
  var base = {}, page = {}, alias = {}, seen = null, seenCount = -1, lang = Kit.lang;
  function key(k) { return Kit.slug(String(k || '').replace(/\(.*?\)/g, '')); }
  function put(store, obj) {
    Object.keys(obj || {}).forEach(function (k) {
      var e = obj[k];
      if (e && Kit.langs && typeof e[Kit.lang] === 'object') e = e[Kit.lang];                      // mục viết đủ các ngôn ngữ: {en: {…}, vi: {…}}
      if (!e || typeof e !== 'object') return;
      var id = key(k);
      store[id] = Object.assign({}, store[id] || {}, e, { key: id });
      (e.aliases || []).concat([e.en || '']).forEach(function (a) { var ak = key(a); if (a && ak !== id && !alias[ak]) alias[ak] = id; });
    });
  }
  function absorb() {
    if (lang !== Kit.lang) { lang = Kit.lang; page = {}; alias = {}; seen = null; put(base, Object.assign({}, base)); }   // vừa chuyển ngôn ngữ: bỏ bản cũ, đọc lại window.GLOSSARY
    var g = window.GLOSSARY;
    if (!g || typeof g !== 'object') return;
    var n = Object.keys(g).length;
    if (g === seen && n === seenCount) return;
    seen = g; seenCount = n;
    put(page, g);
  }
  function common() { return Kit.langs && Kit.lang !== 'vi' ? {} : base; }
  function get(k) {
    absorb();
    var id = key(k), a = alias[id];
    var base = common();
    return page[id] || base[id] || (a && (page[a] || base[a])) || null;
  }
  function all(only) {
    absorb();
    var out = {};
    if (only !== 'page') Object.keys(common()).forEach(function (k) { out[k] = base[k]; });
    Object.keys(page).forEach(function (k) { out[k] = page[k]; });
    return Object.keys(out).map(function (k) { return out[k]; })
      .sort(function (x, y) { return (x.en || x.key).localeCompare(y.en || y.key); });
  }
  /** Link "đọc thêm" của một mục: tương đối với gốc khoá (window.COURSE.root) nếu có, không thì gốc repo. */
  function href(e) {
    if (!e || !e.link) return null;
    var r = (window.COURSE && window.COURSE.root) || Kit.root;
    return new URL(e.link, r).href;
  }
  return {
    get: get, all: all, href: href,
    add: function (o) { put(page, o); },
    addBase: function (o) { put(base, o); }
  };
});
