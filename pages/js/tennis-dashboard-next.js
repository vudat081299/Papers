/* pages/js/tennis-dashboard-next.js — thẻ “What to practise next”: một việc để thử, bằng chứng, và hình đứng đâu thì hỏng. Việc nào do TD.advice.next chọn, giống app iPhone.
   TD.ui.next() → {el, update(st)}. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  U.next = function () {
    var h = U.h, T = U.T, N = T.next, card = U.card('What to practise next', { cls: 'td-6' }), told = h('div', { class: 'td-lead' }), spots;
    card.stage.append(told); spots = U.spots(card.stage);
    card.tools.append(U.btn('Why', function () { TD.app.ask('lost'); }, { cls: 'k-btn--ghost' }));

    /** hands: người chơi có buổi cầm vợt cả hai tay. */
    function name(n, hands) {
      return U.askKind(n, hands) + (n.zone ? ', ' + (n.zone === 'inside' ? 'inside the court' : U.ZONE[n.zone].toLowerCase()) : n.way ? ', ' + U.swingName({ group: n.way }).toLowerCase() : '');
    }
    /** Cùng loại cú ở chỗ khác hỏng bao nhiêu; ô là cả một loại cú thì so với mọi cú còn lại của tay ấy. */
    function rest(lost) {
      var top = lost.top, all = top.scope === 'kind' ? lost.plot.hands[top.hand] : lost.plot.cells.filter(function (c) { return c.scope === 'kind' && c.hand === top.hand && c.kind === top.kind; })[0];
      return all && all.n > top.n ? U.pct((all.k - top.k) / (all.n - top.n)) : null;
    }
    /** Vì sao thiếu sân, gom theo lý do. said: lý do câu đầu thẻ đã nói. Loại cú chưa đánh bao giờ thì chỉ nhắc khi không có sân nào. */
    function reasons(held, map, said) {
      var both = map.some(function (k) { return k.hand !== map[0].hand; });
      return ['video', 'scored', 'results'].map(function (why) {
        var list = held.filter(function (k) { return k.why === why && (why !== 'results' || k.n || spots.el.hidden); });
        if (!list.length || why === said) return null;
        return list.length === map.length ? N.lack[why] : U.say(N.lackSome, {
          kinds: list.map(function (k) { return T.ask.kinds[k.kind] + (both ? ' ' + T.ask.hands[k.hand] : ''); }).join(', '), why: N.lack[why].charAt(0).toLowerCase() + N.lack[why].slice(1)
        });
      });
    }
    /** Phiên thử đã xong và thấy khác: bằng chứng mạnh nhất trang có, vì chia ngẫu nhiên. Không gắn vào lời khuyên: phiên thử không ghi làm với cú nào. */
    function tried(st) {
      var a = TD.asked(st, 'trial');
      return a.grade !== 'clear' && a.grade !== 'hint' ? [] : [h('p', { class: 'td-lead__why' }, [U.askChip(a), h('span', null, [
        N.tried + ' ' + U.askSays(a).long + ' ', h('button', { class: 'td-cite', type: 'button', lang: 'en', onclick: function () { TD.app.ask('trial'); } }, 'See the trial')
      ])])];
    }
    return { el: card.el, wait: function () { told.replaceChildren(h('p', { class: 'td-lead__say' }, T.ask.counting)); }, update: function (st) {
      var lost = TD.asked(st, 'lost'), next = TD.advice.next(lost), top = lost.top, other = top && rest(lost), map, held, bold;
      var till = lost.look && lost.look.until, late = till != null && st.all.some(function (s) { return s.start > till && s.strokes.length; });
      told.replaceChildren.apply(told, (next.do === 'cell' ? [
        h('p', { class: 'td-lead__name', lang: 'en' }, name(next, lost.hands)),
        h('p', { class: 'td-lead__do' }, [h('b', null, N.try), ' ' + N.ways[next.try] + '.']),
        h('p', { class: 'td-lead__why' }, [U.askChip(lost), h('span', null, U.say(other ? N.proof : N.proofOnly, {
          rate: U.pct(top.rate), n: top.n, other: other, where: N.where[top.scope]
        }) + (late ? ' ' + U.say(N.until, { day: U.day(till) }) : ''))])
      ] : [h('p', { class: 'td-lead__say' }, next.do === 'record' && lost.why ? U.say(T.ask.why[lost.why], { need: lost.need }) : N[next.do])]).concat(tried(st)));
      map = TD.insight.spots(st.all); held = spots.update(map, next.do === 'cell' ? next : null);
      bold = map.some(function (k) { return k.cells.some(function (c) { return c.bold; }); });
      card.note((spots.el.hidden ? [held.length ? null : N.fewPlace] : [N.see, next.zone ? N.frame : null, bold ? N.bold : null])
        .concat(reasons(held, map, next.do === 'record' ? lost.why : null), next.do === 'cell' ? null : U.askLook(lost)).filter(Boolean).join(' '));
    } };
  };
})();
