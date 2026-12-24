/* ch10-moe-router.js — "Router gửi token tới expert" (chương 10, mục #moe). Logits router ĐẶT TAY (tất định), 8 token × 4 expert.
   p = softmax(logits + bias); top-k; k = 2: gate = p_topk / Σ p_topk (= softmax trên các logit top-k, như Mixtral);
   k = 1: gate = p của expert được chọn, không chuẩn hoá lại (như Switch, Eq. 1–2).
   bias: λ cộng vào E1 (router lệch); "Balancing pressure": 5 vòng, mỗi vòng bias_i −= 0.5 × (tải_i / tải trung bình − 1) (minh hoạ định tính).
   capacity = ceil(8·k/4 × factor); xét token theo thứ tự câu, lượt vượt capacity bị drop (đi qua residual).
   f_i = tải_i/(8k), P_i = trung bình p_i, aux = 4·Σ f_i P_i.
   Kiểm (content/verify/efficiency-refs.md): "Hà" p = (0.638, 0.235, 0.095, 0.032), gate (0.731, 0.269); mặc định tải (4,3,4,5), capacity 5. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-moe-router');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "balance", "aria-pressed": "false" }, "Balancing pressure"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Experts per token (k)"], ["select.k-select", { "style": "width:100%;min-width:0", "data-in": "k" }, ["option", { "value": "2" }, "top-2 (Mixtral)"], ["option", { "value": "1" }, "top-1 (Switch)"] ] ], ["label.k-control", ["span.k-control__label", "Router skew λ toward E1 ", ["output"] ], ["input.k-range", { "type": "range", "min": "0", "max": "3", "step": "0.1", "value": "0", "data-in": "skew" } ] ], ["label.k-control", ["span.k-control__label", "Capacity factor ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "2", "step": "0.05", "value": "1.25", "data-in": "cap" } ] ] ], ["dl.k-readouts", ["div", ["dt", "Token"], ["dd", { "data-k": "tok" }, "—"] ], ["div", ["dt", "Softmax p"], ["dd", { "data-k": "p" }, "—"] ], ["div", ["dt", "Gate"], ["dd", { "data-k": "gate" }, "—"] ], ["div", ["dt", "Load E1–E4"], ["dd", { "data-k": "load" }, "—"] ], ["div", ["dt", "Capacity"], ["dd", { "data-k": "capv" }, "—"] ], ["div", ["dt", "Dropped"], ["dd", { "data-k": "drop" }, "—"] ], ["div", ["dt", "Aux = N·Σ fᵢPᵢ"], ["dd", { "data-k": "aux" }, "—"] ] ] ] });
  var V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var TOK = ['Hà', 'Nội', 'là', 'thủ', 'đô', 'của', 'Việt', 'Nam'];
  var LOG = [[2.0, 1.0, 0.1, -1.0], [1.5, 0.2, 1.1, -0.5], [0.1, 2.2, 0.3, 0.0], [-0.3, 0.4, 1.8, 0.9],
    [0.2, -0.1, 1.6, 1.2], [0.0, 2.0, -0.2, 0.5], [1.9, 0.3, 0.0, 1.0], [1.2, 0.1, 0.2, 1.4]];
  var NE = 4, NT = 8;
  var st = { k: 2, skew: 0, balance: false, cf: 1.25, sel: 0, pinned: 0 };

  function route(bias) {
    var load = [0, 0, 0, 0], P = [0, 0, 0, 0];
    var toks = LOG.map(function (l) {
      var p = V.softmax(l.map(function (v, i) { return v + bias[i]; }));
      p.forEach(function (v, i) { P[i] += v / NT; });
      var top = V.range(NE).sort(function (a, b) { return p[b] - p[a]; }).slice(0, st.k);
      var z = st.k === 1 ? 1 : top.reduce(function (a, i) { return a + p[i]; }, 0);
      top.forEach(function (i) { load[i]++; });
      return { p: p, top: top, gate: top.map(function (i) { return p[i] / z; }) };
    });
    return { load: load, P: P, toks: toks };
  }
  function compute() {
    var bias = [st.skew, 0, 0, 0];
    var r = route(bias);
    if (st.balance) {
      var mean = NT * st.k / NE;
      for (var it = 0; it < 5; it++) {
        r.load.forEach(function (l, i) { bias[i] -= 0.5 * (l / mean - 1); });
        r = route(bias);
      }
    }
    var cap = Math.ceil(NT * st.k / NE * st.cf - 1e-9);
    var used = [0, 0, 0, 0], dropped = 0;
    r.toks.forEach(function (t) {
      t.kept = t.top.map(function (e) { if (used[e] < cap) { used[e]++; return true; } dropped++; return false; });
    });
    r.cap = cap; r.used = used; r.dropped = dropped; r.bias = bias;
    r.aux = NE * r.load.reduce(function (a, l, i) { return a + l / (NT * st.k) * r.P[i]; }, 0);
    return r;
  }

  var W = 560, H = 360, svg = null, calc = null, arrows = [], tokRects = [];
  var TX = 20, TW = 64, EX = 380, EW = 160, RX = 190, RW = 70;
  function layout() {
    W = Math.max(340, Math.min(560, Math.round(stage.clientWidth - 24)));
    TX = W < 460 ? 4 : 20; TW = W < 460 ? 52 : 64; EW = W < 460 ? 128 : 160; EX = W - EW - 4;
    RW = W < 460 ? 44 : 70; RX = Math.round((TX + TW + EX) / 2 - RW / 2);
  }
  function ty(i) { return 22 + i * 40; }
  function ey(e) { return 18 + e * 84; }
  function draw() {
    calc = compute();
    var c = V.colors();
    layout();
    V.clear(stage);
    svg = V.svg(stage, { w: W, h: H, label: 'Router diagram: 8 tokens on the left, 4 experts on the right, arrows show top-' + st.k + ' routing' });
    /* router (phễu) */
    V.el('path', { d: 'M' + RX + ',40 L' + (RX + RW) + ',120 L' + (RX + RW) + ',240 L' + RX + ',320 Z', fill: c.surface2, stroke: c.line }, svg);
    /* mũi tên */
    var gArr = V.el('g', null, svg);
    arrows = []; tokRects = [];
    calc.toks.forEach(function (t, i) {
      t.top.forEach(function (e, j) {
        var x1 = TX + TW, y1 = ty(i) + 13, x2 = EX, y2 = ey(e) + 30 + (i - 3.5) * 3;
        var kept = t.kept[j];
        var a = V.el('path', { d: 'M' + x1 + ',' + y1 + ' C' + (x1 + (x2 - x1) * 0.45) + ',' + y1 + ' ' + (x2 - (x2 - x1) * 0.45) + ',' + y2 + ' ' + x2 + ',' + y2,
          fill: 'none', 'stroke-width': 1 + 6 * t.gate[j], 'stroke-dasharray': kept ? null : '5 4' }, gArr);
        arrows.push({ el: a, i: i, kept: kept });
      });
    });
    /* nhãn router vẽ SAU mũi tên, có viền nền để mũi tên không cắt chữ */
    V.text(svg, RX + RW / 2, H / 2 + 4, 'Router', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo', style: { stroke: c.surface2 } });
    /* token */
    calc.toks.forEach(function (t, i) {
      var g = V.el('g', { class: 'k-hot', tabindex: 0, role: 'button', 'aria-label': 'Token ' + TOK[i] }, svg);
      var anyDrop = t.kept.indexOf(false) >= 0;
      tokRects.push({ el: V.el('rect', { x: TX, y: ty(i), width: TW, height: 26, rx: 6 }, g), drop: anyDrop });
      V.text(g, TX + TW / 2, ty(i) + 17, TOK[i], { 'text-anchor': 'middle', class: 'k-t-mono', style: { fill: c.ink } });
      g.addEventListener('mouseenter', function () { st.sel = i; paintSel(); });
      g.addEventListener('mouseleave', function () { st.sel = st.pinned; paintSel(); });
      g.addEventListener('click', function () { st.pinned = i; st.sel = i; paintSel(); });
      g.addEventListener('focus', function () { st.sel = i; paintSel(); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); st.pinned = i; st.sel = i; paintSel(); } });
    });
    /* expert */
    var maxLoad = 8;
    calc.load.forEach(function (l, e) {
      var y = ey(e), g = V.el('g', null, svg);
      var over = l > calc.cap;
      V.el('rect', { x: EX, y: y, width: EW, height: 62, rx: 8, fill: c.surface, stroke: over ? c.danger : V.series(e), 'stroke-width': over ? 2 : 1.5 }, g);
      V.text(g, EX + 10, y + 18, 'E' + (e + 1), { class: 'k-t-strong' });
      V.text(g, EX + EW - 10, y + 18, 'load ' + l + (over ? ' > ' + calc.cap : ''), { 'text-anchor': 'end', class: 'k-t-mono', style: over ? { fill: c.danger } : null });
      var bx = EX + 10, bw = EW - 20, by = y + 30;
      V.el('rect', { x: bx, y: by, width: bw, height: 14, rx: 3, fill: c.surface2 }, g);
      V.el('rect', { x: bx, y: by, width: bw * Math.min(l, calc.cap) / maxLoad, height: 14, rx: 3, fill: V.series(e) }, g);
      if (over) V.el('rect', { x: bx + bw * calc.cap / maxLoad, y: by, width: bw * (l - calc.cap) / maxLoad, height: 14, fill: c.danger, opacity: 0.5 }, g);
      var cx = bx + bw * Math.min(calc.cap, maxLoad) / maxLoad;
      V.el('line', { x1: cx, x2: cx, y1: by - 4, y2: by + 18, stroke: c.danger, 'stroke-width': 2 }, g);
      V.text(g, bx, y + 58, 'P = ' + calc.P[e].toFixed(3), { class: 'k-t-muted k-t-mono' });
    });
    paintSel();
  }
  function paintSel() {
    var c = V.colors();
    arrows.forEach(function (a) {
      var on = a.i === st.sel;
      a.el.setAttribute('stroke', a.kept ? (on ? c.c2 : c.c1) : c.danger);
      a.el.setAttribute('opacity', on ? 0.95 : 0.28);
      if (on) a.el.parentNode.appendChild(a.el);
    });
    tokRects.forEach(function (r, i) {
      var on = i === st.sel;
      r.el.setAttribute('fill', on ? c.surface2 : c.surface);
      r.el.setAttribute('stroke', on ? c.c2 : r.drop ? c.danger : c.line);
      r.el.setAttribute('stroke-width', on ? 2 : 1);
    });
    readouts();
  }
  function f3(a) { return '(' + a.map(function (x) { return x.toFixed(3); }).join(', ') + ')'; }
  function readouts() {
    var t = calc.toks[st.sel];
    /* Hiện logit đã cộng bias (λ và áp lực cân bằng) — đúng thứ softmax nhận, để người đọc tính lại được. */
    var raw = LOG[st.sel], eff = raw.map(function (v, i) { return v + calc.bias[i]; });
    var biased = calc.bias.some(function (b) { return Math.abs(b) > 1e-9; });
    out('tok').textContent = TOK[st.sel] + ' · logits (' + raw.join(', ') + ')' +
      (biased ? ' + bias → (' + eff.map(function (v) { return +v.toFixed(3); }).join(', ') + ')' : '');
    out('p').textContent = f3(t.p);
    out('gate').textContent = t.top.map(function (e, j) { return 'E' + (e + 1) + ' ' + t.gate[j].toFixed(3) + (t.kept[j] ? '' : ' (dropped)'); }).join(' · ');
    out('load').textContent = calc.load.join(', ');
    out('capv').textContent = calc.cap + ' = ceil(8·' + st.k + '/4 × ' + st.cf.toFixed(2) + ')';
    out('drop').textContent = String(calc.dropped);
    out('aux').textContent = calc.aux.toFixed(3) + ' (≈1 when even)';
  }

  var kSel = q('[data-in=k]'), balBtn = q('[data-act=balance]');
  kSel.addEventListener('change', function () { st.k = +kSel.value; draw(); });
  var skew = V.bind(q('[data-in=skew]'), function (v) { st.skew = v; if (calc) draw(); }, { fmt: function (v) { return '+' + v.toFixed(1); } });
  var cap = V.bind(q('[data-in=cap]'), function (v) { st.cf = v; if (calc) draw(); }, { fmt: function (v) { return v.toFixed(2); } });
  balBtn.addEventListener('click', function () { st.balance = !st.balance; balBtn.setAttribute('aria-pressed', String(st.balance)); draw(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.k = 2; kSel.value = '2'; st.balance = false; balBtn.setAttribute('aria-pressed', 'false');
    st.sel = 0; st.pinned = 0; skew.set(0); cap.set(1.25); draw();
  });
  V.onTheme(draw);
  V.onResize(stage, function () { draw(); }, { min: 8 });
  draw();
});
