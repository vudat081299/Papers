/* pages/js/tennis-dashboard-compare.js — hai buổi cạnh nhau: bảng số, tỉ lệ vào sân theo loại cú, chỗ đứng, trung vị đường cong, tốc độ vung. Chỉ đặt cạnh nhau, không kết luận.
   TD.views.compare() → {el, update(st)}. Buổi A: c1, chấm tròn, nét liền. Buổi B: c3, hình thoi, nét đứt. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, SIDE = { a: { color: 'c1', name: 'A' }, b: { color: 'c3', name: 'B' } };

  TD.views.compare = function () {
    var h = U.h, T = U.T, st = null, ids = { a: null, b: null }, kind = null, now = null;
    var pickA = U.select('Session A', function (v) { ids.a = v; show(); }), pickB = U.select('Session B', function (v) { ids.b = v; show(); }), swap = U.btn('Swap', function () { var t = ids.a; ids.a = ids.b; ids.b = t; show(); });
    var warn = h('p', { class: 'td-sub' }), none = h('div', { class: 'k-empty' }, [h('p', { class: 'k-empty__title', lang: 'en' }, 'Two sessions needed'), h('p', null, T.compareOne)]);
    var table = U.card('Numbers', { cls: 'td-5' }), rate = U.card('In rate by stroke', { cls: 'td-7' }), mapA = U.card('Court, session A', { cls: 'td-4' }), mapB = U.card('Court, session B', { cls: 'td-4' }), curve = U.card('Median wrist speed', { cls: 'td-4' }), swing = U.card('Swing speed', { cls: 'td-12' });
    var pickKind = U.select('Stroke type to compare', function (v) { kind = v; curves(); });
    curve.tools.append(pickKind);
    var courtA = U.court(mapA, { mode: 'heat', label: 'Court heat map, session A' }), courtB = U.court(mapB, { mode: 'heat', label: 'Court heat map, session B' }), pair = U.curvePair(curve), strip = U.strip(swing, { label: 'Swing speed of every stroke in both sessions', round: 100, fmt: function (v) { return U.int(v) + ' °/s'; } });
    var grid = h('div', { class: 'td-grid' }, [table.el, rate.el, mapA.el, mapB.el, curve.el, swing.el]), rateBox = h('div', { class: 'td-plot' }), rateRows = [];
    var bar = h('div', { class: 'td-head' }, [h('div', null, [h('h2', { lang: 'en' }, 'Two sessions side by side'), warn]), h('div', { class: 'td-head__pick' }, [h('span', { class: 'td-ab', lang: 'en' }, [tag('a'), 'A']), pickA, h('span', { class: 'td-ab', lang: 'en' }, [tag('b'), 'B']), pickB, swap])]);
    var el = h('div', { class: 'td-view' }, [bar, none, grid]);
    U.V.onResize(rateBox, function () { rates(); });

    function tag(k) { return h('span', { class: 'td-side td-side--' + k, 'aria-hidden': 'true' }); }
    function row(id) { return st.rows.filter(function (r) { return r.session.id === id; })[0]; }
    function of(r, k) { return r.strokes.filter(function (s) { return s.kind === k; }); }
    function speeds(list, key) { return S.spread(list.map(function (s) { return s[key]; })); }
    function dim() { return h('span', { class: 'td-mute', lang: 'vi' }, T.unclear); }

    function numbers(A, B) {
      function share(list) { var q = S.results(list); return st.filter.outcomes.length ? ['—', ''] : [q.clear ? U.pct(q.rate) : dim(), 'n ' + q.known]; }
      function mid(list, key, text) { var q = speeds(list, key); return q.n ? [q.clear ? text(q.mid) : dim(), 'n ' + q.n] : ['—', '']; }
      function dps(v) { return U.int(v) + ' °/s'; }
      var rows = [['Strokes', function (r) { return [U.int(r.strokes.length), '']; }], ['Playing time', function (r) { return [U.hours(r.session.duration), '']; }], ['In rate', function (r) { return share(r.strokes); }], ['Forehand in rate', function (r) { return share(of(r, 'forehand')); }], ['Backhand in rate', function (r) { return share(of(r, 'backhand')); }],
        ['Forehand swing', function (r) { return mid(of(r, 'forehand'), 'swing', dps); }], ['Backhand swing', function (r) { return mid(of(r, 'backhand'), 'swing', dps); }], ['Run speed at the stroke', function (r) { return mid(r.strokes, 'run', function (v) { return v.toFixed(1) + ' m/s'; }); }],
        ['Distance on video', function (r) { if (!r.session.track) return ['—', '']; var q = S.speed(r.session.track, r.session.recorded); return [(q.metres / 1000).toFixed(1) + ' km', q.seen == null ? '' : 'seen ' + U.pct(q.seen)]; }]];
      table.stage.replaceChildren(h('table', { class: 'k-table k-table--compact td-pair', lang: 'en', 'data-k-sort': null }, [h('thead', null, h('tr', null, [h('th', { scope: 'col' }, 'Number'), h('th', { scope: 'col', class: 'num' }, [tag('a'), 'A · ' + U.day(A.session.start)]), h('th', { scope: 'col', class: 'num' }, [tag('b'), 'B · ' + U.day(B.session.start)])])),
        h('tbody', null, rows.map(function (r) { return h('tr', null, [h('th', { scope: 'row' }, r[0])].concat([A, B].map(function (x) { var v = r[1](x); return h('td', { class: 'num' }, [v[0], v[1] ? h('small', null, v[1]) : null]); }))); }))]));
      U.Kit.tableSheet.enhance(U.Kit.$('table', table.stage));
      table.note(T.compareNote);
    }
    function rates() {
      if (!rateRows.length || !rateBox.clientWidth) return;
      var V = U.V, w = V.innerW(rate.stage, 240, 1600), thin = w < 420, LANE = thin ? 74 : 58, H = rateRows.length * LANE + 34, svg, f, x, y;
      rateBox.replaceChildren();
      svg = V.svg(rateBox, { w: w, h: H, label: 'In rate by stroke for both sessions' }); f = V.frame(svg, { m: { t: 4, r: 14, b: 28, l: thin ? 10 : 128 } });
      x = V.linear([0, 1], [f.x0, f.x1]); y = V.band(rateRows.map(function (r) { return U.KIND[r.kind].label; }), [f.y1, f.y0]);
      V.axes(svg, { x: x, y: thin ? null : y, frame: f, xTicks: [0, .25, .5, .75, 1], fmtX: U.pct });
      rateRows.forEach(function (r, i) {
        if (thin) V.text(svg, f.x0, y.center(i) - 24, U.KIND[r.kind].label, { class: 'k-t-muted' });   // khung hẹp: tên loại cú nằm trên cặp vạch, nhường chỗ cho số cú
        ['a', 'b'].forEach(function (k, j) {
        var q = r[k], cy = y.center(i) + (thin ? 8 : 0) + (j ? 12 : -12), c = q.clear ? SIDE[k].color : 'ink-3';
        if (!q.known) { V.text(svg, f.x0 + 8, cy + 4, SIDE[k].name + ': no results', { class: 'k-t-muted' }); return; }
        var g = V.el('g', null, svg); V.el('title', { text: SIDE[k].name + ': ' + q.in + ' in of ' + q.known + (q.clear ? ', ' + U.pct(q.rate) : ', not clear yet') }, g);
        V.el('line', { x1: x(q.ci[0]), x2: x(q.ci[1]), y1: cy, y2: cy, stroke: V.css(c), 'stroke-width': 4, 'stroke-opacity': .4, 'stroke-linecap': 'round' }, g);
        V.el(j ? 'rect' : 'circle', j ? { x: x(q.rate) - 5, y: cy - 5, width: 10, height: 10, transform: 'rotate(45 ' + x(q.rate) + ' ' + cy + ')', fill: q.clear ? V.css(c) : 'var(--viz-bg)', stroke: V.css(c), 'stroke-width': 1.8 } : { cx: x(q.rate), cy: cy, r: 5.5, fill: q.clear ? V.css(c) : 'var(--viz-bg)', stroke: V.css(c), 'stroke-width': 1.8 }, g);
        var right = x(q.ci[1]) + 8, room = w - right > 82;
        V.text(g, room ? right : x(q.ci[0]) - 8, cy + 4, SIDE[k].name + (q.clear ? ' ' + U.pct(q.rate) : '') + ' · n ' + q.known, { class: 'k-t-muted', 'text-anchor': room ? 'start' : 'end' });
      }); });
    }
    function bare() { return now[0].strokes.length + now[1].strokes.length ? '' : TD.app.empty([now[0].session, now[1].session]); }
    function curves() {
      var A = now[0], B = now[1], n = {}, ks;
      [A, B].forEach(function (r) { if (r.session.curves) r.strokes.forEach(function (s) { n[s.kind] = (n[s.kind] || 0) + 1; }); });
      ks = TD.KINDS.filter(function (k) { return n[k]; });
      if (!n[kind]) kind = ks.slice().sort(function (a, b) { return n[b] - n[a]; })[0] || null;
      pickKind.fill(ks.map(function (k) { return [k, U.KIND[k].label]; }), kind); pickKind.disabled = ks.length < 2;
      function side(k, r) { var i = r.session.curves; return { color: SIDE[k].color, dash: k === 'b', s: r.session, strokes: i ? of(r, kind).filter(function (s) { return i.v[s.i * i.n + (i.n >> 1)] >= 0; }) : [] }; }
      var two = [side('a', A), side('b', B)];
      curve.note(pair.update(two, ks.length ? T.compareCurveFew : bare() || T.noSwingAny) ? T.compareCurve : '');
      curve.foot.replaceChildren(h('ul', { class: 'k-legend', lang: 'en' }, two.map(function (r, i) { return h('li', null, [tag(i ? 'b' : 'a'), (i ? 'B' : 'A') + ' · n ' + r.strokes.length]); })));
    }
    function show() {
      var rows = st.rows, A, B;
      none.hidden = rows.length > 1; grid.hidden = bar.hidden = rows.length < 2;
      if (rows.length < 2) return;
      if (!row(ids.b)) ids.b = rows[rows.length - 1].session.id;
      if (!row(ids.a)) {                                                                       // mặc định: buổi mới nhất và buổi gần nhất cùng bài trước nó
        var last = row(ids.b), same = rows.filter(function (r) { return r !== last && r.session.drill === last.session.drill; });
        ids.a = (same[same.length - 1] || rows.filter(function (r) { return r !== last; }).pop()).session.id;
      }
      A = row(ids.a); B = row(ids.b); now = [A, B];
      var items = rows.slice().reverse().map(function (r) { return [r.session.id, U.full(r.session.start), r.session.drill || null]; });
      pickA.fill(items, ids.a); pickB.fill(items, ids.b);
      var da = A.session.drill, db = B.session.drill;
      warn.textContent = da !== db ? U.say(T.compareDrill, { a: da || T.compareNoName, b: db || T.compareNoName }) : da || '';
      numbers(A, B);
      rateRows = TD.KINDS.map(function (k) { return { kind: k, a: S.results(of(A, k)), b: S.results(of(B, k)) }; }).filter(function (r) { return r.a.known || r.b.known; });
      if (st.filter.outcomes.length || !rateRows.length) { rate.empty(st.filter.outcomes.length ? T.rateFiltered : bare() || T.notRecorded); rate.note(''); rateRows = []; } else { rate.stage.replaceChildren(rateBox); rates(); rate.note(T.compareRate); }
      var most = Math.max(S.heat(A.strokes).max, S.heat(B.strokes).max);                       // một thang màu cho cả hai sân, để đậm nhạt so được với nhau
      courtA.update({ strokes: A.strokes, session: A.session, window: null, max: most }); courtB.update({ strokes: B.strokes, session: B.session, window: null, max: most });
      curves();
      var both = [];
      TD.KINDS.forEach(function (k) { [['a', A], ['b', B]].forEach(function (p) { var l = of(p[1], k).filter(function (s) { return s.swing != null; }); if (l.length) both.push({ label: SIDE[p[0]].name + ' · ' + U.KIND[k].label, color: SIDE[p[0]].color, list: l.map(function (s) { return { s: s, v: s.swing }; }) }); }); });
      if (!both.length) { swing.empty(bare() || T.noSwingAny); swing.note(''); } else { strip.update(both); swing.note(T.swingNote); swing.foot.replaceChildren(U.legendMarks(U.outsIn(A.strokes.concat(B.strokes)))); }
    }
    return { el: el, update: function (state) { st = state; show(); }, draw: function () { strip.draw(); courtA.draw(); courtB.draw(); } };
  };
})();
