/* fields/history/js/lineage.js — cây dòng họ kèm thứ tự nối ngôi: con xếp dưới cha mẹ, người trị vì mang số thứ tự. figure.k-viz.k-hist-lineage.
   JSON: { "people": [{ "id", "name", "parent"?: id, "with"?: cha / mẹ còn lại, "female"?: true, "reign"?: [từ, đến] | [từ], "when"?: chữ thay cho năm trị vì, "disputed"?: true, "text"? }],
           "title"?: "ruler", "open"?: id, "hint"? }
   Quan hệ với người trị vì trước (con, anh em, cháu, họ hàng…) được tính từ cây, không phải gõ. Ngày: js/years.js. */
Kit.define('hist-lineage', function (Kit) {
  'use strict';
  var V = Kit.viz, Y = Kit.histYears;
  var ORD = ['', 'first', 'second', 'third', 'fourth'], REM = ['', ' once removed', ' twice removed', ' three times removed'];

  function chain(n) { var o = []; for (; n; n = n.up) o.push(n); return o; }
  /* q là gì của p: a = số đời từ p lên tổ chung, b = số đời từ q lên tổ chung. */
  function relation(p, q) {
    var A = chain(p), B = chain(q), a = A.findIndex(function (n) { return B.indexOf(n) >= 0; });
    if (a < 0) return 'not related to ' + p.name;
    var b = B.indexOf(A[a]), f = q.female, g = function (n, w) { return n > 1 ? 'great-'.repeat(n - 2) + 'grand' + w : w; }, r;
    if (b === 0) r = g(a, f ? 'mother' : 'father');
    else if (a === 0) r = g(b, f ? 'daughter' : 'son');
    else if (a === 1 && b === 1) { r = f ? 'sister' : 'brother'; if (!p.with || !q.with) r += ' or half-' + r; else if (p.with !== q.with) r = 'half-' + r; }   // chỉ biết một bên cha mẹ thì không khẳng định
    else if (a === 1) r = (b > 2 ? 'great-'.repeat(b - 3) + 'grand-' : '') + (f ? 'niece' : 'nephew');
    else if (b === 1) r = (a > 2 ? 'great-'.repeat(a - 2) : '') + (f ? 'aunt' : 'uncle');
    else { var k = Math.min(a, b) - 1, m = Math.abs(a - b); r = ORD[k] && REM[m] != null ? ORD[k] + ' cousin' + REM[m] : 'distant cousin'; }
    return r + ' of ' + p.name;
  }

  return Kit.dataFigure.module('k-hist-lineage', function (f) {
    var d = f.data, by = {}, cur = null, all = (d.people || []).map(function (p) {
      f.need(p.id && p.name && !by[p.id], 'Mỗi người cần "id" riêng và "name": ' + (p.id || p.name));
      var n = by[p.id] = { p: p, name: p.name, with: p.with, female: p.female, kids: [], up: null };
      if (p.reign) { n.r = [].concat(p.reign).map(function (v) { return f.need(Y.parse(v), '"' + p.name + '": năm trị vì không đọc được.'); }); f.need(!n.r[1] || n.r[1].t >= n.r[0].t, '"' + p.name + '": năm trị vì ngược thứ tự.'); }
      return n;
    });
    f.need(all.length > 1, '"people" cần ít nhất hai người.');
    all.forEach(function (n, i) { n.i = i; if (n.p.parent) { n.up = f.need(by[n.p.parent], '"' + n.name + '": không có người "' + n.p.parent + '".'); f.need(n.up.i < i, '"' + n.name + '" phải đứng sau cha mẹ trong danh sách.'); n.up.kids.push(n); n.depth = n.up.depth + 1; } else n.depth = 0; });
    var roots = all.filter(function (n) { return !n.up; }), depth = Math.max.apply(null, all.map(function (n) { return n.depth; })) + 1;
    var line = all.filter(function (n) { return n.r; }).sort(function (p, q) { return p.r[0].t - q.r[0].t; });
    line.forEach(function (n, i) { n.no = i + 1; n.rel = i ? relation(line[i - 1], n) : ''; });
    var ce = Y.crosses(line.map(function (n) { return n.r[0]; }));
    function when(n) {
      if (n.p.when || !n.r) return n.p.when || '';
      if (!n.r[1]) return 'from ' + Y.fmt({ y: n.r[0].y }, ce);
      return n.r[0].y === n.r[1].y ? Y.fmt({ y: n.r[0].y, m: n.r[0].m }, ce) : Y.range({ y: n.r[0].y }, { y: n.r[1].y }, ce);
    }

    /* Xếp chỗ theo ô: mỗi nhánh có đường biên trái / phải theo từng đời, nhánh sau đẩy sát nhánh trước. Cha mẹ ở giữa các con. */
    function place(n) {
      if (!n.kids.length) { n.x = 0; return { l: [0], r: [0] }; }
      var acc = null;
      n.kids.forEach(function (k) {
        var c = place(k), s = 0;
        if (acc) for (var j = 0; j < Math.min(c.l.length, acc.r.length); j++) s = Math.max(s, acc.r[j] + 1 - c.l[j]);
        k.dx = s;
        if (!acc) acc = { l: c.l.slice(), r: c.r.slice() };
        else c.l.forEach(function (_, j) { if (acc.l[j] == null) acc.l[j] = c.l[j] + s; acc.r[j] = c.r[j] + s; });
      });
      n.x = (n.kids[0].x + n.kids[0].dx + n.kids[n.kids.length - 1].x + n.kids[n.kids.length - 1].dx) / 2;
      return { l: [n.x].concat(acc.l), r: [n.x].concat(acc.r) };
    }
    function settle(n, s) { n.X = n.x + s; n.kids.forEach(function (k) { settle(k, s + k.dx); }); }
    var cols = 0;
    roots.forEach(function (n) { var c = place(n), s = cols - Math.min.apply(null, c.l); settle(n, s); cols = Math.max.apply(null, c.r) + s + 1; });

    var layer = Kit.h('div', { class: 'k-hist-lineage__links', 'aria-hidden': 'true' }), box = Kit.h('div', { class: 'k-hist-lineage__in' }, layer), scroll = Kit.h('div', { class: 'k-hist-lineage__scroll', 'data-k-scroll-x': '' }, box);
    all.forEach(function (n) {
      n.el = Kit.h('button', { type: 'button', class: 'k-hist-lineage__card' + (n.r ? ' is-ruler' : '') + (n.p.disputed ? ' is-disputed' : ''), 'aria-pressed': 'false', onclick: function () { set(cur === n ? null : n); } }, [n.no ? Kit.h('i', { class: 'k-num k-num--sm k-num--solid' }, String(n.no)) : null, Kit.h('b', null, n.name), when(n) ? Kit.h('span', null, when(n)) : null]);
      box.appendChild(n.el);
      if (n.with) box.appendChild(n.lab = Kit.h('small', { class: 'k-hist-lineage__with' }, 'with ' + n.with));
    });
    f.stage.appendChild(scroll);

    var W, H, RH, GAP, svg, jump;
    f.draw(function (w) {
      GAP = w < 420 ? 6 : 10; W = Kit.clamp((w - 10 - GAP * (cols - 1)) / cols, 76, 136);
      var tight = W < 104, full = cols * W + (cols - 1) * GAP, off = Math.max(5, (w - full) / 2);
      box.classList.toggle('is-tight', tight);
      all.forEach(function (n) { n.el.style.width = W + 'px'; n.el.style.height = 'auto'; });
      H = Math.max.apply(null, all.map(function (n) { return n.el.offsetHeight; }));
      var low = all.some(function (n) { return n.with; }) ? 46 : 28; RH = H + low;
      box.style.width = Math.max(w, full + 10) + 'px'; box.style.height = depth * RH - low + 12 + 'px';
      all.forEach(function (n) {
        n.cx = off + n.X * (W + GAP) + W / 2; n.y = 8 + n.depth * RH;
        n.el.style.cssText = 'width:' + W + 'px;height:' + H + 'px;left:' + (n.cx - W / 2) + 'px;top:' + n.y + 'px';
        if (n.lab) n.lab.style.cssText = 'left:' + n.cx + 'px;top:' + (n.y - 23) + 'px;max-width:' + (W + GAP - 2) + 'px';
      });
      layer.replaceChildren();
      svg = V.el('svg', { width: box.offsetWidth, height: box.offsetHeight }, layer);
      all.forEach(function (n) {
        if (!n.up) return;
        var y0 = n.up.y + H, y1 = n.y, m = y0 + 13;
        n.g = V.el('path', { class: 'k-hist-lineage__link', d: 'M' + n.up.cx + ' ' + y0 + (Math.abs(n.cx - n.up.cx) < 1 ? '' : 'V' + m + 'H' + n.cx) + 'V' + y1 }, svg);
      });
      jump = V.el('g', { class: 'k-hist-lineage__jump' }, svg);
      paint();
    }, { min: 220, max: 1200 });

    /* Mũi tên từ người trị vì trước sang người đang chọn. */
    function arrow(p, q) {
      jump.replaceChildren();
      if (!p) return;
      var dx = q.cx - p.cx, x0 = p.cx, y0, x1 = q.cx, y1, dir;
      if (p.depth === q.depth) { var s = Math.sign(dx), near = Math.abs(dx) < W + GAP + 2; if (near) { arrowLine('M' + (x0 + s * W / 2) + ' ' + (p.y + H / 2) + 'H' + (x1 - s * (W / 2 + 1)), x1 - s * W / 2, p.y + H / 2, [s, 0]); return; } arrowLine('M' + x0 + ' ' + (p.y + H) + 'c0 24 ' + dx + ' 24 ' + dx + ' 5', x1, p.y + H, [0, -1]); return; }
      dir = p.depth < q.depth ? 1 : -1; y0 = dir > 0 ? p.y + H : p.y; y1 = dir > 0 ? q.y : q.y + H;
      var clear = !all.some(function (n) { return n !== q && n.depth === q.depth && (n.cx - x1) * (n.cx - x0) < 0; });      // có thẻ chắn giữa thì vào từ cạnh trên / dưới
      if (clear && Math.abs(dx) > W * 1.2) { var e = Math.sign(dx), tx = x1 - e * W / 2, ty = q.y + H / 2; arrowLine('M' + x0 + ' ' + y0 + 'C' + x0 + ' ' + (y0 + dir * 40) + ' ' + (tx - e * 46) + ' ' + ty + ' ' + (tx - e * 5) + ' ' + ty, tx, ty, [e, 0]); return; }
      arrowLine('M' + x0 + ' ' + y0 + 'C' + x0 + ' ' + (y0 + y1) / 2 + ' ' + x1 + ' ' + (Math.abs(dx) > W ? y1 + (y0 - y1) * .7 : (y0 + y1) / 2) + ' ' + x1 + ' ' + (y1 - dir * 5), x1, y1, [0, dir]);
    }
    function arrowLine(path, x, y, v) {
      V.el('path', { d: path, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, jump);
      var bx = x - v[0] * 8, by = y - v[1] * 8;
      V.el('path', { d: 'M' + (bx - v[1] * 5) + ' ' + (by - v[0] * 5) + 'L' + x + ' ' + y + 'L' + (bx + v[1] * 5) + ' ' + (by + v[0] * 5) + 'Z', fill: 'currentColor' }, jump);
    }

    var info = f.info(all.map(function (n) {
      return { title: n.name, tag: [n.r ? when(n) : null, n.r && n.r[1] && n.r[1].y !== n.r[0].y ? Y.distance({ y: n.r[0].y, t: n.r[0].t }, { y: n.r[1].y, t: n.r[1].t }) : null, n.rel || null].filter(Boolean).join(' · '), text: n.p.text };
    }), d.hint || Kit.t('Choose a person to see ancestors and descendants, or step through the order of succession.'));
    var what = d.title || 'ruler', prev = Kit.h('button', { type: 'button', class: 'k-btn k-btn--sm', onclick: function () { step(-1); } }, 'Previous'), next = Kit.h('button', { type: 'button', class: 'k-btn k-btn--sm', onclick: function () { step(1); } }, 'Next ' + what);
    V.ui(f.fig, { ui: line.length > 1 ? [V.ui.controls([Kit.h('div', { class: 'k-hist-lineage__ctl' }, [prev, next])]), info] : [info] });
    function step(k) {
      var i = cur && cur.no ? cur.no - 1 + k : k > 0 ? 0 : line.length - 1;
      set(line[Kit.clamp(i, 0, line.length - 1)]);
      center(cur, matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
    }
    function center(n, how) { if (scroll.scrollWidth > scroll.clientWidth) scroll.scrollTo({ left: n.cx - scroll.clientWidth / 2, behavior: how }); }
    function set(n) { cur = n; paint(); }
    function paint() {
      if (!info) return;
      var up = cur ? chain(cur) : [];
      box.classList.toggle('has-on', !!cur);
      all.forEach(function (n) {
        var u = n !== cur && up.indexOf(n) >= 0, dn = !!cur && n !== cur && chain(n).indexOf(cur) >= 0;
        n.el.classList.toggle('is-up', u); n.el.classList.toggle('is-down', dn); n.el.classList.toggle('is-on', n === cur); n.el.setAttribute('aria-pressed', String(n === cur));
        if (n.g) { n.g.classList.toggle('is-up', up.indexOf(n) >= 0); n.g.classList.toggle('is-down', dn); }
      });
      arrow(cur && cur.no > 1 ? line[cur.no - 2] : null, cur);
      Y.lock(prev, !!cur && cur.no === 1); Y.lock(next, !!cur && cur.no === line.length);
      info.show(cur ? cur.i : null);
    }
    if (d.open) cur = f.need(by[d.open], 'Không có người "' + d.open + '".');
    paint();
    center(cur || roots[0], 'auto');          // cây rộng hơn khung: mở ra ở người đang chọn, hoặc ở tổ
  });
});
