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
  var V = Kit.viz;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Balancing pressure', act: 'balance', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      ['div.k-control', ['span.k-control__label', 'Experts per token (k)'],
        ['div.k-btn-group', { role: 'group', 'aria-label': 'Experts per token', 'data-in': 'k' }].concat([[2, 'Top-2'], [1, 'Top-1']].map(function (o) {
          return ['button.k-btn.k-btn--sm', { type: 'button', 'data-v': o[0], 'aria-pressed': String(o[0] === 2) }, o[1]];
        }))],
      V.ui.range({ label: 'Skew λ toward E1', min: 0, max: 3, step: 0.1, value: 0, attrs: { 'data-in': 'skew' } }),
      V.ui.range({ label: 'Capacity factor', min: 1, max: 2, step: 0.05, value: 1.25, attrs: { 'data-in': 'cap' } })]),
    V.ui.readouts([['tok', 'Token'], ['log', 'Logits'], ['eff', 'Logits + bias'], ['p', 'Softmax\u00a0p'], ['gate', 'Gate'], ['load', 'Load E1–E4'], ['capv', 'Capacity'], ['drop', 'Dropped'], ['aux', 'Aux = N·Σ fᵢPᵢ']])]
  });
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

  /* ---- hình: V.graph hai phía; dựng lại khi đổi bề rộng, còn lại chỉ vá trạng thái (token đang focus không mất focus) ---- */
  var calc = null, g = null, H = 356;
  function press(k) { Kit.$$('[data-in=k] > button', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-v') === k)); }); }
  var box = Kit.h('div');
  stage.appendChild(box);
  V.legend(stage, [{ label: 'selected token', kind: 'line', color: 'c2' }, { label: 'other tokens', kind: 'line', color: 'ink-4' },
    { label: 'dropped: expert is full', kind: 'dash', color: 'danger' }, { label: 'load', color: 'c1' }, { label: 'capacity', kind: 'line', color: 'danger' }]);
  function build() {
    V.clear(box);
    var W = V.innerW(box, 250, 640), nar = W < 460, tw = nar ? 52 : 72, ew = nar ? 124 : 172;
    var svg = V.svg(box, { w: W, h: H, minFont: true, label: 'Router diagram: 8 tokens on the left, 4 experts on the right, lines show which experts each token is sent to' });
    /* Router: một cột giữa hai phía, vẽ trước nên cạnh chạy trên nó; tên nằm trên đầu cột, ngoài đường đi của cạnh. */
    var rx = (tw + W - ew) / 2, rw = nar ? 30 : 56;
    V.el('rect', { x: rx - rw / 2, y: 24, width: rw, height: H - 36, rx: 8, fill: 'var(--chip)', stroke: 'var(--line-strong)' }, svg);
    V.text(svg, rx, 14, 'Router', { 'text-anchor': 'middle', class: 'k-t-strong' });
    g = V.graph(svg, TOK.map(function (t, i) {
      return { id: 't' + i, x: tw / 2 + 5, y: 42 + i * 42, text: t, shape: 'box', w: tw, h: 28, aria: 'Token ' + t, pressed: i === st.pinned,
        onClick: function () { st.pinned = i; st.sel = i; sync(); } };
    }).concat(V.range(NE).map(function (e) {
      return { id: 'e' + e, x: W - ew / 2 - 3, y: 60 + e * 86, text: 'E' + (e + 1), shape: 'box', w: ew, h: 74, bar: { v: 0, max: NT }, note: '–' };
    })), []);
    TOK.forEach(function (_, i) {
      var n = g.nodes['t' + i];
      n.addEventListener('mouseenter', function () { st.sel = i; sync(); });
      n.addEventListener('mouseleave', function () { st.sel = st.pinned; sync(); });
      n.addEventListener('focus', function () { st.sel = i; sync(); });
    });
    sync();
  }
  function draw() { calc = compute(); if (g) sync(); }
  function sync() {
    var n = {};
    calc.toks.forEach(function (t, i) {
      var drop = t.kept.indexOf(false) >= 0, sel = i === st.sel;
      n['t' + i] = { on: sel || drop, color: sel ? 'var(--c2)' : 'var(--danger)', pressed: i === st.pinned, aria: 'Token ' + TOK[i] + (drop ? ', dropped by an expert' : '') };
    });
    calc.load.forEach(function (l, e) {
      var over = l > calc.cap;
      n['e' + e] = { on: over, color: 'var(--danger)', sub: 'load ' + l + (over ? ' > ' + calc.cap : ''), note: 'P = ' + calc.P[e].toFixed(3), bar: { v: l, max: NT, cap: calc.cap, color: 'var(--c1)' } };
    });
    g.update({ nodes: n });
    var edges = [];
    calc.toks.forEach(function (t, i) {
      t.top.forEach(function (e, j) {
        var sel = i === st.sel, kept = t.kept[j];
        edges.push({ from: 't' + i, to: 'e' + e, curve: true, arrow: false, width: 1 + 6 * t.gate[j], color: !kept ? 'var(--danger)' : sel ? 'var(--c2)' : 'var(--ink-4)', dash: kept ? null : '5 4', on: sel, dim: !sel });
      });
    });
    g.setEdges(edges.sort(function (a, b) { return a.on - b.on; }));
    readouts();
  }
  function f3(a) { return '(' + a.map(function (x) { return x.toFixed(3); }).join(', ') + ')'; }
  function readouts() {
    var t = calc.toks[st.sel], raw = LOG[st.sel];
    /* Logits + bias (λ và áp lực cân bằng) là đúng thứ softmax nhận, để người đọc tính lại được. */
    out('tok').textContent = TOK[st.sel];
    out('log').textContent = V.minus('(' + raw.join(', ') + ')');
    out('eff').textContent = V.minus('(' + raw.map(function (v, i) { return +(v + calc.bias[i]).toFixed(3); }).join(', ') + ')');
    out('p').textContent = f3(t.p);
    out('gate').textContent = t.top.map(function (e, j) { return 'E' + (e + 1) + ' ' + t.gate[j].toFixed(3) + (t.kept[j] ? '' : ' (dropped)'); }).join(' · ');
    out('load').textContent = calc.load.join(', ');
    out('capv').textContent = calc.cap + ' = ceil(8·' + st.k + '/4 × ' + st.cf.toFixed(2) + ')';
    out('drop').textContent = String(calc.dropped);
    out('aux').textContent = calc.aux.toFixed(3);
  }

  var balBtn = q('[data-act=balance]');
  function setK(k) { st.k = k; press(k); }
  Kit.$$('[data-in=k] > button', fig).forEach(function (b) { b.addEventListener('click', function () { setK(+b.getAttribute('data-v')); draw(); }); });
  var skew = V.bind(q('[data-in=skew]'), function (v) { st.skew = v; if (calc) draw(); }, { fmt: function (v) { return '+' + v.toFixed(1); } });
  var cap = V.bind(q('[data-in=cap]'), function (v) { st.cf = v; if (calc) draw(); }, { fmt: function (v) { return v.toFixed(2); } });
  balBtn.addEventListener('click', function () { st.balance = !st.balance; balBtn.setAttribute('aria-pressed', String(st.balance)); draw(); });
  q('[data-act=reset]').addEventListener('click', function () {
    setK(2); st.balance = false; balBtn.setAttribute('aria-pressed', 'false');
    st.sel = 0; st.pinned = 0; skew.set(0); cap.set(1.25); draw();
  });
  draw(); build();
  V.onResize(stage, build, { key: function () { return V.innerW(box, 250, 640); } });
  /* Readout đổi theo token và công tắc: giữ chỗ cho chữ dài nhất, để rê qua token thì phần dưới không nhảy. */
  V.hold(q('.k-readouts'), { tok: 'Việt', log: '(−0.3, 0.4, 1.8, 0.9)', eff: '(−1.625, −0.125, −0.625, −0.625)', gate: 'E1 0.731 (dropped) · E2 0.269', capv: '8 = ceil(8·2/4 × 2.00)', drop: '16' });
});
