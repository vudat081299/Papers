/* pages/js/tennis-dashboard-overview.js — trang Overview: tập gì buổi tới, có khá lên không, các buổi. Tính trên mọi buổi, không theo bộ lọc. Chưa buổi nào có kết quả thì các kiểu vung lên đầu.
   TD.views.overview() → {el, update(st)}; st do tennis-dashboard-main.js dựng. Từng thẻ: tennis-dashboard-next, -better, -ways, -sessions.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, MANY = 4000;                               // từ chừng này cú: hiện khung trước, tính từng thẻ sau, để trang không đứng hình
  TD.views = TD.views || {};
  TD.views.overview = function () {
    var h = U.h, next = U.next(), better = U.better(), ways = U.waysBrief(), log = U.sessions(), ask = h('p', { class: 'td-hint' }, U.T.next.record), key = '', turn = 0;
    var el = h('div', { class: 'td-view' }, h('div', { class: 'td-grid' }, [ways.el, next.el, better.el, log.el]));
    ways.el.append(ask);
    /** Làm lần lượt, nhường trình duyệt vẽ giữa hai việc; dữ liệu đổi giữa chừng thì bỏ phần còn lại. */
    function queue(jobs) { var mine = ++turn; (function run() { setTimeout(function () { if (mine !== turn || !jobs.length) return; jobs.shift()(); run(); }, 30); })(); }
    return { el: el, update: function (st) {
      var rated = st.all.some(function (s) { return TD.insight.known(s).length; }), some = st.all.some(function (s) { return s.strokes.length; });
      if (key === st.key) return;                                                             // chỉ đổi bộ lọc: trang này không theo bộ lọc
      key = st.key;
      next.el.hidden = better.el.hidden = !rated; ways.el.hidden = rated || !some;
      var jobs = rated ? [function () { next.update(st); }, function () { better.update(st); }] : some ? [function () { ways.update(st); }] : [];
      jobs.push(function () { log.notes(); });
      log.update(st);
      if (st.all.reduce(function (n, s) { return n + s.strokes.length; }, 0) < MANY) { turn++; jobs.forEach(function (job) { job(); }); return; }
      if (rated) { next.wait(); better.wait(); } else if (some) ways.wait();
      queue(jobs);
    } };
  };
})();
