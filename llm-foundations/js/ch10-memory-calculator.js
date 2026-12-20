/* ch10-memory-calculator.js — "Máy tính bộ nhớ" (chương 10, mục #memory-calculator).
   Weight = parameter × byte (FP32 4, FP16/BF16 2, INT8 1, INT4 0.5). KV = 2 × n_layer × n_kv_head × d_head × n_token × n_batch × b.
   GB = 1e9 byte. Kiểm: 70B → 280 / 140 / 70 / 35 GB; 80L × 8 × 128, FP16, 4096 token → 327,680 B/token, 1.34 GB. Bảng: .k-table (kit). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-memory-calculator');
  if (!fig) return;
  /* Điều khiển: cấu hình KV ở khối trên; 2 ô hay chỉnh nhất + readout nằm trong .k-viz__dock (dính đáy màn ≤ 760px) để thấy kết quả khi gõ. */
  var inp = function (label, key, min, max, step, value) {
    return ['label.k-control', ['span.k-control__label', label], ['input.k-input', { type: 'number', min: min, max: max, step: step, value: value, 'data-in': key }]];
  };
  var sel = function (label, key, opts) {
    return ['label.k-control', ['span.k-control__label', label], ['select.k-select', { style: 'width:100%;min-width:0', 'data-in': key }].concat(opts.map(function (o) { return ['option', { value: o[0] }, o[1]]; }))];
  };
  var GRID = { style: 'grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr))' };
  Kit.viz.ui(fig, {
    head: Kit.viz.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-controls', GRID,
        sel('KV preset', 'preset', [['80,8,128', '80L GQA 8 × 128'], ['80,64,128', '80L MHA 64 × 128'], ['96,96,128', 'GPT-3 96 × 128'], ['custom', 'Custom']]),
        inp('Layers', 'layers', 1, 200, 1, 80), inp('KV heads', 'heads', 1, 256, 1, 8), inp('Head dim', 'dhead', 1, 1024, 1, 128),
        inp('Batch (sequences)', 'batch', 1, 1024, 1, 1), sel('KV format', 'kvb', [['2', 'FP16 (2 byte)'], ['1', 'INT8 (1 byte)'], ['4', 'FP32 (4 byte)']])],
      ['div.k-viz__dock',
        ['div.k-controls', GRID,
          inp('Parameters (billions)', 'params', 0.1, 2000, 0.1, 70), inp('Tokens per sequence', 'tokens', 1, 1000000, 1, 4096)],
        Kit.viz.ui.readouts([['per', 'KV bytes / token'], ['kv', 'KV cache total'], ['tot', 'INT4 weights + KV']])]
    ]
  });
  var V = Kit.viz, h = Kit.h;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var FMT = [['FP32', 4], ['FP16 / BF16', 2], ['INT8', 1], ['INT4', 0.5]];
  var IN = {};
  ['params', 'preset', 'layers', 'heads', 'dhead', 'tokens', 'batch', 'kvb'].forEach(function (k) { IN[k] = q('[data-in=' + k + ']'); });
  var DEF = { params: 70, preset: '80,8,128', layers: 80, heads: 8, dhead: 128, tokens: 4096, batch: 1, kvb: '2' };

  function val(k) { var v = parseFloat(IN[k].value); return isFinite(v) && v > 0 ? v : 0; }
  function gb(b) { return b >= 1e9 ? V.fmt(b / 1e9, b >= 1e11 ? 0 : b >= 1e10 ? 1 : 2) + ' GB' : b >= 1e6 ? V.fmt(b / 1e6, 1) + ' MB' : V.fmt(b / 1e3, 1) + ' kB'; }

  var sheet = h('div', { class: 'k-sheet' });
  var barBox = h('div', { style: 'margin-top:12px' });
  stage.appendChild(sheet); stage.appendChild(barBox);
  var bars = null;

  function paint() {
    var P = val('params') * 1e9;
    var per = 2 * val('layers') * val('heads') * val('dhead') * val('kvb');
    var kv = per * val('tokens') * val('batch');
    V.clear(sheet);
    var rows = FMT.map(function (f) {
      var w = P * f[1];
      return h('tr', { class: f[0] === 'INT4' ? 'is-hl' : null }, [
        h('td', null, f[0]), h('td', { class: 'num' }, String(f[1])),
        h('td', { class: 'num' }, gb(w)), h('td', { class: 'num' }, gb(kv)), h('td', { class: 'num' }, gb(w + kv))
      ]);
    });
    sheet.appendChild(h('div', { class: 'k-sheet__scroll' }, h('table', { class: 'k-table k-table--compact' }, [
      h('thead', null, h('tr', null, [h('th', null, 'Weight format'), h('th', { class: 'num' }, 'Byte / param'), h('th', { class: 'num' }, 'Weights'), h('th', { class: 'num' }, 'KV cache'), h('th', { class: 'num' }, 'Total')])),
      h('tbody', null, rows)
    ])));
    var vals = FMT.map(function (f) { return (P * f[1] + kv) / 1e9; });
    if (!bars) {
      /* viewBox theo bề rộng thật (tối thiểu 300) để chữ không teo trên điện thoại; vẽ lại khi đổi cỡ (V.onResize dưới). */
      var bw = Math.max(300, Math.min(560, Math.round(barBox.clientWidth || 560)));
      bars = V.bars(barBox, vals, { labels: FMT.map(function (f) { return f[0] + ' + KV'; }), w: bw, labelW: bw < 420 ? 118 : 132, fmt: function (x) { return V.fmt(x, x >= 100 ? 0 : x >= 10 ? 1 : 2) + ' GB'; }, label: 'Total memory per weight format, GB' });
    } else bars.update(vals);
    out('per').textContent = per.toLocaleString('en-US') + ' B';
    out('kv').textContent = gb(kv);
    out('tot').textContent = gb(P * 0.5 + kv);
  }
  IN.preset.addEventListener('change', function () {
    if (IN.preset.value === 'custom') return;
    var p = IN.preset.value.split(',');
    IN.layers.value = p[0]; IN.heads.value = p[1]; IN.dhead.value = p[2];
    paint();
  });
  ['layers', 'heads', 'dhead'].forEach(function (k) { IN[k].addEventListener('input', function () { IN.preset.value = 'custom'; paint(); }); });
  ['params', 'tokens', 'batch'].forEach(function (k) { IN[k].addEventListener('input', paint); });
  IN.kvb.addEventListener('change', paint);
  q('[data-act=reset]').addEventListener('click', function () { Object.keys(DEF).forEach(function (k) { IN[k].value = DEF[k]; }); paint(); });
  V.onResize(barBox, function () { V.clear(barBox); bars = null; paint(); }, { min: 8 });
  paint();
});
