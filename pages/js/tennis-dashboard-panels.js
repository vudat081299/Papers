/* pages/js/tennis-dashboard-panels.js — hai kiểu hình theo hàng. TD.ui.bars(card) → {update([{label, color, strokes, on}], lọc theo kết quả?, lý do trống)}: kết quả của từng nhóm, thanh 100%.
   TD.ui.strip(card, {label, min, max, round, fmt, zones}) → {update([{label, color, list: [{s, v}]}]), draw()}: mỗi cú một chấm, dải là nửa giữa, vạch là trung vị khi đủ 30 cú. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats;

  U.bars = function (card) {
    var h = U.h, box = h('div', { class: 'td-bars', lang: 'en' });
    function part(r, o) {
      if (!r[o]) return null;
      var share = r[o] / r.n, el = h('span', { class: 'td-seg td-seg--' + o, title: U.OUT[o] + ': ' + r[o] }, share > .09 ? String(r[o]) : null);
      el.style.flexGrow = r[o];
      return el;
    }
    return { update: function (rows, filtered, why) {
      if (!rows.length) { card.empty(why); return; }
      if (card.stage.firstChild !== box) card.stage.replaceChildren(box);
      var seen = {};
      box.replaceChildren.apply(box, rows.map(function (g) {
        var r = S.results(g.strokes);
        TD.OUTCOMES.forEach(function (o) { if (r[o]) seen[o] = true; });
        var rate = filtered ? '' : r.clear ? U.pct(r.rate) : r.known ? U.T.unclear : '—';
        return h('div', { class: 'td-bar' + (g.on ? ' is-on' : '') }, [
          h('div', { class: 'td-bar__head' }, [h('b', null, [g.color ? U.dot(g.color) : null, g.label]), h('span', { class: 'td-bar__rate' + (r.clear ? '' : ' is-thin') }, rate), h('small', null, r.known && !filtered ? U.int(r.in) + '/' + U.int(r.known) + ' in' : U.count(r.n, 'stroke'))]),
          h('div', { class: 'td-bar__track', role: 'img', 'aria-label': g.label + ': ' + TD.OUTCOMES.filter(function (o) { return r[o]; }).map(function (o) { return r[o] + ' ' + U.OUT[o].toLowerCase(); }).join(', ') }, TD.OUTCOMES.map(function (o) { return part(r, o); }))]);
      }));
      card.foot.replaceChildren(h('ul', { class: 'k-legend', lang: 'en' }, TD.OUTCOMES.filter(function (o) { return seen[o]; }).map(function (o) { return h('li', null, [h('span', { class: 'td-seg td-seg--key td-seg--' + o, 'aria-hidden': 'true' }), U.OUT[o]]); })));
    } };
  };
  U.dot = function (color) { var d = U.h('i', { class: 'k-swatch k-swatch--dot', 'aria-hidden': 'true' }); d.style.setProperty('--c', U.V.css(color)); return d; };

  U.strip = function (card, o) {
    var h = U.h, ROW = o.row || 50, PAD = 8, AX = 24, rows = [], pts = [], heads = h('div', { class: 'td-heads', lang: 'en' }), plot = h('div'), wrap = h('div', { class: 'td-rows' }, [heads, plot]), dom = [0, 1], cv = null;
    wrap.style.setProperty('--td-row', ROW + 'px');
    function draw(c, w, H, col) {
      var x = U.V.linear(dom, [6, w - 10]), base = H - AX, sel = TD.app.sel, hit = null;
      pts = [];
      (o.zones || []).forEach(function (z, i) {
        var a = Math.max(6, x(z.from)), b = Math.min(w - 10, z.to == null ? w : x(z.to));
        if (i % 2) { c.fillStyle = col.grid; c.globalAlpha = .55; c.fillRect(a, 0, b - a, base); c.globalAlpha = 1; }
      });
      c.font = col.mono; c.textAlign = 'center';
      x.ticks(w < 340 ? 4 : 7).forEach(function (t) { c.strokeStyle = col.grid; c.lineWidth = 1; c.beginPath(); c.moveTo(x(t), 0); c.lineTo(x(t), base); c.stroke(); c.fillStyle = col.ink3; var text = t % 1 === 0 ? U.int(t) : t.toFixed(1), half = c.measureText(text).width / 2 + 1; c.fillText(text, Math.min(w - half, Math.max(half, x(t))), base + 16); });
      c.strokeStyle = col.axis; c.beginPath(); c.moveTo(6, base); c.lineTo(w - 10, base); c.stroke();
      rows.forEach(function (r, i) {
        var y = PAD + i * ROW + ROW / 2, k = r.color === 'ink-3' ? col.v.ink3 : col.v[r.color], sp = r.sp;
        if (sp.clear) { c.fillStyle = k; c.globalAlpha = .2; c.beginPath(); c.roundRect(x(sp.q1), y - 17, Math.max(2, x(sp.q3) - x(sp.q1)), 34, 5); c.fill(); }
        c.globalAlpha = r.list.length > 600 ? .26 : r.list.length > 250 ? .5 : .72;
        r.list.forEach(function (p, j) {
          var q = { s: p.s, x: x(p.v), y: y + ((j * .618034) % 1 - .5) * 26 };
          pts.push(q);
          if (sel === p.s) { hit = q; return; }
          U.mark(c, p.s.outcome, q.x, q.y, 3, k, col.bg);
        });
        c.globalAlpha = 1;
        if (sp.clear) { c.lineCap = 'round'; c.beginPath(); c.moveTo(x(sp.mid), y - 17); c.lineTo(x(sp.mid), y + 17); c.strokeStyle = col.bg; c.lineWidth = 6; c.stroke(); c.strokeStyle = k; c.lineWidth = 3; c.stroke(); c.lineCap = 'butt'; }
      });
      if (hit) U.ring(c, hit.s, hit.x, hit.y, 4, col);
    }
    return {
      update: function (list) {
        rows = list.map(function (r) { r.sp = S.spread(r.list.map(function (p) { return p.v; })); return r; });
        var lo = Infinity, hi = -Infinity;
        rows.forEach(function (r) { if (r.sp.n) { lo = Math.min(lo, r.sp.lo); hi = Math.max(hi, r.sp.hi); } });
        dom = [o.min != null ? o.min : Math.floor(lo / o.round) * o.round, Math.max(o.max || 0, Math.ceil(hi / o.round) * o.round)];
        heads.replaceChildren.apply(heads, rows.map(function (r) {
          return h('div', null, [h('b', null, [U.dot(r.color), r.label]), h('small', null, r.sp.clear ? o.fmt(r.sp.mid) + ' · n ' + r.sp.n : U.T.unclear + ' · n ' + r.sp.n)]);
        }));
        if (card.stage.firstChild !== wrap) card.stage.replaceChildren(wrap);
        if (!cv) cv = U.canvas(plot, { label: o.label, h: function () { return PAD + rows.length * ROW + AX; }, draw: draw, near: function (x, y) { return U.nearest(pts, x, y, 14); }, at: function (s) { return U.spot(pts, s); } });
        cv.draw();
      },
      draw: function () { if (cv && card.stage.firstChild === wrap) cv.draw(); }
    };
  };
})();
