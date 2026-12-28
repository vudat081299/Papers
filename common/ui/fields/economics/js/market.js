/* fields/economics/js/market.js — Supply and demand: kéo hai đường, thuế, trợ cấp, giá trần, giá sàn; thặng dư và tổn thất vô ích tính thật. figure.k-viz.k-econ-market.
   JSON: { "demand": đường, "supply": đường, "good"?, "unit"?: "cups per day", "per"?: "cup", "currency"?: "$", "policy"?: {"kind": "tax" | "subsidy" | "ceiling" | "floor", "amount"},
           "policies"?: các nút muốn có, "shift"?: {"demand": lượng, "supply": lượng}, "surplus"?: bool, "max"?: [Q, P] }
   đường: {"intercept", "slope"} (P = intercept + slope·Q) hoặc {"points": [[Q, P], [Q, P]]}; hai điểm cùng lượng: đường thẳng đứng (co giãn 0); slope 0: nằm ngang (co giãn vô hạn, không có thanh dịch). Giá ở trục đứng, lượng ở trục ngang. Cách tính: js/calc.js (market). */
Kit.define('econ-market', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ;
  var KIND = { none: 'Market', tax: 'Tax', subsidy: 'Subsidy', ceiling: 'Ceiling', floor: 'Floor' }, AMOUNT = { none: 'Tax per unit', tax: 'Tax per unit', subsidy: 'Subsidy per unit', ceiling: 'Price ceiling', floor: 'Price floor' };

  return Kit.dataFigure.module('k-econ-market', function (f) {
    var d = f.data, cur = d.currency;
    ['demand', 'supply'].forEach(function (k) {
      var c = d[k];
      f.need(c && (E.isNum(c.intercept) && E.isNum(c.slope) || Array.isArray(c.points) && c.points.length === 2 && c.points.every(function (q) { return Array.isArray(q) && q.every(E.isNum); }) && (c.points[0][0] !== c.points[1][0] || c.points[0][0] > 0 && c.points[0][1] !== c.points[1][1])), '"' + k + '" cần {"intercept", "slope"} hoặc {"points": [[Q, P], [Q, P]]} là hai điểm khác nhau.');
    });
    var pol = Object.assign({ kind: 'none', amount: 0 }, d.policy), shift = Object.assign({ demand: 0, supply: 0 }, d.shift), areas = d.surplus !== false;
    f.need(KIND[pol.kind] && (pol.kind === 'none' || E.isNum((d.policy || {}).amount)) && pol.amount >= 0, '"policy" cần "kind" là một trong tax, subsidy, ceiling, floor và "amount" là số không âm.');
    f.need((d.policies || []).every(function (k) { return k !== 'none' && KIND[k]; }), '"policies" chỉ gồm: tax, subsidy, ceiling, floor.');
    function solve(p, s) { return E.calc.market({ demand: d.demand, supply: d.supply, policy: p, shift: s }); }
    var base = solve(), vert = base.demand.q, gap = (vert ? base.P * 2 : base.D(0)) - Math.max(0, base.S(0));   // cầu thẳng đứng: không có giá cao nhất
    f.need(base.demand.b <= 0 && base.supply.b >= 0 && base.demand.b !== base.supply.b && !(vert && base.supply.q), 'Đường cầu phải dốc xuống ("slope" âm), đường cung dốc lên; không cùng nằm ngang hay cùng thẳng đứng.');
    f.need(base.Q > 0, 'Hai đường không cắt nhau ở lượng dương: giá cao nhất người mua chịu trả phải cao hơn giá thấp nhất người bán chịu bán.');
    var Qm = (d.max || [])[0] || Math.min(vert ? Infinity : base.qd(0) * 1.06, base.Q * 2.2), Pm = (d.max || [])[1] || Math.min(base.D(0) * 1.08, base.P * 3);
    var dq = E.step(base.Q, 50), dp = E.step(Pm, 100), sMax = Math.round(base.Q * .6 / dq) * dq;
    function snap(v, s) { return +(Math.round(v / s) * s).toFixed(10); }
    var range = { none: [0, gap], tax: [0, gap], subsidy: [0, Math.min(gap * .6, base.demand.b ? base.S(base.qd(0)) : Infinity)], ceiling: [0, Pm], floor: [0, Pm] };
    var amount = { none: 0, tax: snap(gap * .25, dp), subsidy: snap(gap * .2, dp), ceiling: snap(base.P * .7, dp), floor: snap(base.P * 1.3, dp) };
    if (pol.kind !== 'none') { amount[pol.kind] = pol.amount; range[pol.kind][1] = Math.max(range[pol.kind][1], pol.amount); }
    var fixed = { demand: !base.demand.b, supply: !base.supply.b };   // đường nằm ngang: dịch theo lượng không đổi gì
    function money(v) { return E.money(v, cur); }

    var box = E.split(f.stage), tab = E.table(['', 'Before', 'Now'], 'Prices, quantity and surplus before and now', true);
    box.side.appendChild(tab);
    var sl = {};
    ['demand', 'supply'].forEach(function (k) {
      sl[k] = E.slider({ label: 'Shift ' + k, min: -sMax, max: sMax, step: dq, value: shift[k], fmt: function (v) { return (v > 0 ? '+' : '') + E.num(v); }, on: function (v) { shift[k] = v; board.paint(); } });
    });
    sl.amount = E.slider({ label: AMOUNT[pol.kind], min: 0, max: snap(range[pol.kind][1], dp), step: dp, value: amount[pol.kind], fmt: money, on: function (v) { amount[pol.kind] = v; board.paint(); } });
    var name = Kit.$('.k-control__label', sl.amount.el).firstChild;
    function setKind(k) {
      pol.kind = k;
      name.textContent = AMOUNT[k] + ' '; sl.amount.input.setAttribute('aria-label', AMOUNT[k]);
      sl.amount.range(0, snap(range[k][1], dp), dp, amount[k]);
      sl.amount.input.disabled = k === 'none'; sl.amount.el.classList.toggle('is-off', k === 'none');
    }
    var kinds = ['none'].concat(d.policies || ['tax', 'subsidy', 'ceiling', 'floor']);
    var plain = kinds.length < 2 && pol.kind === 'none';   // bài chỉ dịch đường: bỏ thanh chính sách và ba dòng luôn bằng 0
    V.ui(f.fig, {
      head: kinds.length > 1 ? f.choice({ label: 'Policy', value: pol.kind, options: kinds.map(function (k) { return [k, KIND[k]]; }), onChange: function (k) { setKind(k); board.paint(); } }) : [],
      ui: [V.ui.controls([fixed.demand ? null : sl.demand.el, fixed.supply ? null : sl.supply.el].filter(Boolean).concat(plain ? [] : sl.amount.el))]
    });
    setKind(pol.kind);

    var from = 0;
    var board = E.board(f, box.pic, { h: function (w) { return w < 420 ? 320 : 372; }, label: 'Supply and demand', paint: paint, drag: {
      start: function (k) { from = shift[k]; },
      move: function (k, p, p0) { put(k, from + (p.x - p0.x) / px); },
      key: function (k, dx, dy) { put(k, shift[k] + (dx || (k === 'demand' ? dy : -dy)) * dq); }
    } }), px;
    function put(k, v) { if (fixed[k]) return; shift[k] = Kit.clamp(snap(v, dq), -sMax, sMax); sl[k].set(shift[k]); board.paint(); }

    function paint(svg, w, h) {
      var r = solve({ kind: pol.kind, amount: amount[pol.kind] }, shift), fr = V.frame(svg, { m: { t: 32, r: 14, b: 40, l: 46 } }), x = V.linear([0, Qm], [fr.x0, fr.x1]), y = V.linear([0, Pm], [fr.y0, fr.y1]), k = pol.kind;
      px = (fr.x1 - fr.x0) / Qm;
      var moved = shift.demand || shift.supply;
      V.axes(svg, { x: x, y: y, frame: fr, grid: 'both', xTicks: w < 420 ? 4 : 6, fmtX: E.ticks(Qm), fmtY: E.ticks(Pm), xLabel: E.axisName('Quantity', d.unit, w) });
      V.text(svg, 0, 12, E.axisName('Price' + (d.per ? ' per ' + d.per : '') + (cur === '' ? '' : ' (' + String(cur || '$').trim() + ')'), '', w), { class: 'k-t-muted' });
      var g = V.clip(svg, fr);
      function poly(top, bot, q0, q1, fill, bend) {   // vùng giữa hai đường, gãy khúc ở chỗ đường cung chạm 0 và ở các lượng trong bend
        var qs = [q0, q1].concat(bend || [], r.supply.b && r.supply.a < 0 ? [-r.supply.a / r.supply.b] : []).filter(function (q) { return q >= q0 && q <= q1; }).sort(function (a, b) { return a - b; });
        var P = qs.map(function (q) { return [x(q), y(top(q))]; }).concat(qs.slice().reverse().map(function (q) { return [x(q), y(bot(q))]; }));
        V.el('path', { class: 'k-econ-market__area', d: 'M' + P.map(function (p) { return p[0].toFixed(2) + ',' + p[1].toFixed(2); }).join('L') + 'Z', fill: fill }, g);
      }
      function c(v) { return function () { return v; }; }
      function stripes(cols, size) {   // mỗi màu một sọc, trên nền thẻ
        var id = Kit.uid('k-econ-s'), one = size / cols.length, pat = V.el('pattern', { id: id, width: size, height: size, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, V.defs(svg));
        V.el('rect', { width: size, height: size, fill: V.css('viz-card') }, pat);
        cols.forEach(function (q, i) { V.el('rect', { x: i * one, width: one, height: size, fill: V.tint(q[0], q[1]) }, pat); });
        return 'url(#' + id + ')';
      }
      var aid = k === 'subsidy' && r.binding;
      var top = vert ? c(Pm * 1.1) : r.D;   // cầu thẳng đứng: thặng dư không có trần
      if (areas && r.Q > 0) {
        var pb = r.buyers, ps = r.sellers;
        poly(top, c(pb), 0, r.Q, V.tint('c1', 26)); poly(c(ps), r.S, 0, r.Q, V.tint('c2', 24)); if (k === 'tax' && r.binding) poly(c(pb), c(ps), 0, r.Q, V.tint('c3', 22));
        if (aid) {   // trợ cấp: phần nằm trong cả hai thặng dư vẽ sọc hai màu, không để màu trộn; khoản ngân sách chi là khung đứt
          var both = stripes([['c1', 26], ['c2', 24]], 12);
          poly(function (q) { return Math.min(ps, top(q)); }, function (q) { return Math.max(pb, r.S(q)); }, 0, r.free.Q, both, [r.demand.b ? (ps - r.demand.a) / r.demand.b : 0, r.supply.b ? (pb - r.supply.a) / r.supply.b : 0]);
        }
      }
      if (areas && r.dwl > 1e-9) {
        var a = Math.min(r.Q, r.free.Q), b = Math.max(r.Q, r.free.Q);
        var id = Kit.uid('k-econ-h'), pat = V.el('pattern', { id: id, width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, V.defs(svg));
        V.el('rect', { width: 6, height: 6, fill: V.css('viz-card') }, pat); V.el('line', { x1: 1, y1: 0, x2: 1, y2: 6, stroke: V.css('viz-ink'), 'stroke-width': 1.6 }, pat);
        if (r.Q < r.free.Q) poly(top, r.S, a, b, 'url(#' + id + ')'); else poly(r.S, function (q) { return Math.max(0, r.D(q)); }, a, b, 'url(#' + id + ')');
      }
      if (areas && aid && r.Q > 0) V.el('rect', { x: x(0) + 1, y: y(r.sellers), width: x(r.Q) - x(0) - 1, height: y(r.buyers) - y(r.sellers), fill: 'none', stroke: V.css('c3'), 'stroke-width': 1.8, 'stroke-dasharray': '6 4' }, g);
      /* Hai đường; bản gốc nét đứt khi đã dịch */
      var labels = [], segs = [];
      ['supply', 'demand'].forEach(function (key) {
        var col = key === 'demand' ? 'c1' : 'c2', L = key === 'demand' ? 'D' : 'S', fn = key === 'demand' ? r.D : r.S, f0 = key === 'demand' ? base.D : base.S, z = key === 'supply' && r.supply.a < 0 ? -r.supply.a / r.supply.b : null;
        function pts(fn, z) { var c = fn === f0 ? base[key] : r[key]; return c.q ? [[c.q, 0], [c.q, Pm * 1.1]] : [[0, fn(0)]].concat(z ? [[z, 0]] : [], [[Qm, fn(Qm)]]); }
        if (shift[key]) V.line(g, pts(f0, key === 'supply' && base.supply.a < 0 ? -base.supply.a / base.supply.b : null), { x: x, y: y, color: col, width: 1.5, dash: '5 4' }).setAttribute('stroke-opacity', .65);
        var hot = V.el('g', fixed[key] ? { role: 'img', 'aria-label': (key === 'demand' ? 'Demand' : 'Supply') + ' curve, horizontal' } : { 'data-drag': key, tabindex: 0, role: 'slider', 'aria-label': (key === 'demand' ? 'Demand' : 'Supply') + ' curve, arrow keys shift it', 'aria-valuemin': -sMax, 'aria-valuemax': sMax, 'aria-valuenow': shift[key], 'aria-valuetext': 'shifted by ' + E.num(shift[key]), style: '--c: ' + V.css(col) }, g), line = V.path(pts(fn, z), x, y);
        V.el('path', { class: 'k-econ-glow', d: line }, hot);
        V.line(hot, pts(fn, z), { x: x, y: y, color: col, width: 2.5 });
        V.el('path', { class: 'k-econ-hit', d: line }, hot);
        [[fn, shift[key] ? L + '₂' : L, true], [f0, L + '₁', false]].slice(0, shift[key] ? 2 : 1).forEach(function (q) {
          var up = (q[0] === f0 ? base : r)[key].q, s = up ? [x(up), fr.y0, x(up), fr.y1] : V.clipSeg([x(0), y(q[0](0)), x(Qm), y(q[0](Qm))], fr);
          if (s) { labels.push({ x: s[2] - (up ? 0 : 6), y: s[3] + (up ? 8 : 0), r: 5, text: q[1], color: col, prefer: up ? ['e', 'w'] : key === 'demand' ? ['n', 'nw', 'ne'] : ['s', 'se', 'nw', 'n'], class: q[2] ? 'k-t-strong' : 'k-t-muted' }); segs.push(s.concat(3)); }
        });
      });
      svg.setAttribute('role', 'group');
      /* Vạch dóng, giá quy định, khoảng chênh */
      function guide(x1, y1, x2, y2) { V.el('line', { class: 'k-econ-guide', x1: x1, y1: y1, x2: x2, y2: y2 }, g); }
      var X = x(r.Q), Pb = y(r.buyers), Ps = y(r.sellers);
      var chips = [[r.buyers, 'c1']];
      if (k === 'ceiling' || k === 'floor') {
        var py = y(amount[k]);
        V.el('line', { x1: fr.x0, x2: fr.x1, y1: py, y2: py, stroke: V.css('c3'), 'stroke-width': 2.25 }, g);
        labels.push({ x: fr.x1 - 4, y: py, r: 7, text: k === 'ceiling' ? 'Ceiling' : 'Floor', color: 'c3', prefer: ['nw', 'sw'] }); segs.push([fr.x0, py, fr.x1, py, 3]);
        if (r.binding) {
          var qa = Math.min(r.Qd, r.Qs), qb = Math.min(Qm, Math.max(r.Qd, r.Qs)), up = k === 'ceiling' ? 15 : -15;
          V.vector(g, (x(qa) + x(qb)) / 2, py + up, x(qa) + 3, py + up, { color: 'viz-ink', width: 1.25, head: 6 }); V.vector(g, (x(qa) + x(qb)) / 2, py + up, x(qb) - 3, py + up, { color: 'viz-ink', width: 1.25, head: 6 });
          V.marker(g, 'dot', x(r.Qd), py, { r: 4, color: 'c1' }); V.marker(g, 'dot', x(r.Qs), py, { r: 4, color: 'c2' });
          labels.push({ key: 'gap', x: (x(qa) + x(qb)) / 2, y: py + up, r: 3, text: (k === 'ceiling' ? 'Shortage ' : 'Surplus ') + E.num(Math.abs(r.Qd - r.Qs)), prefer: up > 0 ? 's' : 'n', class: 'k-t-strong' });
        }
        guide(X, py, X, fr.y0);
        chips = [[r.buyers, 'c3']];
      } else {
        guide(fr.x0, Pb, X, Pb); guide(X, Math.min(Pb, Ps), X, fr.y0);
        if (Math.abs(Pb - Ps) > 1) {
          guide(fr.x0, Ps, X, Ps);
          V.el('line', { x1: X, x2: X, y1: Pb, y2: Ps, stroke: V.css('c3'), 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
          V.marker(g, 'dot', X, Pb, { r: 4.5, color: 'c1' }); V.marker(g, 'dot', X, Ps, { r: 4.5, color: 'c2' });
          chips.push([r.sellers, 'c2']);
        }
      }
      if (r.free.Q !== r.Q) V.marker(g, 'ring', x(r.free.Q), y(r.free.P), { r: 5, color: 'viz-ink' });
      else if (k === 'none' || !r.binding) { if (moved) V.marker(g, 'ring', x(base.Q), y(base.P), { r: 4.5, color: 'viz-ink' }); V.marker(g, 'dot', X, y(r.free.P), { r: 5.5, color: 'ink', halo: true }); }
      /* Chữ trong vùng, khi vùng đủ rộng */
      function tag(s, q, p, area) { if (areas && area / (Qm * Pm) * fr.w * fr.h > 1100) V.text(svg, x(q), y(p) + 4, s, { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' }); }
      if (r.Q > 0) {   // trợ cấp: đặt nhãn ở phần chỉ thuộc một bên, phía trên giá người bán nhận và phía dưới giá người mua trả
        var cp = aid ? r.sellers : r.buyers, pp = aid ? r.buyers : r.sellers, band = (r.sellers - r.buyers) * r.Q, qc = aid ? r.free.Q : r.Q, csA = aid ? (r.D(0) - cp) * r.qd(cp) / (vert ? 1 : 2) : r.cs, psA = aid ? (pp - r.S(0)) * r.qs(pp) / (r.supply.q ? 1 : 2) : r.ps;
        tag('CS', qc * (vert ? .5 : .27), cp + (Math.min(r.D(0), Pm) - cp) * (vert ? .5 : .3), Math.min(csA, Pm * Qm / 4)); tag('PS', qc * (r.supply.q ? .5 : .27), pp - (pp - r.S(0)) * (r.supply.q ? .5 : .3), psA);
        if (r.gov > 0) tag('Tax', r.Q * .42, (r.buyers + r.sellers) / 2, r.gov);
        if (aid && y(r.buyers) - y(r.sellers) > 17) tag('Subsidy cost', r.free.Q * .42, (r.buyers + r.sellers) / 2, band);
      }
      V.labels(svg, labels, { box: { x0: fr.x0 + 2, x1: fr.x1, y0: fr.y1 - 14, y1: fr.y0 - 3 }, segs: segs });
      if (chips.length === 2 && Math.abs(Pb - Ps) < 21) { var mid = (Pb + Ps) / 2; Pb = mid + (Pb < Ps ? -10.5 : 10.5); Ps = mid + (Pb < mid ? 10.5 : -10.5); }
      chips.forEach(function (ch, i) { E.chip(svg, fr.x0 - 22, Kit.clamp(i ? Ps : Pb, 11, fr.y0 - 8), E.money(ch[0], '', ch[0] >= 100 ? 0 : null), { color: ch[1] }); });
      E.chip(svg, X, fr.y0 + 13, E.num(r.Q, r.Q >= 100 ? 0 : 1), { color: 'ink' });

      var gapN = r.binding && (k === 'ceiling' || k === 'floor') ? r.Qd - r.Qs : 0;
      function row(label, key, col, kind) { return { cells: [label, money(base[key]), money(r[key])], color: areas ? col : null, kind: kind }; }
      tab.fill([
        { cells: ['Buyers pay', money(base.buyers), r.Q ? money(r.buyers) : '—'] }, { cells: ['Sellers get', money(base.sellers), r.Q ? money(r.sellers) : '—'] },   // không ai mua bán: không có giá
        { cells: ['Quantity traded', E.num(base.Q), E.num(r.Q)] }, { cells: [gapN < 0 ? 'Unsold surplus' : 'Shortage', '0', E.num(Math.abs(gapN))] },
        row('Consumer surplus', 'cs', V.tint('c1', 60)), row('Producer surplus', 'ps', V.tint('c2', 60)), row('Government', 'gov', V.tint('c3', 60)),
        Object.assign(row('Total surplus', 'total'), { sum: true, color: null }), row('Deadweight loss', 'dwl', 'viz-ink', 'hatch')
      ].filter(function (q, i) { return !plain || [3, 6, 8].indexOf(i) < 0; }));
      svg.setAttribute('aria-label', 'Supply and demand: ' + (r.Q ? E.num(r.Q) : 'nothing') + ' traded' + (!r.Q ? '' : ', buyers pay ' + money(r.buyers) + ', sellers get ' + money(r.sellers)));
    }
  });
});
