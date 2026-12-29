/* pages/js/tennis-dashboard-swing-compare.js — thẻ Compare của trang Swing: hai đường trung bình đặt trùng nhau ở lúc giật, khác nhau ở đâu và bao nhiêu cm. Phép tính: TD.compare; hình: tennis-dashboard-swing-versus.js.
   U.swingCompare() → {el, update(View, Part, buổi đang mở), draw()}. View, Part: tennis-dashboard-swing-groups.js.
   Mỗi phép so chỉ tính khi được mở, rồi giữ lại tới khi các cú đổi. Hai nhóm thì chỉ đặt cạnh nhau, không có mức chắc: chúng khác nhau là do cách chia. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, C = TD.compare;
  var MODES = [['groups', 'Group vs group'], ['result', 'In vs missed'], ['time', 'Early vs late'], ['session', 'Session vs before']];
  var CHIP = { usual: ['As usual', 'outline'], different: ['Different', 'accent'], not_enough: ['Need more', 'outline'], thin: ['Need more', 'outline'] };

  function cm(m) { return Math.round(Math.abs(m) * 100); }
  function when(t) { return U.V.fmt(Math.abs(t), 2); }
  /** Hướng lệch lớn nhất: v = [phải, trước, lên]. */
  function side(v) { var i = [0, 1, 2].sort(function (a, b) { return Math.abs(v[b]) - Math.abs(v[a]); })[0]; return U.T.swing.compare.sides[[['left', 'right'], ['behind', 'ahead'], ['down', 'up']][i][v[i] > 0 ? 1 : 0]]; }

  U.swingCompare = function () {
    var h = U.h, L = U.T.swing.compare, view = null, part = null, ses = null, mode = null, turn = 0, cache = new WeakMap(), other = null, chosen = false;
    var card = U.card('Compare', { cls: 'td-versus' }), modes = h('div', { class: 'td-versus__modes' }), pick = U.select('Compare with group', function (v) { other = v; open(mode); }), peer = h('span', { class: 'td-versus__peer' }, pick);
    var says = h('div', { class: 'td-versus__say', 'aria-live': 'polite' }), trio = h('dl', { class: 'td-trio' }), versus = U.swingVersus();
    versus.side.prepend(says, trio);
    card.stage.append(modes, versus.el); card.foot.remove();

    function peers() { return view.parts.filter(function (p) { return p !== part && p.mean; }); }
    function result() {
      var kept = cache.get(part) || {}, key = mode === 'session' ? 'session' + (ses && ses.id) : mode;
      cache.set(part, kept);
      return kept[key] || (kept[key] = mode === 'result' ? C.byResult(part.strokes) : mode === 'time' ? C.byTime(part.strokes) : C.bySession(part.strokes, ses));
    }
    /** → {plot, names: [a, b], chip, text, based, at, measure, spot: giây mà câu trả lời nói tới} */
    function read() {
      var o, r, p, m;
      if (mode === 'groups') {
        o = peers().filter(function (q) { return q.group.letter === other; })[0] || peers()[0]; pick.fill(peers().map(function (q) { return [q.group.letter, 'Group ' + q.group.letter]; }), o.group.letter);
        p = { a: part.mean, b: o.mean, apart: W.apart(part.mean, o.mean) }; m = U.widest(p, W.INTO, 0);                    // đoạn sau sai số lớn dần, nên chỉ nói về đoạn vào
        return { plot: p, colors: [part.color, o.color], names: ['Group ' + part.group.letter, 'Group ' + o.group.letter], n: [part.strokes.length, o.strokes.length], at: m.at, gap: m.gap, chip: null, text: U.say(L.groups, { a: part.group.letter, b: o.group.letter, at: when(m.at), side: side(U.gapAt(p, m.k)), cm: cm(m.gap) }), based: L.groupsNote, measure: { speed: [part.measure.speed, o.measure.speed], lift: [part.measure.lift, o.measure.lift] } };
      }
      r = result(); p = r.plot;
      if (mode === 'session') {
        var a = p && W.measure(p.a), b = p && W.measure(p.b);
        return { plot: p, names: ['Sessions before', U.date(ses.start)], n: [], at: r.at == null && p ? U.widest(p, W.INTO, W.AFTER).at : r.at, gap: null, chip: h('span', { class: 'k-chip k-chip--' + CHIP[r.verdict][1], lang: 'en' }, CHIP[r.verdict][0]), text: U.say(L.session[r.verdict], { date: U.vnDate(ses.start), n: r.n, need: r.verdict === 'thin' ? C.SESSION : TD.insight.HISTORY, past: (r.past || []).length, cm: r.value == null ? '' : cm(r.value), lo: r.low == null ? '' : Math.max(0, Math.round(r.low * 100)), hi: r.high == null ? '' : cm(r.high) }), based: L.sessionNote, measure: p && { speed: [a.speed, b.speed], lift: [a.lift, b.lift] } };
      }
      var found = r.grade === 'clear' || r.grade === 'hint', words = L[mode], few = r.grade === 'few';
      return { plot: p, grade: r.grade, parts: r.parts, colors: mode === 'result' ? [part.color, 'c2'] : null, names: mode === 'result' ? ['In', 'Missed'] : ['First third', 'Last third'], n: p ? [p.as.length, p.bs.length] : [], at: found || !p ? r.at : U.widest(p, W.INTO, 0).at, gap: found ? r.d : null, chip: U.askChip(r), measure: r.measure, spot: found ? r.at : null,
        text: few ? L.few[r.why] || L.few.results : found ? U.say(words.yes, { at: when(r.at), when: L.when[r.phase], side: side(r.shift), cm: cm(r.d), lo: Math.max(0, Math.round(r.lo * 100)), hi: cm(r.hi) }) : words.no,
        based: few ? '' : U.say(L.based, { n: r.n, sessions: r.sessions }) };
    }
    function three(q) {
      var into = U.widest(q.plot, W.INTO, 0), after = U.widest(q.plot, 0, W.AFTER), m = q.measure;
      function told(w) { if (q.spot == null || (q.spot < 0) !== (w.at < 0)) return w; var k = W.index(q.plot.a, q.spot); return { at: q.spot, gap: q.plot.apart[k] }; }   // câu trên nói về lúc nào thì ô này nói đúng lúc ấy
      into = told(into); after = told(after);
      function cell(name, big, small) { return h('div', null, [h('dt', null, name), h('dd', null, big), h('dd', { class: 'td-mute' }, small)]); }
      trio.replaceChildren(cell('Before the jolt', cm(into.gap) + ' cm', 'apart at −' + when(into.at) + ' s'), cell('At the jolt', m.speed.map(function (v) { return v.toFixed(1); }).join(' → ') + ' m/s', m.lift.map(U.lift).join(' → ')), cell('After the jolt', cm(after.gap) + ' cm', 'apart at +' + when(after.at) + ' s'));
      trio.lang = 'en';
    }
    function show(q) {
      peer.hidden = mode !== 'groups' || peers().length < 2;
      says.replaceChildren.apply(says, [q.chip, h('p', { class: 'td-versus__text' }, q.text), q.based ? h('p', { class: 'td-fine' }, q.based) : null].filter(Boolean));
      trio.hidden = !q.plot;
      versus.update(q, view.hand, { names: q.names, n: q.n, colors: q.colors || [part.color, U.tone(view.kind, part.group.letter === 'B' ? 0 : 1)] });
      if (q.plot) three(q);
    }
    function open(m) {
      var mine = ++turn, slow = m !== 'groups';
      mode = m;
      if (!slow) { show(read()); return; }
      says.replaceChildren(h('p', { class: 'td-versus__text' }, L.counting));
      setTimeout(function () { if (mine === turn) show(read()); }, 30);                // xáo 2000 lần: để nút kịp đổi trước khi tính
    }
    return {
      el: card.el,
      update: function (v, p, session) {
        var items = v.parts.filter(function (q) { return q.mean; }).length > 1 && p.mean ? MODES : MODES.slice(1);
        view = v; part = p; ses = session;
        if (!chosen || !items.some(function (i) { return i[0] === mode; })) mode = items === MODES ? 'groups' : 'session';   // chưa ai chọn: mở phép so không phải xáo
        modes.replaceChildren(U.seg('Compare', items, mode, function (m) { chosen = true; open(m); }), peer);
        card.title.textContent = 'Compare · ' + U.KIND[v.kind].label + ' ' + p.group.letter;
        open(mode);
      },
      draw: versus.draw
    };
  };
})();
