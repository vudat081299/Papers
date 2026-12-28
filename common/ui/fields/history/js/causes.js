/* fields/history/js/causes.js — chuỗi nhân quả: nguyên nhân xa, gần, ngòi nổ, sự kiện, hệ quả. Bấm một ô: đường dẫn tới nó và đường đi ra từ nó sáng lên. figure.k-viz.k-hist-causes.
   JSON: { "stages": [{ "title", "event"?: true, "items": [{ "id", "title", "when"?, "text"? }] }], "links": [["id nguồn", "id đích"], …], "open"?: id mở sẵn, "hint"? }
   Thẻ là HTML; đường nối là một lớp SVG vẽ theo chỗ thật của thẻ. Rộng: các chặng xếp ngang. Hẹp: xếp dọc. Đường qua chặng giữa thì luồn vào khe giữa các thẻ. */
Kit.define('hist-causes', function (Kit) {
  'use strict';
  var V = Kit.viz, WIDE = 600;
  function r1(v) { return Math.round(v * 10) / 10; }

  return Kit.dataFigure.module('k-hist-causes', function (f) {
    var d = f.data, stages = d.stages || [], all = [], by = {}, cur = null;
    f.need(stages.length >= 2, '"stages" cần ít nhất hai chặng.');
    stages.forEach(function (s, si) {
      f.need(s.items && s.items.length && s.items.length <= 3, 'Chặng "' + s.title + '" cần từ một đến ba mục.');
      s.items.forEach(function (it) {
        f.need(it.id && !by[it.id], 'Mỗi mục cần "id" riêng: ' + (it.id || it.title));
        by[it.id] = { it: it, s: si, i: all.length, out: [], into: [] }; all.push(by[it.id]);
      });
    });
    var links = (d.links || []).map(function (l) {
      f.need(Array.isArray(l) && l.length === 2, 'Mỗi mục "links" chỉ gồm hai "id": [nguyên nhân, hệ quả]. Lời giải thích mũi tên thì ghi vào "text" của mục: ' + JSON.stringify(l));
      var a = f.need(by[l[0]], 'Không có mục "' + l[0] + '".'), b = f.need(by[l[1]], 'Không có mục "' + l[1] + '".');
      f.need(a.s < b.s || (a.s === b.s && a.i < b.i), '"' + l[0] + '" → "' + l[1] + '": nguyên nhân phải đứng trước hệ quả.');
      var k = { a: a, b: b }; a.out.push(k); b.into.push(k); return k;
    });
    function reach(n, dir, set) { n[dir].forEach(function (l) { set.add(l); var m = dir === 'out' ? l.b : l.a; if (!set.has(m)) { set.add(m); reach(m, dir, set); } }); return set; }

    var layer = Kit.h('div', { class: 'k-hist-causes__links', 'aria-hidden': 'true' });
    var cols = stages.map(function (s, si) {
      return Kit.h('div', { class: 'k-hist-causes__col' + (s.event ? ' is-event' : '') }, [Kit.h('p', { class: 'k-label' }, s.title), Kit.h('div', { class: 'k-hist-causes__items' }, all.filter(function (n) { return n.s === si; }).map(function (n) {
        n.el = Kit.h('button', { type: 'button', class: 'k-hist-causes__card', 'aria-pressed': 'false', onclick: function () { cur = cur === n ? null : n; paint(); } }, [Kit.h('b', null, n.it.title), n.it.when ? Kit.h('span', null, n.it.when) : null]);
        return n.el;
      }))]);
    });
    var box = Kit.h('div', { class: 'k-hist-causes__in' }, [layer].concat(cols));
    f.stage.appendChild(box);

    /* Vẽ theo trục chính u (hướng thời gian) và trục phụ v; màn hẹp thì đổi vai hai trục. */
    f.draw(function (w) {
      var wide = w >= WIDE; box.classList.toggle('is-wide', wide);
      var R = box.getBoundingClientRect();
      all.forEach(function (n) {
        var r = n.el.getBoundingClientRect(), x = r.left - R.left, y = r.top - R.top;
        n.u0 = wide ? x : y; n.u1 = n.u0 + (wide ? r.width : r.height); n.v0 = wide ? y : x; n.v1 = n.v0 + (wide ? r.height : r.width); n.v = (n.v0 + n.v1) / 2;
      });
      var end = wide ? R.height : R.width;
      var band = stages.map(function (_, si) {
        var ns = all.filter(function (n) { return n.s === si; }), g = [], last = null;
        ns.forEach(function (n) { if (last) g.push((last.v1 + n.v0) / 2); last = n; });
        if (ns[0].v0 > (wide ? 26 : 14)) g.unshift(ns[0].v0 - 9);
        if (last.v1 < end - 12) g.push(last.v1 + 9);
        return { u0: Math.min.apply(null, ns.map(function (n) { return n.u0; })), u1: Math.max.apply(null, ns.map(function (n) { return n.u1; })), gaps: g };
      });
      function port(list, n, key) {        // nhiều đường chung một cạnh thẻ thì tách nhau ra
        list.slice().sort(function (p, q) { return p[key].v - q[key].v; }).forEach(function (l, i, a) { l[key === 'b' ? 'pa' : 'pb'] = n.v + (i - (a.length - 1) / 2) * Math.min(9, (n.v1 - n.v0 - 16) / a.length); });
      }
      all.forEach(function (n) { port(n.out.filter(function (l) { return l.b.s !== n.s; }), n, 'b'); port(n.into.filter(function (l) { return l.a.s !== n.s; }), n, 'a'); });
      var P = function (u, v) { return wide ? r1(u) + ' ' + r1(v) : r1(v) + ' ' + r1(u); }, used = {};
      layer.replaceChildren();
      var svg = V.el('svg', { width: r1(R.width), height: r1(R.height), viewBox: '0 0 ' + r1(R.width) + ' ' + r1(R.height) }, layer);
      links.forEach(function (l) {
        var a = l.a, b = l.b, p, g = V.el('g', { class: 'k-hist-causes__link' }, svg), tip;
        if (a.s === b.s) { var u = (Math.max(a.u0, b.u0) + Math.min(a.u1, b.u1)) / 2; p = 'M' + P(u, a.v1 + 1) + 'L' + P(u, b.v0 - 6); tip = 'M' + P(u - 4.5, b.v0 - 7) + 'L' + P(u, b.v0 - 1) + 'L' + P(u + 4.5, b.v0 - 7) + 'Z'; }
        else {
          var pts = [[a.u1 + 1, l.pa]];
          for (var s = a.s + 1; s < b.s; s++) {
            var t = l.pa + (l.pb - l.pa) * (s - a.s) / (b.s - a.s), gs = band[s].gaps, best = gs.reduce(function (m, x) { return Math.abs(x - t) < Math.abs(m - t) ? x : m; }, gs[0]), key = s + ':' + best, k = used[key] = (used[key] || 0) + 1;
            best += (k > 1 ? (k % 2 ? -1 : 1) * 5 * Math.floor(k / 2) : 0);
            pts.push([band[s].u0 - 4, best], [band[s].u1 + 4, best]);
          }
          pts.push([b.u0 - 7, l.pb]);
          p = 'M' + P(pts[0][0], pts[0][1]);
          for (var i = 1; i < pts.length; i++) { var q = pts[i - 1], r = pts[i], h = (r[0] - q[0]) / 2; p += 'C' + P(q[0] + h, q[1]) + ' ' + P(r[0] - h, r[1]) + ' ' + P(r[0], r[1]); }
          tip = 'M' + P(b.u0 - 8, l.pb - 4.5) + 'L' + P(b.u0 - 1, l.pb) + 'L' + P(b.u0 - 8, l.pb + 4.5) + 'Z';
        }
        V.el('path', { d: p, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round' }, g);
        V.el('path', { d: tip, fill: 'currentColor' }, g);
        l.g = g;
      });
      paint();
    }, { min: 220, max: 1200 });

    var info = f.info(all.map(function (n) { return { title: n.it.title, tag: n.it.when, text: n.it.text }; }), d.hint || Kit.t('Choose a box: its causes turn teal, its consequences turn orange.'));
    V.ui(f.fig, { ui: [info] });
    function paint() {
      if (!info) return;
      var up = cur ? reach(cur, 'into', new Set()) : new Set(), down = cur ? reach(cur, 'out', new Set()) : new Set();
      box.classList.toggle('has-on', !!cur);
      all.concat(links).forEach(function (n) {
        var e = n.el || n.g;
        e.classList.toggle('is-up', up.has(n)); e.classList.toggle('is-down', down.has(n));
        if (n.el) { e.classList.toggle('is-on', n === cur); e.setAttribute('aria-pressed', String(n === cur)); }
        else if (up.has(n) || down.has(n)) e.parentNode.appendChild(e);
      });
      info.show(cur ? cur.i : null);
    }
    cur = d.open ? f.need(by[d.open], 'Không có mục "' + d.open + '".') : null;
    paint();
  });
});
