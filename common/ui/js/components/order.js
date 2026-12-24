/* components/order.js — sắp thứ tự (css/components/order.css). Viết các mục theo thứ tự ĐÚNG, kit trộn; kéo hàng, hoặc nút ↑ ↓ (V.rank, js/viz/rank.js).
   <div class="k-quiz k-order"><p class="k-quiz__q">…</p><ol class="k-order__items"><li data-note="938">…</li>…</ol><div class="k-quiz__explain">…</div></div>
   data-note: chữ hiện sau khi chấm (năm, số đo dùng để xếp); hai mục cùng data-note đổi chỗ cho nhau vẫn đúng. data-from / data-to trên khung: nhãn đầu và cuối danh sách ("Sớm nhất", "Muộn nhất").
   Điểm = số mục đứng đúng chỗ. */
Kit.define('order', function (Kit) {
  'use strict';
  function setup(q) {
    var src = Kit.$('.k-order__items', q), lis = Kit.$$(':scope > li', src), ask = Kit.$('.k-quiz__q', q);
    if (lis.length < 2) return;
    var items = lis.map(function (li, i) {
      var t = Kit.h('span'); while (li.firstChild) t.appendChild(li.firstChild);
      return { id: i, label: t, name: t.textContent.trim(), note: li.getAttribute('data-note') };
    });
    function same(i, j) { return i === j || !!items[i].note && items[i].note === items[j].note; }
    function mix() { return Kit.exercise.shuffle(items.length).map(function (i) { var x = items[i]; return { id: x.id, label: x.label, name: x.name }; }); }
    var box = Kit.h('div', { class: 'k-order__box' }); src.replaceWith(box);
    function end(name) { var t = q.getAttribute(name); if (t) box.appendChild(Kit.h('p', { class: 'k-order__end' }, t)); }
    end('data-from');
    var rank = Kit.viz.rank(box, mix(), { label: ask.textContent.trim() });
    end('data-to');
    Kit.exercise.setup(q, {
      check: function () {
        var good = 0, now = rank.get(), miss = now.map(function (_, i) { return i; }).filter(function (i) { return !same(now[i], i); });
        now.forEach(function (id, i) {
          var li = rank.el.children[i], ok = same(id, i), x = items[id], to = ok ? id : miss.splice(miss.findIndex(function (k) { return same(id, k); }), 1)[0];
          if (ok) good++;
          li.classList.add(ok ? 'is-right' : 'is-wrong');
          Kit.$$('button', li).forEach(function (b) { b.remove(); });
          li.appendChild(Kit.h('span', { class: 'k-order__res' }, [x.note ? Kit.h('span', { class: 'k-order__note' }, x.note) : null, ok ? Kit.h('b', { 'aria-label': Kit.t('In the right place') }, '✓') : Kit.h('b', { 'aria-label': Kit.t('Right place: {n}', { n: to + 1 }) }, '→ ' + (to + 1))]));
        });
        rank.el.classList.add('is-locked');
        return { score: good, max: items.length };
      },
      reset: function () { rank.el.classList.remove('is-locked'); rank.set(mix()); },
      first: function () { return Kit.$('button:not(:disabled)', rank.el); }
    });
  }
  function all(root) { Kit.$$('.k-order', root).forEach(function (q) { if (!q._kEx) setup(q); }); }
  return { init: function () { all(); }, mount: all };
});
