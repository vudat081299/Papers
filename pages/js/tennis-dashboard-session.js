/* pages/js/tennis-dashboard-session.js — trang Session, một buổi: khác mọi khi ở đâu, lúc nào hỏng, pha gãy ở đâu và xem lại pha ấy. Mọi hình cùng tô cú đang chọn (TD.app.sel). Không theo bộ lọc.
   TD.views.session() → {el, update(st), draw()}; st.one: hàng của buổi đang mở. Từng thẻ: tennis-dashboard-unlike, -timeline, -breaks, -replay, -devices.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;

  TD.views.session = function () {
    var h = U.h, T = U.T, st = null, ses = null, key = '', rally = null, last = null;
    var title = h('h2', { lang: 'en' }), line1 = h('span'), facts = h('p', { class: 'td-facts', lang: 'en' }, [line1, ' ', h('button', { class: 'td-cite', type: 'button', onclick: function () { TD.app.go('health', { period: 'session' }); } }, 'Health numbers')]), notes = h('ul', { class: 'td-notes' }),
      data = h('p', { class: 'td-data', lang: 'en' });
    var choose = U.select('Session', function (v) { TD.app.open(v); }), older = U.hop('Previous session', -1, function () { hop(-1); }),
      newer = U.hop('Next session', 1, function () { hop(1); });
    var diff = U.card('What was different this time?', { cls: 'td-12' }), time = U.card('When did I miss?', { cls: 'td-12' }),
      broke = U.card('Where did my rallies break?', { cls: 'td-7' }), again = U.card('Replay', { cls: 'td-5' });
    var unlike = U.unlike(diff), line = U.timeline(time), breaks = U.breaks(broke, show), replay = U.replay(again), gear = U.devices();
    var prev = U.hop('Previous stroke', -1, function () { TD.app.step(-1); }), next = U.hop('Next stroke', 1, function () { TD.app.step(1); }),
      told = h('div', { class: 'td-sel__say', role: 'status', tabindex: '-1' });
    var fix = TD.editRow();
    time.el.insertBefore(h('div', { class: 'td-sel' }, [told, h('div', { class: 'k-btns' }, [prev, next])]), time.foot); time.el.insertBefore(fix.el, time.foot);
    var away = h('div', { class: 'k-btns' }, [U.btn('Delete from web', function () { TD.app.remove(ses); })]);
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, [h('div', null, [title, facts, data]), h('div', { class: 'td-head__pick' }, [older, choose, newer])]), notes,
      h('div', { class: 'td-grid' }, [diff.el, time.el, broke.el, again.el]), gear.el, away]);

    function hop(d) { var s = st.all[st.all.indexOf(ses) + d]; if (s) TD.app.open(s.id); }
    /** tapped: người xem vừa bấm pha ấy; màn hẹp thì Replay nằm ngoài màn nên cuộn tới. */
    function show(r, tapped) { rally = r; breaks.mark(r); if (!again.el.hidden) { replay.show(r); if (tapped) U.reveal(again.el, 'nearest'); } }
    /** Điều của riêng bộ mẫu mà nhìn vào buổi dễ hiểu nhầm: ngày không thật, cú không tên. */
    function said() {
      var a = st.about || {}, nameless = ses.strokes.some(function (s) { return s.kind === 'unknown'; });
      return [a.days && { label: 'Not real dates', text: a.days }, a.unknown && nameless && { label: 'Unknown strokes', text: a.unknown }].filter(Boolean);
    }
    function chosen() {
      var s = TD.app.sel, f;
      fix.update(s, ses);
      if (!s || s.s !== ses) { told.replaceChildren(h('p', { class: 'td-say' }, T.pick)); return; }
      f = [['Time', U.clock(s.t)], ['Result', fix.el.hidden ? U.OUT[s.outcome] : null],
        ['Swing', s.swing == null ? null : U.int(s.swing) + ' °/s'], ['Acceleration', U.pull(s)], ['Heart', s.bpm == null ? null : s.bpm + ' bpm'],
        ['Running', s.run == null ? null : s.run.toFixed(1) + ' m/s, ' + U.MOVE[S.movement(s.run)]],
        ['Stood', s.depth == null ? null : U.depth(s.depth)],
        ['Type from', s.corrected || !s.model ? 'you' : 'model' + (s.conf == null ? '' : ', ' + U.pct(s.conf) + ' sure')]].filter(function (q) { return q[1] != null; });
      told.replaceChildren(
        h('p', { class: 'td-sel__name', lang: 'en' }, [
          U.dot(U.KIND[s.kind].color), h('b', null, U.KIND[s.kind].label), s.marked ? h('span', { class: 'k-chip k-chip--outline' }, 'Marked') : null
        ]),
        h('dl', { class: 'td-pairs', lang: 'en' }, f.map(function (q) { return h('div', null, [h('dt', null, q[0]), h('dd', null, q[1])]); }))
      );
    }
    function draw() {
      var s = TD.app.sel, r;
      if (s && s !== last && s.s === ses) {
        r = TD.insight.rallies(ses).filter(function (q) { return q.from <= s.t && s.t <= q.to; })[0]; if (r && (!rally || r.i !== rally.i)) show(r);
      }
      last = s; line.draw(); replay.draw(); chosen();
    }
    /** Những gì đổi theo các buổi khác: ô chọn buổi, hai nút đi tới, ghi chú, phần so với các buổi trước. */
    function among() {
      var i = st.all.indexOf(ses);
      key = st.key;
      choose.fill(st.all.slice().reverse().map(function (x) { return [x.id, U.full(x.start), x.drill || null]; }), ses.id);
      older.disabled = i <= 0; newer.disabled = i >= st.all.length - 1;
      notes.replaceChildren.apply(notes, said().concat(U.flags(ses, st.all.every(function (q) { return q.synthetic; }))).map(function (f) {
        return h('li', null, [h('span', { class: 'k-chip k-chip--' + (f.warn ? 'warn' : 'outline'), lang: 'en' }, f.label), ' ', f.text]);
      }));
      notes.hidden = !notes.children.length;
      if (!diff.el.hidden) unlike.update(ses, st.all);
    }
    /** Tới từ bảng Strokes: cú vừa bấm phải ở trong màn. */
    function find() { U.reveal(time.el, 'start', true); told.focus({ preventScroll: true }); }
    return { el: el, draw: draw, find: find, update: function (state) {
      var rates, film, seen, tags, same, was = rally;
      st = state;
      if (!st.one) return;
      away.hidden = !TD.app.inAccount();
      // buổi khác tới hay bị xoá: pha và cú đang xem vẫn giữ
      if (ses === st.one.session && el.isConnected) { if (key !== st.key) among(); line.update(ses, st.answers && st.answers.trials); draw(); return; }
      // cùng buổi, số đã đổi (vừa sửa một cú, iPhone vừa gửi lại): dựng lại hình mà đứng nguyên ở pha đang xem
      same = !!ses && ses.id === st.one.session.id && el.isConnected;
      ses = st.one.session; last = null; rally = null; film = TD.filmOnly(ses); rates = TD.advice.rates(ses).filter(function (r) { return r.rate != null; }).slice(0, 2);
      // màn hẹp: ngày giờ đã có ở ô chọn
      title.replaceChildren(
        h('span', { class: ses.drill ? 'td-wide' : null }, U.full(ses.start)), ses.drill ? h('span', { class: 'td-head__drill', lang: 'vi' }, ses.drill) : ''
      );
      line1.textContent = [
        film ? null : U.count(ses.strokes.length, 'stroke'), U.hours(ses.duration),
        rates.length ? rates.map(function (r) { return U.pct(r.rate) + ' of ' + U.lowers(r.kind); }).join(', ') + ' in' : null, ses.kcal == null ? null : U.int(ses.kcal) + ' kcal'
      ].filter(Boolean).join(' · ');
      tags = U.sourceTags(ses); data.hidden = !tags && !ses.edited;
      data.replaceChildren(tags ? h('span', { class: 'td-mute' }, 'Data') : '', tags || '', ses.edited ? h('span', { class: 'k-chip k-chip--warn' }, U.count(ses.edited, 'edit') + ' waiting for iPhone') : '');
      diff.el.hidden = film || !ses.strokes.length; time.el.hidden = film;
      among();
      if (!film) line.update(ses, st.answers && st.answers.trials);
      prev.disabled = next.disabled = !ses.strokes.length;
      breaks.update(ses, st.all, same); seen = replay.update(ses) && !broke.el.hidden; again.el.hidden = !seen;
      broke.el.classList.toggle('td-12', !seen);
      was = same && was && TD.insight.rallies(ses).filter(function (r) { return r.from <= was.to && was.from <= r.to; })[0];
      if (was || breaks.first) show(was || breaks.first);
      gear.update(ses); draw();
    } };
  };
})();
