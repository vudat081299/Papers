/* pages/js/tennis-dashboard-ask-says.js — đổi câu trả lời của TD.insight.ask thành lời. Khuôn câu: `texts.ask` trong data/tennis-dashboard.json; {but} trong khuôn là “nhưng chưa đủ chắc” khi mức chắc là Unclear mà số vẫn chênh thấy được.
   TD.ui.askName(mã) → tên câu. TD.ui.askSays(trả lời) → {short, long, part: {grade, text} | null, more: [câu], based}; part là điều thứ hai có mức chắc riêng.
   TD.ui.askChip(trả lời) → nhãn mức chắc. TD.ui.askLook(trả lời) → câu “tính tới buổi nào, lần tính tới khi nào”, '' khi không có gì để nói. TD.ui.askUnit(measure, giá trị, có dấu?) → chữ. TD.ui.askKind({kind, hand}, cả hai tay?) → nhãn tiếng Anh. TD.ui.turnShare(ln) → phần đổi. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, SAY = {}, SEEN = .03;                      // chênh từ 3 điểm % là mắt thấy trên hình, nên phải nói tới dù chưa chắc
  var NAME = {
    lost: 'What costs me most?', ways: 'Which of my swings goes in more?', change: 'Has my swing change stuck?', chase: 'Why do I miss on the run?', month: 'Am I better this month?',
    trial: 'Does the new way help?', power: 'Do hard swings miss more?', tired: 'When do I fade?', path: 'Where do good and bad swings part?'
  };
  var CHIP = { clear: ['Clear', 'accent'], hint: ['Hint', 'outline'], none: ['Unclear', 'outline'], few: ['Need more', 'outline'] };
  U.askName = function (id) { return NAME[id]; };
  U.askChip = function (a) { var c = CHIP[a.grade]; return U.h('span', { class: 'td-grade' }, [U.h('span', { class: 'k-chip k-chip--' + c[1], lang: 'en' }, c[0]), U.h('small', null, U.T.ask.grade[a.grade])]); };
  U.askKind = function (k, both) { return U.KIND[k.kind].label + (both && k.hand ? ', ' + k.hand + ' hand' : ''); };
  U.askUnit = function (id, v, sign) {
    var x = Math.abs(v), s = id === 'share' ? Math.round(x * 100) + '%' : id === 'way' ? x.toFixed(2) + ' m' : id === 'speed' ? x.toFixed(1) + ' m/s' : Math.round(x) + '°';
    return (v < 0 ? '−' : sign && v > 0 ? '+' : '') + s;
  };

  /** Sức vung được so trên thang ln; nói và vẽ ra là đổi bao nhiêu phần. */
  U.turnShare = function (x) { return x == null ? null : Math.exp(x) - 1; };

  function found(a) { return a.grade === 'clear' || a.grade === 'hint'; }
  function points(d) { var v = Math.abs(d) * 100; return v < 1 ? U.T.ask.under : v.toFixed(0); }
  function signed(d) { var v = Math.round(d * 100); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }
  function first(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  /** Tên gọi một kiểu cú ở mọi trang: như trang Swing, theo cái đo được. */
  function way(g) { return '“' + U.swingName({ group: g }) + '”'; }
  U.askLook = function (a) {
    var L = U.T.ask.look, k = a.look;
    if (a.id === 'month' || a.id === 'change') return L.always;
    if (!k || !k.at && k.have >= k.next) return '';
    return U.say(k.at ? L.next : L.first, { have: k.have, next: k.next, day: k.until == null ? '' : U.day(k.until) });
  };
  /** Độ lớn và khoảng, theo chiều của câu: “từ 4 tới 16”; đầu nào mang dấu trừ là chiều ngược lại. Không có khoảng, hay khoảng quá rộng, thì nói vì sao. k: nhân lên; as: đổi thang. */
  function size(a, k, as) {
    a = TD.insight.bounded({ grade: a.grade, d: a.d, lo: a.lo, hi: a.hi }, k);
    if (as) ['d', 'lo', 'hi'].forEach(function (e) { a[e] = as(a[e]); });
    k = (k || 1) * (a.d < 0 ? -1 : 1);
    var e = [a.lo * k, a.hi * k].sort(function (x, y) { return x - y; });
    return { d: points(a.d * k), range: a.lo == null ? U.T.ask.noRange : U.say(U.T.ask.range, { lo: e[0] < 0 ? signed(e[0]) : points(e[0]), hi: points(e[1]) }), dir: a.d > 0 ? U.T.ask.more : U.T.ask.less, but: found(a) ? '' : U.T.ask.but };
  }
  /** Tên tiếng Việt của một loại cú; người đánh cả hai tay thì ghi tay nào. */
  function kindOf(k, a) { var A = U.T.ask; return A.kinds[k.kind] + (a.hands && k.hand ? ' ' + A.hands[k.hand] : ''); }
  function what(c, a) { var A = U.T.ask; return kindOf(c, a) + (c.zone ? ', ' + A.zones[c.zone] : c.way ? ', ' + U.say(A.way, { way: way(c.way) }) : ''); }
  function gap(d) { return U.say(U.T.ask.gap, { d: points(d) }); }

  /* ---------- mỗi câu một hàm: (trả lời, lời của câu ấy) → [ngắn, dài, câu thêm…] ---------- */
  SAY.lost = function (a, L) {
    var top = a.top, o;
    if (!found(a) && a.d < SEEN) { var most = a.plot.cells.slice().sort(function (x, y) { return y.k - x.k; })[0]; return [L.shortNo, U.say(L.no, { what: what(most, a), share: U.pct(most.k / a.k) })]; }
    o = Object.assign(size(a), { what: what(top, a), k: top.k, n: top.n });
    if (!found(a)) return [gap(a.d), U.say(L.yes, o)];
    return [o.what + '.', U.say(L.yes, o), U.say(L.cost, { extra: top.extra, per: top.per_session.toFixed(1) })];
  };
  function count(k, a, L) { return U.say(L.state[k.state], { kind: kindOf(k, a), n: k.ways.length, way: way(k.main), share: U.pct(k.ways[0].share) }); }
  SAY.ways = function (a, L) {
    var kinds = a.plot.kinds.map(function (k) { return count(k, a, L); }), o;
    if (!a.tests) return [kinds[0], L.single].concat(kinds);
    if (!found(a) && Math.abs(a.d) < SEEN) return [kinds[0], L.no].concat(kinds);
    o = Object.assign(size(a), { kind: kindOf(a.top, a), way: way(a.top.way) });
    return [found(a) ? U.say(L.short, o) : gap(a.d), U.say(L.yes, o)].concat(kinds);
  };
  SAY.change = function (a, L) {
    var m = a.measure, up = a.after > a.before, o = { kind: kindOf(a, a), what: U.say(L.what[m.id], { way: way(m.way) }), dir: up ? L.up : L.down, before: U.askUnit(m.id, a.before), after: U.askUnit(m.id, a.after), but: found(a) ? '' : U.T.ask.but };
    if (!found(a) && (o.before === o.after || up !== a.d > 0)) return [L.shortNo, U.say(L.no, o), L.only];
    return [U.say(L.short, o), U.say(L.yes, o), L.only];
  };
  /** Hai phần của hiệu, mỗi phần theo chiều của nó: đổi kiểu có thể đi cùng việc hỏng ít hơn trong khi cả hiệu là hỏng nhiều hơn. */
  function halves(p, L) {
    var style = found(p.style) && p.style, same = found(p.same) && p.same;
    function side(r, text) { return r ? U.say(text, { d: points(r.d), dir: r.d > 0 ? U.T.ask.more : U.T.ask.less }) : ''; }
    if (!style && !same) return L.unsplit;
    if (style && style.d < 0 || same && same.d < 0) return [side(style, L.styleSide), side(same, L.sameSide)].filter(Boolean).join('; ') + '.';
    var both = { style: points(p.style.d), same: points(p.same.d) };
    if (style && same) return U.say(L.both, both);
    // Chỉ một phần là rõ. Hai phần cùng chiều thì hình vẽ cả hai, nên nói cả hai độ lớn: phần rõ có khi là phần nhỏ.
    return p.style.d > 0 && p.same.d > 0 ? U.say(L.each, both) + ' ' + L.sure[style ? 'style' : 'same'] : style ? L.style : L.same;
  }
  SAY.chase = function (a, L) {
    var p = a.parts, raw = a.plot.run.rate - a.plot.stand.rate, o = Object.assign(size(a), { run: U.pct(a.plot.run.rate), stand: U.pct(a.plot.stand.rate), raw: points(raw) }), more = [];
    if (found(a) && a.d > 0) more.push(p ? halves(p, L) : a.mixed ? L.whole : L.unsplit);
    if (a.shift && found(a.shift)) more.push(U.say(a.shift.d > 0 ? L.shift : L.shiftLess, { d: points(a.shift.d) }));
    if (found(a)) return [U.say(L.short, o), U.say(L.yes, o)].concat(more);
    return (Math.abs(raw) >= SEEN ? [gap(raw), U.say(L.gap, o)] : [L.shortNo, L.no]).concat(more);
  };
  SAY.month = function (a, L) {
    var o = Object.assign(size(a), { now: a.now, before: a.before, dir: a.d > 0 ? L.up : L.down }), more = [], s = a.softer;
    if (Math.abs(a.raw - a.d) >= .02) more.push(U.say(L.raw, { raw: signed(a.raw), mix: signed(a.mix), effort: a.effort == null ? '0' : signed(a.effort) }));
    if (s && s.lo * s.hi > 0) more.push(U.say(s.d < 0 ? L.softer : L.harder, { d: Math.round(Math.abs(s.d) * 100) }));
    if (!found(a) && Math.abs(a.d) < SEEN) return [L.shortNo, L.no].concat(more);
    return [found(a) ? U.say(L.short, o) : gap(a.d), U.say(L.yes, o)].concat(more);
  };
  SAY.trial = function (a, L) {
    var o = { title: a.trial.title, done: a.trial.done, d: points(a.d || 0), dir: a.d > 0 ? L.up : L.down, but: found(a) ? '' : U.T.ask.but };
    if (!found(a) && Math.abs(a.d || 0) < SEEN) return [U.say(L.shortNo, o), U.say(L.no, o)];
    return [found(a) ? U.say(L.short, o) : gap(a.d), U.say(L.yes, o)];
  };
  SAY.power = function (a, L) {
    if (!found(a) && Math.abs(a.d * a.span) < SEEN) return [L.shortNo, L.no];
    return [found(a) ? U.say(L.short, size(a)) : gap(a.d * a.span), U.say(L.yes, size(a, a.span))];
  };
  SAY.tired = function (a, L) {
    if (!found(a) && !(a.worse && Math.abs(a.d) >= .01)) return [L.shortNo, U.say(a.one ? L.noOne[a.measure] : L.no, { drill: a.drill })];
    var o = Object.assign(size(a, 1, a.measure === 'turn' ? U.turnShare : null), { drill: a.drill, from: a.from });
    return [found(a) ? U.say(L.short[a.measure], o) : L.shortNo, U.say(L.yes[a.measure], o), a.from ? U.say(L.from, o) : ''];
  };
  /** Hướng lệch lớn nhất của cổ tay ở cú hỏng: shift = [phải, trước, lên]. */
  function side(v, L) { var i = [0, 1, 2].sort(function (a, b) { return Math.abs(v[b]) - Math.abs(v[a]); })[0]; return L.sides[[['left', 'right'], ['behind', 'ahead'], ['down', 'up']][i][v[i] > 0 ? 1 : 0]]; }
  SAY.path = function (a, L) {
    var o = {
      at: U.V.fmt(Math.abs(a.at), 2), when: L.when[a.phase], cm: Math.round(a.d * 100), lo: String(Math.round(a.lo * 100)).replace('-', '−'), hi: Math.round(a.hi * 100),
      side: side(a.shift, L), group: way(a.group), kind: kindOf(a, a), but: found(a) ? '' : U.T.ask.but
    };
    return found(a) || a.d >= .02 ? [U.say(L.short, o), U.say(L.yes, o)] : [L.shortNo, U.say(L.no, o)];
  };

  /** Chưa đủ dữ liệu: thiếu gì. Câu ways vẫn kể được mấy kiểu. */
  function lacks(a) {
    var A = U.T.ask, L = A[a.id], why = a.why === 'blocks' ? U.say(L.few, { title: a.trial.title, done: a.trial.done, planned: a.trial.planned }) : U.say(A.why[a.why || 'sessions'], { need: a.need }), kinds;
    var based = [a.n && a.id !== 'trial' && a.why !== 'scored' && a.why !== 'strokes' && a.why !== 'played' ? U.say(A.basedFew, { n: a.n }) : '', a.look ? U.askLook(a) : ''].filter(Boolean).join(' ');
    if (a.id !== 'ways' || !a.plot) return { short: why, long: why, part: null, more: [], based: based };
    kinds = a.plot.kinds.map(function (k) { return first(count(k, a, L)); });
    return { short: kinds[0], long: kinds.join(' '), part: null, more: [why], based: based };
  }
  U.askSays = function (a) {
    var A = U.T.ask, L = A[a.id], got, more, part = null;
    if (a.grade === 'few') return lacks(a);
    got = SAY[a.id](a, L).filter(Boolean).map(first); more = got.slice(2);
    if (a.id === 'change' && found(a)) part = { grade: a.match.grade, text: a.held === true ? L.held : a.held === false ? L.lost : a.match.why ? L.few : L.unsure };
    if (a.mixed) more.push(A.mixed[a.mixed]);
    return { short: got[0], long: got[1], part: part, more: more, based: a.id === 'trial' ? '' : [U.say(a.same == null || !a.sessions ? A.basedShort : A.based, { n: a.n, sessions: a.sessions, same: a.same }), U.askLook(a)].filter(Boolean).join(' ') };
  };
})();
