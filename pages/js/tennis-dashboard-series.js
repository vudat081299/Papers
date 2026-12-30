/* pages/js/tennis-dashboard-series.js — hình có một cột cho mỗi buổi.
   TD.ui.series(card, {label, pick, axis(rows) → {max, fmt, ticks, yLabel}, draw(svg, r, i, cx, bw, y), tip(r), date(r), height, least: bề rộng nhỏ nhất}) → {update(rows)}. Rê, chạm hoặc ← → để đọc từng cột; bấm, Enter để mở buổi. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  U.series = function (card, o) {
    var h = U.h, V = U.V, host = h('div', { class: 'td-plot', tabindex: '0', role: 'group', 'aria-label': o.label }),
      live = h('span', { class: 'k-sr', role: 'status' }), box = h('div'), tip, rows = [], at = -1, geo = null, shade = null;
    host.append(box, live); tip = U.tip(host);
    function paint() {
      var w = V.innerW(card.stage, o.least || 240, 2400), ax = o.axis(rows), H = o.height || 236, step, every, lastX = -99;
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
    function index(e) {
      var r = box.getBoundingClientRect(), i = Math.floor((e.clientX - r.left - geo.f.x0) / geo.band.step); return geo && i >= 0 && i < rows.length ? i : -1;
    }
    box.addEventListener('pointermove', function (e) { if (geo && U.Kit.follow(e, box)) show(index(e), true); });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') show(-1); });
    box.addEventListener('click', function (e) {
      if (!geo) return;
      var i = index(e), touch = e.pointerType && e.pointerType !== 'mouse', known = touch && box.__last === i;
      show(i, true); box.__last = i;
      if (i >= 0 && o.pick && (!touch || known)) o.pick(rows[i]);                             // ngón tay: chạm lần đầu để đọc số, chạm lại để mở
    });
    host.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); show(at < 0 ? (e.key === 'ArrowRight' ? 0 : rows.length - 1) : U.Kit.clamp(at + (e.key === 'ArrowRight' ? 1 : -1), 0, rows.length - 1));
      }
      else if (e.key === 'Enter' && at >= 0 && o.pick) o.pick(rows[at]);
      else if (e.key === 'Escape') show(-1);
    });
    host.addEventListener('blur', function () { show(-1); });
    if (o.pick) box.classList.add('is-pick');
    V.onResize(host, paint);
    return { update: function (list) { rows = list; at = -1; if (host.parentNode !== card.stage) card.stage.replaceChildren(host); if (host.clientWidth) paint(); } };
  };
  U.dates = function (r) { return U.day(r.session.start); };
})();
