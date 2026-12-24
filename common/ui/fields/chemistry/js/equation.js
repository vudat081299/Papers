/* fields/chemistry/js/equation.js — Reaction equation: chỉnh hệ số, đếm nguyên tử (và điện tích) hai vế, tự cân bằng. figure.k-viz.k-chem-equation.
   JSON: { "equation": "C3H8(g) + O2(g) -> CO2(g) + H2O(l)", "conditions"?: "Pt, 450 °C", "name"? } hoặc { "equations": [{ "name", "equation", "conditions"? }, …] }.
   Mũi tên: -> hoặc <=> (thuận nghịch). Hệ số viết sẵn trong chuỗi là hệ số lúc đầu; không viết là 1. */
Kit.define('chem-equation', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.chemCore, E = Kit.chemElements, h = Kit.h;
  var MINUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8"/></svg>', PLUS = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8M8 4v8"/></svg>';
  var ARROW = { '→': '<svg viewBox="0 0 44 16" aria-hidden="true"><path d="M1 8h41M36 3l6 5-6 5"/></svg>', '⇌': '<svg viewBox="0 0 44 16" aria-hidden="true"><path d="M1 5.5h41l-6-4.5M43 10.5H2l6 4.5"/></svg>' };

  function model(d, f) {
    var eq = C.equation(d.equation), sp = eq.left.concat(eq.right), nl = eq.left.length, sol = C.balance(eq), start = sp.map(function (s) { return s.n || 1; });
    var keys = [], charged = sp.some(function (s) { return s.charge; });
    sp.forEach(function (s) { Object.keys(s.counts).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); }); });
    function tally(n) {
      return keys.map(function (k) { return [k, sum(function (s) { return s.counts[k] || 0; })]; }).concat(charged ? [['q', sum(function (s) { return s.charge; })]] : []);
      function sum(g) { var t = [0, 0]; sp.forEach(function (s, i) { t[i < nl ? 0 : 1] += g(s) * n[i]; }); return t; }
    }
    function ok(n) { return tally(n).every(function (r) { return r[1][0] === r[1][1]; }); }
    f.need(sol.n || ok(start), '"' + d.equation + '": ' + (sol.error === 'many' ? 'có nhiều cách cân bằng; hãy viết sẵn hệ số đúng.' : 'không cân bằng được, kiểm lại công thức.'));
    return { d: d, eq: eq, sp: sp, nl: nl, sol: sol.n || start, start: start, n: start.slice(), tally: tally, ok: ok, rows: tally(start).length };
  }
  function gcd(a, b) { return b ? gcd(b, a % b) : a; }

  return Kit.dataFigure.module('k-chem-equation', function (f) {
    var raw = f.data.equations || [f.data], list = raw.map(function (d) { return model(d, f); }), cur = 0;
    var rows = Math.max.apply(null, list.map(function (m) { return m.rows; }));
    var state = h('span', { class: 'k-chip k-chem-equation__state', role: 'status' });
    var stack = h('div', { class: 'k-chem-stack' }, list.map(function (m, i) {
      m.out = [];
      function term(s, j) {
        var name = s.src, out = h('output', { class: 'k-chem-equation__n' });
        m.out.push(out);
        function step(d, svg, label) { return h('button', { type: 'button', class: 'k-icbtn k-icbtn--sm k-chem-equation__step', 'aria-label': label + ' ' + name, html: svg, onclick: function () { m.n[j] = Kit.clamp(m.n[j] + d, 1, Math.max(99, m.sol[j], m.start[j])); paint(); } }); }
        return h('div', { class: 'k-chem-equation__term' }, [h('span', { class: 'k-chem-equation__f' }, C.html(s)), h('div', { class: 'k-chem-equation__steps' }, [step(-1, MINUS, 'Fewer'), out, step(1, PLUS, 'More')])]);
      }
      function side(a, off) { return h('div', { class: 'k-chem-equation__side' }, a.reduce(function (o, s, j) { return o.concat([j ? h('div', { class: 'k-chem-equation__next' }, [h('span', { class: 'k-chem-equation__plus', 'aria-hidden': 'true' }, '+'), term(s, off + j)]) : term(s, off + j)]); }, [])); }
      return (m.el = h('div', { class: 'k-chem-equation__eq' }, [side(m.eq.left, 0), h('div', { class: 'k-chem-equation__rest' }, [h('div', { class: 'k-chem-equation__arrow', role: 'img', 'aria-label': m.eq.arrow === '→' ? 'yields' : 'in equilibrium with' }, [h('small', null, m.d.conditions ? C.prose(m.d.conditions) : ''), h('span', { html: ARROW[m.eq.arrow] })]), side(m.eq.right, m.nl)])]));
    }));
    /* Bảng đếm: bên trái chất đầu, bên phải sản phẩm */
    var tally = h('div', { class: 'k-chem-equation__tally', role: 'table', 'aria-label': 'Atom count' });
    var T = Array.apply(null, Array(rows)).map(function () {
      var r = { l: h('i'), r: h('i'), a: h('b', { role: 'cell' }), b: h('b', { role: 'cell' }), k: h('span', { role: 'rowheader' }) };
      r.el = h('div', { class: 'k-chem-equation__row', role: 'row' }, [h('div', { class: 'k-chem-equation__bar', 'aria-hidden': 'true' }, r.l), r.a, r.k, r.b, h('div', { class: 'k-chem-equation__bar', 'aria-hidden': 'true' }, r.r)]);
      tally.append(r.el);
      return r;
    });
    f.stage.append(stack, tally);

    function set(n) { list[cur].n = n.slice(); paint(); }
    var names = list.map(function (m, i) { return m.d.name || 'Equation ' + (i + 1); });
    var pick = list.length > 1 ? h('select', { class: 'k-select', 'data-k-size': 'sm', 'aria-label': 'Reaction', onchange: function (e) { cur = e.target.selectedIndex; paint(); } }, names.map(function (n) { return h('option', null, n); })) : null;
    var bal = h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { set(list[cur].sol); if (bal.disabled && !reset.disabled) reset.focus({ preventScroll: true }); } }, 'Balance');
    var reset = h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { set(list[cur].start); if (reset.disabled && !bal.disabled) bal.focus({ preventScroll: true }); } }, 'Reset');
    V.ui(f.fig, { head: [state], ui: [h('div', { class: 'k-chem-equation__foot' }, [pick, h('div', { class: 'k-btns' }, [bal, reset])])] });

    function paint() {
      var m = list[cur], t = m.tally(m.n), good = m.ok(m.n), g = m.n.reduce(gcd), max = Math.max.apply(null, t.map(function (r) { return Math.max(Math.abs(r[1][0]), Math.abs(r[1][1])); }).concat(m.tally(m.sol).map(function (r) { return Math.max(Math.abs(r[1][0]), Math.abs(r[1][1])); }), 4));
      /* Mỗi nguyên tử một đoạn: bước u và khe đều là số nguyên điểm ảnh thật, nên mọi khe rộng như nhau. Quá hẹp thì vẽ liền. */
      tally.style.removeProperty('--bar');
      var px = window.devicePixelRatio || 1, snap = function (v) { return Math.floor(v * px) / px; }, full = T[0].l.parentNode.getBoundingClientRect().width;
      var gap = Math.max(2, Math.round(2 * px)) / px, u = snap((full + gap) / max), cell = u - gap >= 3;
      if (!cell) { gap = 0; u = full / max; }
      tally.style.setProperty('--u', u + 'px'); tally.style.setProperty('--gap', gap + 'px'); tally.style.setProperty('--bar', max * u - gap + 'px');
      list.forEach(function (x, i) { x.el.classList.toggle('is-on', i === cur); });
      m.out.forEach(function (o, i) { o.textContent = m.n[i]; });
      T.forEach(function (r, i) {
        var d = t[i];
        r.el.classList.toggle('is-off', !d);
        if (!d) return;
        var q = d[0] === 'q', a = d[1][0], b = d[1][1], show = function (v) { return q ? (v > 0 ? '+' : '') + V.fmt(v, 0) : String(v); };
        r.el.classList.toggle('is-bad', a !== b);
        r.k.textContent = q ? 'Charge' : d[0]; if (q) r.k.removeAttribute('title'); else r.k.title = E.by[d[0]].name;
        r.a.textContent = show(a); r.b.textContent = show(b);
        [r.l, r.r].forEach(function (x, s) { x.style.width = Math.max(0, Math.abs(s ? b : a) * u - gap) + 'px'; });
      });
      state.textContent = !good ? 'Not balanced' : g > 1 ? 'Divide by ' + g : 'Balanced';
      state.className = 'k-chip k-chip--' + (!good ? 'point' : g > 1 ? 'warn' : 'ok') + ' k-chem-equation__state';
      bal.disabled = good && g === 1; reset.disabled = String(m.n) === String(m.start);
    }
    f.draw(paint);
  });
});
