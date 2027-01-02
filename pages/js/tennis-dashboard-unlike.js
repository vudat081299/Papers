/* pages/js/tennis-dashboard-unlike.js — thẻ “What was different this time?”: các con số của buổi đặt giữa những buổi cùng bài trước đó, dòng khác thường đứng đầu; bấm một dòng để xem con số ấy qua các buổi. Phép tính: TD.insight.unlike.
   TD.ui.unlike(card) → {update(buổi, mọi buổi)}. TD.ui.unlikeName(dòng) → “Forehand in rate”. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, I = TD.insight, LEAST = 3;
  function unit(name, d) { return function (v) { return (d ? v.toFixed(d) : U.int(v)) + ' ' + name; }; }
  var SHOW = {
    in: { name: 'In rate', fmt: U.pct, share: true }, path: {
      name: 'Wrist path shift', fmt: function (v) { return Math.round(v * 100) + ' cm'; }
    }, main: { name: 'Usual swing used', fmt: U.pct, share: true }, even: { name: 'Swing spread', fmt: function (v) { return '±' + Math.round(v * 100) + '%'; } },
    peak: { name: 'Peak swing speed', fmt: unit('°/s') }, swing: { name: 'Speed into the ball', fmt: unit('°/s') }, depth: {
      name: 'Behind the baseline', fmt: unit('m', 1)
    }, back: { name: 'Back in time', fmt: U.pct, share: true }, run: { name: 'Metres per minute', fmt: unit('m/min') }, heart: { name: 'Heart rate', fmt: unit('bpm') }
  };
  U.unlikeName = function (r) { var n = SHOW[r.id].name; return r.kind ? U.KIND[r.kind].label + ' ' + n.charAt(0).toLowerCase() + n.slice(1) : n; };

  U.unlike = function (card) {
    var h = U.h, V = U.V, T = U.T, L = T.unlike, ses = null, rows = [], at = null, whole = false, odd = 0, same = 0;
    var told = h('p', { class: 'td-say' }), list = h('div', { class: 'td-past', role: 'group', 'aria-label': 'Numbers of this session' }),
      more = U.btn('', function () { whole = !whole; fill(); }, { cls: 'k-btn--ghost' }), over = h('div', { class: 'td-unlike__over' }), line = trend();
    card.stage.append(h('div', { class: 'td-unlike' }, [h('div', { class: 'td-unlike__list' }, [told, list, more]), over]));
    V.onResize(list, paint);

    function shown() { return whole || !at ? rows : rows.slice(0, Math.max(LEAST, odd)); }
    function says(r) { return r.verdict === 'not_enough' ? U.say(L.verdict.not_enough, { n: r.past.length }) : L.verdict[r.verdict]; }
    function row(r, i) {
      var loud = i < odd;
      r.host = h('span', { class: 'td-past__band' });
      return h('button', { class: 'td-past__row', type: 'button', disabled: !at, 'aria-pressed': String(r === at), onclick: function () { at = r; mark(); if (matchMedia('(max-width: 1000px)').matches) U.reveal(over, 'nearest'); } }, [
        h('span', { class: 'td-past__name', lang: 'en' }, [
          h('b', null, SHOW[r.id].name), r.kind ? h('small', null, [U.dot(U.KIND[r.kind].color), U.KIND[r.kind].label]) : null
        ]), r.host,
        h('span', { class: 'td-past__now', lang: 'en' }, SHOW[r.id].fmt(r.now.value)), !at ? null : h('span', { class: 'td-past__say' + (loud ? ' is-odd' : '') }, says(r))]);
    }
    function paint() {
      shown().forEach(function (r) {
        var past = r.past.map(function (p) { return p.value; }), all = past.concat(r.now.value), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
        if (lo === hi) { lo -= .5; hi += .5; }
        if (past.length) U.dots(r.host, {
          past: past, now: r.now.value, dom: [lo, hi], label: SHOW[r.id].name,
          tips: r.past.map(function (p) { return U.date(p.session.start) + ': ' + SHOW[r.id].fmt(p.value); })
        });
      });
    }
    function fill() {
      list.replaceChildren.apply(list, shown().map(row));
      list.classList.toggle('is-alone', !at);                                                      // chưa có buổi nào để so: chỉ là vài con số xếp ngang
      more.hidden = !at || rows.length <= Math.max(LEAST, odd); more.textContent = whole ? 'Show less' : 'All ' + rows.length + ' numbers';
      if (list.clientWidth) paint();
      mark();
    }
    function mark() {
      var pts;
      Array.prototype.forEach.call(list.children, function (b, i) { b.setAttribute('aria-pressed', String(shown()[i] === at)); });
      over.hidden = !at || !at.past.length;
      if (over.hidden) return;
      line.title.textContent = U.unlikeName(at) + ' over time'; line.mean.textContent = L.mean[at.id] || '';
      pts = at.past.concat({ session: ses, value: at.now.value, n: at.now.n, now: true });
      line.update(pts.map(function (p) {
        return { session: p.session, value: p.value, n: p.n, now: p.now, ci: SHOW[at.id].share ? TD.stats.wilson(Math.round(p.value * p.n), p.n) : null };
      }));
    }

    /** Con số của dòng đang chọn, buổi này và các buổi cùng bài trước nó. */
    function trend() {
      var title = h('p', { class: 'td-unlike__title', lang: 'en' }), mean = h('p', { class: 'td-fine' }), stage = h('div'), s;
      over.append(title, mean, stage);
      s = U.series({ stage: stage }, {
        label: 'One number over time', height: 210, date: U.dates, pick: function (r) { if (!r.now) TD.app.open(r.session.id); },
        axis: function (list) {
          var f = SHOW[at.id], v = [], lo, hi, pad;
          list.forEach(function (r) { v = v.concat(r.ci || [r.value]); });
          lo = Math.min.apply(null, v); hi = Math.max.apply(null, v); pad = (hi - lo) * .08 || Math.abs(hi) * .1 || 1;
          return {
            min: Math.max(0, lo - pad), max: f.share ? Math.min(1, hi + pad) : hi + pad,
            fmt: at.id === 'even' ? function (t) { return '±' + (t * 100).toFixed(1); } : function (t) { return f.fmt(t).replace(/ .*/, ''); }, left: 48
          };
        },
        draw: function (svg, r, i, cx, bw, y) {
          var c = r.now ? 'var(--ink)' : 'var(--ink-3)';
          if (r.ci) V.el('line', { x1: cx, x2: cx, y1: y(r.ci[0]), y2: y(r.ci[1]), stroke: c, 'stroke-width': 2, 'stroke-opacity': .3, 'stroke-linecap': 'round' }, svg);
          V.el('circle', { cx: cx, cy: y(r.value), r: r.now ? 6.5 : 4, fill: c, 'fill-opacity': r.now ? 1 : .6 }, svg);
        },
        tip: function (r) { return U.full(r.session.start) + '\n' + SHOW[at.id].fmt(r.value); }
      });
      return { title: title, mean: mean, update: s.update };
    }
    return { update: function (session, sessions) {
      var got = I.unlike(session, sessions), kept = ses && ses.id === session.id ? at : null;
      ses = session; same = got.same; odd = got.odd.length; whole = whole && !!kept;
      rows = got.odd.concat(got.rows.filter(function (r) { return got.odd.indexOf(r) < 0; }));
      at = rows.filter(function (r) { return r.past.length && kept && r.id === kept.id && r.kind === kept.kind; })[0] || rows.filter(function (r) { return r.past.length; })[0] || null;
      told.textContent = !session.drill ? L.noDrill : !same ? U.say(L.first, { drill: session.drill }) : !rows.length ? L.nothing : U.say(
        odd ? L.odd : rows.every(function (r) { return r.verdict === 'not_enough' || r.verdict === 'thin'; }) ? L.few : L.usual,
        { n: same, odd: odd, drill: session.drill }
      );
      fill(); card.note(rows.length && same ? L.see : '');
      card.el.classList.toggle('is-bare', !rows.length);
    } };
  };
})();
