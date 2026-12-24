/* ch10-memory-calculator.js — "Máy tính bộ nhớ" (chương 10, mục #memory-calculator).
   Weight = parameter × byte (FP32 4, FP16/BF16 2, INT8 1, INT4 0.5). KV = 2 × n_layer × n_kv_head × d_head × n_token × n_batch × b.
   GB = 1e9 byte. Kiểm: 70B → 280 / 140 / 70 / 35 GB; 80L × 8 × 128, FP16, 4096 token → 327,680 B/token, 1.34 GB. Bảng: .k-table (kit).
   Mẫu nhìn: hình thu nhỏ calculator — thẻ có ô parameter, ô bộ nhớ GPU, bốn thanh weight + KV (đoạn KV gạch chéo) và vạch đứt ở mức bộ nhớ GPU; phần vượt vạch nhạt đi. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-memory-calculator');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  /* Ô parameter, bộ nhớ GPU nằm ngay trong thẻ, trên các thanh; số token + readout trong .k-viz__dock (dính đáy màn ≤ 760px); cấu hình KV ở dưới. */
  var inp = function (label, key, min, max, step, value) {
    return ['label.k-control', ['span.k-control__label', label], ['input.k-input', { type: 'number', min: min, max: max, step: step, value: value, 'data-in': key }]];
  };
  var seg = function (label, key, opts) {
    return ['div.k-control', ['span.k-control__label', label], ['div.k-btn-group', { role: 'group', 'aria-label': label, 'data-in': key }].concat(opts.map(function (o) {
      return ['button.k-btn.k-btn--sm', { type: 'button', 'data-v': o[0], 'aria-pressed': 'false' }, o[1]];
    }))];
  };
  var stage = fig.querySelector('[data-stage]'), barBox = h('div', { style: 'margin-top: var(--s4)' }), sheet = h('div', { class: 'k-sheet k-mb-0', style: 'margin-top: var(--s4)' });
  stage.appendChild(h('div', { style: 'padding: var(--s4); border: 1px solid var(--viz-edge); border-radius: var(--r); background: var(--viz-card); box-shadow: 0 1px 1px var(--viz-shadow), 0 3px 4px -1px var(--viz-shadow)' }, [
    V.ui.lit(['div', { style: 'display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s4); align-items: end' }, inp('Parameters (billions)', 'params', 0.1, 2000, 0.1, 70),
      ['label.k-control', ['span.k-control__label', 'GPU memory'], ['select.k-select', { 'data-in': 'mem' }].concat([24, 48, 80, 160, 320].map(function (g) { return ['option', { value: g }, g + ' GB']; }))]]),
    barBox]));
  V.legend(stage, [{ label: 'fits', color: 'c1' }, { label: 'too big', color: 'c2' }, { label: 'KV cache part', kind: 'hatch', color: 'viz-axis' }, { label: 'GPU memory', kind: 'dash', color: 'c2' }]);
  stage.appendChild(sheet);
  fig.querySelector('[data-in=mem]').value = '80';
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-viz__dock',
        ['div.k-controls', inp('Tokens per sequence', 'tokens', 1, 1000000, 1, 4096)],
        V.ui.readouts([['per', 'KV bytes / token'], ['kv', 'KV cache total'], ['tot', 'INT4 weights + KV'], ['fit', 'Fits']])],
      ['div.k-controls', { style: '--k-control-min: 260px' },
        seg('KV cache preset', 'preset', [['80,8,128', 'GQA-8'], ['80,64,128', 'MHA-64'], ['96,96,128', 'GPT-3']]),
        seg('KV number format', 'kvb', [['4', 'FP32'], ['2', 'FP16'], ['1', 'INT8']])],
      ['div.k-controls', { style: '--k-control-min: 130px' },
        inp('Layers', 'layers', 1, 200, 1, 80), inp('KV heads', 'heads', 1, 256, 1, 8), inp('Head dim', 'dhead', 1, 1024, 1, 128), inp('Batch (sequences)', 'batch', 1, 1024, 1, 1)]
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var FMT = [['FP32', 4], ['FP16 / BF16', 2], ['INT8', 1], ['INT4', 0.5]];
  var IN = {};
  ['params', 'mem', 'layers', 'heads', 'dhead', 'tokens', 'batch'].forEach(function (k) { IN[k] = q('[data-in=' + k + ']'); });
  var DEF = { params: 70, mem: 80, layers: 80, heads: 8, dhead: 128, tokens: 4096, batch: 1 }, kvb = 2;      // kvb: byte mỗi số trong cache
  function press(key, v) { Kit.$$('[data-in=' + key + '] > button', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-v') === v)); }); }

  function val(k) { var v = parseFloat(IN[k].value); return isFinite(v) && v > 0 ? v : 0; }
  function comma(t) { return t.replace(/^\d+/, function (n) { return (+n).toLocaleString('en-US'); }); }
  function gb(b) { return b >= 1e9 ? comma(V.fmt(b / 1e9, b >= 1e11 ? 0 : b >= 1e10 ? 1 : 2)) + ' GB' : b >= 1e6 ? V.fmt(b / 1e6, 1) + ' MB' : V.fmt(b / 1e3, 1) + ' kB'; }
  /** Nhãn cuối thanh (chỗ hẹp): từ 1000 GB đổi sang TB, 3 chữ số có nghĩa. */
  function barGB(x) { return x >= 999.5 ? String(+(x / 1000).toPrecision(3)) + ' TB' : V.fmt(x, x >= 100 ? 0 : x >= 10 ? 1 : 2) + ' GB'; }

  /* Bốn thanh ở bề rộng thật; đổi số thì chỉ đổi width nên có chuyển động. */
  var bars = null, TOP = 26, RH = 30, BH = 17;
  function build() {
    V.clear(barBox);
    var W = V.innerW(barBox, 220, 680), svg = V.svg(barBox, { w: W, h: TOP + 4 * RH, minFont: true, label: 'Total memory per weight format, GB, against the memory of one GPU' }), k = V.fontK(svg);
    svg.style.display = 'block';
    var x0 = 48 * k, x1 = W - 60 * k, pat = V.el('pattern', { id: Kit.uid('k-kv'), width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, V.defs(svg)), move = 'transition: width .25s var(--ease), x .25s var(--ease)';
    V.el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: 'var(--viz-card)', 'stroke-width': 3, 'stroke-opacity': 0.75 }, pat);
    var rows = FMT.map(function (f, i) {
      var g = V.el('g', null, svg), y = TOP + i * RH + (RH - BH) / 2, bar = function (a) { return V.el('rect', Object.assign({ x: x0, y: y, width: 0, height: BH, rx: 4, style: move }, a), g); };
      V.text(g, 0, y + BH / 2 + 4 * k, f[0].split(' ')[0], { class: 'k-t-strong' });
      bar({ class: 'k-track', width: x1 - x0, style: null });
      return { g: g, over: bar({ fill: V.tint('c2', 38) }), main: bar(), kv: bar({ rx: 2, fill: 'url(#' + pat.id + ')' }), val: V.text(g, W, y + BH / 2 + 4 * k, '', { class: 'k-t-mono', 'text-anchor': 'end' }) };
    });
    bars = { svg: svg, rows: rows, x0: x0, x1: x1, lim: V.el('g', null, svg), k: k };
  }
  function drawBars(P, kv, mem) {
    if (!bars) build();
    var vals = FMT.map(function (f) { return P * f[1] + kv; }), top = Math.max.apply(null, vals.concat([1])), far = mem > top * 4, max = far ? top : Math.max(top, mem * 1.04), w = function (v) { return (bars.x1 - bars.x0) * v / max; };
    vals.forEach(function (v, i) {
      var r = bars.rows[i], over = v > mem, c = over ? 'c2' : 'c1';
      r.over.setAttribute('width', over ? w(v).toFixed(2) : 0);
      r.main.setAttribute('width', w(Math.min(v, mem)).toFixed(2)); r.main.setAttribute('fill', V.tone(r.g, c, 'x'));
      r.kv.setAttribute('x', (bars.x0 + w(v - kv)).toFixed(2)); r.kv.setAttribute('width', w(kv).toFixed(2));
      r.val.textContent = barGB(v / 1e9); r.val.classList.toggle('k-t-c', over); r.val.style.setProperty('--c', 'var(--c2)');
    });
    V.clear(bars.lim);
    if (far) { V.text(bars.lim, bars.x1, 13 * bars.k, 'GPU: ' + IN.mem.value + ' GB, off the chart →', { 'text-anchor': 'end', class: 'k-t-muted' }); return; }
    var x = bars.x0 + w(mem);
    V.el('line', { class: 'k-dash-flow', x1: x, x2: x, y1: 20 * bars.k, y2: TOP + 4 * RH, stroke: 'var(--c2)', 'stroke-width': 1.75, 'stroke-dasharray': '4 3' }, bars.lim);
    var t = V.text(bars.lim, x, 13 * bars.k, 'GPU ' + IN.mem.value + ' GB', { 'text-anchor': 'middle', class: 'k-t-strong k-t-c', style: '--c: var(--c2)' }), hw = V.textBox(t).w / 2;
    t.setAttribute('x', Kit.clamp(x, hw, bars.svg.W - hw));
  }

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
    var mem = val('mem') * 1e9;
    drawBars(P, kv, mem);
    press('kvb', String(kvb)); press('preset', ['layers', 'heads', 'dhead'].map(val).join(','));      // gõ tay trúng một preset thì nó cũng sáng
    out('per').textContent = per.toLocaleString('en-US') + ' B';
    out('kv').textContent = gb(kv);
    out('tot').textContent = gb(P * 0.5 + kv);
    out('fit').textContent = FMT.filter(function (f) { return P * f[1] + kv <= mem; }).map(function (f) { return f[0].split(' ')[0]; }).join(', ') || 'none';
  }
  Kit.$$('[data-in=preset] > button', fig).forEach(function (b) {
    b.addEventListener('click', function () {
      var p = b.getAttribute('data-v').split(',');
      IN.layers.value = p[0]; IN.heads.value = p[1]; IN.dhead.value = p[2];
      paint();
    });
  });
  Kit.$$('[data-in=kvb] > button', fig).forEach(function (b) { b.addEventListener('click', function () { kvb = +b.getAttribute('data-v'); paint(); }); });
  Object.keys(IN).forEach(function (k) { IN[k].addEventListener(k === 'mem' ? 'change' : 'input', paint); });
  q('[data-act=reset]').addEventListener('click', function () { Object.keys(DEF).forEach(function (k) { IN[k].value = DEF[k]; }); kvb = 2; paint(); });
  V.onResize(barBox, function () { bars = null; paint(); }, { min: 8 });
  paint();
  V.hold(q('.k-readouts'), { per: '18,874,368 B', kv: '1.34 GB', tot: '36.3 GB', fit: 'FP32, FP16, INT8, INT4' });
});
