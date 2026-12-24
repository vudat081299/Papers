/* fields/biology/js/pedigree.js — phả hệ theo ký hiệu chuẩn (vuông nam, tròn nữ, tô kín mắc bệnh, chấm giữa mang gene), suy kiểu gene từ kiểu di truyền. figure.k-viz.k-bio-pedigree.
   JSON: { "generations": [[ { "sex": "M" | "F" | "U", "affected"?, "carrier"?, "dead"?, "proband"?, "name"?, "text"? } … ] …],   mỗi thế hệ một hàng, trái sang phải; mã người: "II-3"
           "families": [{ "parents": ["I-1", "I-2"], "children": ["II-1", …], "related"?: true }],
           "inheritance"?: "autosomal recessive" | "autosomal dominant" | "X-linked recessive" | "X-linked dominant", "allele"?: "A" }
   Người viết gọn bằng chuỗi: "M" "F" "U", thêm * mắc bệnh, + mang gene, / đã mất, > người đầu tiên được khám. Ví dụ "F*>".
   Suy kiểu gene: coi như gene biểu hiện đủ, không có đột biến mới; chỉ dùng thông tin trong phả hệ. */
Kit.define('bio-pedigree', function (Kit) {
  'use strict';
  var V = Kit.viz, ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'], S = 11, ROW = 96;
  var SEX = { M: 'Male', F: 'Female', U: 'Sex not stated' };
  /** Tập kiểu gene có thể của mỗi người: '2' = AA, '1' = Aa, '0' = aa; nam ở gene trên X: '1' (X^A Y), '0' (X^a Y). */
  function solve(P, fam, mode) {
    var X = /^x/i.test(mode), dom = /dominant/i.test(mode);
    Object.keys(P).forEach(function (k) {
      var p = P[k], all = X && p.sex === 'M' ? [0, 1] : [0, 1, 2];
      p.g = all.filter(function (g) { return (dom ? g > 0 : g === 0) === !!p.affected; });
      if (p.carrier && !(X && p.sex === 'M')) p.g = p.g.filter(function (g) { return g === 1; });
    });
    function kids(a, b, son) {       // a: bố, b: mẹ
      var ga = X ? (son ? [null] : [a]) : a === 2 ? [1] : a === 0 ? [0] : [0, 1], gb = b === 2 ? [1] : b === 0 ? [0] : [0, 1], o = [];
      ga.forEach(function (x) { gb.forEach(function (y) { o.push((x || 0) + y); }); });
      return o;
    }
    for (var turn = 0, moved = true; moved && turn < 40; turn++) {
      moved = false;
      fam.forEach(function (F) {
        var a = P[F.parents[0]], b = P[F.parents[1]], C = F.children.map(function (k) { return P[k]; });
        if (a.sex === 'F' || b.sex === 'M') { var t = a; a = b; b = t; }
        var okA = {}, okB = {}, okC = C.map(function () { return {}; });
        a.g.forEach(function (x) { b.g.forEach(function (y) {
          var sets = C.map(function (c) { var k = kids(x, y, c.sex === 'M'); return c.g.filter(function (g) { return k.indexOf(g) >= 0; }); });
          if (sets.some(function (s) { return !s.length; })) return;
          okA[x] = okB[y] = 1; sets.forEach(function (s, i) { s.forEach(function (g) { okC[i][g] = 1; }); });
        }); });
        [a, b].concat(C).forEach(function (p, i) { var ok = [okA, okB].concat(okC)[i], n = p.g.filter(function (g) { return ok[g]; }); if (n.length !== p.g.length) { p.g = n; moved = true; } });
      });
    }
    return Object.keys(P).every(function (k) { return P[k].g.length; });
  }
  /** Giữ thứ tự và khoảng cách tối thiểu, gần đích nhất (hồi quy đẳng trị). */
  function settle(t, gap) {
    var b = [];
    t.forEach(function (x, i) {
      b.push({ s: x - i * gap, n: 1 });
      while (b.length > 1 && b[b.length - 2].s / b[b.length - 2].n > b[b.length - 1].s / b[b.length - 1].n) { var l = b.pop(); b[b.length - 1].s += l.s; b[b.length - 1].n += l.n; }
    });
    var out = [];
    b.forEach(function (k) { for (var i = 0; i < k.n; i++) out.push(k.s / k.n + out.length * gap); });
    return out;
  }

  return Kit.dataFigure.module('k-bio-pedigree', function (f) {
    var d = f.data, P = {}, list = [], rows, fam = d.families || [], mode = d.inheritance || '', A = d.allele || 'A', geno = false, cur = null;
    f.need((d.generations || []).length && d.generations.length <= ROMAN.length, '"generations" cần từ một đến tám hàng người.');
    f.need(!mode || /^(autosomal|x[- ]linked) (recessive|dominant)$/i.test(mode), '"inheritance" phải là một trong: autosomal recessive, autosomal dominant, X-linked recessive, X-linked dominant. Kiểu khác thì bỏ trường này.');
    rows = d.generations.map(function (r, i) { return r.map(function (p, j) { p = typeof p === 'string' ? { sex: p[0], affected: /\*/.test(p), carrier: /\+/.test(p), dead: /\//.test(p), proband: />/.test(p) } : Object.assign({ sex: 'U' }, p); p.id = ROMAN[i] + '-' + (j + 1); p.row = i; P[p.id] = p; list.push(p); return p; }); });
    fam.forEach(function (F) { F.parents.concat(F.children || (F.children = [])).forEach(function (k) { f.need(P[k], '"families" nhắc tới "' + k + '" không có trong "generations".'); }); });
    var XL = /^x/i.test(mode);
    if (mode) f.need(solve(P, fam, mode), 'Phả hệ này không khớp với kiểu di truyền "' + mode + '".');
    function sure(p) { return mode && p.g.length === 1 && p.g[0] === 1 && !p.affected && !(XL && p.sex === 'M'); }
    function parts(p) {     // → [[chữ, chỉ số trên]…]
      var a = A.toLowerCase(), g = p.g, one = g.length === 1;
      if (XL) return p.sex === 'M' ? [['X', one ? (g[0] ? A : a) : '?'], ['Y']] : [['X', g.indexOf(0) < 0 ? A : one ? a : '?'], ['X', one ? (g[0] === 2 ? A : a) : '?']];
      return [[one ? (g[0] === 2 ? A + A : g[0] === 1 ? A + a : a + a) : g.indexOf(0) < 0 ? A + '?' : g.indexOf(2) < 0 ? '?' + a : '??']];
    }
    function words(p) { return parts(p).map(function (x) { return x[0] + (x[1] ? '^' + x[1] : ''); }).join(' '); }

    var gap = 46, X = rows.map(function (r) { return settle(r.map(function (_, i) { return i * gap; }), gap); });
    function x(id) { var p = P[id]; return X[p.row][rows[p.row].indexOf(p)]; }
    function mean(a) { return a.reduce(function (s, v) { return s + v; }, 0) / a.length; }
    for (var it = 0; it < 240; it++) {
      var pull = {};
      fam.forEach(function (F) {
        if (!F.children.length) return;
        var dx = mean(F.children.map(x)) - mean(F.parents.map(x));
        F.parents.forEach(function (k) { (pull[k] = pull[k] || []).push(dx); });
        F.children.forEach(function (k) { (pull[k] = pull[k] || []).push(-dx); });
      });
      X = rows.map(function (r, i) { return settle(r.map(function (p, j) { return X[i][j] + (pull[p.id] ? mean(pull[p.id]) * .4 : 0); }), gap); });
    }
    var all = [].concat.apply([], X), lo = Math.min.apply(null, all), span = Math.max.apply(null, all) - lo, need = span * .8 + 2 * S + 44;

    var info = f.info(list.map(function (p) {
      return { title: p.name || p.id, tag: (p.name ? p.id + ' · ' : '') + SEX[p.sex].toLowerCase() + ' · ' + (p.affected ? 'affected' : 'unaffected') + (p.carrier ? ' · carrier' : ''), text: p.text };
    }), 'Bấm một người.');
    var box = Kit.h('div', { class: 'k-bio-ped', 'data-k-scroll-x': '' });
    f.stage.appendChild(box);
    f.stage.appendChild(legend());
    V.ui(f.fig, { head: mode ? f.toggle({ label: 'Genotypes', on: false, onChange: function (v) { geno = v; f.fig.classList.toggle('is-geno', v); } }) : null, ui: info });
    function mark(g, p, cx, cy, s) {
      var a = { class: 'k-bio-ped__s' + (p.affected ? ' is-on' : '') };
      if (p.sex === 'M') V.el('rect', Object.assign(a, { x: cx - s, y: cy - s, width: 2 * s, height: 2 * s, rx: 1.5 }), g);
      else if (p.sex === 'F') V.el('circle', Object.assign(a, { cx: cx, cy: cy, r: s + .5 }), g);
      else V.el('path', Object.assign(a, { d: 'M' + cx + ' ' + (cy - s * 1.25) + 'l' + s * 1.25 + ' ' + s * 1.25 + 'l' + -s * 1.25 + ' ' + s * 1.25 + 'l' + -s * 1.25 + ' ' + -s * 1.25 + 'Z' }), g);
      if (p.carrier || p.sure) V.el('circle', { class: 'k-bio-ped__dot' + (p.carrier ? '' : ' is-geno'), cx: cx, cy: cy, r: s * .36 }, g);
      if (p.dead) V.el('line', { class: 'k-bio-ped__l', x1: cx - s * 1.5, y1: cy + s * 1.5, x2: cx + s * 1.5, y2: cy - s * 1.5 }, g);
    }
    function legend() {
      var it = [[{ sex: 'M' }, 'Male'], [{ sex: 'F' }, 'Female'], [{ sex: 'M', affected: 1 }, 'Affected']];
      if (mode && !/dominant/i.test(mode) || list.some(function (p) { return p.carrier; })) it.push([{ sex: 'F', carrier: 1 }, 'Carrier']);
      if (fam.some(function (F) { return F.related; })) it.push(['=', 'Related couple']);
      if (list.some(function (p) { return p.dead; })) it.push([{ sex: 'M', dead: 1 }, 'Deceased']);
      return Kit.h('ul', { class: 'k-legend k-legend--stage', lang: 'en' }, it.map(function (x) {
        var s = V.el('svg', { class: 'k-svg', viewBox: '0 0 20 20', width: 20, height: 20, 'aria-hidden': 'true' });
        if (x[0] === '=') V.el('path', { class: 'k-bio-ped__l', d: 'M2 8H18M2 12H18' }, s); else mark(s, x[0], 10, 10, 6.5);
        return Kit.h('li', null, [s, x[1]]);
      }));
    }
    f.draw(function (w) {
      var W = Math.max(w, need), H = rows.length * ROW - 14, k = Math.min(1.5, (W - 2 * S - 44) / Math.max(1, span)), off = 18 + (W - 18 - span * k) / 2;
      var focus = box.contains(document.activeElement) ? cur : null;
      box.replaceChildren();
      var svg = V.svg(box, { w: W, h: H, label: 'Pedigree with ' + rows.length + ' generations and ' + list.length + ' people' });
      svg.style.width = W + 'px'; svg.style.maxWidth = 'none';
      function px(id) { return off + (x(id) - lo) * k; }
      function py(id) { return 22 + P[id].row * ROW; }
      var bars = [];
      rows.forEach(function (r, i) { V.text(svg, 2, 26 + i * ROW, ROMAN[i], { class: 'k-t-muted k-t-mono' }); });
      fam.forEach(function (F) {
        var a = F.parents[0], b = F.parents[1], ax = px(a), bx = px(b), ay = py(a), by = py(b), mx = (ax + bx) / 2, my = (ay + by) / 2;
        (F.related ? [-2.2, 2.2] : [0]).forEach(function (o) { V.el('line', { class: 'k-bio-ped__l', x1: ax, y1: ay + o, x2: bx, y2: by + o }, svg); });
        if (!F.children.length) return;
        var cy = py(F.children[0]), xs = F.children.map(px), l = Math.min.apply(null, xs.concat(mx)), h = Math.max.apply(null, xs.concat(mx)), y = cy - 30;
        while (bars.some(function (q) { return q.y === y && q.l < h + 6 && q.h > l - 6; })) y -= 6;
        bars.push({ y: y, l: l, h: h });
        V.el('path', { class: 'k-bio-ped__l', d: 'M' + mx + ' ' + (my + (F.related ? 2.2 : 0)) + 'V' + y + 'M' + l + ' ' + y + 'H' + h + xs.map(function (q) { return 'M' + q + ' ' + y + 'V' + cy; }).join('') }, svg);
      });
      list.forEach(function (p, i) {
        var g = V.el('g', { class: 'k-bio-ped__p' }, svg), cx = px(p.id), cy = py(p.id);
        p.sure = sure(p);
        f.hot(g, { label: p.id + (p.name ? ', ' + p.name : '') + ', ' + SEX[p.sex].toLowerCase() + ', ' + (p.affected ? 'affected' : 'unaffected') + (mode ? ', genotype ' + words(p) : ''), pressed: cur === i, x: cx, y: cy + 8, w: 40, h: 52, on: function () {
          cur = cur === i ? null : i; Kit.$$('.k-bio-ped__p', svg).forEach(function (n, j) { n.setAttribute('aria-pressed', String(cur === j)); }); info.show(cur); } });
        V.el('circle', { class: 'k-bio-ped__ring', cx: cx, cy: cy, r: S + 7 }, g);
        mark(g, p, cx, cy, S);
        if (p.proband) V.el('path', { class: 'k-bio-ped__arrow', d: 'M' + (cx - S - 17) + ' ' + (cy + S + 1) + 'L' + (cx - S - 5) + ' ' + (cy + S - 9) + 'm-7 .5l7 -.5l-.6 7' }, g);
        V.text(g, cx, cy + S + 15, String(p.id.split('-')[1]), { class: 'k-t-muted k-bio-ped__id', 'text-anchor': 'middle' });
        if (mode) { var t = V.el('text', { class: 'k-bio-ped__g', x: cx, y: cy + S + 16, 'text-anchor': 'middle' }, g); parts(p).forEach(function (q, m) { V.el('tspan', { text: q[0], dy: m && parts(p)[0][1] ? 4 : 0 }, t); if (q[1]) V.el('tspan', { text: q[1], dy: -4, class: 'k-bio-ped__sup' }, t); }); }
        if (focus === i) g.focus({ preventScroll: true });
      });
    }, { max: 820 });
  });
});
