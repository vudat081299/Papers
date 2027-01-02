/* pages/js/tennis-dashboard-questions.js — trang Questions: tám câu bên trái, hình và câu trả lời của câu đang mở bên phải (màn hẹp: ngay dưới câu ấy).
   TD.asked(st, id) → câu trả lời của TD.insight, giữ tới khi dữ liệu hay lựa chọn đổi. TD.views.questions() → {el, update(st), draw(), ask(id), at() → câu người xem đã chọn}.
   Lời: tennis-dashboard-ask-says.js. Hình: tennis-dashboard-ask-figures.js, -ask-change.js, -ask-month.js; lớp hai của câu ways: U.swingVersus của trang Swing. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, I = TD.insight, kept = { key: '', got: {} };
  var MANY = 4000;                                                         // cú: từ đây tính mất nửa giây trở lên, nên hiện trang trước rồi mới tính

  TD.asked = function (st, id) {
    var set = id === 'change' || id === 'trial' ? TD.askSet.get(st) : {}, at = id + JSON.stringify(set) + (id === 'trial' && st.answers ? st.answers.at : '');
    if (kept.key !== st.key) kept = { key: st.key, got: {} };
    return kept.got[at] || (kept.got[at] = I.ask(id, st.all, Object.assign({ trials: st.answers && st.answers.trials }, set)));
  };

  /** Không có gì để vẽ. Chấm dở thì mọi tỉ lệ hỏng đều sai, nên chỉ còn hình các kiểu cú là vẽ được. */
  function bare(a) { return !a.plot || a.why === 'scored' && a.id !== 'ways' || !!a.plot.rows && !a.plot.rows.length || !!a.plot.cells && !a.plot.cells.length; }

  TD.views.questions = function () {
    var h = U.h, T = U.T, A = T.ask, st = null, at = null, chosen = false, figure = null, waiting = 0, narrow = matchMedia('(max-width: 1000px)');
    var card = U.card('', { cls: 'td-ask__card' }), told = h('div', { class: 'td-ask__say', 'aria-live': 'polite' }), items = {}, list = h('ol', { class: 'td-ask__list' });
    card.el.insertBefore(told, card.stage);
    I.ASK.forEach(function (id) {
      var chip = h('span'), short = h('span', { class: 'td-ask__short' }, A.counting), b = h('button', { class: 'td-ask__item', type: 'button', 'aria-pressed': 'false', onclick: function () { chosen = true; if (waiting) at = id; else open(id, true); TD.app.note(); } }, [h('b', { lang: 'en' }, U.askName(id)), chip, short]);
      items[id] = { b: b, chip: chip, short: short, li: h('li', null, b) };
    });
    var box = h('div', { class: 'td-ask' }, h('div', { class: 'td-ask__side' }, [list, h('p', { class: 'td-fine' }, A.intro)]));
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, h('div', null, [h('h2', { lang: 'en' }, 'Eight questions about my game'), h('p', { class: 'td-sub' }, A.together)])), box]);
    narrow.addEventListener('change', place);

    function place() { if (narrow.matches) items[at || I.ASK[0]].li.append(card.el); else box.append(card.el); }
    function label(id) { var a = TD.asked(st, id), i = items[id]; i.chip.replaceChildren(U.askChip(a)); i.short.textContent = U.askSays(a).short; i.b.classList.toggle('is-few', a.grade === 'few' && !a.early); }
    function say(a) {
      var says = U.askSays(a);
      return [
        U.askChip(a), h('p', { class: 'td-ask__long' }, says.long), says.part ? h('p', { class: 'td-ask__row' }, [U.askChip(says.part), h('span', null, says.part.text)]) : null,
        says.more.length ? h('p', { class: 'td-ask__more' }, says.more.join(' ')) : null, h('p', { class: 'td-fine' }, says.based)
      ].filter(Boolean);
    }
    /** Màn hẹp: hình của câu cũ biến mất ở phía trên, nên giữ nút vừa bấm đứng yên. */
    function open(id, keep) {
      var a = TD.asked(st, id), b = items[id].b, y = b.getBoundingClientRect().top, draw = !bare(a) && U.askFigure[id];
      at = id; label(id);
      I.ASK.forEach(function (q) { items[q].b.setAttribute('aria-pressed', String(q === id)); });
      card.title.textContent = U.askName(id); card.tools.replaceChildren(); card.foot.replaceChildren(); card.note('');
      told.replaceChildren.apply(told, say(a));
      place();
      if (id === 'change') U.askTools(card, st, a, again);
      if (id === 'trial' && a.all && a.all.length > 1) {
        var pick = U.select('Trial', function (v) { TD.askSet.put({ trial: v }); again(); });
        pick.fill(a.all.map(function (t) { return [t.id, t.title]; }), a.trial.id); card.tools.replaceChildren(pick);
      }
      card.el.classList.toggle('is-few', a.grade === 'few' && !!draw && !a.early); card.stage.hidden = false;
      card.stage.replaceChildren(); figure = draw ? draw(card, a, st, again, function (b) { told.replaceChildren.apply(told, say(b)); }) : null;
      if (!figure) card.stage.hidden = true; else if (!card.el.querySelector('.k-viz__caption').textContent) card.note(A[id].see);
      if (id === 'ways' && figure) deeper();
      if (figure && figure.draw) figure.draw();
      if (keep && narrow.matches) scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' });
    }
    function again() { open(at); }
    /** Lớp hai của câu ways: xáo 2000 lần nên chỉ tính khi được bấm. */
    function deeper() {
      var more = h('div', { class: 'td-deeper' }), go = U.btn(U.askName('path'), function () {
        more.replaceChildren(h('p', { class: 'td-fine' }, A.counting));
        setTimeout(function () {
          if (!more.isConnected) return;
          var a = TD.asked(st, 'path'), both = U.swingVersus();
          more.replaceChildren.apply(more, [h('h3', { lang: 'en' }, U.askName('path'))].concat(say(a), a.plot ? [both.el, h('p', { class: 'k-viz__caption' }, A.path.see)] : []));
          if (a.plot) both.update(a, a.hand);
        }, 60);
      });
      more.append(h('p', { class: 'td-fine' }, A.path.open), go);
      card.stage.append(more);
    }
    return {
      el: el, draw: function () { if (figure && figure.draw) figure.draw(); },
      at: function () { return chosen ? at : null; }, ask: function (id) { chosen = true; if (waiting) at = id; else if (st) open(id); },
      update: function (state) {
        var slow = kept.key !== state.key && state.all.reduce(function (n, s) { return n + s.strokes.length; }, 0) >= MANY;
        if ((!st || st.key !== state.key) && !at) chosen = false;
        st = state; clearTimeout(waiting); waiting = 0;
        if (!slow) { answer(); return; }
        I.ASK.forEach(function (id) { items[id].chip.replaceChildren(); items[id].short.textContent = A.counting; list.append(items[id].li); });
        card.el.hidden = true;
        waiting = setTimeout(function () { waiting = 0; answer(); }, 30);
      }
    };
    function answer() {
      var got = {}, order, best;
      card.el.hidden = false;
      I.ASK.forEach(function (id) { got[id] = TD.asked(st, id); label(id); });
      order = I.order(got); order.forEach(function (id) { list.append(items[id].li); });
      if (!chosen || !at) best = ['clear', 'hint', 'none', 'few'].reduce(function (had, g) { return had || order.filter(function (id) { return got[id].grade === g; }).sort(function (x, y) { return g === 'few' ? bare(got[x]) - bare(got[y]) : 0; })[0]; }, null);
      open(best || at);
    }
  };
})();
