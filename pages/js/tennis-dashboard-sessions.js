/* pages/js/tennis-dashboard-sessions.js — danh sách buổi ở Overview: tỉ lệ vào sân của loại cú đánh nhiều nhất trong buổi, đặt giữa các buổi cùng bài, rồi điều khác mọi khi. Bấm một dòng để mở buổi.
   TD.ui.sessions() → {el, update(st), notes()}; notes điền cột ghi chú, gọi sau update vì phải so từng buổi với lịch sử. Chưa buổi nào có kết quả thì cột giữa là số cú từng loại. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, FIRST = 8;
  U.sessions = function () {
    var h = U.h, V = U.V, T = U.T, L = T.sessions, card = U.card('Sessions', { cls: 'td-12' }),
      head = h('div', { class: 'td-log__head', lang: 'en', 'aria-hidden': 'true' }), list = h('div', { class: 'td-log' }), st = null, rows = [], limit = FIRST, low = 0,
      rated = false, placed = false, most = 1, turn = 0;
    var more = U.btn('', function () { limit = Infinity; fill(); say(); }, { cls: 'k-btn--ghost' });
    card.stage.append(head, list, more);
    V.onResize(list, paint);

    /** Mỗi buổi: loại cú đứng đầu, và các buổi cùng bài có con số của chính loại cú ấy. */
    function gather() {
      var all = st.all.map(function (s) { return { session: s, rates: TD.advice.rates(s) }; });
      rated = all.some(function (r) { return r.rates.length; }); placed = st.all.some(function (s) { return s.strokes.some(function (q) { return q.x != null; }); });
      most = Math.max.apply(null, all.map(function (r) { return r.session.strokes.length; }).concat(1)); low = 1;
      all.forEach(function (r) {
        var top = r.rates[0];
        r.top = top;
        r.past = !top || !r.session.drill ? [] : all.filter(function (q) { return q !== r && q.session.drill === r.session.drill && q.session.hand === r.session.hand; }).map(function (q) {
          var k = q.rates.filter(function (x) { return x.kind === top.kind; })[0]; return k ? k.rate : null;
        }).filter(function (v) { return v != null; });
        r.past.concat(top && top.rate != null ? top.rate : []).forEach(function (v) { low = Math.min(low, v); });
      });
      low = Math.max(0, Math.floor(low * 10) / 10);
      rows = all.reverse();
    }
    function mix(s) {
      var n = S.countBy(s.strokes, 'kind'),
        bar = h('span', { class: 'td-mix' }, TD.KINDS.filter(function (k) { return n[k]; }).map(function (k) {
          var i = h('i', { title: U.KIND[k].label + ': ' + n[k] }); i.style.cssText = 'flex-grow:' + n[k] + ';background:' + V.css(U.KIND[k].color); return i;
        }));
      bar.style.width = 100 * s.strokes.length / most + '%';
      return bar;
    }
    /** Điều khác mọi khi, cú đánh dấu, rồi thứ còn thiếu; Watch, video thiếu thì thành nhãn ở cuối. */
    function notes(r) {
      var s = r.session, marked = s.strokes.filter(function (q) { return q.marked; }).length, odd = TD.insight.unlike(s, st.all).odd.slice(0, 2);
      return odd.map(function (o) { return h('b', null, U.unlikeName(o) + (o.now.value > o.mid ? ' ↑' : ' ↓')); }).concat(
        marked ? h('span', null, marked + ' marked') : [],
        U.flags(s, true).filter(function (f) {
          return f.short && !(f.label === 'No results' && !rated) && !(f.label === 'No position' && !placed);
        }).map(function (f) { return h('span', { title: f.text }, f.label); }),
        U.sourceTags(s, true) || []
      );
    }
    function row(r) {
      var s = r.session, top = r.top, value = !top ? '—' : top.rate == null ? T.unclear : U.pct(top.rate), name = top ? U.KIND[top.kind].label : '';
      r.host = h('span', { class: 'td-log__dots' + (rated && !(top && (top.rate != null || r.past.length)) ? ' is-none' : '') }); r.more = h('span', { class: 'td-log__more' });
      return h('button', { class: 'td-log__row', type: 'button', lang: 'en', onclick: function () { TD.app.open(s.id); } }, [
        h('b', { class: 'td-log__day' }, U.day(s.start)), h('span', { class: 'td-log__drill', lang: 'vi' }, s.drill || T.noDrillName), r.host,
        rated ? h(
          'span', { class: 'td-log__rate' + (top && top.rate != null ? '' : ' is-thin') }, [h('b', null, value), h('small', null, name)]
        ) : h('span', { class: 'td-log__rate' }, [h('b', null, U.int(s.strokes.length)), h('small', null, 'strokes')]),
        h('span', { class: 'td-log__n' }, rated ? U.count(s.strokes.length, 'stroke') : U.hours(s.duration)), r.more]);
    }
    function paint() {
      rows.slice(0, limit).forEach(function (r) {
        if (!rated) { r.host.replaceChildren(mix(r.session)); return; }
        if (r.top && (r.top.rate != null || r.past.length)) U.dots(r.host, { past: r.past, now: r.top.rate, dom: [low, 1], label: 'In rate among the same drill' });
      });
    }
    function fill() {
      var shown = rows.slice(0, limit);
      turn++;
      list.replaceChildren.apply(list, shown.map(row));
      more.hidden = rows.length <= limit; more.textContent = 'Show all ' + U.count(rows.length, 'session');
      if (list.clientWidth) paint();
    }
    function say() {
      var mine = turn, shown = rows.slice(0, limit), i = 0;
      // So từng buổi với lịch sử tốn vài chục mili giây mỗi buổi: danh sách hiện trước, chữ điền dần.
      (function step() { var r = shown[i++]; if (!r || mine !== turn) return; r.more.replaceChildren.apply(r.more, notes(r)); setTimeout(step, 0); })();
    }
    return { el: card.el, notes: say, update: function (state) {
      var fresh = !st || st.key !== state.key;
      st = state;
      if (fresh) { limit = FIRST; gather(); }
      head.replaceChildren.apply(head, [
        'Date', 'Drill',
        rated ? h('span', { class: 'td-log__scale' }, [
          h('span', null, U.pct(low)), h('span', null, 'In rate among the same drill'), h('span', null, '100%')
        ]) : 'Strokes by type',
        '', '', 'Notes'
      ].map(function (c) { return h('span', null, c); }));
      card.el.classList.toggle('is-plain', !rated && !st.all.some(function (s) { return U.sourceTags(s, true) || s.strokes.some(function (q) { return q.marked; }); }));
      card.note(rated ? L.see : st.about ? [st.about.days, st.about.unknown].filter(Boolean).join(' ') : '');
      card.foot.replaceChildren(rated ? '' : U.legendKinds(U.kindsIn([].concat.apply([], st.all.map(function (s) { return s.strokes; })))));
      fill();
    } };
  };
})();
