/* pages/js/tennis-dashboard-ways.js — thẻ “Your swings” ở Overview khi chưa có kết quả: mỗi kiểu cú một ô nhỏ như trang Swing, nhìn từ sau lưng. Bấm một ô để mở đúng nhóm ấy ở trang Swing.
   TD.ui.waysBrief() → {el, update(st)}. Nhóm: TD.groups; nét vẽ: U.paths. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, FEW = 40, MOST = 6, TALL = 168;
  U.waysBrief = function () {
    var h = U.h, T = U.T, card = U.card('Your swings', { cls: 'td-12' }), box = h('div', { class: 'td-ways' }), figs = [];
    card.stage.append(box);
    card.tools.append(U.btn('Open Swing', function () { TD.app.go('swing'); }, { cls: 'k-btn--ghost' }));
    new ResizeObserver(fit).observe(box);

    /** Mọi ô chung một thước để so được cỡ. */
    function fit() { U.oneScale(figs); }
    function tile(e, g, both) {
      var plot = h('span', { class: 'td-group__plot' }), paths = U.some(g.strokes, FEW), kind = U.askKind(e, both), name = U.swingName({ group: g });
      var fig = U.paths(plot, { still: true, h: TALL, label: kind + ', ' + name + ', wrist path seen from behind' });
      fig.look('behind', true);
      figs.push({
        box: plot, tall: TALL, fig: fig,
        scene: {
          hand: e.hand, ghosts: paths, lines: g.mean ? [{ path: g.mean, width: 5, arrow: true }] : [],
          bounds: U.pathBounds(paths.map(U.wristPath), TD.wrist.VIEWS.behind(e.hand))
        }
      });
      return h(
        'button', { class: 'td-group', type: 'button', lang: 'en', onclick: function () { TD.app.go('swing', { hand: e.hand, kind: e.kind, letter: g.letter }); } },
        [plot, h('span', { class: 'td-group__text' }, [
          h('b', { class: 'td-ways__name' }, [U.dot(U.KIND[e.kind].color), kind]), h('span', null, name + ' · ' + g.measure.speed.toFixed(1) + ' m/s'),
          h('span', { class: 'td-fine' }, U.count(g.strokes.length, 'stroke'))
        ])]
      );
    }
    return { el: card.el, wait: function () { card.note(T.ask.counting); }, update: function (st) {
      var all = [];
      TD.groups(st.all).forEach(function (e) { if (e.kind !== 'unknown') e.groups.forEach(function (g) { all.push([e, g]); }); });
      all.sort(function (a, b) { return b[1].strokes.length - a[1].strokes.length; });
      var both = new Set(all.map(function (a) { return a[0].hand; })).size > 1;                // đánh cả hai tay thì ô phải ghi tay nào
      figs = []; card.el.hidden = !all.length;
      box.replaceChildren.apply(box, all.slice(0, MOST).map(function (a) { return tile(a[0], a[1], both); }));
      card.note(T.waysNote); fit();
    } };
  };
})();
