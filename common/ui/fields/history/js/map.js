/* fields/history/js/map.js — bản đồ lịch sử dạng sơ đồ: vùng, địa điểm, tuyến đi trên nền đường bờ biển; thanh trượt theo mốc hoặc theo năm. figure.k-viz.k-hist-map.
   JSON: { "view": [kinh tây, vĩ nam, kinh đông, vĩ bắc],
           "stops"?: [{ "date", "title", "text"?, "place"?: tên địa điểm đang nói tới }]   hoặc   "years"?: [từ, đến], "year"?: năm mở đầu,
           "places": [{ "name", "at": [kinh, vĩ], "date"?, "kind"?: "city" | "capital" | "battle", "text"?, "side"?: "n" | "e" | "s" | "w"… }],
           "routes": [{ "name", "color"?, "via": ["Tên địa điểm" | [kinh, vĩ] | { "at", "date" }] }],
           "regions": [{ "name", "color"?, "from"?, "to"?, "area": [[kinh, vĩ], …] | "areas": [[…], […]], "label"?: [kinh, vĩ] }], "hint"? }
   Đường bờ: js/land.js, chỉ có bờ biển hiện nay, không biên giới. Chiếu trụ cách đều, vĩ tuyến chuẩn giữa khung. Vùng tự cắt theo bờ biển. */
Kit.define('hist-map', function (Kit) {
  'use strict';
  var V = Kit.viz, Y = Kit.histYears, KIND = { city: 'dot', capital: 'star', battle: 'diamond' };

  return Kit.dataFigure.module('k-hist-map', function (f) {
    var d = f.data, B = d.view, places = d.places || [], routes = d.routes || [], regions = d.regions || [], byName = {};
    function when(v, what) { return v == null ? null : f.need(Y.parse(v), what + ': ngày "' + v + '" không đọc được (không có năm 0).'); }
    function ll(p) { return Array.isArray(p) && p.length === 2 && p.every(function (v) { return typeof v === 'number' && isFinite(v); }) && Math.abs(p[1]) <= 90; }
    f.need(Array.isArray(B) && B.length === 4 && B[2] > B[0] && B[3] > B[1], '"view" cần [kinh tây, vĩ nam, kinh đông, vĩ bắc], ví dụ [-10, 30, 30, 50].');
    /* Hai điểm liền nhau cách quá 180 độ kinh là đi qua kinh tuyến 180: vẽ thẳng thì vòng ngược cả trái đất. */
    function hop(P, what) { P.forEach(function (p, i) { f.need(!i || Math.abs(p[0] - P[i - 1][0]) <= 180, what + ' nhảy từ kinh độ ' + (i && P[i - 1][0]) + ' sang ' + p[0] + ', qua kinh tuyến 180. Cộng 360 vào các kinh độ tây (−99.9 thành 260.1) và nới "view" tới đó, ví dụ [100, -20, 270, 50].'); }); }
    places = places.map(function (p) { f.need(ll(p.at), 'Địa điểm "' + p.name + '" cần "at": [kinh, vĩ], kinh độ trước (Hà Nội: [105.85, 21.03]).'); f.need(p.at[0] >= B[0] - 1e-6 && p.at[0] <= B[2] + 1e-6 && p.at[1] >= B[1] - 1e-6 && p.at[1] <= B[3] + 1e-6, 'Địa điểm "' + p.name + '" nằm ngoài "view": nới "view", hoặc xem lại kinh độ và vĩ độ.'); return (byName[p.name] = { p: p, at: p.at, d: when(p.date, p.name) }); });
    routes = routes.map(function (r) {
      f.need(Array.isArray(r.via) && r.via.length > 1, 'Tuyến "' + r.name + '" cần "via" có ít nhất hai điểm.');
      var via = r.via.map(function (v) {
        if (typeof v === 'string') { f.need(byName[v], 'Tuyến "' + r.name + '": không có địa điểm tên "' + v + '".'); return { at: byName[v].at, d: byName[v].d }; }
        f.need(ll(Array.isArray(v) ? v : v && v.at), 'Tuyến "' + r.name + '": mỗi điểm của "via" là tên địa điểm, [kinh, vĩ] hoặc { "at": [kinh, vĩ], "date" }.');
        return Array.isArray(v) ? { at: v, d: null } : { at: v.at, d: when(v.date, r.name) };
      });
      hop(via.map(function (v) { return v.at; }), 'Tuyến "' + r.name + '"');
      return { r: r, via: via };
    });
    regions = regions.map(function (r) { f.need((r.areas || [r.area]).every(function (a) { return Array.isArray(a) && a.length > 2 && a.every(ll); }), 'Vùng "' + r.name + '" cần "area": ít nhất ba điểm [kinh, vĩ].'); (r.areas || [r.area]).forEach(function (a) { hop(a.concat([a[0]]), 'Vùng "' + r.name + '"'); }); return { r: r, a: when(r.from, r.name), b: when(r.to, r.name), areas: r.areas || [r.area] }; });
    var stops = (d.stops || []).map(function (s) { return { s: s, d: f.need(when(s.date, s.title), 'Mỗi mục "stops" cần "date".') }; });
    stops.forEach(function (s, i) { f.need(!i || s.d.t >= stops[i - 1].d.t, '"stops" phải xếp theo thứ tự thời gian: ' + s.s.title + '.'); f.need(!s.s.place || byName[s.s.place], '"stops": không có địa điểm tên "' + s.s.place + '".'); });
    var years = !stops.length && d.years ? d.years.map(function (v) { return Y.toAstro(when(v, 'years').y); }) : null;
    var ce = Y.crosses(stops.map(function (s) { return s.d; }).concat(d.years || []));
    var step = 0, now = stops.length ? stops[0].d.t : years ? (d.year != null ? Y.toAstro(when(d.year, 'year').y) : years[1]) + .999 : Infinity, sel = null, run = 0;

    /* Vùng chữ: các mốc, rồi các địa điểm có lời riêng. */
    var said = places.filter(function (q) { return q.p.text; });
    var info = f.info(stops.map(function (s) { return { title: s.s.title, tag: Y.fmt(s.d, ce), text: s.s.text }; }).concat(said.map(function (q) { return { title: q.p.name, tag: q.d ? Y.fmt(q.d, ce) : null, text: q.p.text }; })), d.hint || Kit.t('Choose a place to read about it.'));
    var ui = [info], slider, bind, back, next;
    if (stops.length) {
      slider = V.ui.range({ label: 'Date', min: 0, max: stops.length - 1, step: 1, value: 0 });
      back = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-label': 'Previous date', onclick: function () { bind.set(Math.max(0, step - 1)); } }, 'Back');
      next = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-label': 'Next date', onclick: function () { bind.set(Math.min(stops.length - 1, step + 1)); } }, 'Next');
      ui.unshift(V.ui.controls([Kit.h('div', { class: 'k-hist-map__ctl' }, [back, slider, next])]));
    } else if (years) {
      slider = V.ui.range({ label: 'Year', min: years[0], max: years[1], step: 1, value: Math.floor(now) });
      ui.unshift(V.ui.controls([slider]));
    }
    var legend = V.legend(null, regions.filter(function (r, i) { return regions.findIndex(function (q) { return q.r.name === r.r.name; }) === i; }).map(function (r) { return { label: r.r.name, color: V.tint(r.r.color || 'c1', 45) }; })
      .concat(routes.map(function (r) { return { label: r.r.name, kind: 'line', color: r.r.color || 'c2' }; }), ['capital', 'battle'].filter(function (k) { return places.some(function (q) { return q.p.kind === k; }); }).map(function (k) { return { label: k === 'capital' ? 'Capital' : 'Battle', kind: KIND[k], color: 'viz-ink' }; })));
    f.stage.appendChild(legend.el);
    f.stage.appendChild(Kit.h('p', { class: 'k-hist-map__note' }, 'Schematic map. Present-day coastline, no borders drawn.'));
    V.ui(f.fig, { ui: ui });

    var svg, W, H, S, live, marks;
    function X(l) { return (l - B[0]) * S.x; }
    function Yy(l) { return (S.n - l) * S.y; }
    function dPath(pts, k) { return 'M' + pts.map(function (p) { return X(p[0] + (k || 0)).toFixed(1) + ',' + Yy(p[1]).toFixed(1); }).join('L') + 'Z'; }
    /* Catmull–Rom qua mọi điểm, lấy mẫu thành đường gấp khúc có độ dài cộng dồn; ngày của mỗi mẫu nội suy theo độ dài. */
    function trace(via) {
      var P = via.map(function (v) { return [X(v.at[0]), Yy(v.at[1])]; }), out = [], N = 14, L = 0, knot = [];
      for (var i = 0; i < P.length - 1; i++) {
        var a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c;
        for (var k = i ? 1 : 0; k <= N; k++) {
          var t = k / N, t2 = t * t, t3 = t2 * t, q = [0, 1].map(function (j) { return .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3); }), z = out[out.length - 1];
          if (z) L += Math.hypot(q[0] - z[0], q[1] - z[1]);
          out.push([q[0], q[1], L]);
          if (!k) knot[0] = 0;
        }
        knot[i + 1] = L;
      }
      var K = via.map(function (v, i) { return v.d ? [knot[i], v.d.t] : null; }).filter(Boolean);
      return { pts: out, len: L, at: function (t) {      // đã đi được bao xa ở thời điểm t
        if (!K.length || t >= K[K.length - 1][1]) return K.length && K[K.length - 1][0] < L - .5 ? K[K.length - 1][0] : L;
        if (t < K[0][1]) return -1;
        for (var i = 1; i < K.length; i++) if (t < K[i][1]) return K[i - 1][0] + (K[i][0] - K[i - 1][0]) * (t - K[i - 1][1]) / (K[i][1] - K[i - 1][1]);
        return L;
      } };
    }
    function cut(tr, s) {
      var p = [], pts = tr.pts;
      for (var i = 0; i < pts.length && pts[i][2] <= s; i++) p.push(pts[i]);
      if (i < pts.length && i) { var a = pts[i - 1], b = pts[i], k = (s - a[2]) / ((b[2] - a[2]) || 1); p.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); }
      return p;
    }
    function line(p) { return p.length ? 'M' + p.map(function (q) { return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join('L') : ''; }

    f.draw(function (w) {
      var act = document.activeElement, fi = act && svg && svg.contains(act) ? act.__i : null;
      if (svg) svg.remove();
      W = w;
      var mid = (B[1] + B[3]) / 2, cos = Math.cos(mid * Math.PI / 180), k = w / ((B[2] - B[0]) * cos);
      H = Math.round(Kit.clamp((B[3] - B[1]) * k, Math.min(250, w * .8), 440));
      var extra = (H / k - (B[3] - B[1])) / 2;           // khung cao hoặc thấp hơn vùng xem: nới hoặc xén đều hai phía bắc nam
      if (extra < 0) { k = H / (B[3] - B[1]); extra = 0; }
      S = { x: k * cos, y: k, n: B[3] + extra };
      var side = (w - (B[2] - B[0]) * S.x) / 2;          // bản đồ cao: canh giữa, nới hai bên đông tây
      var vb = [B[0] - side / S.x, S.n - H / k, B[2] + side / S.x, S.n];
      svg = V.svg(null, { w: w, h: H, label: 'Schematic map: ' + places.map(function (q) { return q.p.name; }).join(', ') });
      f.stage.insertBefore(svg, legend.el);
      var root = V.clip(svg, { x: 0, y: 0, width: w, height: H }, svg, 10), g = V.el('g', { transform: 'translate(' + side.toFixed(1) + ' 0)' }, root);
      V.el('rect', { class: 'k-hist-map__sea', x: -side, y: 0, width: w, height: H }, g);
      var gap = [1, 2, 5, 10, 15, 30].filter(function (s) { return s * S.y > 70; })[0] || 30, i;
      for (i = Math.ceil(vb[0] / gap) * gap; i < vb[2]; i += gap) V.el('line', { class: 'k-hist-map__grat', x1: X(i), x2: X(i), y1: 0, y2: H }, g);
      for (i = Math.ceil(vb[1] / gap) * gap; i < vb[3]; i += gap) V.el('line', { class: 'k-hist-map__grat', x1: -side, x2: w - side, y1: Yy(i), y2: Yy(i) }, g);
      var path = '';
      Kit.histLand().forEach(function (r) { [-360, 0, 360].forEach(function (o) { if (r.b[0] + o < vb[2] && r.b[2] + o > vb[0] && r.b[1] < vb[3] && r.b[3] > vb[1]) path += dPath(r.p, o); }); });
      V.el('path', { class: 'k-hist-map__land', d: path }, g);
      var id = Kit.uid('k-land');
      V.el('path', { d: path, 'clip-rule': 'evenodd' }, V.el('clipPath', { id: id }, V.defs(svg)));
      var land = V.el('g', { 'clip-path': 'url(#' + id + ')' }, g);
      regions.forEach(function (r) { r.el = V.el('path', { class: 'k-hist-map__region', d: r.areas.map(function (a) { return dPath(a); }).join(''), style: '--c: ' + V.css(r.r.color || 'c1') }, land); });
      V.el('path', { class: 'k-hist-map__coast', d: path }, g);
      routes.forEach(function (r) {
        r.tr = trace(r.via);
        var c = '--c: ' + V.css(r.r.color || 'c2');
        V.el('path', { class: 'k-hist-map__plan', d: line(r.tr.pts), style: c }, g);
        r.halo = V.el('path', { class: 'k-hist-map__way-bg' }, g);
        r.el = V.el('path', { class: 'k-hist-map__way', style: c }, g);
      });
      live = V.el('g', null, g);
      var segs = [];
      routes.forEach(function (r) { r.tr.pts.forEach(function (p, i, a) { if (i && i % 2 === 0) segs.push([a[i - 2][0], a[i - 2][1], p[0], p[1], 3]); }); });
      marks = places.map(function (q, i) {
        var x = X(q.at[0]), y = Yy(q.at[1]), m = V.el('g', { class: 'k-hist-map__place' }, g), j = said.indexOf(q), at = stops.findIndex(function (s) { return s.s.place === q.p.name; });
        V.marker(m, KIND[q.p.kind] || 'dot', x, y, { r: 4.6, color: 'viz-ink' });
        m.__i = i;
        if (j >= 0 || at >= 0) f.hot(m, { label: q.p.name + (q.d ? ', ' + Y.fmt(q.d, ce) : ''), pressed: false, x: x, y: y, w: 26, h: 26, on: function () { if (at >= 0 && sel == null && at !== step) { bind.set(at); return; } if (at >= 0) { sel = null; bind.set(at); return; } sel = sel === i ? null : i; paint(); } });
        return m;
      });
      var names = regions.filter(function (r) { return r.r.label; });
      names.forEach(function (r) { r.t = V.text(g, X(r.r.label[0]), Yy(r.r.label[1]), r.r.name, { class: 'k-hist-map__rname k-t-c k-t-halo', 'text-anchor': 'middle', style: '--c: ' + V.css(r.r.color || 'c1') }); });
      var lab = V.labels(g, places.map(function (q, i) { return { key: i, x: X(q.at[0]), y: Yy(q.at[1]), r: 5, text: q.p.name, prefer: q.p.side || ['e', 'w', 'n', 's'], class: 'k-hist-map__name' }; }),
        { box: { x0: 4 - side, y0: 4, x1: w - side - 4, y1: H - 4 }, segs: segs, boxes: places.map(function (q) { return { x: X(q.at[0]), y: Yy(q.at[1]), r: 6 }; }).concat(names.map(function (r) { var b = V.textBox(r.t), x = X(r.r.label[0]), y = Yy(r.r.label[1]); return { x0: x - b.w / 2, x1: x + b.w / 2, y0: y - 14, y1: y + 4 }; }), [{ x0: -side, x1: 130 - side, y0: H - 30, y1: H }]) });
      marks.names = Array.from(lab.el.querySelectorAll('text'));
      /* Thước tỉ lệ (đúng ở vĩ độ giữa khung). */
      var km = [50, 100, 200, 250, 500, 1000, 2000, 5000].filter(function (n) { return n / 111.2 * k <= w * .24; }).pop() || 50, len = km / 111.2 * k, sc = V.el('g', { class: 'k-hist-map__scale', transform: 'translate(12 ' + (H - 12) + ')' }, root);
      V.el('path', { d: 'M0,-5V0H' + len.toFixed(1) + 'V-5' }, sc);
      V.text(sc, 0, -9, Y.group(km) + ' km', { class: 'k-t-muted k-t-halo' });
      V.el('rect', { class: 'k-hist-map__frame', x: .5, y: .5, width: w - 1, height: H - 1, rx: 10 }, svg);
      paint();
      if (fi != null) marks[fi].focus({ preventScroll: true });
    });

    function paint() {
      if (!live) return;
      V.clear(live);
      regions.forEach(function (r) { var on = (!r.a || r.a.t <= now) && (!r.b || now < r.b.t + (r.b.m ? 0 : 1)); [r.el, r.t].forEach(function (n) { if (n) n.classList.toggle('is-gone', !on); }); });
      routes.forEach(function (r) {
        var s = now === Infinity ? r.tr.len : r.tr.at(now), p = s < 0 ? [] : cut(r.tr, s), z = p[p.length - 1];
        r.el.setAttribute('d', p.length > 1 ? line(p) : ''); r.halo.setAttribute('d', r.el.getAttribute('d'));
        if (z && now !== Infinity) V.marker(live, 'dot', z[0], z[1], { r: 5.5, color: r.r.color || 'c2', halo: true });
      });
      var here = stops.length && stops[step].s.place;
      places.forEach(function (q, i) {
        var cls = { 'is-later': q.d && q.d.t > now + 1e-6, 'is-here': sel == null ? here === q.p.name : sel === i };
        [marks[i], marks.names[i]].forEach(function (n) { Object.keys(cls).forEach(function (c) { n.classList.toggle(c, !!cls[c]); }); });
        if (marks[i].hasAttribute('aria-pressed')) marks[i].setAttribute('aria-pressed', String(cls['is-here']));
      });
      info.show(sel != null ? stops.length + said.indexOf(places[sel]) : stops.length ? step : null);
    }
    if (slider) bind = V.bind(Kit.$('input', slider), function (v) {
      if (years) { now = v + .999; paint(); return; }
      var to = stops[v].d.t, id = ++run, first = v === step;
      sel = null; step = v;
      Y.lock(back, v === 0); Y.lock(next, v === stops.length - 1);
      if (first) { now = to; paint(); return; }
      V.tween(now, to, 500, function (t) { if (id === run) { now = t; paint(); } });
    }, { fmt: function (v) { return stops.length ? Y.fmt(stops[v].d, ce) : Y.fmt({ y: Y.fromAstro(v) }, ce); } });
  });
});
