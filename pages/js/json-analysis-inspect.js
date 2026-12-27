/* pages/js/json-analysis-inspect.js — bài gốc với từng chỗ sai được tô; rê, chạm hay Tab tới một chỗ thì tooltip của kit nói đã sửa gì.
   Bài dài hơn LONG ký tự: chỉ hiện quanh các chỗ sửa.
   Xuất: JA.inspect(src, res, T) → Node; T = texts của trang (repairs, tones, inspect…). JA.say(chuỗi, {biến}) điền {biến}. */
(function (root) {
  'use strict';
  var JA = root.JA = root.JA || {}, LONG = 300000, NEAR = 240;
  JA.say = function (s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o && k in o ? typeof o[k] === 'number' ? o[k].toLocaleString('en-US') : o[k] : m; }); };

  JA.inspect = function (src, res, T) {
    var h = root.Kit.h, info = res.notes.filter(function (a) { return a.start == null; }), pos = res.notes.filter(function (a) { return a.start != null; });
    function msg(a) { return JA.say(T.repairs[a.key], a.args); }
    function tipOf(a) { return (T.tones[a.cls] + ': ' + msg(a)).replace(/\$/g, '\uff04'); }      // tooltip của kit đọc $…$ là công thức toán; chữ trong JSON thì không phải
    if (!res.node) return h('p', { class: 'ja-note' }, src.trim() ? T[res.tooDeep ? 'tooDeep' : 'unreadable'] : T.inspectEmpty);
    if (!res.notes.length) return h('p', { class: 'ja-note' }, T.inspectClean);

    /* Đoạn dài đứng trước, đoạn nằm trong nó gộp chung một tooltip. */
    pos.sort(function (a, b) { return a.start - b.start || (a.insert != null) - (b.insert != null) || b.end - a.end; });
    var pre = h('pre', { class: 'ja-src', tabindex: '0', 'aria-label': 'Annotated source' }), at = 0, last = null, full = src.length <= LONG;
    function plain(a, b) {
      if (full || b - a < 2 * NEAR) { pre.append(src.slice(a, b)); return; }
      if (a) pre.append(src.slice(a, a + NEAR));
      pre.append(h('span', { class: 'ja-skip' }, ' ⋯ ' + (b - a - (a ? NEAR : 0) - (b < src.length ? NEAR : 0)).toLocaleString('en-US') + ' chars ⋯ '));
      if (b < src.length) pre.append(src.slice(b - NEAR, b));
    }
    pos.forEach(function (a) {
      var tip = tipOf(a);
      if (last && a.start < at) { last.dataset.tip += '\n' + tip; return; }
      if (a.start > at) plain(at, a.start);
      last = h('mark', { class: 'ja-fix ja-fix--' + a.cls, 'data-tip': tip, tabindex: '0' }, a.insert != null ? a.insert : src.slice(a.start, a.end));
      pre.append(last);
      at = a.end;
    });
    plain(at, src.length);
    return h('div', { class: 'ja-inspect' }, [
      info.length ? h('ul', { class: 'ja-info' }, info.map(function (a) { return h('li', null, msg(a)); })) : null,
      pos.length ? h('p', { class: 'ja-key' }, ['ins', 'removed', 'changed'].map(function (c) { return h('span', null, [h('span', { class: 'ja-fix ja-fix--' + c, 'aria-hidden': 'true' }, 'abc'), ' ' + T.tones[c]]); }).concat(res.capped ? h('span', null, T.capped) : [])) : null,
      pre
    ]);
  };
})(window);
