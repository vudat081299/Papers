/* viz/rank.js — danh sách xếp hạng: kéo hàng tới chỗ mới, hoặc bấm nút ↑ ↓ (người chấm xếp câu trả lời, độ ưu tiên…).
   const r = V.rank(parent, items, {label, onChange, perCol, hot});  r.get() → [id…];  r.set(items)
     perCol: n — màn rộng thì xếp thành cột, n mục một cột (chỉ còn nút, không kéo).
     items: chuỗi, hoặc {id, label, note, color, score}; label là phần tử DOM thì thêm name (chữ, cho trình đọc màn hình). score: 0…1 — thanh điểm trong hàng; danh sách có số âm (−1…1) thì mọi thanh mọc từ vạch 0 ở giữa, âm sang trái. hot(id, ids) → true: hàng cần chú ý (màu --c2).
     onChange(ids) gọi sau mỗi lần đổi chỗ; focus đi theo mục vừa chuyển. Chuột kéo cả hàng; ngón tay kéo ở số thứ hạng (phần còn lại để cuộn trang). CSS: .k-rank ở viz-marks.css. */
(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h;
  V.rank = function (parent, items, o) {
    o = o || {};
    var ol = h('ol', { class: 'k-rank' + (o.perCol ? ' k-rank--cols' : ' k-rank--drag'), style: o.perCol ? '--k-rank-rows: ' + o.perCol : null, 'aria-label': o.label || 'Ranking, best first' });
    function norm(l) { return l.map(function (x) { return typeof x === 'object' ? x : { id: x, label: x }; }); }
    /** Thanh điểm; signed: danh sách có số âm, vạch 0 nằm giữa. */
    function meter(v, signed) {
      var k = 100 * Kit.clamp(v, signed ? -1 : 0, 1), w = Math.abs(k) / (signed ? 2 : 1);
      return h('span', { class: 'k-rank__m' + (signed ? ' k-rank__m--signed' : ''), 'aria-hidden': 'true' }, h('i', { class: k < 0 ? 'is-neg' : null, style: 'width: ' + w.toFixed(1) + '%' }));
    }
    function ids() { return items.map(function (x) { return x.id; }); }
    function calm() { return matchMedia('(prefers-reduced-motion: reduce)').matches; }
    function swap(i, j) { var t = items[i]; items[i] = items[j]; items[j] = t; }
    function btn(i, d) {
      return h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost', type: 'button', 'aria-label': 'Move ' + (items[i].name || items[i].label || items[i].id) + (d < 0 ? ' up' : ' down'), disabled: i + d < 0 || i + d >= items.length,
        onclick: function () {
          var was = tops();
          swap(i, i + d); paint(); slide(was);
          var b = ol.children[i + d].querySelectorAll('button'), f = b[d < 0 ? 0 : 1];
          (f.disabled ? b[d < 0 ? 1 : 0] : f).focus();
          if (o.onChange) o.onChange(ids());
        } }, d < 0 ? '↑' : '↓');
    }
    function rows() { return Kit.$$('.k-rank__item', ol); }
    function tops() { var t = {}; rows().forEach(function (li) { t[li.__id] = li.offsetTop + ',' + li.offsetLeft; }); return t; }
    /** Hàng trượt từ chỗ cũ sang chỗ mới. */
    function slide(was, skip) {
      if (calm()) return;
      rows().forEach(function (li) {
        var p = (was[li.__id] || '').split(','), dy = p[0] - li.offsetTop, dx = p[1] - li.offsetLeft;
        if (li !== skip && (dx || dy)) li.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' });
      });
    }
    function dress(li, i) {   // phần đổi theo thứ hạng
      li.firstChild.textContent = String(i + 1);
      li.classList.toggle('is-hot', !!(o.hot && o.hot(li.__id, ids())));
    }
    function paint() {
      var signed = items.some(function (x) { return x.score < 0; });
      V.clear(ol);
      items.forEach(function (x, i) {
        var li = h('li', { class: 'k-rank__item', style: x.color ? '--c: ' + V.css(x.color) : null }, [
          h('span', { class: 'k-num k-rank__n' }), h('span', { class: 'k-rank__t' }, [h('span', { class: 'k-rank__w' }, [h('b', null, x.label == null ? x.id : x.label), x.note ? h('span', null, x.note) : null]),
            x.score == null ? null : meter(x.score, signed)]), btn(i, -1), btn(i, 1)]);
        li.__id = x.id; dress(li, i); ol.appendChild(li);
      });
    }
    /* Kéo: hàng đi theo con trỏ, chỗ trống kẻ đứt; qua giữa hàng bên cạnh thì đổi chỗ ngay. */
    if (!o.perCol) ol.addEventListener('pointerdown', function (e) {
      var li = e.target.closest('.k-rank__item'), n = items.length;
      if (!li || e.button || e.target.closest('button') || (e.pointerType !== 'mouse' && !e.target.closest('.k-rank__n'))) return;
      e.preventDefault();
      var y0 = e.clientY, top0 = li.offsetTop, slot = h('li', { class: 'k-rank__slot', 'aria-hidden': 'true' }), moved = false;
      function place() { slot.style.top = li.offsetTop + 'px'; slot.style.height = li.offsetHeight + 'px'; }
      ol.appendChild(slot); place(); li.classList.add('is-drag'); li.setPointerCapture(e.pointerId);
      function move(ev) {
        var L = rows(), i = L.indexOf(li), y = Kit.clamp(top0 + ev.clientY - y0, L[0].offsetTop - 6, L[n - 1].offsetTop + 6), j = i;
        if (i && y < L[i - 1].offsetTop + L[i - 1].offsetHeight / 2 - 4) j = i - 1;
        else if (i < n - 1 && y + li.offsetHeight > L[i + 1].offsetTop + L[i + 1].offsetHeight / 2 + 4) j = i + 1;
        if (j !== i) {
          var was = tops(); swap(i, j); moved = true;
          ol.insertBefore(L[j], j < i ? li.nextSibling : li);   // dời hàng kia: hàng đang kéo rời DOM là mất pointer capture
          rows().forEach(dress); slide(was, li); place();
          if (o.onChange) o.onChange(ids());
        }
        li.style.transform = 'translateY(' + (y - li.offsetTop) + 'px) rotate(-.7deg)';
      }
      function end() {
        li.removeEventListener('pointermove', move); li.removeEventListener('lostpointercapture', end);
        slot.remove(); li.classList.remove('is-drag'); li.style.transform = '';
        if (moved) paint();   // nút ↑ ↓ theo thứ hạng mới
      }
      li.addEventListener('pointermove', move); li.addEventListener('lostpointercapture', end);
    });
    items = norm(items); paint();
    parent.appendChild(ol);
    return { el: ol, get: ids, set: function (l) { items = norm(l); paint(); } };
  };
})(window.Kit);
