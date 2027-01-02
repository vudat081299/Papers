/* pages/js/tennis-dashboard-breaks.js — thẻ “Where did my rallies break?”: mỗi pha hỏng một hàng, mọi hàng canh ở cú cuối, kể cả pha một cú; gom theo loại cú cuối. Bấm một hàng để xem lại pha ấy.
   TD.ui.breaks(card, chọn(pha, vừa bấm?)) → {update(buổi, mọi buổi, vẫn buổi ấy?), mark(pha), first}. Pha: TD.insight.rallies, TD.insight.breaks. Câu đầu nói tỉ lệ hỏng trên mọi cú của từng loại, không nói loại nào hay kết thúc pha: loại đánh nhiều thì tự nhiên kết thúc nhiều pha. */
(function () {
  'use strict';
  // LEAST: loại cú ít hơn từng này thì không nói tỉ lệ. LONG: giây trước cú cuối còn vẽ
  var TD = window.TD, U = TD.ui, I = TD.insight, PAGE = 10, LEAST = 10, H = 32, LONG = 18, END = 14;

  U.breaks = function (card, choose) {
    var h = U.h, V = U.V, T = U.T, L = T.breaks, ses = null, all = [], bad = [], mode = 'broken', limit = PAGE, shown = [], span = LONG, at = null, rates = [], api;
    var told = h('p', { class: 'td-say' }), order = h('p', { class: 'td-fine' }), axis = h('div', { class: 'td-break__axis', 'aria-hidden': 'true' }),
      list = h('div', { class: 'td-breaks', role: 'group', 'aria-label': 'Rallies' }),
      more = U.btn('', function () { limit = Infinity; fill(); }, { cls: 'k-btn--ghost' });
    var seg = U.seg(
      'Which rallies', [['broken', 'Ended in a miss'], ['all', 'All']], mode, function (v) { mode = v; limit = PAGE; fill(); if (shown[0]) choose(start()); }
    );
    card.tools.append(seg); card.stage.append(told, order, list, axis, more);
    V.onResize(list, paint);

    /** Pha chọn sẵn: pha đầu danh sách có từ ba cú, vì một cú thì không có gì để xem lại; không có thì pha nhiều cú nhất. */
    function start() {
      var list = shown.map(function (q) { return q.r; });
      return list.filter(function (r) { return r.strokes.length > 2; })[0] || list.reduce(function (a, r) { return r.strokes.length > a.strokes.length ? r : a; });
    }
    function last(r) { return r.strokes[r.strokes.length - 1]; }
    function row(r) {
      var s = last(r), host = h('span', { class: 'td-break__plot' });
      return {
        r: r, host: host,
        el: h(
          'button',
          {
            class: 'td-break', type: 'button', lang: 'en', 'aria-pressed': String(!!at && r.i === at.i),
            'aria-label': U.count(r.strokes.length, 'stroke') + ', last at ' + U.clock(s.t) + ': ' + U.lower(s.kind) + ', ' + U.OUT[s.outcome].toLowerCase(),
            onclick: function () { choose(r, true); }
          },
          [h('span', { class: 'td-break__at' }, U.clock(s.t)), host, h('span', { class: 'td-break__end' }, [
            U.KIND[s.kind].label, s.outcome === 'missing' ? '' : h('small', null, U.OUT[s.outcome].toLowerCase())
          ])]
        )
      };
    }
    function x(w) { return V.linear([-span, 0], [8, w - END]); }
    function mark(svg, out, cx, y) {
      if (out === 'net') V.el('path', { d: 'M' + (cx - 4) + ' ' + (y - 4) + 'l8 8m0 -8l-8 8', stroke: 'var(--c2)', 'stroke-width': 2.2, 'stroke-linecap': 'round' }, svg);
      else if (out === 'out') V.el('circle', { cx: cx, cy: y, r: 3.6, fill: 'none', stroke: 'var(--c2)', 'stroke-width': 2.2 }, svg);
    }
    function paint() {
      var w = 0;
      shown.forEach(function (q) {
        var s = last(q.r), color = V.css(U.KIND[s.kind].color), y = H / 2, svg, f, a;
        w = V.innerW(q.host, 80, 1200); f = x(w); a = Math.max(0, f(q.r.from - s.t));
        q.host.replaceChildren(); svg = V.svg(q.host, { w: w, h: H }); svg.setAttribute('aria-hidden', 'true');
        V.el('line', { x1: a, x2: f(0), y1: y, y2: y, stroke: 'var(--viz-mute)', 'stroke-width': 2 }, svg);
        q.r.strokes.forEach(function (p) {
          if (p !== s && p.t >= s.t - span) V.el('circle', { cx: f(p.t - s.t), cy: y, r: 4.5, fill: V.css(U.KIND[p.kind].color) }, svg);
        });
        if (I.miss(s) === 1) {
          V.el('circle', { cx: f(0), cy: y, r: 10, fill: 'var(--viz-bg)', stroke: color, 'stroke-width': 2.5 }, svg); mark(svg, s.outcome, f(0), y);
        } else V.el('circle', { cx: f(0), cy: y, r: 7, fill: color }, svg);
      });
      axis.replaceChildren();
      if (!w) return;
      var svg = V.svg(axis, { w: w, h: 20 }), f = x(w);
      [0, 5, 10, 15].forEach(function (t) { if (t < span) V.text(svg, f(-t), 14, t ? '−' + t + ' s' : 'last', { class: 'k-t-muted', 'text-anchor': 'middle' }); });
    }
    /** Hai loại cú đánh nhiều nhất của buổi, mỗi loại hỏng mấy cú trên mấy cú; loại hỏng nhiều hơn đứng trước. */
    function rate(session) {
      var known = I.known(session);
      return TD.KINDS.filter(function (k) { return k !== 'unknown'; })
        .map(function (k) { return Object.assign({ kind: k }, I.missRate(known.filter(function (s) { return s.kind === k; }))); })
        .filter(function (r) { return r.n >= LEAST; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 2)
        .sort(function (a, b) { return b.k / b.n - a.k / a.n; });
    }
    /** Thứ tự các nhóm hàng: loại hỏng nhiều hơn trước, các loại ít cú sau cùng. */
    function rank(kind) { var i = rates.findIndex(function (r) { return r.kind === kind; }); return i < 0 ? 9 + TD.KINDS.indexOf(kind) : i; }
    function fill() {
      var use = mode === 'all' ? all : bad;
      if (mode !== 'all') use = use.slice().sort(function (a, b) { var p = last(a).kind, q = last(b).kind; return rank(p) - rank(q) || a.from - b.from; });
      span = Math.min(LONG, Math.max(6, Math.max.apply(null, use.map(function (r) { return r.to - r.from; }).concat(0)) + 1));
      shown = use.slice(0, limit).map(row);
      list.replaceChildren.apply(list, shown.map(function (q) { return q.el; }));
      more.hidden = use.length <= limit; more.textContent = 'Show all ' + use.length;
      seg.set(mode); order.textContent = use.length < 2 ? '' : mode === 'all' ? L.byTime : L.byKind;
      if (list.clientWidth) paint();
    }
    /** Chấm dở: quá một phần năm số pha kết thúc bằng loại cú chấm chưa tới I.SCORED (luật của lời khuyên) thì số pha hỏng đếm ra sẽ thiếu. */
    function half() {
      var n = {}, done = {};
      ses.strokes.filter(I.due).forEach(function (s) { n[s.kind] = (n[s.kind] || 0) + 1; if (s.outcome !== 'missing') done[s.kind] = (done[s.kind] || 0) + 1; });
      return all.filter(function (r) { var k = last(r).kind; return (done[k] || 0) < I.SCORED * n[k]; }).length > (1 - I.SCORED) * all.length;
    }
    function say(got) {
      if (!got.fed && half()) return L.half;
      var out = [U.say(got.fed ? L.fed : bad.length ? L.told : L.clean, { n: bad.length, all: all.length })];
      if (got.fed || !bad.length) return out[0];
      if (got.first) out.push(U.say(L.first, { n: got.first }));
      if (rates.length) out.push(U.say(L.rates, {
        list: rates.map(function (r) { return U.say(L.rate, { kind: T.ask.kinds[r.kind], k: r.k, n: r.n, rate: U.pct(r.k / r.n) }); }).join(', ')
      }));
      return out.join(' ');
    }
    return api = {
      update: function (session, sessions, again) {
        var got = I.breaks(session, sessions), rated = session.strokes.some(function (s) { return I.miss(s) != null; });
        ses = session; all = I.rallies(session); bad = all.filter(function (r) { return I.miss(last(r)) === 1; });
        at = null;
        if (!again || !bad.length) { limit = PAGE; mode = bad.length > 2 ? 'broken' : 'all'; }   // một, hai pha hỏng thì xem cả buổi
        seg.hidden = !bad.length; rates = rate(session);
        card.el.hidden = !rated && !session.track || !session.strokes.length;                 // chưa biết pha nào gãy, cũng không có gì để xem lại
        card.title.textContent = !rated || got.fed ? (got.fed ? 'Runs of feeds' : 'Rallies') : 'Where did my rallies break?';
        told.textContent = rated ? say(got) : U.say(L.unrated, { n: all.length });
        if (card.el.hidden) return;
        fill();
        card.foot.replaceChildren(U.legendKinds(U.kindsIn(session.strokes)));
        card.note(rated && !got.fed ? L.see : L.plain);
        api.first = shown[0] ? start() : null;
      },
      mark: function (r) { at = r; shown.forEach(function (q) { q.el.setAttribute('aria-pressed', String(q.r.i === r.i)); }); },
      first: null
    };
  };
})();
