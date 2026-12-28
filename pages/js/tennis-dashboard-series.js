/* pages/js/tennis-dashboard-series.js — hình có một cột cho mỗi buổi hoặc mỗi tuần: số cú theo tuần, loại cú, tỉ lệ vào sân, tốc độ vung.
   TD.ui.series(card, {label, pick, axis(rows) → {max, fmt, ticks, yLabel}, draw(svg, r, i, cx, bw, y), tip(r), date(r)}) → {update(rows)}. Rê, chạm hoặc ← → để đọc từng cột; bấm, Enter để mở buổi. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;
  U.series = function (card, o) {
    var h = U.h, V = U.V, host = h('div', { class: 'td-plot', tabindex: '0', role: 'group', 'aria-label': o.label }), live = h('span', { class: 'k-sr', role: 'status' }), box = h('div'), tip, rows = [], at = -1, geo = null, shade = null;
    host.append(box, live); tip = U.tip(host);
    function paint() {
      var w = V.innerW(card.stage, 240, 2400), ax = o.axis(rows), H = o.height || 236, step, every, lastX = -99;
      var svg, f, y, band;
      box.replaceChildren();
      svg = V.svg(box, { w: w, h: H, label: o.label });
      f = V.frame(svg, { m: { t: 14, r: 6, b: 26, l: ax.left || 44 } });
      y = V.linear([ax.min || 0, ax.max], [f.y0, f.y1]); band = V.band(rows.length, [f.x0, f.x1], rows.length > 60 ? .16 : .3);
      V.axes(svg, { x: null, y: y, frame: f, yTicks: ax.ticks || 4, fmtY: ax.fmt });
      V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, stroke: 'var(--c-axis)' }, svg);
      shade = V.el('rect', { x: 0, y: f.y1 - 6, width: band.step, height: f.h + 6, rx: 4, fill: 'var(--chip)', visibility: 'hidden' }, svg);
      step = band.step; every = Math.max(1, Math.ceil(54 / step));
      rows.forEach(function (r, i) {
        o.draw(svg, r, i, band.center(i), Math.min(band.bw, 44), y, f);
        if ((rows.length - 1 - i) % every) return;
        var x = band.center(i);
        if (x - lastX < 40) return;
        lastX = x;
        V.text(svg, U.Kit.clamp(x, f.x0 + 14, f.x1 - 18), f.y0 + 17, o.date(r), { 'text-anchor': 'middle', class: 'k-t-muted' });
      });
      geo = { band: band, f: f, y: y };
      show(at, true);
    }
    function show(i, quiet) {
      at = i >= 0 && i < rows.length ? i : -1;
      if (!geo) return;
      if (at < 0) { shade.setAttribute('visibility', 'hidden'); tip.hide(); return; }
      shade.setAttribute('x', geo.f.x0 + at * geo.band.step); shade.setAttribute('visibility', 'visible');
      tip.show(geo.band.center(at), geo.f.y1 + 22, o.tip(rows[at]));
      if (!quiet) live.textContent = o.tip(rows[at]).replace(/\n/g, ', ');
    }
    function index(e) { var r = box.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - geo.f.x0) / geo.band.step); return geo && i >= 0 && i < rows.length ? i : -1; }
    box.addEventListener('pointermove', function (e) { if (geo && U.Kit.follow(e, box)) show(index(e), true); });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') show(-1); });
    box.addEventListener('click', function (e) {
      if (!geo) return;
      var i = index(e), touch = e.pointerType && e.pointerType !== 'mouse', known = touch && box.__last === i;
      show(i, true); box.__last = i;
      if (i >= 0 && o.pick && (!touch || known)) o.pick(rows[i]);                             // ngón tay: chạm lần đầu để đọc số, chạm lại để mở
    });
    host.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); show(at < 0 ? (e.key === 'ArrowRight' ? 0 : rows.length - 1) : U.Kit.clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, rows.length - 1)); }
      else if (e.key === 'Enter' && at >= 0 && o.pick) o.pick(rows[at]);
      else if (e.key === 'Escape') show(-1);
    });
    host.addEventListener('blur', function () { show(-1); });
    if (o.pick) box.classList.add('is-pick');
    V.onResize(host, paint);
    return { update: function (list) { rows = list; at = -1; if (host.parentNode !== card.stage) card.stage.replaceChildren(host); if (host.clientWidth) paint(); } };
  };

  /** Cột chồng theo loại cú. share: mỗi cột quy về 100%. */
  U.stack = function (svg, counts, total, cx, bw, y, share) {
    var V = U.V, sum = 0;
    TD.KINDS.forEach(function (k) {
      var n = counts[k];
      if (!n) return;
      var a = share ? sum / total : sum, b = share ? (sum + n) / total : sum + n, top = y(b), H = y(a) - top;
      V.el('rect', { x: cx - bw / 2, y: top, width: bw, height: Math.max(.5, H - (H > 4 ? 1.5 : 0)), rx: Math.min(2, bw / 4), fill: V.css(U.KIND[k].color) }, svg);
      sum += n;
    });
  };
  U.dates = function (r) { return U.day(r.session.start); };
  U.top = function (v) { return v <= 5 ? 5 : v * 1.08; };

  U.weeks = function (card) {
    return U.series(card, {
      label: 'Strokes per week', date: function (w) { return U.day(w.start); },
      axis: function (rows) { return { max: U.top(Math.max.apply(null, rows.map(function (r) { return r.n; }).concat(0))) }; },
      draw: function (svg, w, i, cx, bw, y) { U.stack(svg, w.kinds, w.n, cx, bw, y); },
      tip: function (w) { return 'Week of ' + U.date(w.start) + '\n' + U.count(w.n, 'stroke') + ' · ' + U.count(w.sessions, 'session') + TD.KINDS.filter(function (k) { return w.kinds[k]; }).map(function (k) { return '\n' + U.KIND[k].label + ' ' + U.int(w.kinds[k]); }).join(''); }
    });
  };
  U.mix = function (card) {
    return U.series(card, {
      label: 'Stroke mix by session', date: U.dates, pick: function (r) { TD.app.open(r.session.id); },
      axis: function () { return { max: 1, fmt: U.pct, ticks: [0, .25, .5, .75, 1] }; },
      draw: function (svg, r, i, cx, bw, y) { U.stack(svg, r.kinds, r.strokes.length, cx, bw, y, true); },
      tip: function (r) { return U.full(r.session.start) + '\n' + U.count(r.strokes.length, 'stroke') + TD.KINDS.filter(function (k) { return r.kinds[k]; }).map(function (k) { return '\n' + U.KIND[k].label + ' ' + U.pct(r.kinds[k] / r.strokes.length) + ' (' + r.kinds[k] + ')'; }).join(''); }
    });
  };
  U.rates = function (card) {
    return U.series(card, {
      label: 'In rate by session', date: U.dates, pick: function (r) { TD.app.open(r.session.id); },
      axis: function () { return { max: 1, fmt: U.pct, ticks: [0, .25, .5, .75, 1] }; },
      draw: function (svg, r, i, cx, bw, y) {
        if (!r.res.known) return;
        var V = U.V, R = Math.min(5, Math.max(2.6, bw / 2)), color = r.res.clear ? 'c1' : 'ink-3';
        V.el('line', { x1: cx, x2: cx, y1: y(r.res.ci[0]), y2: y(r.res.ci[1]), stroke: V.css(color), 'stroke-width': 2, 'stroke-opacity': .45, 'stroke-linecap': 'round' }, svg);
        V.el('circle', { cx: cx, cy: y(r.res.rate), r: R, fill: r.res.clear ? V.css(color) : 'var(--viz-bg)', stroke: V.css(color), 'stroke-width': 1.8 }, svg);
      },
      tip: function (r) {
        var q = r.res;
        return U.full(r.session.start) + (r.session.drill ? '\n' + r.session.drill : '') + '\n' + (q.known ? U.count(q.in, 'in', 'in') + ' of ' + q.known + (q.clear ? ' · ' + U.pct(q.rate) + ' (95% CI ' + U.pct(q.ci[0]) + '–' + U.pct(q.ci[1]) + ')' : ' · not clear yet, under ' + S.MIN) : 'No results recorded');
      }
    });
  };
  U.swings = function (card) {
    return U.series(card, {
      label: 'Swing speed by session', date: U.dates, pick: function (r) { TD.app.open(r.session.id); },
      axis: function (rows) {
        var v = []; rows.forEach(function (r) { if (r.sw.n) v.push(r.sw.q1, r.sw.q3); });
        var lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), pad = Math.max(60, (hi - lo) * .15);
        return v.length ? { min: Math.max(0, Math.floor((lo - pad) / 50) * 50), max: Math.ceil((hi + pad) / 50) * 50, left: 46 } : { max: 1 };
      },
      draw: function (svg, r, i, cx, bw, y) {
        if (!r.sw.n) return;
        var V = U.V, c = V.css(r.color), w = Math.min(bw, 22);
        if (r.sw.clear) {
          V.el('rect', { x: cx - w / 2, y: y(r.sw.q3), width: w, height: Math.max(1, y(r.sw.q1) - y(r.sw.q3)), rx: Math.min(4, w / 3), fill: c, 'fill-opacity': .24 }, svg);
          V.el('line', { x1: cx - w / 2, x2: cx + w / 2, y1: y(r.sw.mid), y2: y(r.sw.mid), stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }, svg);
        } else V.el('circle', { cx: cx, cy: y(r.sw.mid), r: Math.min(4.5, Math.max(2.6, bw / 2)), fill: 'var(--viz-bg)', stroke: 'var(--ink-3)', 'stroke-width': 1.8 }, svg);
      },
      tip: function (r) { return U.full(r.session.start) + (r.session.drill ? '\n' + r.session.drill : '') + '\n' + (!r.session.swing ? 'No swing speed: other wrist' : !r.sw.n ? 'No strokes of this type' : r.sw.clear ? 'Median ' + U.int(r.sw.mid) + ' °/s, middle half ' + U.int(r.sw.q1) + '–' + U.int(r.sw.q3) + '\n' + U.count(r.sw.n, 'stroke') : U.count(r.sw.n, 'stroke') + ' · not clear yet, under ' + S.MIN); }
    });
  };
})();
