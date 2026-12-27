/* pages/js/json-analysis-diff.js — so hai cây JSON. Không đụng DOM.
   Khoá của object xếp theo bảng chữ cái trước khi so, nên thứ tự khoá không tính là khác. Khoá trùng: lần thứ n so với lần thứ n. Mảng so theo vị trí.
   Xuất: JA.diff(a, b) → {rows, stats: {onlyA, onlyB, changed}}.
   Hàng: {depth, status: same | del | add | chg, a, b, open, diff, ref}; a, b: null hoặc {key, text, t, comma, mark: [đầu, cuối]}. open: hàng mở ngoặc, diff: bên trong có khác; ref: hàng mở của hàng đóng ngoặc. */
(function (root) {
  'use strict';
  var JA = root.JA = root.JA || {};
  function text(x) { return x.t === 'str' ? JSON.stringify(x.v) : JA.scalar(x); }
  function same(a, b) { return a.t === b.t && (a.t === 'num' ? JA.numKey(a.raw) === JA.numKey(b.raw) : text(a) === text(b)); }
  function kids(x) {                                                    // → [{id, key, node}]; id phân biệt các lần của một khoá trùng
    var n = new Map();
    if (x.t === 'arr') return x.children.map(function (c, i) { return { id: i, key: null, node: c }; });
    return x.children.map(function (c) { var k = n.get(c.key) || 0; n.set(c.key, k + 1); return { id: c.key + '\u0000' + k, key: c.key, node: c.node }; });
  }
  function byKey(a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; }

  JA.diff = function (a, b) {
    var rows = [], stats = { onlyA: 0, onlyB: 0, changed: 0 }, stack = [];
    function touch() { stack.forEach(function (o) { o.diff = true; }); }
    function put(depth, status, l, r) { var o = { depth: depth, status: status, a: l, b: r }; rows.push(o); return o; }
    function side(x, key, depth, comma, status) {                       // cả một nhánh chỉ có ở một bên
      function one(c) { put(depth, status, status === 'del' ? c : null, status === 'add' ? c : null); }
      if (!x.children) return one({ key: key, text: text(x), t: x.t, comma: comma });
      var o = x.t === 'obj' ? '{}' : '[]', list = kids(x);
      if (!list.length) return one({ key: key, text: o, comma: comma });
      one({ key: key, text: o[0] });
      if (x.t === 'obj') list.sort(byKey);
      list.forEach(function (c, i) { side(c.node, c.key, depth + 1, i < list.length - 1, status); });
      one({ key: null, text: o[1], comma: comma });
    }
    function only(x, key, depth, comma, status) { stats[status === 'del' ? 'onlyA' : 'onlyB']++; touch(); side(x, key, depth, comma, status); }
    function pair(x, y, key, depth, comma) {
      if (!x.children && !y.children) {
        var p = text(x), q = text(y), l = { key: key, text: p, t: x.t, comma: comma }, r = { key: key, text: q, t: y.t, comma: comma };
        if (same(x, y)) return put(depth, 'same', l, r);
        var i = 0, j = 0, m = Math.min(p.length, q.length);
        while (i < m && p[i] === q[i]) i++;
        while (j < m - i && p[p.length - 1 - j] === q[q.length - 1 - j]) j++;
        l.mark = [i, p.length - j]; r.mark = [i, q.length - j];
        stats.changed++; touch();
        return put(depth, 'chg', l, r);
      }
      if (x.t !== y.t) { only(x, key, depth, comma, 'del'); only(y, key, depth, comma, 'add'); return; }
      var o = x.t === 'obj' ? '{}' : '[]', head = put(depth, 'same', { key: key, text: o[0] }, { key: key, text: o[0] });
      var L = kids(x), R = kids(y), all = new Map();
      L.forEach(function (c) { all.set(c.id, { id: c.id, key: c.key, l: c.node }); });
      R.forEach(function (c) { var e = all.get(c.id); if (e) e.r = c.node; else all.set(c.id, { id: c.id, key: c.key, r: c.node }); });
      all = Array.from(all.values());
      if (x.t === 'obj') all.sort(byKey);
      head.open = true; stack.push(head);
      all.forEach(function (c, i) {
        var more = i < all.length - 1;
        if (c.l && c.r) pair(c.l, c.r, c.key, depth + 1, more); else only(c.l || c.r, c.key, depth + 1, more, c.l ? 'del' : 'add');
      });
      stack.pop();
      put(depth, 'same', { key: null, text: o[1], comma: comma }, { key: null, text: o[1], comma: comma }).ref = head;
    }
    pair(a, b, null, 0, false);
    return { rows: rows, stats: stats };
  };
  if (typeof module === 'object' && module.exports) module.exports = JA;
})(typeof window !== 'undefined' ? window : globalThis);
