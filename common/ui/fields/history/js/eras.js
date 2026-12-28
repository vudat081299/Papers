/* fields/history/js/eras.js — các triều đại, thời kỳ chạy song song: mỗi vùng một dải, đời chồng lấn tách hàng; kéo vạch năm để cắt ngang mọi vùng. figure.k-viz.k-hist-eras.
   JSON: { "tracks": [{ "name", "eras": [{ "name", "from", "to", "text"?, "short"? }] }], "range"?, "year"?: năm mở đầu, "hint"? }
   Ngày: js/years.js. Năm giao thời thuộc cả hai đời. */
Kit.define('hist-eras', function (Kit) {
  'use strict';
  var V = Kit.viz, Y = Kit.histYears, ROW = 28;

  return Kit.dataFigure.module('k-hist-eras', function (f) {
    var d = f.data, tracks = d.tracks, all = [];
    f.need(Array.isArray(tracks) && tracks.length, '"tracks" cần ít nhất một vùng: [{ "name", "eras": […] }].');
    tracks.forEach(function (k, ti) {
      f.need(Array.isArray(k.eras) && k.eras.length, 'Vùng "' + k.name + '" thiếu "eras".');
      k.eras.forEach(function (e) {
        var a = Y.parse(e.from), b = Y.parse(e.to);
        f.need(a && b && b.t >= a.t, '"' + e.name + '": cần "from" và "to" đúng thứ tự (năm TCN viết số âm; không có năm 0).');
        all.push({ e: e, track: ti, a: a, b: b, n0: Y.toAstro(a.y), n1: Y.toAstro(b.y) });
      });
    });
    var ce = Y.crosses(all.map(function (e) { return e.a; }));
    var full = d.range ? d.range.map(function (v) { return Y.toAstro(f.need(Y.parse(v), '"range" có năm không đọc được.').y); })
      : [Math.min.apply(null, all.map(function (e) { return e.n0; })), Math.max.apply(null, all.map(function (e) { return e.n1; }))];
    /* Hàng: đời chồng lấn sang hàng dưới; đời nối tiếp (năm cuối trùng năm đầu) ở cùng hàng. */
    var rows = tracks.map(function (_, ti) {
      var ends = [];
      all.filter(function (e) { return e.track === ti; }).sort(function (p, q) { return p.a.t - q.a.t || q.b.t - p.b.t; }).forEach(function (e) {
        for (var r = 0; ends[r] != null && ends[r] > e.a.t; r++);
        ends[r] = e.b.t; e.row = r;
      });
      return ends.length;
    });
    var start = d.year != null ? Y.parse(d.year) : null, now = start ? Kit.clamp(Y.toAstro(start.y), full[0], full[1]) : Math.round((full[0] + full[1]) / 2), sel = null;
    function yr(a) { return Y.fmt({ y: Y.fromAstro(a) }, ce); }
    function active(e) { return now >= e.n0 && now <= e.n1; }

    /* Lát cắt: mỗi vùng một dòng, các đời đang có ở năm này. */
    var cells = tracks.map(function () { return Kit.h('dd'); });
    var title = Kit.h('p', { class: 'k-label' }), cut = Kit.h('div', { class: 'k-hist-eras__cut' }, [title, Kit.h('dl', null, tracks.map(function (k, i) { return Kit.h('div', null, [Kit.h('dt', null, k.name), cells[i]]); }))]);
    function list() {
      title.textContent = 'In ' + yr(now);
      cells.forEach(function (c, ti) {
        var on = all.filter(function (e) { return e.track === ti && active(e); });
        c.replaceChildren.apply(c, on.length ? on.map(function (e) {
          var N = e.n1 - e.n0, n = now - e.n0;
          return Kit.h('span', { class: 'k-hist-eras__now' }, [Kit.h('b', null, e.e.name), Kit.h('small', null, n === 0 ? 'begins' : n === N ? 'ends' : 'year ' + (n + 1)),
            Kit.h('i', { style: '--v: ' + (N ? n / N : 1), 'aria-hidden': 'true' })]);
        }) : [Kit.h('span', { class: 'k-hist-eras__none' }, '—')]);
      });
    }
    var info = f.info(all.map(function (e) {
      var n = Y.between(e.a, e.b).years;
      return { title: e.e.name, tag: Y.range(e.a, e.b, ce) + ' · ' + (e.a.approx || e.b.approx ? 'about ' : '') + n + (n === 1 ? ' year' : ' years'), text: e.e.text };
    }), d.hint || Kit.t('Drag the year line to see who lived at the same time; choose a band to read about it.'));
    var slider = V.ui.range({ label: 'Year', min: full[0], max: full[1], step: 1, value: now });
    V.ui(f.fig, { ui: [cut, V.ui.controls([slider]), info] });

    var svg, F, cur, bars, names, X, TOP = 46;
    f.draw(function (w) {
      var act = document.activeElement, fi = act && svg && svg.contains(act) ? act.__i : null;
      if (svg) svg.remove();
      var L = w >= 560 ? 104 : 0, head = L ? 0 : 18, y = TOP, H;
      F = { x: L + 4, width: w - L - 18 };
      X = function (a) { return F.x + (a - full[0]) / ((full[1] - full[0]) || 1) * F.width; };
      var tops = rows.map(function (n) { var t = { y: y, h: n * ROW + 12 + head }; y += t.h + 4; return t; });
      H = y + 2;
      svg = V.svg(f.stage, { w: w, h: H, label: 'Eras side by side: ' + tracks.map(function (k) { return k.name; }).join(', ') });
      svg.classList.add('k-hist-eras__svg');
      tracks.forEach(function (k, i) {
        V.el('rect', { class: 'k-hist-eras__lane', x: 0, y: tops[i].y, width: w, height: tops[i].h, rx: 8 }, svg);
        if (L) V.text(svg, 12, tops[i].y + tops[i].h / 2 + 4, k.name, { class: 'k-t-strong' });
      });
      var axis = V.el('g', { class: 'k-axis' }, svg);
      Y.ticks(full[0], full[1], Math.max(3, F.width / 78), ce).forEach(function (t) {
        var x = X(t.t);
        V.el('line', { class: 'k-hist-eras__tick', x1: x, x2: x, y1: TOP, y2: H - 6 }, svg);
        if (x + t.text.length * 3.4 < w) V.text(axis, L || x > 18 ? x : 1, 13, t.text, { 'text-anchor': L || x > 18 ? 'middle' : 'start' });
      });
      V.el('line', { class: 'k-hist-eras__rule', x1: F.x, x2: F.x + F.width, y1: 21, y2: 21 }, svg);
      var box = V.clip(svg, { x: F.x - 3, y: TOP, width: F.width + 6, height: H - TOP }, svg);
      cur = V.el('g', { class: 'k-hist-eras__cur' }, svg); cur.H = H;
      if (!L) tracks.forEach(function (k, i) { V.text(svg, 8, tops[i].y + 16, k.name, { class: 'k-t-strong k-hist-eras__name' }); });      // màn hẹp: tên vùng nằm trên vạch năm
      var top = V.clip(svg, { x: F.x - 3, y: TOP, width: F.width + 6, height: H - TOP }, svg);      // tên nằm trên vạch năm
      top.setAttribute('class', 'k-hist-eras__names'); names = [];
      bars = all.map(function (e, i) {
        var x = Math.max(X(e.n0), F.x - 12), x1 = Math.min(X(e.n1), F.x + F.width + 12), bw = Math.max(3, x1 - x - 1.5), v0 = Math.max(x, F.x - 3), vw = Math.min(x1, F.x + F.width + 3) - v0, by = tops[e.track].y + 6 + head + e.row * ROW + 2, g = V.el('g', { class: 'k-hist-eras__era' }, box);
        V.el('rect', { class: 'k-hist-eras__bar', x: x, y: by, width: bw, height: ROW - 4, rx: Math.min(6, bw / 2), 'stroke-dasharray': e.a.approx || e.b.approx ? '4 3' : null }, g);
        var t = names[i] = V.text(top, v0 + vw / 2, by + 16.5, e.e.name, { 'text-anchor': 'middle' });
        if (V.textBox(t).w > vw - 8) { t.textContent = e.e.short || ''; if (!e.e.short || V.textBox(t).w > vw - 6) t.remove(); }
        g.__i = i;
        return f.hot(g, { label: e.e.name + ', ' + Y.range(e.a, e.b, ce) + ', ' + tracks[e.track].name, pressed: false, x: x + bw / 2, y: by + ROW / 2 - 2, w: bw, h: ROW, on: function () { if (moved) return; sel = sel === i ? null : i; if (sel != null && !active(e)) bind.set(Math.round((e.n0 + e.n1) / 2)); else paint(); } });
      });
      drag();
      paint();
      if (fi != null) bars[fi].focus({ preventScroll: true });
    });
    function paint() {
      if (!cur) return;
      bars.forEach(function (g, i) { [g, names[i]].forEach(function (n) { n.classList.toggle('is-now', active(all[i])); }); g.classList.toggle('is-on', i === sel); g.setAttribute('aria-pressed', String(i === sel)); });
      V.clear(cur);
      var x = X(now), c;
      V.el('line', { x1: x, x2: x, y1: 21, y2: cur.H - 6 }, cur);
      V.el('circle', { cx: x, cy: 21, r: 3.5 }, cur);
      c = V.chip(cur, x, 35, yr(now), { color: 'c2', solid: true });
      var half = c.querySelector('rect').width.baseVal.value / 2;
      c.setAttribute('transform', 'translate(' + (Kit.clamp(x, half + 2, svg.W - half - 2) - x) + ' 0)');
      list(); info.show(sel);
    }
    var moved = false;
    function drag() {
      var x0 = null;
      function to(e) { bind.set(Math.round(Kit.clamp(full[0] + (V.point(svg, e).x - F.x) / F.width * (full[1] - full[0]), full[0], full[1]))); }
      svg.addEventListener('pointerdown', function (e) { if (e.button) return; moved = false; x0 = e.clientX; if (V.point(svg, e).y < TOP) { moved = true; svg.setPointerCapture(e.pointerId); to(e); } });
      svg.addEventListener('pointermove', function (e) { if (x0 == null) return; if (!moved && Math.abs(e.clientX - x0) > 4) { moved = true; svg.setPointerCapture(e.pointerId); } if (moved) to(e); });
      ['pointerup', 'pointercancel'].forEach(function (n) { svg.addEventListener(n, function () { x0 = null; setTimeout(function () { moved = false; }, 0); }); });
    }
    var bind = V.bind(Kit.$('input', slider), function (v) { now = v; paint(); }, { fmt: yr });
    V.hold(cut, function (snap) {
      var keep = now;
      all.forEach(function (e) { [e.n0, e.n1].forEach(function (a) { now = Kit.clamp(a, full[0], full[1]); list(); snap(); }); });
      now = keep; list();
    });
  });
});
