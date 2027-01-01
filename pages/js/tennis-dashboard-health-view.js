/* pages/js/tennis-dashboard-health-view.js — trang Health: thời gian chơi, năng lượng, hai quãng đường, nhịp tim của một buổi, 7 ngày hay 30 ngày. Tính trên mọi buổi, không theo bộ lọc. Không khen chê số nào, không khuyên.
   TD.views.health() → {el, update(st), show({period: 'session' | '7' | '30'})}. Mỗi thẻ: số lớn của quãng đang xem, dưới là từng buổi trong 30 ngày, buổi thuộc quãng ấy thì đậm; bấm một buổi để xem riêng nó. Phép tính: TD.health. Vùng nhịp tim: tennis-dashboard-health-zones.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, H = TD.health, LONG = 30, DAY = 864e5, GONE = '–';
  U.shortTime = function (s) { return s > 0 && s < 60 ? Math.round(s) + ' s' : U.hours(s); };
  U.far = function (m) { return m < 1000 ? U.int(m) + ' m' : (m / 1000).toFixed(1) + ' km'; };
  /** Mốc trục tròn số, luôn có 0. */
  function axis(max, step) {
    var n = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 1e4, 2e4, 5e4, 1e5, 2e5].filter(function (k) { return k * step * 2 >= max; })[0] || 1e6;
    return { max: n * step * 2, ticks: [0, n * step, n * step * 2] };
  }

  TD.views.health = function () {
    var h = U.h, V = U.V, L = U.T.health, st = null, period = '', last = '', max = null, days = [];
    var title = h('h2', { lang: 'en' }), facts = h('p', { class: 'td-facts', lang: 'en' });
    var span = U.seg('Period', [['session', 'Session'], ['7', '7 days'], ['30', '30 days']], '7', function (v) { period = v; draw(); });
    var choose = U.select('Session', function (v) { TD.app.turn(v); }), older = U.hop('Previous session', -1, function () { hop(-1); }), newer = U.hop('Next session', 1, function () { hop(1); }),
      full = U.btn('Open session', function () { TD.app.open(st.one.session.id); }), one = h('div', { class: 'td-head__pick' }, [older, choose, newer, full]);

    /** Thẻ một con số. o: {title, cls, key (của TD.health), n (của total.n), nums: [[khoá, nhãn]], text(số), side(số) → chữ cạnh số, axis(lớn nhất) → trục, note, chip} */
    function numbers(o) {
      var card = U.card(o.title, { cls: o.cls, tools: o.chip ? h('span', { class: 'k-chip k-chip--outline', lang: 'en' }, o.chip) : [] }),
        big = h('dl', { class: 'td-fit__nums', lang: 'en' }), side = h('p', { class: 'td-fit__side' }), stage = h('div', { class: 'td-fit__plot' });
      card.el.classList.add('td-fit'); card.stage.append(big, side, stage); card.note(o.note);
      var plot = U.series({ stage: stage }, {
        label: o.title + ', each session of ' + LONG + ' days', height: o.height || 108, least: 110,
        axis: function (rows) { return Object.assign({ left: 40 }, o.axis(rows.map(function (r) { return r.r[o.top || o.key]; }).filter(function (v) { return v != null; }))); },
        draw: function (svg, r, i, cx, bw, y, f) {
          if (r.r[o.key] == null) V.text(svg, cx, f.y0 - 5, GONE, { 'text-anchor': 'middle', class: 'k-t-muted' }); else (o.draw || bar)(svg, r, cx, Math.min(bw, 22), y, f, o.key);
        },
        date: U.dates, pick: function (r) { period = 'session'; span.set(period); TD.app.turn(r.session.id); },
        tip: function (r) {
          return U.day(r.session.start) + (r.session.drill ? ' · ' + r.session.drill : '') + '\n' + (r.r[o.key] == null ? 'No number' : o.nums.map(function (q) { return (q[1] ? q[1] + ' ' : '') + o.text(r.r[q[0]]); }).join('\n'));
        }
      });
      return { el: card.el, update: function (r, list) {
        var got = r[o.key] != null, n = r.n[o.n || o.key];
        big.replaceChildren.apply(big, o.nums.map(function (q) {
          var v = r[q[0]], p = v == null ? [GONE, ''] : o.text(v).split(/ (?=[a-z]+$)/);          // số to, đơn vị cuối nhỏ
          return h('div', null, [h('dt', { class: q[1] ? null : 'k-sr' }, q[1] || o.title), h('dd', { class: got ? null : 'td-mute' }, [p[0], p[1] ? h('small', null, ' ' + p[1]) : null])]);
        }));
        side.textContent = !got ? why(o.key, list) : [o.side ? o.side(r) : '', n < list.length ? U.say(L.some, { n: n, all: list.length }) : ''].filter(Boolean).join(' ');
        side.lang = english(side.textContent);
        plot.update(days);
      } };
    }
    /** “No Watch”, “No Video” là chữ tiếng Anh nằm giữa vùng tiếng Việt. */
    function english(text) { return text === L.why.noWatch || text === L.why.noVideo ? 'en' : 'vi'; }
    function bar(svg, r, cx, bw, y, f, key) {
      var top = y(r.r[key]); V.el('rect', { x: cx - bw / 2, y: Math.min(top, f.y0 - 1), width: bw, height: Math.max(1, f.y0 - top), rx: Math.min(2, bw / 2), fill: 'var(--' + (r.on ? 'viz-4' : 'viz-mute') + ')' }, svg);
    }
    /** Nhịp tim: vạch từ trung bình lên cao nhất; chấm đặc là trung bình, vạch ngang là cao nhất. */
    function beat(svg, r, cx, bw, y) {
      var color = 'var(--' + (r.on ? 'viz-4' : 'viz-axis') + ')', a = y(r.r.mean), b = y(r.r.max);
      V.el('path', { d: 'M' + cx + ' ' + a + 'V' + b + 'M' + (cx - 5) + ' ' + b + 'H' + (cx + 5), stroke: color, 'stroke-width': 2, fill: 'none' }, svg);
      V.el('circle', { cx: cx, cy: a, r: 4.5, fill: color }, svg);
    }
    /** Vì sao trống: một buổi thì nói điều biết được về buổi ấy; nhiều buổi thì nói không buổi nào có. */
    function why(key, list) {
      var s = list[0], c = { kcal: 'energy', mean: 'heart_rate', watch: 'distance' }[key];
      if (!list.length) return U.say(L.noSessions, { n: +period });
      if (period !== 'session') return U.say(L.none, { n: +period });
      if (key === 'played') return L.why.played;
      if (key === 'video') return !U.sources(s).video ? L.why.noVideo : s.sync === 'failed' ? L.why.clock : L.why.unseen;
      return !U.sources(s).watch ? L.why.noWatch : c && TD.measures(s, c) === false ? L.why.notSent : L.why.empty;
    }

    function plain(v) { var a = axis(Math.max.apply(null, v.concat(1)), 1); a.fmt = U.int; return a; }
    function metres(v) {
      var top = Math.max.apply(null, v.concat(100)), a = axis(top, 1); a.fmt = function (t) { return !t ? '0' : a.max >= 2000 ? U.int(t / 1000) + ' km' : t + ' m'; }; a.left = 46; return a;
    }
    var cards = [
      numbers({ title: 'Playing time', cls: 'td-fit--quarter', key: 'played', nums: [['played', '']], text: U.shortTime, note: L.played, axis: function (v) {
        var top = Math.max.apply(null, v.concat(60)), hour = top > 7200, a = axis(top, hour ? 3600 : 60); a.fmt = function (t) { return !t ? '0' : hour ? U.int(t / 3600) + ' h' : U.int(t / 60) + ' min'; }; a.left = 46; return a;
      } }),
      numbers({ title: 'Calories', cls: 'td-fit--quarter', chip: 'Estimate', key: 'kcal', nums: [['kcal', '']], text: function (v) { return U.int(v) + ' kcal'; }, note: L.kcal, axis: plain }),
      numbers({ title: 'Distance by Watch', cls: 'td-fit--quarter', key: 'watch', nums: [['watch', '']], text: U.far, note: L.watch, axis: metres }),
      numbers({ title: 'Distance by video', cls: 'td-fit--quarter', key: 'video', nums: [['video', '']], text: U.far, note: L.video, axis: metres, side: function (r) { return U.say(L.seen, { time: U.vnTime(r.seen) }); } })
    ];
    var heart = numbers({ title: 'Heart rate', cls: 'td-5', height: 178, key: 'mean', top: 'max', n: 'heart', nums: [['mean', 'Average'], ['max', 'Highest']], text: function (v) { return U.int(v) + ' bpm'; }, note: L.heart, draw: beat, axis: function (v) {
      var all = days.map(function (d) { return d.r.mean; }).filter(function (x) { return x != null; });
      return { min: Math.floor((Math.min.apply(null, all.concat(120)) - 5) / 20) * 20, max: Math.ceil(Math.max.apply(null, v.concat(160)) / 20) * 20, ticks: 4, fmt: U.int };
    } });
    var zones = U.zones(function () { draw(); });
    var el = h('div', { class: 'td-view' }, [
      h('div', { class: 'td-head' }, [h('div', null, [title, facts]), h('div', { class: 'td-fit__pick' }, [one, span])]),
      h('div', { class: 'td-grid td-fit__grid' }, cards.map(function (c) { return c.el; }).concat(heart.el, zones.el)), h('p', { class: 'td-fine' }, L.see)
    ]);

    function hop(d) { var s = st.all[st.all.indexOf(st.one.session) + d]; if (s) TD.app.turn(s.id); }
    function draw() {
      var s = st.one.session, solo = period === 'session', list = solo ? [s] : H.recent(st.all, st.now, +period), i = st.all.indexOf(s), app = st.answers && TD.heartMax(st.answers.hrMax), r, end;
      max = app || TD.ownMax.get(); r = H.total(list, max);
      // Buổi cũ hơn 30 ngày: 30 ngày trên hình kết thúc ở chính buổi ấy
      end = solo && s.start < st.now - LONG * DAY ? s.start : st.now;
      days = H.recent(st.all, end, LONG).filter(function (q) { return q.start <= end || end === st.now; }).map(function (q) { return { session: q, on: list.indexOf(q) >= 0, r: H.session(q, max) }; });
      span.set(period); one.hidden = !solo;
      choose.fill(st.all.slice().reverse().map(function (x) { return [x.id, U.full(x.start), x.drill || null]; }), s.id); older.disabled = i <= 0; newer.disabled = i >= st.all.length - 1;
      title.textContent = solo ? U.full(s.start) : 'Last ' + period + ' days';
      facts.textContent = solo ? s.drill || '' : U.date(st.now - period * DAY) + ' – ' + U.date(st.now) + ' · ' + U.count(list.length, 'session');
      facts.lang = solo ? 'vi' : 'en';
      cards.concat(heart).forEach(function (c) { c.update(r, list); });
      var none = r.mean == null ? why('mean', list) : '';
      zones.update(r, max, !!app, none, english(none));
    }
    return { el: el, show: function (to) { period = to.period || period; draw(); }, update: function (state) {
      // Bộ dữ liệu khác: mở ở quãng ngắn nhất có buổi
      var key = state.all[0].id + state.live + !!state.about;
      st = state;
      if (key !== last) { last = key; period = H.recent(st.all, st.now, 7).length ? '7' : H.recent(st.all, st.now, 30).length ? '30' : 'session'; }
      draw();
    } };
  };
})();
