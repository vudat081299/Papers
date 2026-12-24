/* fields/chemistry/js/molecule.js — Molecule: công thức khung và công thức Lewis vẽ từ SMILES. figure.k-viz.k-chem-molecule.
   JSON: { "smiles": "CC(=O)O", "name"?, "groups"?: [{ "atoms": [1, 2, 3], "label": "Carboxyl", "text": "…" }], "view"?: "skeletal" | "lewis", "formula"?, "numbers"?: true, "rotate"?: độ, "flip"?: true }
     hoặc nhiều phân tử: { "molecules": [{ "name", "smiles", … }, …] }; hoặc toạ độ tự cho: "atoms": [["C", x, y, điện tích?, số H?]…], "bonds": [[i, j, bậc?, "wedge" | "hash"?]…].
   Số thứ tự nguyên tử: theo thứ tự viết trong SMILES, đếm từ 0, không kể H ("numbers": true để hiện). Đọc SMILES và xếp chỗ: js/smiles.js. */
Kit.define('chem-molecule', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.chemSmiles, C = Kit.chemCore, E = Kit.chemElements;
  var COL = { O: 'c2', N: 'c5', S: 'c4', P: 'c4', F: 'c1', Cl: 'c1', Br: 'c1', I: 'c1' };
  /* VSEPR: số nhánh.số cặp electron riêng → hình học */
  var SHAPE = { '2.0': 'linear', '3.0': 'trigonal planar', '2.1': 'bent', '4.0': 'tetrahedral', '3.1': 'trigonal pyramidal', '2.2': 'bent', '5.0': 'trigonal bipyramidal', '4.1': 'seesaw', '3.2': 'T-shaped', '2.3': 'linear', '6.0': 'octahedral', '5.1': 'square pyramidal', '4.2': 'square planar' };

  function shape(mol, k) {
    var a = mol.atoms[k], n = a.to.length + a.h;
    if (n < 2 || a.odd) return null;
    if (a.lp && a.to.some(function (t) { return mol.atoms[t[0]].to.some(function (u) { return u[0] !== k && mol.bonds[u[1]].order > 1; }); })) return null;   // cặp electron liên hợp với liên kết pi bên cạnh: VSEPR đơn giản không đúng
    return SHAPE[n + '.' + a.lp] || null;
  }
  function facts(mol, k) {
    var a = mol.atoms[k], ve = S.VE(a.sym), sh = shape(mol, k), sub = a.sym + (a.h ? 'H' + (a.h > 1 ? a.h : '') : ''), metal = E.by[a.sym].block === 'd' || E.by[a.sym].block === 'f';
    return { title: E.by[a.sym].name, tag: sub.replace(/\d/g, function (d) { return '₀₁₂₃₄₅₆₇₈₉'[d]; }) + (sh ? ' · ' + sh : ''),
      text: a.sum + ' liên kết' + (metal ? '.' : ', ' + a.lp + ' cặp electron riêng' + (a.odd ? ', 1 electron độc thân' : '') + '. Điện tích hình thức: ' + ve + ' − ' + a.free + ' − ' + a.sum + ' = ' + V.fmt(a.q, 0) + '.') };
  }

  /** Vẽ một phân tử. P: toạ độ dài liên kết = 1, y lên; L: px mỗi liên kết. */
  function render(g, mol, P, o) {
    var L = o.L, A = mol.atoms, fs = Kit.clamp(L * .36, 13, 20), lewis = o.lewis;
    var X = P.map(function (p) { return [o.x + p[0] * L, o.y - p[1] * L]; });
    function shown(k) { var a = A[k]; return lewis || a.sym !== 'C' || a.q || a.iso || a.odd || !a.to.length || (o.mol0.ends && a.to.length === 1); }
    function u(a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l, l]; }
    var bg = V.el('g', null, g), lines = V.el('g', { class: 'k-chem-molecule__b' }, g), tx = V.el('g', null, g);

    (o.groups || []).forEach(function (gr, i) {           // nền nhóm chức: nét rất dày dọc theo liên kết của nhóm
      var on = o.on === i, set = {}, bgG = V.el('g', { class: 'k-chem-molecule__g' + (on ? ' is-on' : ''), style: '--c: ' + V.css(on ? 'c2' : 'c1') }, bg), w = Math.min(L * .92, 36);
      gr.atoms.forEach(function (k) { set[k] = 1; });
      if (lewis) A.forEach(function (a, k) { if (a.of != null && set[a.of]) set[k] = 1; });
      Object.keys(set).forEach(function (k) { V.el('circle', { cx: X[k][0], cy: X[k][1], r: w / 2 }, bgG); });
      mol.bonds.forEach(function (b) { if (set[b.a] && set[b.b]) V.el('line', { x1: X[b.a][0], y1: X[b.a][1], x2: X[b.b][0], y2: X[b.b][1], 'stroke-width': w }, bgG); });
    });

    /* Phía viết H của nhãn: tránh các liên kết. */
    var lab = A.map(function (a, k) {
      if (!shown(k)) return null;
      var hw = fs * .37 * a.sym.length, side = null;
      if (a.h) {
        var dirs = a.to.map(function (t) { return u(X[k], X[t[0]]); });
        var pref = [['e', 1, 0], ['w', -1, 0], ['s', 0, 1], ['n', 0, -1]].map(function (d) { return [d[0], dirs.reduce(function (m, v) { return Math.max(m, v[0] * d[1] + v[1] * d[2]); }, -1)]; });
        pref.sort(function (p, q) { return p[1] - q[1] > .12 ? 1 : q[1] - p[1] > .12 ? -1 : 0; });
        var lie = pref.filter(function (p) { return /[ew]/.test(p[0]) && p[1] < .3; })[0];      // -OH, -NH2 ở đầu mạch: viết ngang
        side = (lie || pref[0])[0];
      }
      return { hw: hw, side: side };
    });
    function cut(k, v) {                                  // chừa chỗ cho nhãn ở đầu liên kết
      if (!lab[k]) return 0;
      var w = lab[k].hw + 3, h = fs * .42 + 3;
      return Math.min(w / (Math.abs(v[0]) || 1e-6), h / (Math.abs(v[1]) || 1e-6));
    }
    function ln(x1, y1, x2, y2) { V.el('line', { x1: x1.toFixed(2), y1: y1.toFixed(2), x2: x2.toFixed(2), y2: y2.toFixed(2) }, lines); }
    mol.bonds.forEach(function (b) {
      var f = b.from === b.b && b.stereo ? b.b : b.a, t = f === b.a ? b.b : b.a, v = u(X[f], X[t]), c1 = cut(f, v), c2 = cut(t, v), n = [-v[1], v[0]];
      var p = [X[f][0] + v[0] * c1, X[f][1] + v[1] * c1], q = [X[t][0] - v[0] * c2, X[t][1] - v[1] * c2], gap = lewis ? Math.min(5.5, L * .14) : Kit.clamp(L * .13, 4, 6.5);
      if (b.stereo && !lewis) {
        var w = L * .11, len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (b.stereo === 'wedge') V.el('polygon', { points: [p, [q[0] + n[0] * w, q[1] + n[1] * w], [q[0] - n[0] * w, q[1] - n[1] * w]].map(function (r) { return r[0].toFixed(2) + ',' + r[1].toFixed(2); }).join(' ') }, lines);
        else for (var i = 1, m = Math.max(4, Math.round(len / 4.6)); i <= m; i++) { var s = i / m, ww = w * s + .6; ln(p[0] + v[0] * len * s + n[0] * ww, p[1] + v[1] * len * s + n[1] * ww, p[0] + v[0] * len * s - n[0] * ww, p[1] + v[1] * len * s - n[1] * ww); }
        return;
      }
      function par(d, trim) { ln(p[0] + n[0] * d + v[0] * trim, p[1] + n[1] * d + v[1] * trim, q[0] + n[0] * d - v[0] * trim, q[1] + n[1] * d - v[1] * trim); }
      if (b.order === 1) return par(0, 0);
      if (b.order === 3) { par(0, 0); par(gap, 0); par(-gap, 0); return; }
      var end = A[b.a].to.length === 1 || A[b.b].to.length === 1;
      if (lewis || (end && !b.ring)) { par(gap / 2, 0); par(-gap / 2, 0); return; }
      /* Nét thứ hai nằm phía tâm vòng, hoặc phía nhiều nhánh hơn. */
      var toward = 0, rg = mol.rings.filter(function (r) { return r.indexOf(b.a) >= 0 && r.indexOf(b.b) >= 0; }).sort(function (x, y) { return dbl(y) - dbl(x) || x.length - y.length; })[0];
      function dbl(r) { return r.filter(function (k, i) { var nx = r[(i + 1) % r.length]; return mol.bonds.some(function (e) { return e.order === 2 && (e.a === k && e.b === nx || e.b === k && e.a === nx); }); }).length; }
      function look(k) { toward += (X[k][0] - X[f][0]) * n[0] + (X[k][1] - X[f][1]) * n[1]; }
      if (rg) rg.forEach(look); else [b.a, b.b].forEach(function (k) { A[k].to.forEach(function (z) { if (z[0] !== b.a && z[0] !== b.b) look(z[0]); }); });
      par(0, 0); par(toward < -1e-6 ? -gap : gap, b.ring ? L * .12 : L * .09);
    });

    /* Nhãn, cặp electron, điện tích */
    A.forEach(function (a, k) {
      var x = X[k][0], y = X[k][1], b = lab[k];
      if (b) {
        var st = 'font-size: ' + fs.toFixed(1) + 'px' + (COL[a.sym] ? '; fill: ' + V.textColor(COL[a.sym]) : ''), base = y + fs * .355;
        V.text(tx, x, base, a.sym, { 'text-anchor': 'middle', class: 'k-chem-molecule__a', style: st });
        if (a.iso) V.text(tx, x - b.hw - 1, y - fs * .1, a.iso, { 'text-anchor': 'end', class: 'k-chem-molecule__a', style: 'font-size: 11px' });
        if (b.side) {
          var hx = b.side === 'e' ? x + b.hw + .5 : b.side === 'w' ? x - b.hw - .5 : x, hy = b.side === 'n' ? base - fs * .95 : b.side === 's' ? base + fs * .95 : base;
          var t = V.el('text', { x: hx, y: hy, 'text-anchor': b.side === 'e' ? 'start' : b.side === 'w' ? 'end' : 'middle', class: 'k-chem-molecule__a', style: st }, tx);
          C.svg(t, 'H' + (a.h > 1 ? a.h : ''), fs);
        }
      }
      var busy = a.to.map(function (t) { var v = u(X[k], X[t[0]]); return Math.atan2(v[1], v[0]); });
      if (b && b.side) busy.push({ e: 0, w: Math.PI, s: Math.PI / 2, n: -Math.PI / 2 }[b.side]);
      function room(step, pref) {                         // hướng còn trống nhất, theo nấc step độ
        var best = 0, bs = -1;
        for (var d = 0; d < 360; d += step) {
          var r = d * Math.PI / 180, m = busy.reduce(function (mm, q) { var z = Math.abs(Math.atan2(Math.sin(r - q), Math.cos(r - q))); return Math.min(mm, z); }, Math.PI);
          m = Math.min(m, 1.6) - (pref == null ? 0 : .06 * Math.abs(Math.atan2(Math.sin(r - pref), Math.cos(r - pref))));
          if (m > bs + 1e-6) { bs = m; best = r; }
        }
        busy.push(best);
        return best;
      }
      /* Cặp electron chia đều các khe giữa liên kết: mỗi cặp vào khe còn rộng nhất. */
      var seats = [];
      if (lewis && a.lp + a.odd) {
        var bz = busy.slice().sort(function (p, q) { return p - q; }), slots = bz.length ? bz.map(function (q, i) { return { at: q, w: (i + 1 < bz.length ? bz[i + 1] : bz[0] + 2 * Math.PI) - q, n: 0 }; }) : [{ at: -Math.PI / 2, w: 2 * Math.PI, n: 0, free: 1 }];
        for (var z = 0; z < a.lp + a.odd; z++) slots.reduce(function (m, sl) { return sl.w / (sl.n + 1) > m.w / (m.n + 1) + 1e-6 ? sl : m; }).n++;
        slots.forEach(function (sl) { for (var j = 0; j < sl.n; j++) seats.push(sl.at + sl.w * (sl.free ? j / sl.n : (j + 1) / (sl.n + 1))); });
        busy = busy.concat(seats);
      }
      for (var i = 0; i < seats.length; i++) {
        var r = seats[i], dd = fs * .72 + 2 + Math.abs(Math.cos(r)) * (b.hw - fs * .3), cx = x + Math.cos(r) * dd, cy = y + Math.sin(r) * dd, single = i >= a.lp;
        (single ? [0] : [-3.3, 3.3]).forEach(function (s) { V.el('circle', { class: 'k-chem-molecule__e', cx: (cx - Math.sin(r) * s).toFixed(2), cy: (cy + Math.cos(r) * s).toFixed(2), r: 1.9 }, tx); });
      }
      if (a.q) {
        var rq = room(15, -Math.PI / 4), dq = fs * .82 + (lewis && a.lp ? 11 : 4) + Math.abs(Math.cos(rq)) * ((b ? b.hw : 0) - fs * .3), qx = x + Math.cos(rq) * dq, qy = y + Math.sin(rq) * dq, txt = (Math.abs(a.q) > 1 ? Math.abs(a.q) : '') + (a.q > 0 ? '+' : '−');
        V.el('circle', { class: 'k-chem-molecule__q', cx: qx.toFixed(2), cy: qy.toFixed(2), r: txt.length > 1 ? 8 : 6.5 }, tx);
        V.text(tx, qx, qy + 4, txt, { 'text-anchor': 'middle', class: 'k-chem-molecule__a', style: 'font-size: 11.5px' });
      }
      if (o.numbers && a.of == null) { var rn = room(30), dn = b ? fs * .95 : 11; V.text(tx, x + Math.cos(rn) * dn, y + Math.sin(rn) * dn + 4, String(k), { 'text-anchor': 'middle', class: 'k-t-muted', style: 'font-size: 11px' }); }
    });
    return X;
  }

  function prepare(d) {
    var mol = d.smiles ? S.read(d.smiles) : S.fromAtoms(d), out = { d: d, mol: mol, view: {} };
    mol.ends = !!d.ends;
    function turn(P) {
      var a = (d.rotate || 0) * Math.PI / 180;
      return P.map(function (p) { var q = [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)]; return d.flip ? [-q[0], q[1]] : q; });
    }
    out.view.skeletal = { mol: mol, P: turn(mol.P || S.layout(mol)) };
    if (d.flip) out.view.skeletal.mol.bonds.forEach(function (b) { if (b.stereo && !b.given) b.stereo = b.stereo === 'wedge' ? 'hash' : 'wedge'; });   // soi gương thì nêm thành gạch, cấu hình giữ nguyên
    var full = S.withH(mol);
    if (full.atoms.length <= 30) out.view.lewis = { mol: full, P: turn(S.layout(full, true)) };
    Object.keys(out.view).forEach(function (k) {
      var P = out.view[k].P, xs = P.map(function (p) { return p[0]; }), ys = P.map(function (p) { return p[1]; });
      out.view[k].box = [Math.min.apply(null, xs), Math.max.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, ys)];
    });
    return out;
  }

  return Kit.dataFigure.module('k-chem-molecule', function (f) {
    var raw = f.data.molecules || [f.data], view = f.data.view || 'skeletal', cur = 0, onGroup = null, at = null;
    f.need(raw.length, '"molecules" trống.');
    var list = raw.map(prepare), some = list.some(function (m) { return m.view.lewis; });
    var small = some && !list.some(function (m) { return m.mol.bonds.some(function (b) { return m.mol.atoms[b.a].sym === 'C' && m.mol.atoms[b.b].sym === 'C'; }); });     // không có mạch C–C (H2O, CO2, NO3⁻): công thức khung không nói gì, chỉ vẽ Lewis
    if (small || (view === 'lewis' && !some)) view = small ? 'lewis' : 'skeletal';

    var facs = [], start = list.map(function (m) {
      var s = facs.length, n = m.mol.atoms.length;
      (m.d.groups || []).forEach(function (g) {
        f.need(Array.isArray(g.atoms) && g.atoms.every(function (k) { return k >= 0 && k < n; }), '"groups" · ' + (g.label || '') + ': số nguyên tử từ 0 tới ' + (n - 1) + '; bật "numbers": true để xem.');
        facs.push({ title: g.label, text: g.text || '' });
      });
      m.mol.atoms.forEach(function (_, k) { facs.push(facts(m.mol, k)); });
      return s;
    });
    var info = f.info(facs, f.data.hint || 'Bấm một nguyên tử để xem cách đếm electron của nó.');

    var out = V.ui.readouts([['f', 'Formula'], ['m', 'Molar mass'], ['u', 'Rings + π bonds']]), dd = {};
    Kit.$$('dd', out).forEach(function (n) { dd[n.dataset.k] = n; });
    var fm = list.map(function (m) { var c = S.counts(m.mol); return { f: m.d.formula || C.usual(c), q: m.mol.atoms.reduce(function (t, a) { return t + a.q; }, 0), m: V.fmt(S.mass(m.mol), 2) + ' g/mol', u: String(m.mol.rings.length + m.mol.bonds.reduce(function (t, b) { return t + b.order - 1; }, 0)) }; });
    var chips = Kit.h('div', { class: 'k-chem-stack' }, list.map(function (m) {
      return Kit.h('div', { class: 'k-btns' }, (m.d.groups || []).map(function (g, i) { return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false', onclick: function () { onGroup = onGroup === i ? null : i; at = null; paint(); } }, g.label || 'Group ' + (i + 1)); }));
    }));
    var names = list.map(function (m, i) { return m.d.name || 'Molecule ' + (i + 1); });
    function go(i) { cur = i; last = 0; onGroup = at = null; paint(); }
    var pick = list.length < 2 ? null : names.join('').length > 34 || list.length > 4
      ? Kit.h('select', { class: 'k-select', 'data-k-size': 'sm', 'aria-label': 'Molecule', onchange: function (e) { go(e.target.selectedIndex); } }, names.map(function (n) { return Kit.h('option', null, n); }))
      : f.choice({ label: 'Molecule', options: names.map(function (n, i) { return [i, n]; }), onChange: go });
    var vw = some && !small ? f.choice({ label: 'View', options: [['skeletal', 'Skeletal'], ['lewis', 'Lewis']], value: view, onChange: function (v) { view = v; paint(); } }) : null;
    var bar = Kit.h('div', { class: 'k-chem-molecule__bar' }, [pick, chips]);
    V.ui(f.fig, { head: vw ? [vw] : [], ui: [pick || facs.length && list.some(function (m) { return m.d.groups; }) ? bar : null, info, out].filter(Boolean) });

    var svg, W = 0, H = 0, last = 0;       // last: nguyên tử vừa bấm, giữ tiêu điểm khi bỏ chọn
    function fit(b, w, lewis) { return Math.min(lewis ? 64 : 60, (w - (lewis ? 60 : 72)) / Math.max(.6, b[1] - b[0]), 290 / Math.max(.6, b[3] - b[2])); }
    function paint() {
      var m = list[cur], vk = m.view[view] ? view : 'skeletal', v = m.view[vk], L = fit(v.box, W, vk === 'lewis'), had = svg && svg.contains(document.activeElement);
      if (svg) svg.remove();
      svg = V.svg(f.stage, { w: W, h: H, label: names[cur] + ', ' + fm[cur].f });
      var g = V.el('g', null, svg);
      var X = render(g, v.mol, v.P, { L: L, x: W / 2 - (v.box[0] + v.box[1]) / 2 * L, y: H / 2 + (v.box[2] + v.box[3]) / 2 * L, lewis: vk === 'lewis', groups: m.d.groups, on: onGroup, numbers: m.d.numbers, mol0: m.mol });
      var hots = [];
      m.mol.atoms.forEach(function (a, k) {
        var h = V.el('g', { class: 'k-chem-molecule__hot' }, svg), r = Math.min(L * .46, 20);
        V.el('circle', { cx: X[k][0], cy: X[k][1], r: r }, h);
        f.hot(h, { label: E.by[a.sym].name + ' ' + (k + 1), pressed: at === k, on: function () { last = k; at = at === k ? null : k; onGroup = null; paint(); } });
        h.setAttribute('tabindex', k === (at == null ? Math.min(last, m.mol.atoms.length - 1) : at) ? '0' : '-1');
        h.addEventListener('keydown', function (e) {
          var s = /^Arrow(Right|Down)$/.test(e.key) ? 1 : /^Arrow(Left|Up)$/.test(e.key) ? -1 : 0;
          if (!s) return;
          e.preventDefault(); at = last = (k + s + m.mol.atoms.length) % m.mol.atoms.length; onGroup = null; paint();
        });
        hots.push(h);
      });
      if (had) hots[at == null ? last : at].focus();
      Array.prototype.forEach.call(chips.children, function (c, i) { c.classList.toggle('is-on', i === cur); Kit.$$('button', c).forEach(function (b, j) { b.setAttribute('aria-pressed', String(i === cur && j === onGroup)); }); });
      info.show(onGroup != null ? start[cur] + onGroup : at != null ? start[cur] + (m.d.groups || []).length + at : null);
      dd.f.replaceChildren(C.html(fm[cur].f + (fm[cur].q ? '^' + Math.abs(fm[cur].q) + (fm[cur].q > 0 ? '+' : '-') : ''))); dd.m.textContent = fm[cur].m; dd.u.textContent = fm[cur].u;
    }
    f.draw(function (w) {
      W = w; H = 170;
      list.forEach(function (m) { Object.keys(m.view).forEach(function (k) { if (vw || k === view || !m.view[view]) { var b = m.view[k].box; H = Math.max(H, (b[3] - b[2]) * fit(b, w, k === 'lewis') + (k === 'lewis' ? 76 : 80)); } }); });
      H = Math.round(H);
      paint();
    });
    V.hold(out, function (snap) { list.forEach(function (_, i) { dd.f.textContent = fm[i].f; dd.m.textContent = fm[i].m; dd.u.textContent = fm[i].u; snap(); }); paint(); });
  });
});
