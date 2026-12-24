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

  function chips(f) {
    return h('div', { class: 'k-tokens k-mt-0 k-mb-0' }, TOKS.map(function (t, i) { return h('span', { class: 'k-token', style: '--c: var(--c' + (i + 1) + ')' }, f(t, i)); }));
  }
  var ids = chips(function (t) { return [t[0], h('small', null, String(t[1]))]; });
  var vecs = chips(function (t, i) { return [h('span', null, ['e', h('sub', null, String(i + 1))]), h('small', { 'aria-hidden': 'true' }, '▮▮▮▮')]; });
  var root = A.build(A.col(null, [
    A.box('Large corpus → BPE', { note: 'learn the merge rules once, before training', shape: 'V entries', step: 1, color: 'c6' }), A.arrow(),
    A.box('"Hà Nội là thủ đô"', { note: 'input text', step: 2, io: true }), A.arrow(),
    A.box('Tokens → IDs', { note: 'cut with the learned rules, look up each token’s number', shape: '(5,)', step: 2, color: 'c6', body: ids }), A.arrow(),
    A.box('Embedding matrix E', { note: ['ID x', h('sub', null, 't'), ' picks row x', h('sub', null, 't'), ' of E (V × ', dm(), ')'], shape: seq(), step: 3, color: 'c3', body: vecs }), A.arrow(),
    A.box('+ position → Transformer', { note: 'position and attention: chapter 06', shape: seq(), step: 4, color: 'c1' }), A.arrow(),
    A.box('Softmax over V tokens', { note: 'pick an ID, decode it back to text', shape: '(V,)', step: 5, color: 'c5' })
  ]));
  q('[data-stage]').appendChild(root);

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
