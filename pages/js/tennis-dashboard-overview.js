/* pages/js/tennis-dashboard-overview.js — mọi buổi trong bộ lọc: con số chung, tháng này có khá lên không và điều nổi bật (tính trên mọi buổi), từng buổi, chỗ đứng, danh sách buổi.
   TD.views.overview() → {el, update(st)}; st do tennis-dashboard-main.js dựng: {rows: [{session, strokes, res, kinds}], strokes, filter, all, key, now}. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;
  TD.views = TD.views || {};

  TD.views.overview = function () {
    var h = U.h, T = U.T, swingKind = null, st = null, why = '', tiles = h('dl', { class: 'td-tiles', lang: 'en' }), out = standout(), lack = h('p', { class: 'td-sub' }), trend, sum;
    var rate = U.card('In rate', { cls: 'td-6' }), swing = U.card('Swing speed', { cls: 'td-6' }), work = U.card('Strokes', { cls: 'td-6' }), by = 'week';
    var where = U.card('Where I stand', { cls: 'td-4' }), kinds = U.card('Results by stroke', { cls: 'td-4' }), place = U.card('Results by position', { cls: 'td-4' }), list = h('div', { class: 'td-table' });
    var pick = U.select('Stroke type of the swing chart', function (v) { swingKind = v; swings(); });
    swing.tools.append(pick);
    work.tools.append(U.seg('Count strokes', [['week', 'Per week'], ['mix', 'Mix']], by, function (v) { by = v; works(); }));
    var rateC = U.rates(rate), swingC = U.swings(swing), weekC = U.weeks(work), mixC = U.mix(work), court = U.court(where, { mode: 'heat', label: 'Court heat map: where you stood' }), kindB = U.bars(kinds), placeB = U.bars(place);
    var el = h('div', { class: 'td-view' }, [tiles, out.el,
      h('section', { class: 'td-block' }, [h('div', { class: 'td-block__head' }, [h('h2', { lang: 'en' }, 'Session by session'), lack]), trend = h('div', { class: 'td-grid' }, [rate.el, swing.el, work.el])]),
      sum = h('section', { class: 'td-block' }, [h('div', { class: 'td-block__head' }, h('h2', { lang: 'en' }, 'All strokes together')), h('div', { class: 'td-grid td-grid--three' }, [kinds.el, place.el, where.el])]),
      h('section', { class: 'td-block' }, [h('div', { class: 'td-block__head' }, h('h2', { lang: 'en' }, 'Sessions')), list])]);

    function tile(name, value, sub, thin) { return h('div', { class: 'td-tile' }, [h('dt', null, name), h('dd', { class: thin ? 'is-thin' : null }, value), h('dd', { class: 'td-tile__sub' }, sub)]); }
    function top() {
      var r = S.results(st.strokes), time = 0, week7 = 0, fh = S.spread(st.strokes.filter(function (s) { return s.kind === 'forehand'; }).map(function (s) { return s.swing; }));
      st.rows.forEach(function (x) { time += x.session.duration; if (x.session.start <= st.now && x.session.start > st.now - 6048e5) week7 += x.strokes.length; });
      var out = [tile('Strokes', U.int(st.strokes.length), 'in ' + U.count(st.rows.length, 'session')), tile('Playing time', U.hours(time), 'recorded'), tile('Last 7 days', U.int(week7), 'strokes, to ' + U.date(st.now)),
        st.filter.outcomes.length ? tile('In rate', '—', 'result filter is on') : tile('In rate', r.clear ? U.pct(r.rate) : r.known ? T.unclear : '—', r.known ? U.int(r.in) + ' of ' + U.int(r.known) + ' with a result' : 'no results recorded', !r.clear)];
      if (!st.filter.kinds.length || st.filter.kinds.indexOf('forehand') >= 0) out.push(tile('Forehand swing', fh.clear ? [U.int(fh.mid), h('small', null, ' °/s')] : T.unclear, 'median of ' + U.count(fh.n, 'stroke'), !fh.clear));
      tiles.replaceChildren.apply(tiles, out);
    }
    /** Cả dữ liệu không có kết quả, hay không có vị trí: bỏ hẳn các hình ấy, nói một lần là thiếu gì. */
    function missing() {
      var some = st.all.some(function (s) { return s.strokes.length; }), rated = !some || st.all.some(function (s) { return S.results(s.strokes).known; }), seen = !some || st.all.some(function (s) { return s.strokes.some(function (q) { return q.x != null; }); });
      rate.el.hidden = kinds.el.hidden = !rated; place.el.hidden = where.el.hidden = !seen; sum.hidden = !rated && !seen;
      trend.classList.toggle('td-grid--three', rated); kinds.el.classList.toggle('td-12', !seen);
      lack.textContent = [rated ? '' : T.notRecorded, seen ? '' : T.courtNone].filter(Boolean).join(' ');
    }
    function swings() {
      var has = st.strokes.filter(function (s) { return s.swing != null; }), n = S.countBy(has, 'kind'), ks = TD.KINDS.filter(function (k) { return n[k]; });
      if (!n[swingKind]) swingKind = ks.slice().sort(function (a, b) { return n[b] - n[a]; })[0] || null;
      pick.fill(ks.map(function (k) { return [k, U.KIND[k].label]; }), swingKind); pick.disabled = ks.length < 2;
      if (!swingKind) { swing.empty(st.strokes.length ? T.noSwingAny : why); swing.note(''); return; }
      swingC.update(st.rows.map(function (r) { return { session: r.session, color: U.KIND[swingKind].color, sw: S.spread(r.strokes.filter(function (s) { return s.kind === swingKind; }).map(function (s) { return s.swing; })) }; }));
      swing.note(T.swingBySession);
    }
    /** Số cú mỗi tuần, hoặc mỗi buổi gồm những loại cú nào. */
    function works() {
      if (!st.strokes.length) { work.empty(why); work.note(''); return; }
      if (by === 'week') weekC.update(S.weeks(st.rows)); else mixC.update(st.rows.filter(function (r) { return r.strokes.length; }));
      work.note(by === 'week' ? T.weeksNote : T.mixNote); work.foot.replaceChildren(U.legendKinds(U.kindsIn(st.strokes)));
    }
    function table() {
      var rows = st.rows.slice().reverse(), t = h('table', { class: 'k-table k-table--compact k-table--nowrap', 'data-k-sort': '' }, [
        h('thead', null, h('tr', null, [['Date'], ['Drill'], ['Strokes', 1], ['Time', 1], ['In rate', 1], ['Results', 1], ['Forehand swing', 1], ['Position seen', 1], ['Notes', 0, 'none']].map(function (c) { return h('th', { class: c[1] ? 'num' : null, scope: 'col', 'data-sort': c[2] || (c[1] ? 'num' : null) }, c[0]); }))),
        h('tbody', null, rows.map(function (r) {
          var s = r.session, sw = S.spread(r.strokes.filter(function (q) { return q.kind === 'forehand'; }).map(function (q) { return q.swing; })), seen = r.strokes.filter(function (q) { return q.x != null; }).length, n = r.strokes.length;
          function num(v, text) { return h('td', { class: 'num', 'data-value': v == null ? -1 : v }, text); }
          return h('tr', null, [h('td', { 'data-value': s.start }, U.btn(U.full(s.start), function () { TD.app.open(s.id); }, { cls: 'k-btn--ghost td-link' })), h('td', null, s.drill || h('span', { class: 'td-mute' }, T.noDrillName)), num(n, U.int(n)), num(s.duration, U.hours(s.duration)),
            num(r.res.clear && !st.filter.outcomes.length ? r.res.rate : null, st.filter.outcomes.length ? '—' : r.res.clear ? U.pct(r.res.rate) : r.res.known ? h('span', { class: 'td-mute' }, T.unclear) : '—'), num(r.res.known, U.int(r.res.known)),
            num(sw.clear ? sw.mid : null, sw.clear ? U.int(sw.mid) + ' °/s' : s.swing ? h('span', { class: 'td-mute' }, T.unclear) : '—'), num(n ? seen / n : null, n ? U.pct(seen / n) : '—'), h('td', null, h('span', { class: 'td-chips', lang: 'en' }, U.flags(s).filter(function (f) { return f.short; }).map(function (f) { return h('span', { class: 'k-chip k-chip--' + (f.warn ? 'warn' : 'outline'), title: f.text }, f.label); })))]);
        }))]);
      list.replaceChildren(t);
      if (rows.length) U.Kit.tableSheet.enhance(t); else list.replaceChildren(h('p', { class: 'td-none' }, why));
    }
    return { el: el, update: function (state) {
      st = state; why = TD.app.empty(st.rows.map(function (r) { return r.session; }));
      var groups = S.group(st.strokes, function (s) { return s.kind; }), filtered = st.filter.outcomes.length > 0, some = st.strokes.length > 0;
      top(); missing();
      out.update(st);
      if (!some || filtered || !st.rows.some(function (r) { return r.res.known; })) { rate.empty(!some ? why : filtered ? T.rateFiltered : T.notRecorded); rate.note(''); } else { rateC.update(st.rows); rate.note(T.rateBySession); }
      swings(); works();
      kindB.update(TD.KINDS.filter(function (k) { return groups.has(k); }).map(function (k) { return { label: U.KIND[k].label, color: U.KIND[k].color, strokes: groups.get(k) }; }), filtered, why); kinds.note(filtered ? T.rateFiltered : T.kindNote);
      U.places(place, placeB, st.strokes, filtered, st.rows.map(function (r) { return r.session; }));
      court.update({ strokes: st.strokes, session: null, window: null, none: why });
      table();
    } };
  };
  /** Tháng này có khá lên không, rồi tối đa ba câu của Questions đáng nói nhất. Câu path tính lâu nên làm sau khi trang đã hiện. */
  function standout() {
    var h = U.h, turn = 0, box = h('div', { class: 'td-out' }), more = U.btn('All eight questions', function () { TD.app.ask(); }, { cls: 'k-btn--ghost' });
    var el = h('section', { class: 'td-block' }, [h('div', { class: 'td-block__head' }, [h('h2', { lang: 'en' }, 'What to look at first'), more]), box]);
    function fill(st, ids) {
      var got = ids.map(function (id) { return TD.asked(st, id); }), month = got.filter(function (x) { return x.id === 'month' && x.grade !== 'few'; }), best = month.concat(['clear', 'hint'].reduce(function (a, g) { return a.concat(got.filter(function (x) { return x.grade === g && x.id !== 'month'; })); }, []).slice(0, 3));
      if (!best.length) { box.replaceChildren(h('p', { class: 'td-out__none' }, got.some(function (x) { return x.grade === 'none'; }) ? U.T.standout.none : U.T.standout.few)); return; }
      box.replaceChildren.apply(box, best.map(function (a) {
        var s = U.askSays(a);
        return h('button', { class: 'td-out__item', type: 'button', onclick: function () { TD.app.ask(a.id); } }, [U.askChip(a), h('b', { lang: 'en' }, U.askName(a.id)), h('span', null, s.long), h('small', null, s.based)]);
      }));
    }
    return { el: el, update: function (st) {
      var ids = TD.insight.ASK, mine = ++turn;
      fill(st, ids.filter(function (id) { return id !== 'path'; }));
      setTimeout(function () { if (mine === turn && el.isConnected) fill(st, ids); }, 80);
    } };
  }
  /** Kết quả theo chỗ đứng; dùng chung cho Overview (nhiều buổi) và Session (một buổi, tô nhóm của cú đang chọn). */
  U.places = function (card, bars, strokes, filtered, sessions) {
    var T = U.T, zone = S.group(strokes, S.zone), without = strokes.filter(function (s) { return s.depth == null; }).length, session = sessions.length === 1 ? sessions[0] : null, sel = TD.app.sel;
    if (!zone.size) { card.empty(!strokes.length ? TD.app.empty(sessions) : session && session.sync === 'failed' ? T.courtFailed : T.courtNone); card.note(''); return; }
    bars.update(S.ZONES.filter(function (z) { return zone.has(z); }).map(function (z) { return { label: U.ZONE[z], strokes: zone.get(z), on: !!sel && !!session && sel.s === session && S.zone(sel) === z }; }), filtered);
    card.note(U.say(T.placeNote, { without: without ? U.say(T.placeWithout, { n: without }) : '' }) + (U.kindsIn(strokes).length > 1 ? ' ' + T.placeMixed : ''));
  };
  /** Điều phải biết trước khi đọc số của một buổi. short: hiện cả trong bảng buổi. known: đầu trang đã nói mọi buổi là dựng sẵn. */
  U.flags = function (s, known) {
    var F = U.T.flags, out = [], n = s.strokes.length, seen = s.strokes.filter(function (q) { return q.x != null; }).length, rec = s.strokes.filter(function (q) { return q.outcome !== 'missing'; }).length;
    function add(label, text, warn, short) { out.push({ label: label, text: text, warn: warn, short: short }); }
    if (s.synthetic && !known) add('Made-up data', F.synthetic, true, false);
    if (TD.filmOnly(s)) { add('No Watch', F.filmOnly, false, true); return out; }
    if (!s.swing) add('No swing speed', TD.measures(s, 'rotation') === false ? F.noRotation : F.noSwing, false, true);
    if (s.sync === 'unverified') add('Clock not checked', F.unverified, true, true);
    if (s.sync === 'failed') add('No position', F.failed, true, true); else if (n && !seen) add('No position', s.sync ? F.noPlace : F.noVideo, false, true); else if (seen < n) add('Position seen', U.say(F.partPlace, { n: seen, all: n }), false, false);
    if (n && !rec) add('No results', F.noResult, true, true); else if (rec < n) add('Some results missing', U.say(F.partResult, { n: rec, all: n }), rec < n * .8, rec < n * .8);
    if (s.gap >= 1) add('Watch gap', U.say(F.gap, { n: s.gap }), false, false);
    return out;
  };
})();
