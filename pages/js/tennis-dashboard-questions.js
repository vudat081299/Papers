/* pages/js/tennis-dashboard-questions.js — trang Questions: tám câu bên trái, hình và câu trả lời của câu đang mở bên phải (màn hẹp: ngay dưới câu ấy). Dưới cùng là ba câu của app.
   TD.asked(st, id) → câu trả lời của TD.insight, giữ tới khi dữ liệu đổi. TD.ui.askSays(a) → {short, long, based}. TD.ui.askChip(a). TD.views.questions() → {el, update(st), draw(), ask(id)}. Hình: tennis-dashboard-ask-figures.js. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, I = TD.insight, kept = { key: '', got: {} };
  var NAME = { lost: 'What costs me most?', month: 'Am I better this month?', even: 'Are my strokes even?', speed: 'Do hard swings miss more?', rally: 'Do long rallies break down?', back: 'Do I get back in time?', after: 'Does one miss bring another?', path: 'Where do good and bad swings part?' };
  var CHIP = { clear: ['Clear', 'accent'], hint: ['Hint', 'outline'], none: ['Not seen', 'outline'], few: ['Need more', 'outline'] };
  U.askName = function (id) { return NAME[id]; };

  TD.asked = function (st, id) {
    if (kept.key !== st.key) kept = { key: st.key, got: {} };
    return kept.got[id] || (kept.got[id] = I.ask(id, st.all));
  };

  /* ---------- lời ---------- */
  function points(d, digits) { var v = Math.abs(d) * 100; return v < 1 && !digits ? U.T.ask.under : v.toFixed(digits || 0); }
  function signed(d) { var v = Math.round(d * 100); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }
  function first(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  /** Hướng lệch lớn nhất của cẳng tay ở cú hỏng: shift = [phải, trước, lên]. */
  function side(v, L) { var i = [0, 1, 2].sort(function (a, b) { return Math.abs(v[b]) - Math.abs(v[a]); })[0]; return L.sides[[['left', 'right'], ['behind', 'ahead'], ['down', 'up']][i][v[i] > 0 ? 1 : 0]]; }
  U.askSays = function (a) {
    var T = U.T, A = T.ask, L = A[a.id], found = a.grade === 'clear' || a.grade === 'hint', o = { d: points(a.d || 0), dir: L.up ? (a.d > 0 ? L.up : L.down) : a.d > 0 ? A.more : A.less, kind: A.kinds[a.kind] }, out;
    if (a.grade === 'few') {
      out = { short: A.why[a.why || 'sessions'], based: a.n ? U.say(A.basedFew, { n: a.n }) : '' };
      out.long = (a.id === 'even' && a.value != null ? U.say(L.now, { kind: o.kind, value: String(Math.round(a.value * 100)) }) + ' ' : '') + out.short;
      return out;
    }
    if (a.top) { o.kind = A.kinds[a.top.kind]; o.zone = a.top.zone ? A.zones[a.top.zone] : ''; o.k = a.top.k; o.n = a.top.n; o.extra = a.top.extra; o.share = U.pct(a.top.share); }
    if (a.id === 'lost' && !found) { var most = a.plot.cells.slice().sort(function (x, y) { return y.k - x.k; })[0]; o.kind = A.kinds[most.kind]; o.zone = most.zone ? A.zones[most.zone] : ''; o.share = U.pct(most.share); }
    if (a.id === 'month') { o.now = a.now; o.before = a.before; if (!found) { o.d = signed(a.d); o.lo = signed(a.lo); o.hi = signed(a.hi); } }
    if (a.id === 'even') o.value = String(Math.round(a.value * 100));
    if (found) { var span = a.span || 1, digits = a.id === 'rally' ? 1 : 0, ends = [Math.abs(a.lo), Math.abs(a.hi)].sort(function (x, y) { return x - y; }); o.d = points(a.d * span, digits); o.lo = points(ends[0] * span, digits); o.hi = points(ends[1] * span, digits); }
    if (a.id === 'back') o.share = U.pct(a.share);
    if (a.id === 'path') { o.at = U.V.fmt(a.at, 2); o.degrees = Math.round(a.degrees); o.lo = Math.max(0, Math.round(a.low)); o.hi = Math.round(a.high); o.side = side(a.shift, L); }
    function say(s) { return first(U.say(s, o).replace(/,\s*([:.])/g, '$1')); }                 // không biết chỗ đứng: bỏ dấu phẩy chờ sẵn cho nó
    return { short: say(found ? L.short : L.shortNo), long: say(found ? L.yes : a.fewer ? L.fewer : L.no), based: U.say(a.same == null || a.id === 'month' || a.id === 'even' ? A.basedShort : A.based, { n: a.n, sessions: a.sessions, same: a.same }) };
  };
  /** Không có gì để vẽ. */
  function bare(a) { return !a.plot || !!a.plot.points && a.plot.points.length < 2; }
  U.askChip = function (a) { var c = CHIP[a.grade]; return U.h('span', { class: 'td-grade' }, [U.h('span', { class: 'k-chip k-chip--' + c[1], lang: 'en' }, c[0]), U.h('small', null, U.T.ask.grade[a.grade])]); };

  /* ---------- trang ---------- */
  TD.views.questions = function () {
    var h = U.h, T = U.T, A = T.ask, st = null, at = null, chosen = false, turn = 0, figure = null, answers = U.answers(), narrow = matchMedia('(max-width: 1000px)');
    var card = U.card('', { cls: 'td-ask__card' }), told = h('div', { class: 'td-ask__say', 'aria-live': 'polite' }), items = {};
    card.el.insertBefore(told, card.stage);
    var list = h('ol', { class: 'td-ask__list' }, I.ASK.map(function (id) {
      var chip = h('span'), short = h('span', { class: 'td-ask__short' }, A.counting), b = h('button', { class: 'td-ask__item', type: 'button', 'aria-pressed': 'false', onclick: function () { chosen = true; open(id, true); } }, [h('b', { lang: 'en' }, NAME[id]), chip, short]);
      items[id] = { b: b, chip: chip, short: short, li: h('li', null, b) };
      return items[id].li;
    })), box = h('div', { class: 'td-ask' }, h('div', { class: 'td-ask__side' }, [list, h('p', { class: 'td-fine' }, A.intro)]));
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, h('div', null, [h('h2', { lang: 'en' }, 'Eight questions about my game'), h('p', { class: 'td-sub' }, A.together)])), box, answers.el]);
    narrow.addEventListener('change', place);

    function place() { if (narrow.matches) items[at || I.ASK[0]].li.append(card.el); else box.append(card.el); }
    function label(id) { var a = TD.asked(st, id), i = items[id]; i.chip.replaceChildren(U.askChip(a)); i.short.textContent = U.askSays(a).short; i.b.classList.toggle('is-few', a.grade === 'few'); }
    /** Màn hẹp: hình của câu cũ biến mất ở phía trên, nên giữ nút vừa bấm đứng yên. */
    function open(id, keep) {
      var a = TD.asked(st, id), says = U.askSays(a), b = items[id].b, y = b.getBoundingClientRect().top, plot = !bare(a) && U.askFigure[id];
      at = id; label(id);
      I.ASK.forEach(function (q) { items[q].b.setAttribute('aria-pressed', String(q === id)); });
      card.title.textContent = NAME[id]; card.tools.replaceChildren(); card.foot.replaceChildren(); card.note('');
      told.replaceChildren(U.askChip(a), h('p', { class: 'td-ask__long' }, says.long), h('p', { class: 'td-fine' }, says.based));
      place();
      card.el.classList.toggle('is-few', a.grade === 'few' && !!plot); card.stage.hidden = false;
      card.stage.replaceChildren(); figure = plot ? U.askFigure[id](card, a) : null;
      if (!figure) card.stage.hidden = true; else if (!card.el.querySelector('.k-viz__caption').textContent) card.note(A[id].see);
      if (keep && narrow.matches) scrollBy({ top: b.getBoundingClientRect().top - y, behavior: 'instant' });
    }
    return {
      el: el, draw: function () { if (figure && figure.draw) figure.draw(); },
      ask: function (id) { chosen = true; if (st) open(id); },
      update: function (state) {
        var fresh = !st || st.key !== state.key, mine = ++turn, quick = I.ASK.filter(function (id) { return id !== 'path'; }), best;
        st = state; if (fresh && !at) chosen = false;
        quick.forEach(label);
        if (!chosen || !at) best = ['clear', 'hint', 'none', 'few'].reduce(function (got, g) { return got || quick.filter(function (id) { return TD.asked(st, id).grade === g; }).sort(function (x, y) { return g === 'few' ? bare(TD.asked(st, x)) - bare(TD.asked(st, y)) : 0; })[0]; }, null);
        setTimeout(function () { if (mine === turn) label('path'); }, 60);                      // câu này xáo 2000 lần: để sau khi trang đã hiện
        open(best || at);
        answers.update(st.answers, st.answers && st.newest > st.answers.at, st.live);
      }
    };
  };
})();
