/* ch10-memory-calculator.js — "Máy tính bộ nhớ" (chương 10, mục #memory-calculator).
   Weight = parameter × byte (FP32 4, FP16/BF16 2, INT8 1, INT4 0.5). KV = 2 × n_layer × n_kv_head × d_head × n_token × n_batch × b.
   GB = 1e9 byte. Kiểm: 70B → 280 / 140 / 70 / 35 GB; 80L × 8 × 128, FP16, 4096 token → 327,680 B/token, 1.34 GB. Bảng: .k-table (kit). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-memory-calculator');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  /* Điều khiển: hai ô chính + readout đứng đầu, trong .k-viz__dock (dính đáy màn ≤ 760px) để thấy kết quả khi gõ; cấu hình KV ở dưới. */
  var inp = function (label, key, min, max, step, value) {
    return ['label.k-control', ['span.k-control__label', label], ['input.k-input', { type: 'number', min: min, max: max, step: step, value: value, 'data-in': key }]];
  };
  var seg = function (label, key, opts) {
    return ['div.k-control', ['span.k-control__label', label], ['div.k-btn-group', { role: 'group', 'aria-label': label, 'data-in': key, style: 'justify-self: start' }].concat(opts.map(function (o) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-v': o[0], 'aria-pressed': 'false' }, o[1]];
    }))];
  };
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-viz__dock',
        ['div.k-controls', { style: 'grid-template-columns: repeat(2, minmax(0, 1fr))' }, inp('Parameters (billions)', 'params', 0.1, 2000, 0.1, 70), inp('Tokens per sequence', 'tokens', 1, 1000000, 1, 4096)],
        V.ui.readouts([['per', 'KV bytes / token'], ['kv', 'KV cache total'], ['tot', 'INT4 weights + KV']])],
      ['div.k-controls', { style: 'grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr))' },
        seg('KV cache preset', 'preset', [['80,8,128', 'GQA-8'], ['80,64,128', 'MHA-64'], ['96,96,128', 'GPT-3']]),
        seg('KV number format', 'kvb', [['4', 'FP32'], ['2', 'FP16'], ['1', 'INT8']])],
      ['div.k-controls', { style: 'grid-template-columns: repeat(auto-fit, minmax(130px, 1fr))' },
        inp('Layers', 'layers', 1, 200, 1, 80), inp('KV heads', 'heads', 1, 256, 1, 8), inp('Head dim', 'dhead', 1, 1024, 1, 128), inp('Batch (sequences)', 'batch', 1, 1024, 1, 1)]
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var FMT = [['FP32', 4], ['FP16 / BF16', 2], ['INT8', 1], ['INT4', 0.5]];
  var IN = {};
  ['params', 'layers', 'heads', 'dhead', 'tokens', 'batch'].forEach(function (k) { IN[k] = q('[data-in=' + k + ']'); });
  var DEF = { params: 70, layers: 80, heads: 8, dhead: 128, tokens: 4096, batch: 1 }, kvb = 2;      // kvb: byte mỗi số trong cache
  function press(key, v) { Kit.$$('[data-in=' + key + '] > button', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); }); }

  function val(k) { var v = parseFloat(IN[k].value); return isFinite(v) && v > 0 ? v : 0; }
  function comma(t) { return t.replace(/^\d+/, function (n) { return (+n).toLocaleString('en-US'); }); }
  function gb(b) { return b >= 1e9 ? comma(V.fmt(b / 1e9, b >= 1e11 ? 0 : b >= 1e10 ? 1 : 2)) + ' GB' : b >= 1e6 ? V.fmt(b / 1e6, 1) + ' MB' : V.fmt(b / 1e3, 1) + ' kB'; }
  /** Nhãn cuối thanh (chỗ hẹp): từ 1000 GB đổi sang TB, 3 chữ số có nghĩa. */
  function barGB(x) { return x >= 999.5 ? String(+(x / 1000).toPrecision(3)) + ' TB' : V.fmt(x, x >= 100 ? 0 : x >= 10 ? 1 : 2) + ' GB'; }

  var sheet = h('div', { class: 'k-sheet k-mt-0 k-mb-0' });
  var barBox = h('div', { style: 'margin-top: var(--s4)' });
  stage.appendChild(sheet); stage.appendChild(barBox);
  var bars = null;

  function paint() {
    var P = val('params') * 1e9;
    var per = 2 * val('layers') * val('heads') * val('dhead') * kvb;
    var kv = per * val('tokens') * val('batch');
    V.clear(sheet);
    var rows = FMT.map(function (f) {
      var w = P * f[1];
      return h('tr', { class: f[0] === 'INT4' ? 'is-hl' : null }, [
        h('td', null, f[0]), h('td', { class: 'num' }, String(f[1])),
        h('td', { class: 'num' }, gb(w)), h('td', { class: 'num' }, gb(kv)), h('td', { class: 'num' }, gb(w + kv))
      ]);
    });
    sheet.appendChild(h('div', { class: 'k-sheet__scroll' }, h('table', { class: 'k-table k-table--compact k-table--nowrap' }, [
      h('thead', null, h('tr', null, [h('th', null, 'Weight format'), h('th', { class: 'num' }, 'Byte / param'), h('th', { class: 'num' }, 'Weights'), h('th', { class: 'num' }, 'KV cache'), h('th', { class: 'num' }, 'Total')])),
      h('tbody', null, rows)
    ])));
    var vals = FMT.map(function (f) { return (P * f[1] + kv) / 1e9; });
    if (!bars) {
      /* viewBox theo bề rộng thật (tối thiểu 250) để chữ không teo trên điện thoại; vẽ lại khi đổi cỡ (V.onResize dưới). */
      var bw = V.innerW(barBox, 250, 560);
      bars = V.bars(barBox, vals, { labels: FMT.map(function (f) { return f[0] + ' + KV'; }), w: bw, labelW: bw < 420 ? 118 : 132, fmt: barGB, label: 'Total memory per weight format, GB' });
    } else bars.update(vals);
    press('kvb', String(kvb)); press('preset', ['layers', 'heads', 'dhead'].map(val).join(','));      // gõ tay trúng một preset thì nó cũng sáng
    out('per').textContent = per.toLocaleString('en-US') + ' B';
    out('kv').textContent = gb(kv);
    out('tot').textContent = gb(P * 0.5 + kv);
  }
  Kit.$$('[data-in=preset] > button', fig).forEach(function (b) {
    b.addEventListener('click', function () {
      var p = b.getAttribute('data-v').split(',');
      IN.layers.value = p[0]; IN.heads.value = p[1]; IN.dhead.value = p[2];
      paint();
    });
  });
  Kit.$$('[data-in=kvb] > button', fig).forEach(function (b) { b.addEventListener('click', function () { kvb = +b.getAttribute('data-v'); paint(); }); });
  Object.keys(IN).forEach(function (k) { IN[k].addEventListener('input', paint); });
  q('[data-act=reset]').addEventListener('click', function () { Object.keys(DEF).forEach(function (k) { IN[k].value = DEF[k]; }); kvb = 2; paint(); });
  V.onResize(barBox, function () { V.clear(barBox); bars = null; paint(); }, { min: 8 });
  paint();
});
