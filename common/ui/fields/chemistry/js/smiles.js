/* fields/chemistry/js/smiles.js — SMILES → nguyên tử, liên kết, H ẩn, cặp electron, toạ độ 2-D, nêm / gạch. Phần tính của molecule.js. Kit.chemSmiles.
   read(smiles) → mol; fromAtoms({atoms: [["C", x, y, điện tích?, số H?]…], bonds: [[i, j, bậc?, "wedge" | "hash"?]…]}) → mol có sẵn toạ độ.
   mol = {atoms: [{sym, q, h, lp, bonds, ring…}], bonds: [{a, b, order, stereo}], rings}. layout(mol, lewis) → [[x, y]…], dài liên kết = 1, trục y hướng LÊN.
   withH(mol) → mol mới có H viết rõ (cho công thức Lewis).
   Đọc được: nhánh, vòng, thơm (đổi ra liên kết đôi đơn xen kẽ), ngoặc vuông (điện tích, H, đồng vị), @ / @@, / và \. Không vẽ được vòng bắc cầu: dùng atoms + bonds. */
Kit.define('chem-smiles', function (Kit) {
  'use strict';
  var E = Kit.chemElements, VAL = { B: [3], C: [4], N: [3, 5], O: [2], P: [3, 5], S: [2, 4, 6], F: [1], Cl: [1, 3, 5, 7], Br: [1, 3, 5, 7], I: [1, 3, 5, 7] };
  var VE = function (sym) { var e = E.by[sym]; return e.sym === 'He' ? 2 : e.group > 12 ? e.group - 10 : e.group || 0; };   // số electron hoá trị (nguyên tố nhóm chính)
  var RAD = Math.PI / 180, dead = 1e-6;
  var RIGID = 'Hệ vòng này không trải phẳng được (vòng bắc cầu, vòng lớn): cho toạ độ bằng "atoms" và "bonds".';
  function Bad(m) { return { bad: m }; }

  function read(src) {
    var s = String(src).trim(), atoms = [], bonds = [], stack = [], prev = -1, ord = null, dir = 0, open = {}, i = 0, m;
    f(s.length, 'SMILES trống.');
    function f(ok, msg) { if (!ok) throw Bad('SMILES "' + src + '": ' + msg); }
    function join(a, b, o, d) { bonds.push({ a: a, b: b, order: o || (atoms[a].arom && atoms[b].arom ? 1.5 : 1), dir: d || 0 }); }
    function atom(o) {
      o.nb = []; o.hAt = prev >= 0 ? 1 : 0; atoms.push(o);
      var k = atoms.length - 1;
      if (prev >= 0) { join(prev, k, ord, dir); atoms[prev].nb.push(k); o.nb.push(prev); }
      if (o.hx) o.nb.push('H');
      prev = k; ord = null; dir = 0;
    }
    while (i < s.length) {
      var c = s[i], r = s.slice(i);
      if ((m = /^\[(\d*)([A-Z][a-z]?|[bcnops]|se|as)(@{0,2})(H\d*)?([+-]\d+|\++|-+)?(?::\d+)?\]/.exec(r))) {
        var sym = m[2][0].toUpperCase() + m[2].slice(1), q = m[5] ? (/\d/.test(m[5]) ? +m[5] : m[5].length * (m[5][0] === '+' ? 1 : -1)) : 0;
        f(E.by[sym], 'không có nguyên tố ' + sym + '.');
        atom({ sym: sym, arom: /^[a-z]/.test(m[2]), q: q, h: m[4] ? +(m[4].slice(1) || 1) : 0, iso: m[1] || null, chir: m[3], hx: !!m[4], fixed: true });
        i += m[0].length;
      } else if ((m = /^(Cl|Br|[BCNOPSFI]|[bcnops])/.exec(r))) { atom({ sym: m[0][0].toUpperCase() + m[0].slice(1), arom: /^[a-z]/.test(m[0]), q: 0, h: 0 }); i += m[0].length; }
      else if (c === '(') { stack.push(prev); i++; }
      else if (c === ')') { f(stack.length, 'thừa dấu )'); prev = stack.pop(); i++; }
      else if (/[-=#:$]/.test(c)) { ord = { '-': 1, '=': 2, '#': 3, ':': 1.5, $: 4 }[c]; i++; }
      else if (c === '/' || c === '\\') { dir = c === '/' ? 1 : -1; i++; }
      else if (c === '.') { prev = -1; ord = null; i++; }
      else if ((m = /^(%\d\d|\d)/.exec(r))) {
        f(prev >= 0, 'số vòng đứng trước nguyên tử.');
        var id = m[0], hit = open[id];
        if (hit) {
          join(hit.a, prev, ord || hit.o, dir ? -dir : hit.d); bonds[bonds.length - 1].close = true;
          atoms[hit.a].nb[hit.at] = prev; atoms[prev].nb.push(hit.a); delete open[id];
        } else { open[id] = { a: prev, o: ord, d: dir, at: atoms[prev].nb.length }; atoms[prev].nb.push(null); }
        ord = null; dir = 0; i += id.length;
      } else f(false, 'không đọc được "' + c + '".');
    }
    f(!stack.length, 'thiếu dấu )'); f(!Object.keys(open).length, 'vòng chưa đóng.');
    var mol = { atoms: atoms, bonds: bonds };
    kekule(mol, f);
    atoms.forEach(function (a, k) {
      if (a.fixed) return;
      var sum = orders(mol, k), v = (VAL[a.sym] || [0]).filter(function (x) { return x >= sum; })[0];
      f(v != null, a.sym + ' có quá nhiều liên kết (' + sum + ').');
      a.h = v - sum;
    });
    return finish(mol);
  }
  function orders(mol, k) { return mol.bonds.reduce(function (n, b) { return n + (b.a === k || b.b === k ? b.order : 0); }, 0); }
  /** Vòng thơm → đơn đôi xen kẽ: ghép cặp các nguyên tử còn thiếu một liên kết pi. */
  function kekule(mol, f) {
    var A = mol.atoms, ar = mol.bonds.filter(function (b) { return b.order === 1.5; }), need = {};
    if (!ar.length) return;
    A.forEach(function (a, k) {
      if (!a.arom) return;
      var bs = mol.bonds.filter(function (b) { return b.a === k || b.b === k; }), deg = bs.length + a.h, exo = bs.some(function (b) { return b.order === 2; });
      if (exo || a.sym === 'O' || a.sym === 'S' || a.sym === 'Se') need[k] = false;
      else if (a.sym === 'C') need[k] = a.q >= 0 || deg < 3;
      else need[k] = a.q > 0 ? true : deg < 3;       // N pyridine cần, N pyrrole (có H hoặc ba liên kết) không
    });
    ar.forEach(function (b) { b.order = 1; });
    var left = Object.keys(need).filter(function (k) { return need[k]; }).map(Number), used = {};
    function go() {
      var k = left.filter(function (x) { return !used[x]; })[0];
      if (k == null) return true;
      for (var i = 0; i < ar.length; i++) {
        var b = ar[i], o = b.a === k ? b.b : b.b === k ? b.a : -1;
        if (o < 0 || used[o] || !need[o]) continue;
        used[k] = used[o] = true; b.order = 2;
        if (go()) return true;
        used[k] = used[o] = false; b.order = 1;
      }
      return false;
    }
    f(go(), 'vòng thơm không xếp được liên kết đôi; kiểm lại [nH], điện tích.');
  }
  /** Cặp electron riêng, danh sách kề, vòng. */
  function finish(mol) {
    var A = mol.atoms;
    A.forEach(function (a) { a.to = []; });
    mol.bonds.forEach(function (b, i) { A[b.a].to.push([b.b, i]); A[b.b].to.push([b.a, i]); });
    A.forEach(function (a, k) {
      a.sum = orders(mol, k) + a.h;
      a.free = /[df]/.test(E.by[a.sym].block) ? 0 : Math.max(0, VE(a.sym) - a.q - a.sum);      // electron không liên kết; kim loại nhóm d, f không vẽ cặp electron
      a.lp = Math.floor(a.free / 2); a.odd = a.free % 2;
      a.rings = 0;
    });
    var seen = {}, comp = 0;
    A.forEach(function (_, s) {
      if (seen[s]) return;
      comp++; seen[s] = 1;
      for (var q = [s]; q.length;) A[q.pop()].to.forEach(function (t) { if (!seen[t[0]]) { seen[t[0]] = 1; q.push(t[0]); } });
    });
    mol.rings = smallest(mol, mol.bonds.length - A.length + comp);
    mol.rings.forEach(function (r) { r.forEach(function (k, i) { A[k].rings++; var n = r[(i + 1) % r.length]; A[k].to.forEach(function (t) { if (t[0] === n) mol.bonds[t[1]].ring = true; }); }); });
    mol.parts = comp;
    return mol;
  }

  /** n vòng nhỏ nhất độc lập (SSSR): ứng viên là đường ngắn nhất từ mỗi nguyên tử tới hai đầu mỗi liên kết; nhận từ nhỏ tới lớn, bỏ vòng là tổng các vòng đã nhận. */
  function smallest(mol, n) {
    var A = mol.atoms, cand = [], keys = {}, deg = A.map(function (a) { return a.to.length; }), cut = [], out = [], basis = [];
    if (n < 1) return out;
    deg.forEach(function (d, k) { if (d < 2) cut.push(k); });
    while (cut.length) { var c = cut.pop(); deg[c] = 0; A[c].to.forEach(function (t) { if (deg[t[0]] > 1 && --deg[t[0]] === 1) cut.push(t[0]); }); }      // tỉa mạch nhánh
    A.forEach(function (_, v) {
      if (!deg[v]) return;
      var from = {}, q = [v]; from[v] = -1;
      for (var h = 0; h < q.length; h++) A[q[h]].to.forEach(function (t) { if (deg[t[0]] && from[t[0]] == null) { from[t[0]] = q[h]; q.push(t[0]); } });
      function path(k) { var p = []; for (; k !== -1; k = from[k]) p.push(k); return p; }
      mol.bonds.forEach(function (b) {
        if (from[b.a] == null || from[b.b] == null || from[b.a] === b.b || from[b.b] === b.a) return;
        var x = path(b.a), y = path(b.b);
        if (y.some(function (k) { return k !== v && x.indexOf(k) >= 0; })) return;
        var r = x.concat(y.slice(0, -1).reverse()), id = r.slice().sort().join();
        if (!keys[id]) { keys[id] = 1; cand.push(r); }
      });
    });
    cand.sort(function (x, y) { return x.length - y.length; });
    for (var i = 0; i < cand.length && out.length < n; i++) {
      var e = {}, r = cand[i];
      r.forEach(function (k, j) { var nx = r[(j + 1) % r.length]; A[k].to.forEach(function (t) { if (t[0] === nx) e[t[1]] = 1; }); });
      basis.forEach(function (b) { if (e[b.lead]) Object.keys(b.e).forEach(function (k) { if (e[k]) delete e[k]; else e[k] = 1; }); });
      var lead = Object.keys(e)[0];
      if (lead != null) { basis.push({ lead: lead, e: e }); out.push(r); }
    }
    return out;
  }

  function counts(mol) {
    var c = {};
    mol.atoms.forEach(function (a) { c[a.sym] = (c[a.sym] || 0) + 1; if (a.h) c.H = (c.H || 0) + a.h; });
    return c;
  }
  /** Khối lượng mol; nguyên tử có số khối ([2H], [13C]) tính theo đồng vị ấy. */
  var ISO = { H2: 2.0141, H3: 3.0160, C13: 13.0034, C14: 14.0032, N15: 15.0001, O17: 16.9991, O18: 17.9992 };
  function mass(mol) { return mol.atoms.reduce(function (m, a) { return m + (a.iso ? ISO[a.sym + a.iso] || +a.iso : E.by[a.sym].a) + a.h * E.by.H.a; }, 0); }
  function withH(mol) {
    var m = { atoms: mol.atoms.map(function (a) { return { sym: a.sym, q: a.q, h: 0, nb: (a.nb || []).slice(), iso: a.iso, chir: '' }; }), bonds: mol.bonds.map(function (b) { return { a: b.a, b: b.b, order: b.order, dir: b.dir }; }) };
    mol.atoms.forEach(function (a, k) { for (var i = 0; i < a.h; i++) { m.atoms.push({ sym: 'H', q: 0, h: 0, nb: [k], of: k }); m.bonds.push({ a: k, b: m.atoms.length - 1, order: 1, dir: 0 }); } });
    return finish(m);
  }

  /* ---- Toạ độ ---- */
  function rot(p, a) { var c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; }
  function sub(p, q) { return [p[0] - q[0], p[1] - q[1]]; }
  function add(p, q) { return [p[0] + q[0], p[1] + q[1]]; }
  function dist(p, q) { return Math.hypot(p[0] - q[0], p[1] - q[1]); }
  function ang(p) { return Math.atan2(p[1], p[0]); }
  function mirror(p, a, b) { var d = sub(b, a), t = ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] * d[0] + d[1] * d[1]); return [2 * (a[0] + t * d[0]) - p[0], 2 * (a[1] + t * d[1]) - p[1]]; }

  /** Đặt một hệ vòng: vòng đầu là đa giác đều, vòng sau dựng trên cạnh chung. */
  function ringSystem(mol, start) {
    var R = mol.rings, todo = R.map(function (_, i) { return i; }), pos = {}, sys = [];
    function polygon(r, i0, p, q, away) {      // r[i0] ở p, r[i0+1] ở q; phía tâm: ngược với điểm away
      var n = r.length, side = dist(p, q), h = side / 2 / Math.tan(Math.PI / n), mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], u = [(q[0] - p[0]) / side, (q[1] - p[1]) / side], nrm = [-u[1], u[0]];
      if (away && (away[0] - mid[0]) * nrm[0] + (away[1] - mid[1]) * nrm[1] > 0) nrm = [-nrm[0], -nrm[1]];
      var c = [mid[0] + nrm[0] * h, mid[1] + nrm[1] * h], sg = (p[0] - c[0]) * (q[1] - c[1]) - (p[1] - c[1]) * (q[0] - c[0]) > 0 ? 1 : -1;
      return r.map(function (_, j) { return add(c, rot(sub(p, c), sg * 2 * Math.PI * ((j - i0 + n) % n) / n)); });
    }
    function put(k) {
      var r = R[k], n = r.length, on = r.map(function (a) { return !!pos[a]; }), pts, i, cnt = on.filter(Boolean).length;
      if (!cnt) { var rad = .5 / Math.sin(Math.PI / n); pts = r.map(function (_, j) { return rot([rad, 0], Math.PI / 2 + 2 * Math.PI * j / n); }); }
      else {
        for (i = 0; i < n; i++) if (on[i] && on[(i + 1) % n]) break;
        if (i < n) {
          var a = r[i], b = r[(i + 1) % n], other = sys.filter(function (s) { return R[s].indexOf(a) >= 0 && R[s].indexOf(b) >= 0; })[0];
          if (other == null) throw Bad(RIGID);
          var c = R[other].reduce(function (t, x) { return add(t, pos[x]); }, [0, 0]).map(function (v) { return v / R[other].length; });
          pts = polygon(r, i, pos[a], pos[b], c);
        } else {                                  // spiro: chung đúng một nguyên tử
          i = on.indexOf(true);
          var p0 = pos[r[i]], nb = mol.atoms[r[i]].to.filter(function (t) { return pos[t[0]]; }), out = nb.reduce(function (t, x) { return add(t, sub(p0, pos[x[0]])); }, [0, 0]), rr = .5 / Math.sin(Math.PI / n), L = Math.hypot(out[0], out[1]) || 1, cc = add(p0, [out[0] / L * rr, out[1] / L * rr]);
          pts = r.map(function (_, j) { return add(cc, rot(sub(p0, cc), 2 * Math.PI * (j - i) / n)); });
        }
      }
      r.forEach(function (a, j) {
        if (pos[a] && dist(pos[a], pts[j]) > .08) throw Bad(RIGID);
        if (!pos[a]) pos[a] = pts[j];
      });
      sys.push(k);
    }
    var first = todo.filter(function (k) { return R[k].indexOf(start) >= 0; })[0];
    put(first); todo.splice(todo.indexOf(first), 1);
    for (var more = true; more;) {
      more = false;
      var best = -1, bn = 0;
      todo.forEach(function (k) { var n = R[k].filter(function (a) { return pos[a]; }).length; if (n > bn) { bn = n; best = k; } });
      if (best >= 0) { put(best); todo.splice(todo.indexOf(best), 1); more = true; }
    }
    return pos;
  }

  function layout(mol, lewis) {
    var A = mol.atoms, P = [], size = {}, shift = 0;
    function weight(k, from) {                    // số nguyên tử phía bên kia
      var key = k + '<' + from;
      if (size[key]) return size[key];
      var seen = {}, q = [k], n = 0; seen[from] = seen[k] = 1;
      while (q.length) { var x = q.pop(); n += A[x].sym === 'H' ? .2 : 1; A[x].to.forEach(function (t) { if (!seen[t[0]]) { seen[t[0]] = 1; q.push(t[0]); } }); }
      return (size[key] = n);
    }
    function linear(k) { var o = A[k].to.map(function (t) { return mol.bonds[t[1]].order; }); return o.length === 2 && (o[0] === 3 || o[1] === 3 || (o[0] === 2 && o[1] === 2)) && !A[k].lp; }
    /* Góc các nhánh so với hướng "tiếp tục đi thẳng", nhánh nặng nhất trước. */
    function fan(k, n, turn) {
      var a = A[k], dom = a.to.length + a.lp;
      if (a.to.length === 1 || !n) return [0];
      if (linear(k)) return [0];
      if (a.to.length === 2) return [turn * 60];
      if (a.to.length === 3) return lewis && dom === 4 ? [0, turn * 90] : [turn * 60, -turn * 60];
      if (a.to.length === 4) return [0, turn * 90, -turn * 90];
      return Array.apply(null, Array(n)).map(function (_, i) { return 180 - 360 * (i + 1) / a.to.length; });
    }
    function placeRing(k, at, dirIn) {            // cả hệ vòng, cứng; dirIn: hướng từ cha tới k
      var L = ringSystem(mol, k), out = [0, 0];
      A[k].to.forEach(function (t) { if (L[t[0]]) out = add(out, sub(L[k], L[t[0]])); });
      var turnBy = dirIn == null ? 0 : dirIn + Math.PI - ang(out);
      Object.keys(L).forEach(function (x) { P[x] = add(at, rot(sub(L[x], L[k]), turnBy)); });
      Object.keys(L).forEach(function (x) { grow(+x, null, 1); });
    }
    function grow(k, dirIn, turn) {
      var rest = A[k].to.map(function (t) { return t[0]; }).filter(function (x) { return !P[x]; }).sort(function (x, y) { return weight(y, k) - weight(x, k); });
      if (!rest.length) return;
      var dirs;
      if (dirIn != null) dirs = fan(k, rest.length, turn).map(function (d) { return dirIn + d * RAD; });
      else {                                      // gốc, hoặc nguyên tử trong vòng: chia đều khe góc rộng nhất
        var used = A[k].to.filter(function (t) { return P[t[0]]; }).map(function (t) { return ang(sub(P[t[0]], P[k])); }).sort(function (x, y) { return x - y; });
        if (!used.length) {
          var n = rest.length, step = n === 2 && !linear(k) ? (lewis && A[k].lp + 2 === 4 ? 110 : 120) : n === 3 && lewis && A[k].lp === 1 ? 90 : 360 / n, a0 = n === 2 && !linear(k) ? -(180 - step) / 2 : n === 3 ? (step === 90 ? 0 : -30) : 0;
          dirs = rest.map(function (_, i) { return (a0 - step * i) * RAD; });
        } else {
          var gap = 0, g0 = 0;
          used.forEach(function (u, i) { var nx = i + 1 < used.length ? used[i + 1] : used[0] + 2 * Math.PI; if (nx - u > gap) { gap = nx - u; g0 = u; } });
          dirs = rest.map(function (_, i) { return g0 + gap * (i + 1) / (rest.length + 1); });
        }
      }
      rest.forEach(function (x, i) {
        if (P[x]) return;
        var d = dirs[i], at = add(P[k], [Math.cos(d), Math.sin(d)]);
        if (A[x].rings) placeRing(x, at, d); else P[x] = at;
      });
      rest.forEach(function (x, i) {
        if (A[x].rings) return;
        var rel = dirIn == null ? 1 : Math.sin(dirs[i] - dirIn) > .01 ? -1 : Math.sin(dirs[i] - dirIn) < -.01 ? 1 : turn;   // zigzag: rẽ ngược với lần trước
        grow(x, dirs[i], rel);
      });
    }
    var left = {};
    A.forEach(function (_, k) { left[k] = 1; });
    while (Object.keys(left).length) {            // từng mảnh rời (muối, hỗn hợp) đặt cạnh nhau
      var ids = Object.keys(left).map(Number), ring = ids.filter(function (k) { return A[k].rings; })[0], s;
      if (ring != null) s = ring;
      else if (lewis) s = ids.filter(function (k) { return A[k].sym !== 'H' || !A[k].to.length; }).sort(function (x, y) { return A[y].to.length - A[x].to.length || x - y; })[0];
      else s = ids.filter(function (k) { return A[k].to.length <= 1; })[0];
      if (s == null) s = ids[0];
      if (lewis && ring == null) { var heavy = ids.filter(function (k) { return A[k].sym !== 'H'; }), end = heavy.filter(function (k) { return A[k].to.filter(function (t) { return A[t[0]].sym !== 'H'; }).length === 1; }); if (heavy.length > 2 && end.length === 2) s = end[0]; }
      var before = {}; Object.keys(P).forEach(function (k) { before[k] = 1; });
      if (A[s].rings) placeRing(s, [0, 0], null); else { P[s] = [0, 0]; if (A[s].to.length === 1) grow(s, lewis ? 0 : 30 * RAD, -1); else grow(s, null, 1); }
      var mine = ids.filter(function (k) { return P[k] && !before[k]; });
      ez(mine); relax(mine); spin(mine);
      var x0 = Math.min.apply(null, mine.map(function (k) { return P[k][0]; })), yb = mine.map(function (k) { return P[k][1]; }), my = (Math.min.apply(null, yb) + Math.max.apply(null, yb)) / 2;
      mine.forEach(function (k) { P[k] = [P[k][0] - x0 + shift, P[k][1] - my]; delete left[k]; });
      shift = Math.max.apply(null, mine.map(function (k) { return P[k][0]; })) + 1.6;
    }
    function side(k, from) { var seen = {}, q = [k], out = []; seen[from] = seen[k] = 1; while (q.length) { var x = q.pop(); out.push(x); A[x].to.forEach(function (t) { if (!seen[t[0]]) { seen[t[0]] = 1; q.push(t[0]); } }); } return out; }
    /** / và \ quanh liên kết đôi: sai cis / trans thì lật một phía qua trục liên kết. */
    function ez() {
      mol.bonds.forEach(function (b) {
        if (b.order !== 2) return;
        function mark(k, o) {                     // [nguyên tử, +1 khi nó nằm phía "trên"]
          for (var i = 0; i < A[k].to.length; i++) { var t = A[k].to[i], e = mol.bonds[t[1]]; if (t[0] !== o && e.dir) return [t[0], e.a === k ? e.dir : -e.dir]; }
          return null;
        }
        var l = mark(b.a, b.b), r = mark(b.b, b.a);
        if (!l || !r) return;
        b.ez = true;
        var d = sub(P[b.b], P[b.a]), s1 = sub(P[l[0]], P[b.a]), s2 = sub(P[r[0]], P[b.b]), same = (d[0] * s1[1] - d[1] * s1[0]) * (d[0] * s2[1] - d[1] * s2[0]) > 0;
        if (same !== (l[1] === r[1]) && b.ring) throw Bad(RIGID);
        if (same !== (l[1] === r[1])) { var pa = P[b.a], pb = P[b.b]; side(b.b, b.a).forEach(function (x) { P[x] = mirror(P[x], pa, pb); }); }
      });
    }
    function crowd(ids) { var s = 0; for (var i = 0; i < ids.length; i++) for (var j = 0; j < i; j++) { var d = dist(P[ids[i]], P[ids[j]]); if (d < .95) s += .95 - d + .3; } return s; }
    function relax(ids) {                         // đè nhau: thử lật từng nhánh qua liên kết đơn
      var now = crowd(ids);
      for (var pass = 0; pass < 4 && now > dead; pass++) mol.bonds.forEach(function (b) {
        if (now <= dead || b.ring || b.order !== 1 || ids.indexOf(b.a) < 0) return;
        var s = side(b.b, b.a), old = s.map(function (x) { return P[x]; }), pa = P[b.a], pb = P[b.b];
        s.forEach(function (x) { P[x] = mirror(P[x], pa, pb); });
        var c = crowd(ids);
        if (c < now - dead) now = c; else s.forEach(function (x, i) { P[x] = old[i]; });
      });
      A.forEach(function (n, k) {                  // H của hai nhóm CH3 kề nhau: xoay cụm lá quanh nguyên tử của nó
        var lf = n.to.map(function (t) { return t[0]; }).filter(function (x) { return A[x].to.length === 1; });
        if (now <= dead || !lf.length || lf.length !== n.to.length - 1 || ids.indexOf(k) < 0) return;
        [15, -15, 20, -20, 35, -35].forEach(function (g) {
          var old = lf.map(function (x) { return P[x]; });
          lf.forEach(function (x) { P[x] = add(P[k], rot(sub(P[x], P[k]), g * RAD)); });
          var c = crowd(ids);
          if (c < now - dead) now = c; else lf.forEach(function (x, i) { P[x] = old[i]; });
        });
      });
      if (lewis && now > dead) mol.bonds.forEach(function (b) {      // vẫn chật (C bậc bốn): kéo dài liên kết C–C
        if (now <= dead || b.ring || A[b.a].to.length < 4 || A[b.b].to.length < 4) return;
        var s = side(b.b, b.a), d = sub(P[b.b], P[b.a]), old = s.map(function (x) { return P[x]; });
        s.forEach(function (x) { P[x] = add(P[x], [d[0] * .6, d[1] * .6]); });
        var c = crowd(ids);
        if (c < now - dead) now = c; else s.forEach(function (x, i) { P[x] = old[i]; });
      });
    }
    function spin(ids) {                          // xoay theo nấc 30° cho hình nằm ngang
      if (lewis || ids.length < 3) return;
      var best = 0, bs = -1e9;
      [0, 30, 60, 90, -30, -60].forEach(function (g, i) {
        var q = ids.map(function (k) { return rot(P[k], g * RAD); }), xs = q.map(function (p) { return p[0]; }), ys = q.map(function (p) { return p[1]; });
        var s = (Math.max.apply(null, xs) - Math.min.apply(null, xs)) - 1.2 * (Math.max.apply(null, ys) - Math.min.apply(null, ys)) - i * .02;
        if (s > bs + dead) { bs = s; best = g; }
      });
      ids.forEach(function (k) { P[k] = rot(P[k], best * RAD); });
    }
    if (!lewis) wedges(mol, P, weight);
    return P;
  }

  function det(a, b, c) { return a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]); }
  /** @ = nhìn từ hàng xóm đầu, ba hàng xóm sau đi ngược chiều kim đồng hồ. Nâng một nhánh lên (nêm) hoặc hạ xuống (gạch) cho đúng. */
  function wedges(mol, P, weight) {
    var A = mol.atoms, taken = {};
    mol.bonds.forEach(function (b) { if (!b.given) b.stereo = null; });
    A.forEach(function (a, k) {
      if (!a.chir) return;
      if (a.nb.length === 3) { a.nb = a.nb.slice(); a.nb.splice(a.hAt, 0, 'H'); }      // cặp electron riêng (S của sulfoxide) giữ chỗ như một H
      if (a.nb.length !== 4) return;
      var pick = a.to.filter(function (t) { return mol.bonds[t[1]].order === 1 && !taken[t[1]]; }).sort(function (x, y) {
        function cost(t) { return (mol.bonds[t[1]].ring ? 100 : 0) + (A[t[0]].chir ? 50 : 0) + weight(t[0], k); }
        return cost(x) - cost(y);
      })[0];
      if (!pick) return;
      function sign(z) {
        var v = a.nb.map(function (n) { if (n === 'H') return null; var d = sub(P[n], P[k]); return [d[0], d[1], n === pick[0] ? z : 0]; });
        var s = v.reduce(function (t, p) { return p ? [t[0] + p[0], t[1] + p[1], t[2] + p[2]] : t; }, [0, 0, 0]);
        v = v.map(function (p) { return p || [-s[0], -s[1], -z]; });
        return det([0, 1, 2].map(function (i) { return v[1][i] - v[0][i]; }), [0, 1, 2].map(function (i) { return v[2][i] - v[0][i]; }), [0, 1, 2].map(function (i) { return v[3][i] - v[0][i]; }));
      }
      var want = a.chir === '@' ? -1 : 1, b = mol.bonds[pick[1]];
      b.stereo = sign(1) * want > 0 ? 'wedge' : 'hash'; b.from = k; taken[pick[1]] = 1;
    });
  }

  function fromAtoms(d) {
    var P = [], ok = Array.isArray(d.atoms) && Array.isArray(d.bonds);
    if (!ok) throw Bad('Cần "smiles", hoặc cả "atoms" và "bonds".');
    var mol = { atoms: d.atoms.map(function (a, i) {
      if (!E.by[a[0]] || !isFinite(a[1]) || !isFinite(a[2])) throw Bad('"atoms" thứ ' + i + ': cần ["ký hiệu", x, y].');
      P.push([a[1], a[2]]);
      return { sym: a[0], q: a[3] || 0, h: a[4] == null ? 0 : a[4], auto: a[4] == null, nb: [] };
    }), bonds: d.bonds.map(function (b, i) {
      if (!d.atoms[b[0]] || !d.atoms[b[1]]) throw Bad('"bonds" thứ ' + i + ': số thứ tự nguyên tử không có (đếm từ 0).');
      return { a: b[0], b: b[1], order: b[2] || 1, stereo: b[3] || null, from: b[0], given: true };
    }) };
    mol.atoms.forEach(function (a, k) { if (a.auto && VAL[a.sym]) { var s = orders(mol, k), v = VAL[a.sym].map(function (x) { return x + (/^[NOPS]$/.test(a.sym) ? a.q : a.sym === 'C' || a.sym === 'B' ? -Math.abs(a.q) : -a.q); }).filter(function (x) { return x >= s; })[0]; a.h = v == null ? 0 : v - s; } });
    finish(mol);
    var len = mol.bonds.reduce(function (t, b) { return t + dist(P[b.a], P[b.b]); }, 0) / (mol.bonds.length || 1) || 1;
    mol.P = P.map(function (p) { return [p[0] / len, p[1] / len]; });
    return mol;
  }
  return { read: read, fromAtoms: fromAtoms, withH: withH, layout: layout, counts: counts, mass: mass, VE: VE };
});
