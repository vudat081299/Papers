/* pages/js/tennis-dashboard-swing-list.js — danh sách cú của trang Swing: cú trong nhóm, cú lẻ, cú không thấy giật. Bấm một dòng thì chọn cú.
   U.swingList(đổi(danh sách)) → {el, update(View, Part, danh sách), draw()}. View, Part: tennis-dashboard-swing-groups.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, PAGE = 60;
  /** Phút trong buổi, để không lẫn với giờ trong ngày: “min 21:43”, quá một giờ thì “min 65:10”. */
  U.minute = function (s) { s = Math.max(0, Math.round(s)); return 'min ' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); };
  U.swingList = function (change) {
    var h = U.h, card = U.card('Strokes', { cls: 'td-list' }), rows = new Map(), all = [], shown = PAGE, bar = h('div', { class: 'td-list__bar' }), box = h('div', { class: 'td-list__rows', role: 'group', 'aria-label': 'Strokes in this list', tabindex: '-1' });
    card.stage.append(bar, box);
    function row(s) {
      var m = W.measure(U.wristPath(s)), b = h('button', { class: 'td-line', type: 'button', lang: 'en', 'aria-pressed': 'false', onclick: function () { TD.app.pick(TD.app.sel === s ? null : s); } }, [
        h('span', null, [h('b', null, U.day(s.s.start)), ' · ' + U.minute(s.t)]), h('span', { class: 'td-line__out' }, s.outcome === 'missing' ? '' : U.OUT[s.outcome]), s.snap == null ? h('span', { class: 'k-chip k-chip--outline' }, 'No jolt') : h('span', { class: 'td-line__v' }, m.speed.toFixed(1) + ' m/s'), h('span', { class: 'td-line__v' }, m.way.toFixed(1) + ' m'), h('span', { class: 'td-line__v' }, Math.round(m.pull) + ' g')]);
      rows.set(s, b);
      return b;
    }
    function fill() {
      rows.clear();
      box.replaceChildren.apply(box, all.slice(0, shown).map(row).concat(all.length > shown ? [U.btn('Show ' + Math.min(PAGE, all.length - shown) + ' more', function () { shown += PAGE; fill(); }, { cls: 'k-btn--ghost' })] : []));
      if (!all.length) box.append(h('p', { class: 'td-none' }, U.T.swing.list.none));
      mark();
    }
    function mark() { rows.forEach(function (b, s) { b.setAttribute('aria-pressed', String(s === TD.app.sel)); }); }
    return {
      el: card.el,
      update: function (view, part, what) {
        var items = [['group', 'Group ' + part.group.letter], ['odd', 'One-offs (' + view.odd.length + ')'], ['blind', 'No jolt (' + view.blind.length + ')']];
        bar.replaceChildren(U.seg('Which strokes', items, what, change));
        all = (what === 'group' ? part.strokes : view[what]).slice().reverse(); shown = PAGE;
        box.scrollTop = 0; fill();
        card.title.textContent = U.KIND[view.kind].label + ' strokes';
        card.note(U.T.swing.list[what]);
      },
      draw: mark
    };
  };
})();
