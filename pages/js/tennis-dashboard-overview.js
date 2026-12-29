/* pages/js/tennis-dashboard-overview.js — trang Overview: tập gì buổi tới, có khá lên không, các buổi. Tính trên mọi buổi, không theo bộ lọc. Chưa buổi nào có kết quả thì các kiểu vung lên đầu.
   TD.views.overview() → {el, update(st)}; st do tennis-dashboard-main.js dựng. Từng thẻ: tennis-dashboard-next, -better, -ways, -sessions.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  TD.views = TD.views || {};
  TD.views.overview = function () {
    var h = U.h, next = U.next(), better = U.better(), ways = U.waysBrief(), log = U.sessions(), ask = h('p', { class: 'td-hint' }, U.T.next.record), key = '';
    var el = h('div', { class: 'td-view' }, h('div', { class: 'td-grid' }, [ways.el, next.el, better.el, log.el]));
    ways.el.append(ask);
    return { el: el, update: function (st) {
      var rated = st.all.some(function (s) { return TD.insight.known(s).length; }), some = st.all.some(function (s) { return s.strokes.length; });
      if (key === st.key) return;                                                             // chỉ đổi bộ lọc: trang này không theo bộ lọc
      key = st.key;
      next.el.hidden = better.el.hidden = !rated; ways.el.hidden = rated || !some;
      if (rated) { next.update(st); better.update(st); } else if (some) ways.update(st);
      log.update(st);
    } };
  };
})();
