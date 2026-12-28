/* core/lint.js — chỉ nạp khi trang mở ở máy (localhost, 127.0.0.1, file://; xem kit.js): báo ở console các lỗi viết hay gặp. Trang đã đăng không có file này.
   Component gọi: if (Kit.lint) Kit.lint('tabs', '3 tabs but 2 panels', el). Mỗi câu chỉ báo một lần cho một phần tử.
   Kit.lint.json(data, need) → {data, report()}: data bọc bằng Proxy để biết trường nào của JSON không ai đọc (gõ sai tên, đặt sai khối).
   need: {loại khối: ['trường', 'a|b' (có một trong hai)]}. */
(function (Kit) {
  'use strict';
  var said = new WeakMap(), page = {};
  Kit.lint = function (where, msg, el) {
    var k = where + msg, key = el || page, s = said.get(key) || said.set(key, new Set()).get(key);
    if (s.has(k)) return;
    s.add(k);
    if (el) console.warn('Kit.' + where + ': ' + msg, el); else console.warn('Kit.' + where + ': ' + msg);
  };
  Kit.lint.json = function (root, need) {
    var read = new WeakMap(), made = new WeakMap();
    function wrap(o) {
      if (!o || typeof o !== 'object') return o;
      if (made.has(o)) return made.get(o);
      var keys = new Set(), p = new Proxy(o, {
        get: function (t, k) { keys.add(k); return Object.prototype.hasOwnProperty.call(t, k) ? wrap(t[k]) : t[k]; },
        has: function (t, k) { keys.add(k); return k in t; }
      });
      read.set(o, keys); made.set(o, p);
      return p;
    }
    function name(o) { return o.type ? '"' + o.type + '"' + (o.id ? ' #' + o.id : '') : 'item'; }
    function walk(o, path) {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) { o.forEach(function (x, i) { walk(x, path + '[' + i + ']'); }); return; }
      var keys = read.get(o);
      if (!keys) return;                       // cả khối không được dựng: chỗ khác đã báo
      if (typeof o.type === 'string' && need[o.type]) need[o.type].forEach(function (f) {
        if (!f.split('|').some(function (k) { return o[k] != null; })) Kit.lint('content', name(o) + ' needs ' + f.split('|').map(function (k) { return '"' + k + '"'; }).join(' or ') + ' (' + path + ')');
      });
      Object.keys(o).forEach(function (k) {
        if (!keys.has(k)) Kit.lint('content', 'field "' + k + '" of ' + name(o) + ' is not used: wrong name, or it does nothing here (' + path + ')');
        else walk(o[k], path + '.' + k);
      });
    }
    return { data: wrap(root), report: function () { walk(Array.isArray(root) ? root : root.blocks, Array.isArray(root) ? '' : 'blocks'); } };
  };
  // Hình dựng từ dữ liệu mà không component nào nhận: gõ sai "name", hoặc trang chưa gắn kit.js của ngành. Trang chỉ hiện khung trắng nên phải nói ra.
  document.addEventListener('k:ready', function () {
    document.querySelectorAll('figure.k-viz:not(.is-ready) > script[type="application/json"]').forEach(function (s) {
      console.error('Kit: no component built this figure (' + s.parentNode.className + '). Wrong "name", or the page lacks the field kit: fields/<field>/kit.css and kit.js', s.parentNode);
    });
  });
})(window.Kit);
