/* pages/js/tennis-dashboard-progress.js — một buổi so với các buổi trước cùng bài tập, rồi một con số theo thời gian. Phép tính: TD.insight.history, MEASURES.
   TD.views.progress() → {el, update(st)}; dùng st.all (mọi buổi, không lọc). Bấm một dòng để đổi con số ở hình dưới, bấm một chấm để mở buổi ấy. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, I = TD.insight, ROLL = 5;
  function unit(name, d) { return function (v) { return (d ? v.toFixed(d) : U.int(v)) + ' ' + name; }; }
  var SHOW = {
    in: { name: 'In rate', fmt: U.pct, share: true }, back: { name: 'Back in time', fmt: U.pct, share: true }, even: { name: 'Evenness', fmt: function (v) { return '±' + (v * 100).toFixed(1) + '%'; } },
    swing: { name: 'Swing speed', fmt: unit('°/s') }, run: { name: 'Metres per minute', fmt: unit('m/min') }, heart: { name: 'Heart rate', fmt: unit('bpm') }
  };

  TD.views.progress = function () {
    var h = U.h, T = U.T, V = U.V, P = T.progress, all = [], ses = null, rows = [], key = '';
    var title = h('h2', { lang: 'en' }), sub = h('p', { class: 'td-sub' }), choose = U.select('Session', set), older = U.hop('Previous session', -1, function () { hop(-1); }), newer = U.hop('Next session', 1, function () { hop(1); });
    var past = U.card('This session against the others', { cls: 'td-12' }), over = U.card('Over time', { cls: 'td-12' }), list = h('div', { class: 'td-past', role: 'group', 'aria-label': 'Numbers of this session' }), line = trend(over);
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, [h('div', null, [title, sub]), h('div', { class: 'td-head__pick' }, [older, choose, newer])]), h('div', { class: 'td-grid' }, [past.el, over.el])]);
    V.onResize(list, bands);

    function set(id) { ses = all.filter(function (s) { return s.id === id; })[0] || all[all.length - 1]; show(); }
    function hop(d) { var s = all[all.indexOf(ses) + d]; if (s) set(s.id); }
    function name(r) { return SHOW[r.id].name + (r.kind ? ' · ' + U.KIND[r.kind].label : ''); }
    function says(r) { return r.verdict === 'not_enough' ? U.say(P.verdict.not_enough, { n: r.past.length }) : P.verdict[r.verdict]; }
    function above(r) { return r.past.length && !/best|worst|most|least/.test(r.verdict) ? U.say(P.above, { above: r.above, n: r.past.length }) : ''; }

    function row(r) {
      var f = SHOW[r.id], good = r.verdict === 'better', loud = good || r.verdict === 'worse', odd = r.verdict === 'high' || r.verdict === 'low';
      return h('button', { class: 'td-past__row', type: 'button', 'data-key': r.key, 'aria-pressed': 'false', 'aria-label': name(r) + ': ' + f.fmt(r.now.value) + '. ' + says(r) + (above(r) ? ', ' + above(r) : ''),
        onclick: function (e) {
          var dot = e.target.closest && e.target.closest('[data-i]');
          if (dot && e.pointerType === 'mouse') { TD.app.open(r.past[dot.getAttribute('data-i')].session.id); return; }   // ngón tay không trúng nổi một chấm: chỉ chọn dòng
          choice(r.key);
        } }, [
        h('span', { class: 'td-past__name', lang: 'en' }, [h('b', null, f.name), r.kind ? h('small', null, [U.dot(U.KIND[r.kind].color), U.KIND[r.kind].label]) : null]), h('span', { class: 'td-past__band' }),
        h('span', { class: 'td-past__now', lang: 'en' }, f.fmt(r.now.value)),
        h('span', { class: 'td-past__say' }, [loud || odd ? h('span', { class: 'k-chip k-chip--' + (good ? 'ok' : loud ? 'warn' : 'outline') }, says(r)) : h('span', null, says(r)), h('small', null, above(r))])]);
    }
    function bands() { rows.forEach(function (r) { band(r, U.Kit.$('[data-key="' + r.key + '"] .td-past__band', list)); }); }
    /** Mỗi dòng một thang; bên phải luôn là phía tốt, nếu có. */
    function band(r, host) {
      var w = V.innerW(host, 150, 1400), H = 46, y = 28, v = r.past.map(function (p) { return p.value; }).concat(r.now.value), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), flip = r.better === 'down', f = SHOW[r.id], x, svg;
      host.replaceChildren(); svg = V.svg(host, { w: w, h: H, label: name(r) }); svg.setAttribute('aria-hidden', 'true');
      if (!r.past.length) return;
      if (hi === lo) { hi += .5; lo -= .5; }
      x = V.linear(flip ? [hi, lo] : [lo, hi], [62, w - 62]);
      V.el('line', { x1: x.range[0], x2: x.range[1], y1: y, y2: y, stroke: 'var(--c-grid)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg);
      if (r.past.length > 3) {
        V.el('rect', { x: Math.min(x(r.q1), x(r.q3)), y: y - 9, width: Math.max(2, Math.abs(x(r.q3) - x(r.q1))), height: 18, rx: 4, fill: 'var(--viz-2)', 'fill-opacity': .55 }, svg);
        V.el('line', { x1: x(r.mid), x2: x(r.mid), y1: y - 11, y2: y + 11, stroke: 'var(--viz-4)', 'stroke-width': 2.5, 'stroke-linecap': 'round' }, svg);
      }
      r.past.forEach(function (p, i) {
        var g = V.el('g', { 'data-i': i, class: 'td-past__dot' }, svg);
        V.el('title', { text: U.date(p.session.start) + ': ' + f.fmt(p.value) }, g);
        V.el('circle', { cx: x(p.value), cy: y, r: 9, fill: 'transparent' }, g); V.el('circle', { cx: x(p.value), cy: y, r: 3.6, fill: 'var(--ink-3)', 'fill-opacity': .5 }, g);
      });
      V.el('circle', { cx: x(r.now.value), cy: y, r: 10, fill: 'var(--viz-bg)', stroke: 'var(--ink)', 'stroke-width': 2, 'pointer-events': 'none' }, svg); V.el('circle', { cx: x(r.now.value), cy: y, r: 5, fill: 'var(--ink)', 'pointer-events': 'none' }, svg);
      [[lo, flip], [hi, !flip]].forEach(function (e) { V.text(svg, e[1] ? w - 48 : 48, y + 4, f.fmt(e[0]).replace(/ .*/, ''), { class: 'k-t-muted', 'text-anchor': e[1] ? 'start' : 'end' }); });
      if (r.better) V.text(svg, x.range[1], 11, 'better →', { class: 'k-t-muted', 'text-anchor': 'end' });
    }

    /* ---------- một con số theo thời gian ---------- */
    function trend(card) {
      var last = null;
      return U.series(card, {
        label: 'One number over time', height: 280, date: U.dates, pick: function (r) { TD.app.open(r.session.id); },
        axis: function (list) {
          var f = SHOW[list[0].id], v = [], lo, hi, pad;
          list.forEach(function (r) { v = v.concat(r.ci || [r.value]); });
          lo = Math.min.apply(null, v); hi = Math.max.apply(null, v); pad = (hi - lo) * .08 || Math.abs(hi) * .1 || 1; last = null;
          return { min: Math.max(0, lo - pad), max: f.share ? Math.min(1, hi + pad) : hi + pad, fmt: function (t) { return f.fmt(t).replace(/ .*/, ''); }, left: 52 };
        },
        draw: function (svg, r, i, cx, bw, y) {
          var now = r.session === ses, thin = r.n < I.MIN;
          if (r.roll != null) { if (last) V.el('line', { x1: last[0], y1: last[1], x2: cx, y2: y(r.roll), stroke: 'var(--viz-3)', 'stroke-width': 2, 'stroke-linecap': 'round' }, svg); last = [cx, y(r.roll)]; }
          if (r.ci) V.el('line', { x1: cx, x2: cx, y1: y(r.ci[0]), y2: y(r.ci[1]), stroke: 'var(--ink-3)', 'stroke-width': 2, 'stroke-opacity': .4, 'stroke-linecap': 'round' }, svg);
          if (now) V.el('circle', { cx: cx, cy: y(r.value), r: 10, fill: 'var(--viz-bg)', stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
          V.el('circle', { cx: cx, cy: y(r.value), r: now ? 5 : 4.5, fill: thin ? 'var(--viz-bg)' : now ? 'var(--ink)' : 'var(--c1)', stroke: thin ? 'var(--ink-3)' : now ? 'var(--ink)' : 'var(--c1)', 'stroke-width': 1.6 }, svg);
        },
        tip: function (r) { return U.full(r.session.start) + '\n' + SHOW[r.id].name + ' ' + SHOW[r.id].fmt(r.value) + (r.ci ? ' (95% CI ' + U.pct(r.ci[0]) + '–' + U.pct(r.ci[1]) + ')' : '') + (r.roll == null ? '' : '\nMedian of ' + ROLL + ' sessions ' + SHOW[r.id].fmt(r.roll)); }
      });
    }
    function choice(k) {
      var r = rows.filter(function (q) { return q.key === k; })[0] || rows[0], m, home, list2, seen = [];
      key = r ? r.key : key;
      U.Kit.$$('.td-past__row', list).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.key === key)); });
      over.title.textContent = r ? 'Over time: ' + name(r) : 'Over time';
      if (!r || !ses.drill) { over.empty(ses.drill ? P.two : P.noDrill); over.note(''); return; }
      m = I.MEASURES.filter(function (q) { return q.id === r.id; })[0];
      list2 = all.filter(function (s) { return s.drill === ses.drill; }); home = I.home(list2.filter(function (s) { return all.indexOf(s) <= all.indexOf(ses); }));   // cùng chỗ đứng chờ với bảng ở trên
      list2 = list2.map(function (s) { var v = m.of(s, r.kind, home); return v && { id: r.id, session: s, value: v.value, n: v.n, ci: SHOW[r.id].share ? S.wilson(Math.round(v.value * v.n), v.n) : null, roll: null }; }).filter(Boolean);
      list2.forEach(function (q) { if (q.n < I.MIN) return; seen.push(q.value); if (seen.length >= ROLL) q.roll = S.spread(seen.slice(-ROLL)).mid; });
      if (list2.length < 2) { over.empty(P.two); over.note(''); return; }
      line.update(list2); over.note(U.say(P.trend, { drill: ses.drill }) + (SHOW[r.id].share ? ' ' + P.trendRate : ''));
    }
    function show() {
      var i = all.indexOf(ses), before = all.slice(0, i).filter(function (s) { return s.drill === ses.drill; }).length;
      choose.fill(all.slice().reverse().map(function (s) { return [s.id, U.full(s.start), s.drill || null]; }), ses.id);
      older.disabled = i <= 0; newer.disabled = i >= all.length - 1;
      title.replaceChildren.apply(title, U.named(ses));
      sub.textContent = !ses.drill ? P.noDrill : before ? U.say(P.against, { n: before, drill: ses.drill }) : U.say(P.first, { drill: ses.drill });
      rows = I.history(ses, all); rows.forEach(function (r) { r.key = r.id + '-' + (r.kind || 'all'); });
      if (!rows.length) { past.empty(P.nothing); past.note(''); }
      else {
        list.replaceChildren.apply(list, rows.map(row));
        if (list.parentNode !== past.stage) past.stage.replaceChildren(list);
        past.note(P.howto); if (list.clientWidth) bands();
      }
      choice(key);
    }
    return { el: el, update: function (st) { var id = ses && ses.id; all = st.all.filter(function (s) { return s.strokes.length; }); if (!all.length) all = st.all; set(id); } };
  };
})();
