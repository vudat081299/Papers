/* ch05-text-to-vectors.js — "Từ chữ tới vector rồi quay lại chữ" (chương 05, mục #mechanism).
   Sơ đồ khối (V.arch) đồng bộ với stepper #pipeline-steps (5 bước trong data/05-tokens-embeddings.json, khối stepper).
   ID của "Hà Nội là thủ đô" là số TỰ ĐẶT minh hoạ (1012, 2045, 87, 3310, 4721), không phải của tokenizer thật. "␣" = dấu cách đầu token. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-text-to-vectors');
  if (!fig) return;
  var V = Kit.viz, A = V.arch, h = Kit.h;
  V.ui(fig, { ui: V.ui.readouts([['shape', 'Shape'], ['learn', 'Learned by gradient descent?']]) });
  var q = function (s) { return fig.querySelector(s); };
  var TOKS = [['Hà', 1012], ['␣Nội', 2045], ['␣là', 87], ['␣thủ', 3310], ['␣đô', 4721]];
  function dm() { return ['d', h('sub', null, 'model')]; }
  function seq() { return ['(5, ', dm(), ')']; }
  var SHAPE = [['V tokens, e.g. ~50,000'], ['(5,): 5 IDs, each in 0…V − 1'], seq(), seq(), ['(V,): one probability per token']];
  var LEARN = ['No: BPE runs once, then stays fixed', 'No: table lookup only', 'Yes: the rows of E are parameters', 'Yes: every Transformer weight', 'Yes: the output layer (may share E)'];

  /* Bước 2: token bấm được, ID nằm dưới; chọn token nào thì hàng của nó trong E được khung lại. */
  var pick = 0;
  var btns = TOKS.map(function (t, i) {
    var b = h('button', { type: 'button', class: 'k-token k-token--plain', style: '--c: var(--c3)', 'aria-pressed': 'false', 'aria-label': 'Token ' + t[0].replace('␣', '') + ', ID ' + t[1] }, [t[0], h('small', null, String(t[1]))]);
    b.addEventListener('click', function () { pick = i; lookup(); });
    return b;
  });
  var ids = h('div', { class: 'k-tokens k-tokens--ids k-mt-0 k-mb-0', role: 'group', 'aria-label': 'Pick a token' }, btns);
  /* Bước 3: năm hàng của E (xếp theo ID, giữa chúng còn các hàng khác) nối sang năm vector (xếp theo vị trí trong câu). Độ đậm của ô chỉ tượng trưng. */
  var vecs = h('div'), ORDER = V.range(5).sort(function (a, b) { return TOKS[a][1] - TOKS[b][1]; });
  var CELLS = TOKS.map(function (t) { var r = V.rng(t[1]); return V.range(8).map(function () { return .06 + .8 * r(); }); });
  function lookup() {
    btns.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === pick)); });
    var W = V.innerW(vecs, 180, 720), slim = W < 400, n = W < 230 ? 4 : slim ? 5 : 8, q = slim ? 13 : W < 600 ? 19 : 24, lab = W < 230 ? 32 : slim ? 36 : 44, rl = slim ? 20 : 26, rh = 22, y0 = 26, w = n * (q = Kit.px(q)), xE = lab + 8, xV = W - rl - w - 6;
    V.clear(vecs);
    var svg = V.svg(vecs, { w: W, h: y0 + 5 * rh + 10, minFont: true, label: 'Rows ' + ORDER.map(function (i) { return TOKS[i][1]; }).join(', ') + ' of E are copied out, in sentence order, as vectors e1 to e5' });
    svg.style.maxWidth = W + 'px'; Kit.snap(svg, q);
    function strip(x, y, i) { CELLS[i].slice(0, n).forEach(function (v, j) { V.el('rect', { class: 'k-cell', x: x + j * q + 1, y: y + 2, width: q - 2, height: rh - 5, rx: 3, fill: V.seq(i === pick ? v : v * .42, svg) }, svg); }); }
    V.text(svg, xE + w / 2, 12, 'E', { 'text-anchor': 'middle', class: 'k-t-strong' });
    V.text(svg, xV + w / 2, 12, slim ? 'vectors' : 'one vector per token', { 'text-anchor': 'middle', class: slim ? 'k-t-strong' : 'k-t-muted' });
    [false, true].forEach(function (top) {   // dải của token đang chọn vẽ sau cùng
      ORDER.forEach(function (i, r) {
        if ((i === pick) !== top) return;
        V.ribbon(svg, [xE + w + 3, y0 + r * rh + 1, y0 + (r + 1) * rh - 1], [xV - 3, y0 + i * rh + 1, y0 + (i + 1) * rh - 1], top ? { color: 'c3', from: .34, to: .16 } : { color: 'viz-3', from: .16, to: .1 });
      });
    });
    ORDER.forEach(function (i, r) {
      var on = i === pick, st = on ? { fill: V.textColor('c3') } : null;
      strip(xE, y0 + r * rh, i); strip(xV, y0 + i * rh, i);
      V.text(svg, lab, y0 + r * rh + 15, String(TOKS[i][1]), { 'text-anchor': 'end', class: 'k-t-mono' + (on ? ' k-t-strong' : ''), style: st });
      var t = V.text(svg, xV + w + 9, y0 + i * rh + 14, 'e', { class: on ? 'k-t-strong' : null, style: st });
      V.el('tspan', { dy: 3, 'font-size': 11, text: String(i + 1) }, t);
      if (on) [[xE, r], [xV, i]].forEach(function (p) { V.el('rect', { x: p[0] - 2, y: y0 + p[1] * rh - .5, width: w + 4, height: rh, rx: 5, fill: 'none', stroke: V.css('c3'), 'stroke-width': 2 }, svg); });
    });
    V.bracket(svg, xE - 6, y0 - 5, w + 12, 5 * rh + 9);
  }
  var root = A.build(A.col(null, [
    A.box('Large corpus → BPE', { note: 'learn the merge rules once, before training', shape: 'V entries', step: 1 }), A.arrow(),
    A.box('"Hà Nội là thủ đô"', { note: 'input text', step: 2, io: true }), A.arrow(),
    A.box('Tokens → IDs', { note: 'cut with the learned rules, look up each token’s number', shape: '(5,)', step: 2, body: ids }), A.arrow(),
    A.box('Embedding matrix E', { note: ['ID x', h('sub', null, 't'), ' picks row x', h('sub', null, 't'), ' of E (V × ', dm(), ')'], shape: seq(), step: 3, body: vecs }), A.arrow(),
    A.box('+ position → Transformer', { note: 'position and attention: chapter 06', shape: seq(), step: 4 }), A.arrow(),
    A.box('Softmax over V tokens', { note: 'pick an ID, decode it back to text', shape: '(V,)', step: 5 })
  ]));
  q('[data-stage]').appendChild(root);
  lookup();
  V.onResize(vecs, lookup); V.onTheme(lookup);

  var at = 1;
  function read(step) {
    var s = q('[data-k=shape]');
    V.clear(s);
    s.append.apply(s, h('span', null, SHAPE[step - 1]).cloneNode(true).childNodes);
    q('[data-k=learn]').textContent = LEARN[step - 1];
  }
  function paint(step) { at = step; A.mark(root, step); read(step); }
  Kit.on('step', function (d) { if (d.el.id === 'pipeline-steps') paint(d.index + 1); });
  paint(1);
  V.hold(q('.k-readouts'), function (snap) { SHAPE.forEach(function (_, i) { read(i + 1); snap(); }); read(at); });
});
