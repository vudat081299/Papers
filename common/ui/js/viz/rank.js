/* viz/rank.js — danh sách xếp hạng đổi thứ tự bằng nút ↑ ↓ (người chấm xếp câu trả lời, độ ưu tiên…).
   const r = V.rank(parent, items, {label, onChange, perCol});  r.get() → [id…];  r.set(items)
     perCol: n — màn rộng thì xếp thành cột, n mục một cột.
     items: chuỗi, hoặc {id, label, note, color}. onChange(ids) gọi sau mỗi lần đổi chỗ; focus đi theo mục vừa chuyển. CSS: .k-rank ở viz-marks.css. */
(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h;
  V.rank = function (parent, items, o) {
    o = o || {};
    var ol = h('ol', { class: 'k-rank' + (o.perCol ? ' k-rank--cols' : ''), style: o.perCol ? '--k-rank-rows: ' + o.perCol : null, 'aria-label': o.label || 'Ranking, best first' });
    function norm(l) { return l.map(function (x) { return typeof x === 'object' ? x : { id: x, label: x }; }); }
    function ids() { return items.map(function (x) { return x.id; }); }
    function btn(i, d) {
      return h('button', { class: 'k-icbtn k-icbtn--sm', type: 'button', 'aria-label': 'Move ' + (items[i].label || items[i].id) + (d < 0 ? ' up' : ' down'), disabled: i + d < 0 || i + d >= items.length,
        onclick: function () {
          var t = items[i]; items[i] = items[i + d]; items[i + d] = t;
          paint();
          var b = ol.children[i + d].querySelectorAll('button'), f = b[d < 0 ? 0 : 1];
          (f.disabled ? b[d < 0 ? 1 : 0] : f).focus();
          if (o.onChange) o.onChange(ids());
        } }, d < 0 ? '↑' : '↓');
    }
    function paint() {
      V.clear(ol);
      items.forEach(function (x, i) {
        ol.appendChild(h('li', { class: 'k-rank__item', style: x.color ? '--c: ' + V.css(x.color) : null }, [
          h('span', { class: 'k-rank__n' }, String(i + 1)), h('span', { class: 'k-rank__t' }, [h('b', null, x.label == null ? x.id : x.label), x.note ? h('span', null, x.note) : null]), btn(i, -1), btn(i, 1)]));
      });
    }
    items = norm(items); paint();
    parent.appendChild(ol);
    return { el: ol, get: ids, set: function (l) { items = norm(l); paint(); } };
  };
})(window.Kit);
