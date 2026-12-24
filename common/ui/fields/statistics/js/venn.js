/* fields/statistics/js/venn.js — Venn diagram: hai hoặc ba biến cố; hỏi A ∩ B, A ∪ B, phần bù, đúng một, và xác suất có điều kiện. figure.k-viz.k-stat-venn.
   JSON: { "sets": ["Even", "At least 4"], "regions": {"A": …, "B": …, "AB": …, "none": …} } — mỗi vùng là một số (xác suất, số đếm) hoặc danh sách tên phần tử.
         Khoá: chữ cái theo thứ tự của "sets" (A, B, C); "A" là phần CHỈ thuộc A, "AB" chỉ thuộc A và B, "none" ở ngoài. Thiếu khoá: 0.
         Hoặc "given": {"A": .5, "B": .4, "AB": .2, …} — P cả vòng, P phần giao (bao hàm – loại trừ); phần ngoài là 1 − tổng.
         Vùng ghi bằng xác suất mà bỏ "none" thì phần ngoài cũng tự nhận phần còn lại của 1.
         "event"?: khoá trong OPS (mặc định "A&B"), "when"?: "A" | "B" | "C" */
Kit.define('stat-venn', function (Kit) {
  'use strict';
  var V = Kit.viz, S = Kit.stat, KEYS = { 2: ['A', 'B', 'AB', 'none'], 3: ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC', 'none'] };
  function has(k, L) { return k !== 'none' && k.indexOf(L) >= 0; }
  function size(k) { return k === 'none' ? 0 : k.length; }
  function ops(n) {
    var A = function (k) { return has(k, 'A'); }, B = function (k) { return has(k, 'B'); }, D = function (k) { return has(k, 'C'); };
    var two = [['A', 'A', A], ['B', 'B', B], ['A&B', 'A ∩ B', function (k) { return A(k) && B(k); }], ['A|B', 'A ∪ B', function (k) { return A(k) || B(k); }], ['notA', 'Aᶜ', function (k) { return !A(k); }], ['A-B', 'A \\ B', function (k) { return A(k) && !B(k); }], ['one', 'Exactly one', function (k) { return size(k) === 1; }], ['none', '(A ∪ B)ᶜ', function (k) { return !size(k); }]];
    if (n === 2) return two;
    return [two[0], two[1], ['C', 'C', D], two[2], ['A&C', 'A ∩ C', function (k) { return A(k) && D(k); }], ['B&C', 'B ∩ C', function (k) { return B(k) && D(k); }], ['A&B&C', 'A ∩ B ∩ C', function (k) { return size(k) === 3; }], ['A|B|C', 'A ∪ B ∪ C', function (k) { return size(k) > 0; }], ['A&(B|C)', 'A ∩ (B ∪ C)', function (k) { return A(k) && (B(k) || D(k)); }],
      two[4], ['one', 'Exactly one', two[6][2]], ['two', 'Exactly two', function (k) { return size(k) === 2; }], ['atleast2', 'At least two', function (k) { return size(k) > 1; }], ['none', 'None of them', two[7][2]]];
  }

  return Kit.dataFigure.module('k-stat-venn', function (f) {
    var d = f.data, sets = d.sets, n = Array.isArray(sets) ? sets.length : 0, R = {}, names = {}, total = 0, lists = false;
    f.need(n === 2 || n === 3, '"sets" cần hai hoặc ba tên biến cố.');
    var keys = KEYS[n], src = d.regions || d.given, OPS = ops(n), LET = ['A', 'B', 'C'].slice(0, n);
    f.need(src && typeof src === 'object' && !Array.isArray(src), 'Cần "regions" (từng vùng rời nhau) hoặc "given" (cả vòng và các phần giao).');
    Object.keys(src).forEach(function (k) { f.need(keys.indexOf(k) >= 0, 'Không có vùng "' + k + '". Dùng: ' + keys.join(', ') + '.'); });
    if (d.regions) {
      keys.forEach(function (k) {
        var v = src[k] == null ? 0 : src[k];
        f.need(Array.isArray(v) || S.isNum(v) && v >= 0, 'Vùng "' + k + '" cần số không âm hoặc danh sách phần tử.');
        if (Array.isArray(v)) { lists = true; names[k] = v.map(String); v = v.length; }
        R[k] = v; total += v;
      });
      if (!lists && keys.every(function (k) { return R[k] <= 1; }) && keys.some(function (k) { return R[k] % 1; })) {   // xác suất, không phải số đếm: phải đủ 1
        if (src.none == null && total < 1) { R.none = +(1 - total).toPrecision(12); total = 1; }
        f.need(Math.abs(total - 1) < 1e-6, 'Xác suất của mọi vùng cộng lại bằng ' + S.num(total) + ', phải bằng 1.');
      }
    } else {
      var g = function (k) { return src[k] || 0; };
      keys.forEach(function (k) { if (k !== 'none') f.need(S.isNum(src[k]) && src[k] >= 0 && src[k] <= 1, '"given" cần đủ ' + keys.slice(0, -1).join(', ') + ', mỗi số từ 0 tới 1.'); });
      if (n === 2) { R.AB = g('AB'); R.A = g('A') - g('AB'); R.B = g('B') - g('AB'); }
      else { R.ABC = g('ABC'); R.AB = g('AB') - g('ABC'); R.AC = g('AC') - g('ABC'); R.BC = g('BC') - g('ABC'); R.A = g('A') - R.AB - R.AC - R.ABC; R.B = g('B') - R.AB - R.BC - R.ABC; R.C = g('C') - R.AC - R.BC - R.ABC; }
      R.none = 1 - V.sum(keys.slice(0, -1).map(function (k) { return R[k]; })); total = 1;
      keys.forEach(function (k) { R[k] = +R[k].toPrecision(12); if (Math.abs(R[k]) < 1e-12) R[k] = 0; f.need(R[k] >= 0, 'Các số trong "given" mâu thuẫn nhau: vùng "' + k + '" ra ' + S.num(R[k]) + '. Phần giao không được lớn hơn từng vòng, và hợp không được quá 1.'); });
    }
    f.need(total > 0, 'Tổng mọi vùng bằng 0.');
    var prob = Math.abs(total - 1) < 1e-9 && !lists, ev = d.event || 'A&B', when = d.when || '';
    f.need(OPS.some(function (o) { return o[0] === ev; }), '"event" cần là một trong: ' + OPS.map(function (o) { return o[0]; }).join(', ') + '.');
    f.need(!when || LET.indexOf(when) >= 0, '"when" cần là ' + LET.join(', ') + '.');

    var line = S.line(f.stage), pic = Kit.h('div', { class: 'k-stat-pic' }); f.stage.appendChild(pic);
    var se = S.select({ label: 'Event', value: ev, options: OPS.map(function (o) { return [o[0], o[1]]; }), on: function (v) { ev = v; mine = null; board.paint(); } });
    var sw = S.select({ label: 'Given', value: when, options: [['', 'Nothing']].concat(LET.map(function (L, i) { return [L, L + ': ' + sets[i]]; })), on: function (v) { when = v; board.paint(); } }), mine = null;
    var out = V.ui.readouts(LET.map(function (L) { return [L, 'P(' + L + ')']; }).concat(n === 2 ? [['mul', 'P(A) · P(B)'], ['ind', 'Independent?']] : [['ind', 'All independent?']]));
    V.ui(f.fig, { ui: [V.ui.controls([se.el, sw.el]), out] });
    function sum(fn) { return V.sum(keys.filter(fn).map(function (k) { return R[k]; })); }
    /* Độc lập: mọi giao bằng tích */
    var pL = LET.map(function (L) { return sum(function (k) { return has(k, L); }) / total; });
    function indep() {
      function eq(a, b) { return Math.abs(a - b) < 1e-9; }
      function both(i, j) { return eq(sum(function (k) { return has(k, LET[i]) && has(k, LET[j]); }) / total, pL[i] * pL[j]); }
      return n === 2 ? both(0, 1) : both(0, 1) && both(0, 2) && both(1, 2) && eq(sum(function (k) { return size(k) === 3; }) / total, pL[0] * pL[1] * pL[2]);
    }
    LET.forEach(function (L, i) { V.put(Kit.$('[data-k=' + L + ']', out), S.num(pL[i])); });
    if (n === 2) V.put(Kit.$('[data-k=mul]', out), S.num(pL[0] * pL[1]));
    V.put(Kit.$('[data-k=ind]', out), indep() ? 'Yes' : 'No');

    /* Dáng vòng: hai biến cố xung khắc thì rời nhau, biến cố con thì lồng nhau, còn lại dáng chuẩn (không theo tỉ lệ) */
    function circles(w, h) {
      var cx = w / 2, cy = h / 2 + 6, r;
      if (n === 3) { r = Math.min(h * .275, w * .235); return [[cx - r * .62, cy - r * .5, r], [cx + r * .62, cy - r * .5, r], [cx, cy + r * .56, r]]; }
      r = Math.min(h * .37, w * .245);
      if (R.AB === 0 && R.A && R.B) r = Math.min(r, w * .215);
      if (R.AB === 0 && R.A && R.B) return [[cx - r * 1.12, cy, r], [cx + r * 1.12, cy, r]];
      if (R.A === 0 && R.B && R.AB) return [[cx - r * .2, cy, r * .56], [cx + r * .1, cy, r * 1.1]];
      if (R.B === 0 && R.A && R.AB) return [[cx - r * .1, cy, r * 1.1], [cx + r * .2, cy, r * .56]];
      return [[cx - r * .6, cy, r], [cx + r * .6, cy, r]];
    }
    function spots(c, w, h) {   // chỗ đặt số của từng vùng
      if (n === 3) {
        var m = [(c[0][0] + c[1][0]) / 2, (c[0][1] * 2 + c[2][1]) / 3], r = c[0][2];
        return { A: [c[0][0] - r * .42, c[0][1] - r * .22], B: [c[1][0] + r * .42, c[1][1] - r * .22], C: [c[2][0], c[2][1] + r * .45], AB: [m[0], c[0][1] - r * .32], AC: [c[0][0] - r * .02, m[1] + r * .34], BC: [c[1][0] + r * .02, m[1] + r * .34], ABC: [m[0], m[1] + r * .02] };
      }
      var a = c[0], b = c[1];
      if (a[2] !== b[2]) { var inn = a[2] < b[2] ? a : b, o = a[2] < b[2] ? b : a, s = a[2] < b[2] ? 1 : -1; return { AB: [inn[0], inn[1]], A: [o[0] + s * -1 * o[2] * -.62 * -1, o[1]], B: [o[0] + s * o[2] * .66, o[1]] }; }
      return { A: [a[0] - a[2] * (R.AB || !R.A || !R.B ? .4 : 0), a[1]], B: [b[0] + b[2] * (R.AB || !R.A || !R.B ? .4 : 0), b[1]], AB: [(a[0] + b[0]) / 2, a[1]] };
    }
    var board = S.board(f, pic, { h: function (w) { return n === 3 ? (w < 420 ? 320 : 360) : (w < 420 ? 250 : 290); }, label: 'Venn diagram', paint: paint });
    function paint(svg, w, h) {
      var W = Math.min(w, 620), ox = (w - W) / 2, C = circles(W, h).map(function (c) { return [c[0] + ox, c[1], c[2]]; }), at = spots(C, W, h), op = OPS.filter(function (o) { return o[0] === ev; })[0];
      function inEv(k) { return mine ? mine.indexOf(k) >= 0 : op[2](k); }
      function inWhen(k) { return !when || has(k, when); }
      var nested = n === 2 && C[0][2] !== C[1][2], apart = n === 2 && R.AB === 0 && R.A && R.B;
      var draws = keys.filter(function (k) { return !(k === 'AB' && apart || nested && (C[0][2] < C[1][2] ? k === 'A' : k === 'B')); });
      function ring(c) { return 'M' + (c[0] - c[2]) + ',' + c[1] + 'a' + c[2] + ',' + c[2] + ' 0 1 0 ' + 2 * c[2] + ',0a' + c[2] + ',' + c[2] + ' 0 1 0 ' + -2 * c[2] + ',0Z'; }
      var frame = 'M' + (ox + 11) + ',7h' + (W - 22) + 'a10,10 0 0 1 10,10v' + (h - 29) + 'a10,10 0 0 1 -10,10h' + -(W - 22) + 'a10,10 0 0 1 -10,-10v' + -(h - 29) + 'a10,10 0 0 1 10,-10Z', defs = V.defs(svg);
      function region(k, attrs) {   // giao của các vòng chứa nó và phần ngoài các vòng còn lại: cắt lồng nhau
        var g = svg, id;
        C.forEach(function (c, i) { id = Kit.uid('k-venn'); V.el('path', { d: has(k, LET[i]) ? ring(c) : frame + ring(c), 'clip-rule': 'evenodd' }, V.el('clipPath', { id: id }, defs)); g = V.el('g', { 'clip-path': 'url(#' + id + ')' }, g); });
        return V.el('path', Object.assign({ d: frame }, attrs), g);
      }
      var hatch = null;
      draws.forEach(function (k) {
        var e = inEv(k), q = inWhen(k), fill = e && q ? V.tint('c1', 52) : !q ? V.tint('viz-axis', 17) : k === 'none' ? V.css('viz-card') : V.tint('c1', 7), p = region(k, { fill: fill, class: 'k-stat-venn__area' });
        p.addEventListener('click', function () { toggle(k); });
        if (!R[k] && k !== 'none' && q) {   // vùng rỗng: gạch chéo như quy ước sách
          if (!hatch) { hatch = Kit.uid('k-venn'); var pat = V.el('pattern', { id: hatch, width: 7, height: 7, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs); V.el('line', { x1: 1, x2: 1, y1: 0, y2: 7, stroke: V.css('viz-axis'), 'stroke-width': 1 }, pat); }
          region(k, { fill: 'url(#' + hatch + ')', 'pointer-events': 'none' });
        }
      });
      V.el('path', { d: frame, fill: 'none', stroke: V.css('viz-edge'), 'pointer-events': 'none' }, svg);
      C.forEach(function (c, i) { var on = when === LET[i]; V.el('circle', { cx: c[0], cy: c[1], r: c[2], fill: 'none', stroke: V.css(on ? 'c2' : 'viz-4'), 'stroke-width': on ? 3 : 1.8, 'pointer-events': 'none' }, svg); });
      /* Tên vòng */
      C.forEach(function (c, i) {
        var up = i < 2, small = nested && c[2] === Math.min(C[0][2], C[1][2]), y = small ? c[1] - c[2] - 5 : up ? c[1] - c[2] - 7 : c[1] + c[2] * .2, x = n === 3 && !up ? c[0] + c[2] + 8 : n === 3 ? c[0] + (i ? 1 : -1) * c[2] * .35 : small ? c[0] : c[0] + (nested ? 0 : (i ? 1 : -1) * c[2] * .2), room = n === 3 && !up ? ox + W - x - 6 : W * .44;
        var t = V.text(svg, x, y, '', { 'text-anchor': n === 3 && !up ? 'start' : 'middle', class: 'k-t-halo', style: 'pointer-events: none' });
        V.el('tspan', { 'font-weight': 700, text: LET[i] + '  ' }, t); if (sets[i] !== LET[i]) V.el('tspan', { text: S.cut(sets[i], room - 16) }, t); if (sets[i].length * 6.4 > room - 16) V.el('title', { text: sets[i] }, t);
      });
      at.none = [ox + W - 14, h - 16];
      draws.forEach(function (k) {
        var p = at[k], e = inEv(k) && inWhen(k), str = names[k] ? names[k].join(', ') : S.num(R[k]), long = names[k] && str.length * 7 > C[0][2] * (size(k) > 1 ? .75 : 1);
        if (long) str = names[k].length + ' items';
        var g = V.el('g', { 'data-key': k, class: inWhen(k) ? null : 'is-dim' }, svg), tw = str.length * 7.4 + 14, x = k === 'none' ? p[0] - tw / 2 : p[0];
        V.el('rect', { x: x - tw / 2, y: p[1] - 12, width: tw, height: 24, rx: 12, fill: 'transparent' }, g);
        V.text(g, x, p[1] + 5, str, { 'text-anchor': 'middle', class: e ? 'k-t-strong' : null, style: 'font-size: calc(14px * var(--k-fk, 1))' });
        if (long) V.el('title', { text: names[k].join(', ') }, g);
        f.hot(g, { label: 'Region ' + (k === 'none' ? 'outside every circle' : 'only in ' + k.split('').join(' and ')) + ': ' + str, pressed: inEv(k), x: x, y: p[1], w: tw, h: 26, on: function () { toggle(k); } });
      });
      var base = sum(inWhen), hit = sum(function (k) { return inEv(k) && inWhen(k); }), nm = mine ? 'selected' : op[1], bar = when ? ' | ' + when : '';
      line.say(base ? ['P(' + nm + bar + ') = ' + (when || !prob ? S.num(hit) + ' / ' + S.num(base) + ' = ' : ''), Kit.h('b', null, S.num(hit / base))] : 'P(' + when + ') = 0: no conditional probability');
      svg.setAttribute('aria-label', 'Venn diagram of ' + sets.join(', ') + '. P(' + nm + bar + ') = ' + (base ? S.num(hit / base) : 'undefined'));
    }
    function toggle(k) {
      var op = OPS.filter(function (o) { return o[0] === ev; })[0];
      if (!mine) mine = keys.filter(op[2]);
      var i = mine.indexOf(k); if (i < 0) mine.push(k); else mine.splice(i, 1);
      var same = OPS.filter(function (o) { return keys.every(function (q) { return o[2](q) === mine.indexOf(q) >= 0; }); })[0];
      if (same) { ev = same[0]; mine = null; se.select.value = ev; }
      board.paint();
    }
  });
});
