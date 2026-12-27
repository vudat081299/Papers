/* pages/js/json-analysis-search.js — tìm trong cây JSON: chữ thường, regex, đường dẫn. Không đụng DOM.
   Xuất: JA.query(raw, mode) → {active, mode, re, segs, error}; mode: text | regex | path.
         JA.find(root, query) → {count, hits: Set, keep: Set}: nút khớp, và mọi nút phải hiện (tổ tiên của nút khớp, cả nhánh con của nút khớp).
         JA.ranges(text, query) → [[đầu, cuối], …] đoạn cần tô trong một chuỗi. */
(function (root) {
  'use strict';
  var JA = root.JA = root.JA || {};

  /* a.b[0]["tên có dấu chấm"].*.** → ['a','b','0','tên có dấu chấm','*','**']; $ ở đầu (JSONPath) bỏ đi. */
  function segments(raw) {
    var out = [], re = /\[\s*(?:"([^"]*)"|'([^']*)'|([^\]]*))\s*\]?|([^.[\]]+)/g, m;
    raw = raw.replace(/^\$(?=\.|\[|$)/, '');
    while ((m = re.exec(raw))) {
      var s = m[1] != null ? m[1] : m[2] != null ? m[2] : (m[3] != null ? m[3] : m[4]).trim();
      if (s) out.push({ text: s.toLowerCase(), any: s === '*' && !m[1] && !m[2], deep: s === '**' && !m[1] && !m[2] });
    }
    return out;
  }
  JA.query = function (raw, mode) {
    raw = (raw || '').trim();
    if (!raw) return { active: false };
    if (mode === 'path') { var segs = segments(raw); return segs.length ? { active: true, mode: mode, segs: segs } : { active: false }; }
    try { return { active: true, mode: mode, re: new RegExp(mode === 'regex' ? raw : raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi') }; } catch (e) { return { active: true, mode: mode, error: e.message }; }
  };
  /* Khớp hết đường dẫn; riêng đoạn cuối khớp theo chữ đầu, nên gõ tới đâu ra tới đó: user.co → user.code. */
  function onPath(path, segs, p, s) {
    if (s === segs.length) return p === path.length;
    var g = segs[s];
    if (g.deep) { for (var k = p; k <= path.length; k++) if (onPath(path, segs, k, s + 1)) return true; return false; }
    if (p >= path.length) return false;
    var key = String(path[p]).toLowerCase();
    return (g.any || (s === segs.length - 1 ? key.indexOf(g.text) === 0 : key === g.text)) && onPath(path, segs, p + 1, s + 1);
  }
  function has(text, re) { re.lastIndex = 0; return re.test(text); }

  JA.find = function (node, q) {
    var hits = new Set(), keep = new Set(), path = [];
    (function walk(x, key, under) {
      var hit = q.mode === 'path' ? path.length > 0 && onPath(path, q.segs, 0, 0) : (typeof key === 'string' && has(key, q.re)) || (!x.children && has(JA.scalar(x), q.re));
      var show = hit || under;
      if (hit) hits.add(x);
      if (x.children) x.children.forEach(function (c, i) {
        var k = x.t === 'obj' ? c.key : i;
        path.push(k);
        if (walk(c.node || c, k, hit || under)) show = true;
        path.pop();
      });
      if (show) keep.add(x);
      return show;
    })(node, null, false);
    return { count: hits.size, hits: hits, keep: keep };
  };
  JA.ranges = function (text, q) {
    var out = [], m;
    if (!q || !q.re) return out;
    q.re.lastIndex = 0;
    while (out.length < 200 && (m = q.re.exec(text))) { if (m[0]) out.push([m.index, m.index + m[0].length]); else q.re.lastIndex++; }
    return out;
  };
  if (typeof module === 'object' && module.exports) module.exports = JA;
})(typeof window !== 'undefined' ? window : globalThis);
