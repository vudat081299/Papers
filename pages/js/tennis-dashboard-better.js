/* pages/js/tennis-dashboard-better.js — thẻ “Am I getting better?”: câu chung, rồi mỗi bài tập và loại cú một hàng: 30 ngày này so với 90 ngày trước. Phép tính: câu month của TD.insight.
   TD.ui.better() → {el, update(st)}. Chỉ hàng Clear, Hint mới in đậm con số: hàng khác chỉ là lên xuống thường ngày. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, I = TD.insight, MOST = 5, H = 46;
  U.better = function () {
    var h = U.h, V = U.V, T = U.T, B = T.better, card = U.card('Am I getting better?', { cls: 'td-6' }), told = h('div', { class: 'td-lead' }),
      list = h('div', { class: 'td-gains', lang: 'en' }), rows = [], time = [0, 1], low = 0, end = 0;
    card.stage.append(told, list);
    card.tools.append(U.btn('Why', function () { TD.app.ask('month'); }, { cls: 'k-btn--ghost' }));
    V.onResize(list, paint);

    /** Đều theo buổi, không theo số cú, để hiệu hai số đúng bằng d của hàng. */
    function mean(points, part) {
      var list = points.filter(function (p) { return p.part === part; });
      return list.length ? list.reduce(function (sum, p) { return sum + p.value; }, 0) / list.length : null;
    }
    function paint() {
      rows.forEach(function (r) {
        var w = V.innerW(r.host, 60, 700), x = V.linear(time, [6, w - 6]), y = V.linear([low, 1], [H - 6, 6]), from = x(end - I.DAYS * 864e5), svg;
        r.host.replaceChildren(); svg = V.svg(r.host, { w: w, h: H, label: r.name }); svg.setAttribute('aria-hidden', 'true');
        V.el('rect', { x: from, y: 0, width: w - from, height: H, rx: 4, fill: 'var(--ink)', 'fill-opacity': .05 }, svg);
        [['before', x(end - (I.DAYS + I.BEFORE) * 864e5), from], ['now', from, w]].forEach(function (p) {
          var v = r[p[0]], a = Math.max(2, p[1]);
          if (v != null) V.el(
            'line',
            {
              x1: a, x2: Math.max(a + 6, p[2] - 3), y1: y(v), y2: y(v), stroke: p[0] === 'now' ? 'var(--ink)' : 'var(--ink-3)',
              'stroke-width': p[0] === 'now' ? 2.5 : 1.5, 'stroke-opacity': p[0] === 'now' ? 1 : .6
            },
            svg
          );
        });
        r.points.forEach(function (p) {
          V.el('title', { text: U.date(p.session.start) + ': ' + U.pct(p.value) + ' in, ' + p.n + ' strokes' }, V.el(
            'circle',
            { cx: x(p.session.start), cy: y(p.value), r: 3.4, fill: p.part === 'now' ? 'var(--ink)' : 'var(--ink-3)', 'fill-opacity': p.part === 'now' ? 1 : .55 }, svg
          ));
        });
      });
    }
    function row(r, both) {
      var sure = r.grade === 'clear' || r.grade === 'hint', chip = { clear: 'Clear', hint: 'Hint', none: 'Not seen', few: 'Need more' }[r.grade];
      r.before = mean(r.points, 'before'); r.now = mean(r.points, 'now'); r.name = U.askKind(r, both) + ', ' + r.drill; r.host = h('span', { class: 'td-gain__plot' });
      return h('div', { class: 'td-gain' + (sure ? ' is-sure' : '') }, [
        h('span', { class: 'td-gain__name' }, [h('b', null, [U.dot(U.KIND[r.kind].color), U.askKind(r, both)]), h('small', { lang: 'vi' }, r.drill)]), r.host,
        h('span', { class: 'td-gain__now' }, [U.pct(r.before) + ' → ', h('b', null, U.pct(r.now))]),
        h('span', { class: 'k-chip k-chip--' + (r.grade === 'clear' ? 'accent' : 'outline') }, chip)]);
    }
    return { el: card.el, update: function (st) {
      var a = TD.asked(st, 'month'), v = [];
      told.replaceChildren(h('p', { class: 'td-lead__why' }, [U.askChip(a), h('span', null, U.askSays(a).long)]));
      end = st.all[st.all.length - 1].start;
      rows = (a.plot && a.plot.rows || []).slice(0, MOST); list.hidden = !rows.length;
      list.replaceChildren.apply(list, rows.map(function (r) { return row(r, a.hands); }));
      rows.forEach(function (r) { r.points.forEach(function (p) { v.push(p.value); }); });
      low = Math.max(0, Math.floor(Math.min.apply(null, v) * 10 - .5) / 10);
      time = [Math.min.apply(null, [].concat.apply([], rows.map(function (r) { return r.points.map(function (p) { return p.session.start; }); }))), end];
      if (list.clientWidth) paint();
      card.note(rows.length ? B.see : a.grade === 'few' ? '' : B.none);                         // chưa đủ dữ liệu thì câu đầu đã nói thiếu gì
    } };
  };
})();
