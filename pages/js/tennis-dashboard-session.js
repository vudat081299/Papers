/* pages/js/tennis-dashboard-session.js — một buổi: dòng thời gian, nhịp tim, đoạn có bóng, từng pha, sân, đường cong cổ tay, tốc độ vung, kết quả, tốc độ chạy, thiết bị. Mọi hình cùng tô cú đang chọn (TD.app.sel).
   TD.views.session() → {el, update(st), draw()}; st.one: hàng của buổi đang mở. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;

  TD.views.session = function () {
    var h = U.h, T = U.T, st = null, row = null, span = [0, 1];
    var title = h('h2', { lang: 'en' }), facts = h('p', { class: 'td-facts', lang: 'en' }), notes = h('ul', { class: 'td-notes' });
    var choose = U.select('Session', function (v) { TD.app.open(v); }), older = U.hop('Previous session', -1, function () { hop(-1); }), newer = U.hop('Next session', 1, function () { hop(1); });
    var time = U.card('Timeline', { cls: 'td-12' }), where = U.card('Court', {}), curve = U.card('Wrist speed around the peak'), swing = U.card('Swing speed');
    var kinds = U.card('Results by stroke', { cls: 'td-6' }), place = U.card('Results by position'), run = U.card('Running speed at the stroke', { cls: 'td-6' });
    var beat = U.card('Heart rate and missed strokes', { cls: 'td-12' }), ball = U.card('Ball in play', { cls: 'td-12' }), rally = U.card('Rallies', { cls: 'td-12' }), gear = U.card('Devices', { cls: 'td-12' });
    var prev = U.hop('Previous stroke', -1, function () { TD.app.step(-1); }), next = U.hop('Next stroke', 1, function () { TD.app.step(1); }), told = h('div', { class: 'td-sel__say', role: 'status' });
    time.el.insertBefore(h('div', { class: 'td-sel' }, [told, h('div', { class: 'k-btns' }, [prev, next])]), time.foot);
    var court = U.court(where, { modes: [['strokes', 'Strokes'], ['heat', 'Heat'], ['path', 'Path']] }), heartL = U.heart(beat), playsL = U.plays(ball), ralliesL = U.rallies(rally), devices = U.devices(gear), line = U.timeline(time, function (w) { span = w; court.span(w); heartL.span(w); heartL.draw(); playsL.span(w); playsL.draw(); }), curves = U.curves(curve), kindB = U.bars(kinds), placeB = U.bars(place);
    var swingS = U.strip(swing, { label: 'Swing speed of every stroke', row: 62, round: 100, fmt: function (v) { return U.int(v) + ' °/s'; } });
    var runS = U.strip(run, { label: 'Running speed of every stroke by result', min: 0, max: 4, round: 1, fmt: function (v) { return v.toFixed(1) + ' m/s'; }, zones: [{ from: 0, to: S.STAND }, { from: S.STAND, to: S.RUN }, { from: S.RUN }] });
    var left = h('div', { class: 'td-4 td-col' }, [where.el, place.el]), right = h('div', { class: 'td-8 td-col' }, [curve.el, swing.el]), needWatch = [time.el, right, kinds.el, run.el];
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, [h('div', null, [title, facts]), h('div', { class: 'td-head__pick' }, [older, choose, newer])]), notes,
      h('div', { class: 'td-grid' }, [time.el, beat.el, ball.el, rally.el, left, right, kinds.el, run.el, gear.el])]);

    function hop(d) { var i = st.rows.indexOf(row) + d; if (st.rows[i]) TD.app.open(st.rows[i].session.id); }
    function groups() {
      var sel = TD.app.sel, filtered = st.filter.outcomes.length > 0, by = S.group(row.strokes, function (s) { return s.kind; });
      kindB.update(TD.KINDS.filter(function (k) { return by.has(k); }).map(function (k) { return { label: U.KIND[k].label, color: U.KIND[k].color, strokes: by.get(k), on: !!sel && sel.kind === k }; }), filtered, TD.app.empty([row.session]));
      kinds.note(filtered ? T.rateFiltered : T.kindNote);
      U.places(place, placeB, row.strokes, filtered, [row.session]);
    }
    function chosen() {
      var s = TD.app.sel;
      prev.disabled = next.disabled = !row.strokes.length;
      if (!s) { told.replaceChildren(h('p', { class: 'td-say' }, T.pick)); return; }
      var facts = [['Time', U.clock(s.t)], ['Result', U.OUT[s.outcome]], ['Swing', s.swing == null ? '—' : U.int(s.swing) + ' °/s'], ['Heart', s.bpm == null ? null : s.bpm + ' bpm'], ['Running', s.run == null ? '—' : s.run.toFixed(1) + ' m/s, ' + U.MOVE[S.movement(s.run)]], ['Stood', s.depth == null ? '—' : U.depth(s.depth)],
        ['Type from', s.corrected || !s.model ? 'you' : 'model' + (s.conf == null ? '' : ', ' + U.pct(s.conf) + ' sure')]];
      told.replaceChildren(h('p', { class: 'td-sel__name', lang: 'en' }, [U.dot(U.KIND[s.kind].color), h('b', null, U.KIND[s.kind].label), s.marked ? h('span', { class: 'k-chip k-chip--accent' }, 'Marked') : null]), h('dl', { class: 'td-pairs', lang: 'en' }, facts.filter(function (f) { return f[1] != null; }).map(function (f) { return h('div', null, [h('dt', null, f[0]), h('dd', null, f[1])]); })));
    }
    function draw() { line.draw(); heartL.draw(); ralliesL.draw(); court.draw(); curves.draw(); swingS.draw(); runS.draw(); groups(); chosen(); }
    return { el: el, draw: draw, update: function (state) {
      st = state; row = st.one;
      if (!row) return;
      var s = row.session, i = st.rows.indexOf(row), film = TD.filmOnly(s), sp = s.track ? S.speed(s.track, s.recorded) : null, r = row.res;
      choose.fill(st.rows.slice().reverse().map(function (x) { return [x.session.id, U.full(x.session.start), x.session.drill || null]; }), s.id);
      older.disabled = i <= 0; newer.disabled = i >= st.rows.length - 1;
      title.replaceChildren.apply(title, U.named(s));
      facts.textContent = [film ? 'Filmed without a Watch' : U.count(row.strokes.length, 'stroke'), U.hours(s.duration), s.kcal == null ? null : U.int(s.kcal) + ' kcal', st.filter.outcomes.length ? null : r.clear ? U.pct(r.rate) + ' in, of ' + r.known : r.known ? r.in + ' in of ' + r.known : null, sp ? (sp.metres / 1000).toFixed(1) + ' km on video' + (sp.seen == null ? '' : ', seen ' + U.pct(sp.seen) + ' of the time') : null].filter(Boolean).join(' · ');
      notes.replaceChildren.apply(notes, U.flags(s, st.all.every(function (q) { return q.synthetic; })).map(function (f) { return h('li', null, [h('span', { class: 'k-chip k-chip--' + (f.warn ? 'warn' : 'outline'), lang: 'en' }, f.label), ' ', f.text]); }));
      notes.hidden = !notes.children.length;
      needWatch.forEach(function (x) { x.hidden = film; });
      // Cả buổi không có vị trí hay kết quả: dòng ghi chú ở trên đã nói, không để thẻ trống.
      var some = s.strokes.length > 0, seen = !some || !!s.track || s.strokes.some(function (q) { return q.x != null; }), ran0 = !some || s.strokes.some(function (q) { return q.run != null; }), rated = !some || S.results(s.strokes).known > 0;
      left.hidden = film || !seen; right.classList.toggle('td-12', !seen); right.classList.toggle('td-pair', !seen);
      if (!film) { run.el.hidden = !ran0; kinds.el.hidden = !rated; run.el.classList.toggle('td-12', !rated); kinds.el.classList.toggle('td-12', !ran0); }
      heartL.update(s, row.strokes); playsL.update(s); ralliesL.update(s, row.strokes.length < s.strokes.length); devices.update(s);
      line.update(s, row.strokes);
      if (row.strokes.length && s.blocks.some(function (b) { return b.arm; })) time.note(T.timelineNote + ' ' + T.timelineArms);
      court.update({ strokes: row.strokes, session: s, window: span });
      curves.update(row.strokes, s);
      var by = S.group(row.strokes.filter(function (q) { return q.swing != null; }), function (q) { return q.kind; }), ran = S.group(row.strokes.filter(function (q) { return q.run != null; }), function (q) { return q.outcome; });
      if (!by.size) { swing.empty(!row.strokes.length ? TD.app.empty([s]) : U.noSwing(s)); swing.note(''); }
      else { swingS.update(TD.KINDS.filter(function (k) { return by.has(k); }).map(function (k) { return { label: U.KIND[k].label, color: U.KIND[k].color, list: by.get(k).map(function (q) { return { s: q, v: q.swing }; }) }; })); swing.note(T.swingNote); swing.foot.replaceChildren(U.legendMarks(U.outsIn(row.strokes))); }
      if (!ran.size) { run.empty(row.strokes.length ? T.runNone : TD.app.empty([s])); run.note(''); }
      else { runS.update(TD.OUTCOMES.filter(function (k) { return ran.has(k); }).map(function (k) { return { label: U.OUT[k], color: k === 'in' ? 'c1' : 'ink-3', list: ran.get(k).map(function (q) { return { s: q, v: q.run }; }) }; })); run.note(T.runNote); run.foot.replaceChildren(h('p', { class: 'td-fine', lang: 'en' }, 'Under 1 m/s: standing. Shaded: moving. From 2 m/s: running.')); }
      groups(); chosen();
    } };
  };
})();
