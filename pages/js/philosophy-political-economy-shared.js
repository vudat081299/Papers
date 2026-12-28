/* philosophy-political-economy-shared.js — mảnh dùng chung của các hình trên trang philosophy-political-economy. Gắn trước các file hình.
   window.PoliticalFigures(Kit) → {
     vi        true khi trang đang ở tiếng Việt
     money(v)  "$27.50", "−$5"; số nguyên không ghi phần lẻ
     color     {c, v, s}: màu của tư bản bất biến, khả biến, giá trị thặng dư, giống nhau ở mọi hình
     group(label, items, onPick)   nhóm nút chọn một, có nhãn → {el, set(giá trị), out(chữ)}; items: [[giá trị, chữ]…]
     note(fig, keys)               vùng chữ đổi theo trạng thái, lấy từ "texts" → {el, show(key), hold()}; hold giữ chiều cao của câu dài nhất
     bar(svg, o)                   thanh ngang ghép nhiều phần, chữ trong phần nào chỉ hiện khi vừa
       o: {x, y, h, k (px mỗi đơn vị), segs: [{v, color, text, open}]}
     names(svg, y, w, items)       hàng tên của các phần: ô màu, ký hiệu, tên, số; items: [{color, sym, name, value}]
   } */
window.PoliticalFigures = function (Kit) {
  'use strict';
  var V = Kit.viz, vi = Kit.lang === 'vi';

  function money(v) {
    var s = V.fmt(Math.abs(v), Math.abs(v - Math.round(v)) < .005 ? 0 : 2);
    return (v < 0 ? '−$' : '$') + s;
  }
  function group(label, items, onPick) {
    var out = Kit.h('output', null, ''), btns = items.map(function (it) {
      return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false', onclick: function () { onPick(it[0]); } }, it[1]);
    });
    return {
      el: Kit.h('div', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, [label + ' ', out]), Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': label }, btns)]),
      set: function (v) { items.forEach(function (it, i) { btns[i].setAttribute('aria-pressed', String(it[0] === v)); }); },
      out: function (s) { out.textContent = s; }
    };
  }
  function note(fig, keys) {
    var p = Kit.h('p', null, ''), el = Kit.h('div', { class: 'k-viz__info', role: 'status' }, Kit.h('div', { class: 'k-viz__fact is-on' }, p)), now = null;
    function paint(key) { p.replaceChildren(V.ui.text(fig, key)); }
    return {
      el: el,
      show: function (key) { if (key !== now) { now = key; paint(key); } },
      hold: function () { V.hold(p, function (snap) { keys.forEach(function (k) { paint(k); snap(); }); if (now) paint(now); }); }
    };
  }
  function bar(svg, o) {
    var total = o.segs.reduce(function (a, s) { return a + s.v; }, 0), g = V.clip(svg, { x: o.x, y: o.y, width: Math.max(1, total * o.k), height: o.h }, svg, 5), x = o.x;
    o.segs.forEach(function (s) {
      var w = s.v * o.k;
      if (w < .5) return;
      V.el('rect', { x: x + .75, y: o.y + .75, width: Math.max(.5, w - 1.5), height: o.h - 1.5, rx: Math.min(4, w / 3), style: { fill: s.open ? 'none' : V.tint(s.color, 34), stroke: V.css(s.color), strokeWidth: 1.5 }, 'stroke-dasharray': s.open ? '4 3' : null }, g);
      if (s.text) {
        var t = V.text(g, x + w / 2, o.y + o.h / 2 + 4, s.text, { 'text-anchor': 'middle', class: 'k-t-strong' });
        if (V.textBox(t).w > w - 6) t.remove();
      }
      x += w;
    });
    return g;
  }
  function names(svg, y, w, items) {
    items.forEach(function (it, i) {
      var x = i * w / items.length + 1, g = V.el('g', null, svg);
      V.el('rect', { x: x, y: y - 9, width: 10, height: 10, rx: 2.5, style: { fill: V.tint(it.color, 34), stroke: V.css(it.color), strokeWidth: 1.5 } }, g);
      V.text(g, x + 16, y, (it.sym ? it.sym + ' = ' : '') + it.value, { class: 'k-t-strong' });
      V.text(g, x, y + 17, it.name, { class: 'k-t-muted' });
    });
  }
  return { vi: vi, money: money, color: { c: 'viz-axis', v: 'c1', s: 'c2' }, group: group, note: note, bar: bar, names: names };
};
