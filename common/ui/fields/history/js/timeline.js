/* fields/history/js/timeline.js — dòng thời gian nhiều làn: mốc, khoảng, trước / sau Công nguyên; phóng to, kéo ngang, lọc theo loại, đo khoảng cách hai mốc. figure.k-viz.k-hist-timeline.
   JSON: { "lanes": [{ "name", "color"?, "items": [{ "title", "date" | "from" + "to", "kind"?, "text"? }] }], "range"?: [từ, đến], "canChi"?: true, "measure"?: true, "hint"? }
   Ngày: xem js/years.js. Chiều cao tính một lần theo lúc thu nhỏ hết cỡ (lúc chật nhất), nên phóng to không làm hình nhảy. */
Kit.define('hist-timeline', function (Kit) {
  'use strict';
  var V = Kit.viz, Y = Kit.histYears, tr = Kit.t, ROW = 27, PAD = 7, R = 5.5;

  return Kit.dataFigure.module('k-hist-timeline', function (f) {
    var d = f.data, lanes = d.lanes, all = [];
    f.need(Array.isArray(lanes) && lanes.length, '"lanes" cần ít nhất một làn: [{ "name", "items": […] }].');
    lanes.forEach(function (l, li) {
      f.need(Array.isArray(l.items), 'Làn "' + l.name + '" thiếu "items".');
      l.items.forEach(function (it) {
        var span = it.from != null, a = Y.parse(span ? it.from : it.date), b = span ? Y.parse(it.to) : a;
        f.need(a && b, '"' + it.title + '": ngày không đọc được. Viết 938, -44, "1789-01-30" hoặc "c. 1450"; không có năm 0.');
        f.need(b.t >= a.t, '"' + it.title + '": "to" phải sau "from".');
        all.push({ it: it, lane: li, a: a, b: b, span: span });
      });
    });
    f.need(all.length, 'Dòng thời gian chưa có mốc nào.');
    all.sort(function (p, q) { return p.lane - q.lane || p.a.t - q.a.t; });
    var ce = Y.crosses(all.map(function (e) { return e.a; }));
    all.forEach(function (e) { e.when = e.span ? Y.range(e.a, e.b, ce) : Y.fmt(e.a, ce); });
    var lo = Math.min.apply(null, all.map(function (e) { return e.a.t; })), hi = Math.max.apply(null, all.map(function (e) { return e.b.t; })), pad = (hi - lo || 1) * .04;
    var full = d.range ? d.range.map(function (v) { return f.need(Y.parse(v), '"range" có ngày không đọc được.').t; }) : [lo - pad, hi + pad];
    var fine = all.some(function (e) { return e.a.d; }) ? .05 : all.some(function (e) { return e.a.m; }) ? .5 : 4;
    var minSpan = Math.min(full[1] - full[0], Math.max(fine, (full[1] - full[0]) / 400));
    var view = full.slice(), kind = null, sel = null, from = null, measuring = false;

    var kinds = all.map(function (e) { return e.it.kind; }).filter(function (k, i, a) { return k && a.indexOf(k) === i; });
    var btn = function (label, name, fn) { return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-label': name, onclick: fn }, label); };
    var zoomOut = btn('−', tr('Zoom out'), function () { zoom(1.8); }), zoomIn = btn('+', tr('Zoom in'), function () { zoom(1 / 1.8); });
    var measure = f.toggle({ label: tr('Measure'), on: false, onChange: function (on) { measuring = on; if (!on) from = null; else if (sel != null) { from = sel; sel = null; } paint(); } });
    var info = f.info(all.map(function (e) {
      var c = d.canChi && (!e.a.m || e.a.m > 2) && !e.span ? ' · ' + Y.canChi(e.a.y) : '';     // tháng 1, 2 có thể còn thuộc năm âm lịch trước
      return { title: e.it.title, tag: e.when + ' · ' + Y.centuryName(e.a.y) + c, text: e.it.text };
    }), d.hint || Kit.t('Choose an event to read about it. Turn on Measure and choose two events to see the time between them.'));
    var ui = [info];
    if (kinds.length > 1) ui.unshift(V.ui.controls([f.choice({ label: tr('Filter'), options: [[null, tr('All')]].concat(kinds.map(function (k) { return [k, k]; })), value: null, onChange: function (v) { kind = v; paint(); } })]));
    V.ui(f.fig, { head: [Kit.h('div', { class: 'k-btns' }, [measure, Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': tr('Zoom') }, [zoomOut, btn(tr('Fit'), tr('Fit all'), function () { move(full); }), zoomIn])])], ui: ui });

    var svg, W, L, F, scene, tops, H, moved = false, over0 = null;
    function X(t) { return F.x + (t - view[0]) / (view[1] - view[0]) * F.width; }
    function clampView(v) {
      var s = Kit.clamp(v[1] - v[0], minSpan, full[1] - full[0]), a = Kit.clamp((v[0] + v[1] - s) / 2, full[0], full[1] - s);
      return [a, a + s];
    }
    function move(v) { view = clampView(v); paint(); }
    function zoom(k, at) {
      var c = at != null ? at : sel != null ? Kit.clamp(all[sel].a.t, view[0], view[1]) : (view[0] + view[1]) / 2;
      move([c - (c - view[0]) * k, c + (view[1] - c) * k]);
    }
    /* Cỡ thanh và nhãn ở khung nhìn v. */
    function size(e, v) {
      e.w = Math.max(e.span ? 8 : 0, (e.b.t - e.a.t) * F.width / (v[1] - v[0])); e.inside = e.span && e.w >= e.tw + 16;
    }
    /* Xếp hàng trong từng làn, một lần, lúc thu nhỏ hết cỡ: nhãn rộng cố định theo px nên đó là lúc chật nhất; phóng to thì mốc giữ nguyên hàng. */
    function pack() {
      var k = F.width / (full[1] - full[0]), used = lanes.map(function () { return []; });
      all.forEach(function (e) {
        var x = (e.a.t - full[0]) * k, l = e.span ? x : x - R, r, n = used[e.lane], i = 0;
        size(e, full);
        r = e.span ? x + e.w + (e.inside ? 0 : e.tw + 6) : x + R + 5 + e.tw;
        e.flip = !e.inside && r > F.width + 12 && x - e.tw - 12 > 0;        // sát mép phải: nhãn sang trái
        if (e.flip) { r = x + (e.span ? e.w : R); l = x - e.tw - R - 6; }
        while (n[i] && n[i].some(function (g) { return l < g[1] + 8 && r > g[0] - 8; })) i++;
        (n[i] = n[i] || []).push([l, r]); e.row = i;
      });
      return used.map(function (n) { return Math.max(1, n.length); });
    }

    f.draw(function (w) {
      var had = svg && document.activeElement && svg.contains(document.activeElement);
      if (svg) svg.remove();
      W = w; L = w >= 560 ? 104 : 0;
      F = { x: L + 4, y: 50, width: w - L - 20 };
      svg = V.svg(f.stage, { w: w, h: 100, label: tr('Timeline: {names}', { names: lanes.map(function (l) { return l.name; }).join(', ') }) });
      svg.classList.add('k-hist-timeline__svg');
      svg.setAttribute('role', 'group');
      all.forEach(function (e) {              // tên dài hơn dải thì cắt bằng dấu …; tên đủ có ở vùng chữ dưới hình
        var t = V.text(svg, 0, 0, e.it.title), s = e.it.title, max = F.width - 24;
        e.name = s; e.tw = V.textBox(t).w;
        while (e.tw > max && s.length > 4) { s = s.slice(0, -1).trim(); t.textContent = e.name = s + '…'; e.tw = V.textBox(t).w; }
        t.remove();
      });
      var rows = pack(), y = F.y, head = L ? 0 : 17;
      tops = rows.map(function (n) { var t = { y: y, h: n * ROW + PAD * 2 + head, y0: y + PAD + head }; y += t.h + 4; return t; });
      F.height = y - 4 - F.y; H = y + 42;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H); svg.setAttribute('height', H); svg.H = H;
      lanes.forEach(function (l, i) {
        V.el('rect', { class: 'k-hist-timeline__lane', x: 0, y: tops[i].y, width: w, height: tops[i].h, rx: 8 }, svg);
        if (L) V.text(svg, 12, tops[i].y + tops[i].h / 2 + 4, l.name, { class: 'k-t-strong' });
        else V.text(svg, 8, tops[i].y + 15, l.name, { class: 'k-t-strong k-hist-timeline__name' });
      });
      scene = V.el('g', null, svg);
      gestures();
      paint();
      if (had) svg.focus();
    }, { min: 260 });

    function paint() {
      if (!svg) return;
      var act = document.activeElement, focus = act && scene.contains(act) ? act.__i : null, over = act === over0;
      V.clear(scene);
      all.forEach(function (e) { size(e, view); });
      var bot = F.y + F.height, g = V.clip(svg, F, scene), axis = V.el('g', { class: 'k-axis' }, scene);
      Y.ticks(view[0], view[1], Math.max(3, F.width / 78), ce).forEach(function (t) {
        var x = X(t.t);
        V.el('line', { class: 'k-hist-timeline__tick' + (t.major && ce ? ' is-era' : ''), x1: x, x2: x, y1: F.y, y2: bot }, g);
        if (x >= F.x - 1 && x < W - 14) V.text(axis, L || x > 18 ? x : 1, 13, t.text, { 'text-anchor': L || x > 18 ? 'middle' : 'start' });
      });
      V.el('line', { x1: F.x, x2: F.x + F.width, y1: 21, y2: 21, class: 'k-hist-timeline__rule' }, scene);
      guides(bot);
      g = V.clip(svg, { x: F.x - 4, y: F.y, width: F.width + 20, height: F.height }, scene);
      all.forEach(function (e, i) {
        var lane = lanes[e.lane], y = tops[e.lane].y0 + e.row * ROW + ROW / 2, x = X(e.a.t), off = kind && e.it.kind !== kind, on = i === sel || i === from;
        var o = V.el('g', { class: 'k-hist-timeline__item' + (off ? ' is-off' : '') + (on ? ' is-on' : ''), style: '--c: ' + V.css(on ? 'c2' : lane.color || 'c1') }, g), cx, cw;
        if (e.span) {
          V.el('rect', { x: x, y: y - 10, width: e.w, height: 20, rx: Math.min(7, e.w / 2), class: 'k-hist-timeline__bar', 'stroke-dasharray': e.a.approx || e.b.approx ? '4 3' : null }, o);
        } else {
          if (on) V.halo(o, x, y, { r: R, color: 'c2' });
          V.el('circle', { cx: x, cy: y, r: R, class: 'k-hist-timeline__dot' + (e.a.approx ? ' is-approx' : '') }, o);
        }
        /* Khoảng bắt đầu ngoài khung bên trái: nhãn dính vào mép khung nhìn khi còn chỗ. */
        var tx = e.span ? (e.inside ? Kit.clamp(F.x + 6, x + 8, Math.max(x + 8, x + e.w - e.tw - 8)) : e.flip ? x - e.tw - 6 : x + e.w + 6) : e.flip ? x - R - 5 - e.tw : x + R + 5;
        var room = W - 6 - tx, fit = view[1] - view[0] >= (full[1] - full[0]) * .999, name = fit && !e.inside && !e.flip && e.tw > room && room > 30 ? e.name.slice(0, Math.max(2, Math.floor(e.name.length * room / e.tw) - 1)).trim() + '…' : e.name;
        V.text(o, tx, y + 4, name, { class: 'k-hist-timeline__t' + (e.inside ? ' is-in' : '') });
        cx = Math.min(x - R, tx); cw = Math.max(x + (e.span ? e.w : R), tx + e.tw) - cx;
        if (off) return;
        f.hot(o, { label: e.it.title + ', ' + e.when + ', ' + lane.name, pressed: on, x: cx + cw / 2, y: y, w: cw, h: ROW, on: function () { if (!moved) pick(i); } });
        o.__i = i;
        o.addEventListener('focus', function () { if (e.a.t < view[0] || e.a.t > view[1]) { var s = view[1] - view[0]; move([e.a.t - s / 2, e.a.t + s / 2]); } });
        if (focus === i) o.focus({ preventScroll: true });
      });
      brush(bot + 12);
      if (over && over0) over0.focus({ preventScroll: true });
      Y.lock(zoomIn, view[1] - view[0] <= minSpan * 1.001); Y.lock(zoomOut, view[1] - view[0] >= (full[1] - full[0]) * .999);
      info.show(sel);
    }
    function pick(i) {
      if (measuring && sel != null && i !== sel) from = from != null && from !== i ? sel : sel;
      else if (i === sel) { sel = from; from = null; paint(); return; }
      sel = i; paint();
    }
    /* Vạch dóng từ mốc đang chọn lên trục; khi đo: mũi tên hai đầu và số năm. */
    function guides(bot) {
      var g = V.el('g', null, scene), x0 = F.x, x1 = F.x + F.width;
      function at(i) { return Kit.clamp(X(all[i].a.t), x0, x1); }
      function chip(x, text) {
        var c = V.chip(g, x, 35, text, { color: 'c2' }), w = c.querySelector('rect').width.baseVal.value / 2; c.setAttribute('transform', 'translate(' + (Kit.clamp(x, 2 + w, W - 2 - w) - x) + ' 0)');
      }
      [from, sel].forEach(function (i) {
        if (i == null) return;
        var x = X(all[i].a.t);
        if (x < x0 || x > x1) return;
        V.el('line', { class: 'k-hist-timeline__guide', x1: x, x2: x, y1: 21, y2: bot }, g);
        V.el('circle', { class: 'k-hist-timeline__pin', cx: x, cy: 21, r: 3.5 }, g);
      });
      if (from != null && sel != null) {
        var a = at(from), b = at(sel);
        V.el('line', { class: 'k-hist-timeline__span', x1: a, x2: b, y1: 35, y2: 35 }, g);
        chip((a + b) / 2, Y.distance(all[from].a, all[sel].a));
      } else if (sel != null) chip(at(sel), Y.fmt(all[sel].a, ce));
    }
    /* Dải tổng quan: cả dòng thời gian, khung sáng là phần đang nhìn. */
    function brush(y) {
      var g = V.el('g', { class: 'k-hist-timeline__over', role: 'slider', tabindex: 0, 'aria-label': tr('Visible part of the timeline'), 'aria-valuemin': Math.round(full[0]), 'aria-valuemax': Math.round(full[1]), 'aria-valuenow': Math.round(view[0]),
        'aria-valuetext': view.map(function (t) { return Y.fmt(Y.fromAstro(t), ce); }).join(' ' + tr('to') + ' ') }, scene);
      var k = F.width / (full[1] - full[0]), x = F.x + (view[0] - full[0]) * k, w = (view[1] - view[0]) * k;
      V.el('rect', { class: 'k-hist-timeline__rail', x: F.x, y: y, width: F.width, height: 16, rx: 5 }, g);
      all.forEach(function (e) { var a = Math.max(e.a.t, full[0]), b = Math.min(e.b.t, full[1]); if (b >= a) V.el('rect', { x: F.x + (a - full[0]) * k, y: y + 4, width: Math.max(1.5, (b - a) * k), height: 8, rx: .75, class: 'k-hist-timeline__speck' }, g); });
      V.el('rect', { class: 'k-hist-timeline__win', x: x + .75, y: y - 2, width: Math.max(10, w - 1.5), height: 20, rx: 6 }, g);
      V.el('rect', { class: 'k-hit', x: F.x, y: y - 13, width: F.width, height: 44, fill: 'transparent' }, g);
      g.addEventListener('keydown', key);
      over0 = g;
    }
    function key(e) {
      var s = view[1] - view[0], k = { ArrowLeft: -.15, ArrowRight: .15 }[e.key];
      if (k) move([view[0] + s * k, view[1] + s * k]);
      else if (e.key === '+' || e.key === '=') zoom(1 / 1.8); else if (e.key === '-') zoom(1.8); else if (e.key === 'Home') move([full[0], full[0] + s]); else if (e.key === 'End') move([full[1] - s, full[1]]); else return;
      e.preventDefault();
    }
    /* Kéo để dời, hai ngón để phóng, Ctrl + lăn chuột để phóng; cuộn dọc của trang giữ nguyên. */
    function gestures() {
      var P = {}, start = null, bar = false;
      function px(e) { return V.point(svg, e); }
      svg.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        P[e.pointerId] = px(e); moved = false;
        bar = P[e.pointerId].y > F.y + F.height;
        start = { v: view.slice(), p: Object.keys(P).map(function (k) { return P[k].x; }) };
        if (bar) { var k = (full[1] - full[0]) / F.width, t = full[0] + (P[e.pointerId].x - F.x) * k, s = view[1] - view[0]; if (t < view[0] || t > view[1]) { move([t - s / 2, t + s / 2]); start.v = view.slice(); } }
      });
      svg.addEventListener('pointermove', function (e) {
        if (!P[e.pointerId]) return;
        P[e.pointerId] = px(e);
        var ids = Object.keys(P), k = (start.v[1] - start.v[0]) / F.width;
        if (ids.length > 1) {
          var a = P[ids[0]].x, b = P[ids[1]].x, r = Math.abs(start.p[0] - start.p[1]) / Math.max(12, Math.abs(a - b)), c = start.v[0] + ((start.p[0] + start.p[1]) / 2 - F.x) * k;
          moved = true; move([c - (c - start.v[0]) * r, c + (start.v[1] - c) * r]); return;
        }
        var dx = P[e.pointerId].x - start.p[0];
        if (!moved && Math.abs(dx) < 5) return;
        if (!moved) { moved = true; svg.setPointerCapture(e.pointerId); svg.classList.add('is-drag'); }
        if (bar) dx = -dx * (full[1] - full[0]) / (start.v[1] - start.v[0]);
        move([start.v[0] - dx * k, start.v[1] - dx * k]);
      });
      ['pointerup', 'pointercancel'].forEach(function (n) {
        svg.addEventListener(n, function (e) { delete P[e.pointerId]; svg.classList.remove('is-drag'); start = { v: view.slice(), p: Object.keys(P).map(function (k) { return P[k].x; }) }; setTimeout(function () { moved = false; }, 0); });
      });
      svg.addEventListener('wheel', function (e) { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); var x = px(e).x; zoom(Math.exp(e.deltaY * .01), view[0] + (x - F.x) / F.width * (view[1] - view[0])); }, { passive: false });
    }
  });
});
