/* core/tex.js — luật nhận biết công thức trong chữ, một chỗ cho cả HTML (math.js), JSON (content.js) và bộ quét (loader.js).
   $…$ là công thức khi: sau $ mở là một ký tự không phải khoảng trắng; $ đóng đứng ngay sau một ký tự không phải khoảng trắng và không đứng trước chữ số.
   Nên "giá $5, sau tăng lên $6" là chữ. $ trong {…} của TeX không đóng công thức. Khối: $$…$$, \[…\]; trong dòng: \(…\). \$ là dấu $ thường.
   Xuất: Kit.tex.end(s, i) → chỉ số ngay sau công thức mở ở i, hoặc -1; Kit.tex.split(s) → [{text} | {tex, display} | {dollar: true}];
         Kit.tex.scan(root) → {math, esc}: chữ trong root có công thức, có \$ không (bỏ qua SKIP); Kit.tex.SKIP: bộ chọn vùng không đọc công thức. */
(function (Kit) {
  'use strict';
  var SKIP = 'code, pre, script, noscript, style, textarea, option, svg, .k-nomath, .katex';
  function close(s, i, mark) {   // vị trí của mark ngoài mọi {…}, bỏ qua \x
    for (var k = i, depth = 0; k < s.length; k++) {
      if (depth <= 0 && s.startsWith(mark, k)) return k;
      if (s[k] === '\\') k++;
      else if (s[k] === '{') depth++;
      else if (s[k] === '}') depth--;
    }
    return -1;
  }
  function find(s, i) {
    var k;
    if (s[i] === '\\' && (s[i + 1] === '(' || s[i + 1] === '[')) {
      k = close(s, i + 2, s[i + 1] === '(' ? '\\)' : '\\]');
      return k < 0 ? null : { end: k + 2, tex: s.slice(i + 2, k), display: s[i + 1] === '[' };
    }
    if (s[i] !== '$') return null;
    if (s[i + 1] === '$') {
      k = close(s, i + 2, '$$');
      return k < 0 ? null : { end: k + 2, tex: s.slice(i + 2, k), display: true };
    }
    if (i + 1 >= s.length || /\s/.test(s[i + 1])) return null;
    k = close(s, i + 1, '$');
    return k < 0 || /\s/.test(s[k - 1]) || /\d/.test(s[k + 1] || '') ? null : { end: k + 1, tex: s.slice(i + 1, k), display: false };
  }
  function split(s) {
    var out = [], buf = '', i = 0;
    function flush() { if (buf) out.push({ text: buf }); buf = ''; }
    while (i < s.length) {
      if (s[i] === '\\' && s[i + 1] === '$') { flush(); out.push({ dollar: true }); i += 2; continue; }
      var m = s[i] === '$' || s[i] === '\\' ? find(s, i) : null;
      if (m) { flush(); out.push({ tex: m.tex, display: m.display }); i = m.end; continue; }
      if (s[i] === '$' && s[i + 1] === '$') { buf += s[i++]; }
      buf += s[i++];
    }
    flush();
    return out;
  }
  function scan(root) {
    var r = { math: false, esc: false };
    if (!/\$|\\[(\[]/.test(root.textContent)) return r;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      var n = w.currentNode;
      if (!/\$|\\[(\[]/.test(n.data) || (n.parentElement && n.parentElement.closest(SKIP))) continue;
      split(n.data).forEach(function (p) { if (p.dollar) r.esc = true; else if (p.tex != null) r.math = true; });
      if (r.math && r.esc) break;
    }
    return r;
  }
  Kit.tex = { SKIP: SKIP, split: split, scan: scan, end: function (s, i) { var m = find(s, i); return m ? m.end : -1; } };
})(window.Kit);
