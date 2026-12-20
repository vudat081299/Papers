/* ch05-text-to-vectors.js — "Từ chữ tới vector rồi quay lại chữ" (chương 05, mục #mechanism).
   Sơ đồ .k-arch 5 khối đồng bộ với stepper #pipeline-steps (5 bước của content/chapters/05-tokens-embeddings.md, ```steps).
   ID của "Hà Nội là thủ đô" là số TỰ ĐẶT minh hoạ (1012, 2045, 87, 3310, 4721), không phải của tokenizer thật. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-text-to-vectors');
  if (!fig) return;
  Kit.viz.ui(fig, { "ui": [ ["dl.k-readouts", ["div", ["dt", "Step"], ["dd", { "data-k": "step" }, "—"] ], ["div", ["dt", "Shape"], ["dd", { "data-k": "shape" }, "—"] ], ["div", ["dt", "Learned by gradient descent?"], ["dd", { "data-k": "learn" }, "—"] ] ] ] });
  var h = Kit.h;
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var TOKS = [['Hà', 1012], [' Nội', 2045], [' là', 87], [' thủ', 3310], [' đô', 4721]];
  var NAME = ['Train tokenizer', 'Encode', 'Embedding lookup', 'Into the Transformer', 'Decode'];
  var SHAPE = ['vocabulary: V token (ví dụ ~50.000)', '(5,) — 5 ID, mỗi ID trong 0..V−1', '(5, d_model)', '(5, d_model) — cộng vị trí, qua N block', '(V,) xác suất → 1 ID → chữ'];
  var LEARN = ['Không — BPE chạy một lần, rồi cố định', 'Không — chỉ tra bảng', 'Có — hàng của E là parameter', 'Có — mọi weight của Transformer', 'Có — layer đầu ra (có thể dùng chung E)'];
  var st = { step: 1 };

  function chips(withId) {
    return h('div', { class: 'k-tokens', style: 'margin: 4px 0 0; flex-basis: 100%' }, TOKS.map(function (t, i) {
      return h('span', { class: 'k-token', style: '--c: var(--c' + (i + 1) + ')' }, [t[0], withId ? h('small', null, String(t[1])) : null]);
    }));
  }
  function box(name, note, shape, step, c, extra, io) {
    return h('div', { class: 'k-arch__box' + (io ? ' k-arch__box--io' : ''), 'data-step': String(step), style: c ? '--c: var(' + c + ')' : null },
      [h('b', null, name), note ? h('span', null, note) : null, shape ? h('span', { class: 'k-arch__shape' }, shape) : null, extra || null]);
  }
  function arrow() { return h('span', { class: 'k-arch__arrow', 'aria-hidden': 'true' }); }
  var vecRow = h('div', { class: 'k-tokens', style: 'margin: 4px 0 0; flex-basis: 100%' }, TOKS.map(function (t, i) {
    return h('span', { class: 'k-token', style: '--c: var(--c' + (i + 1) + ')' }, ['e', h('small', { style: 'margin-left:1px' }, String(i + 1)), h('span', { 'aria-hidden': 'true', style: 'margin-left:6px;letter-spacing:1px;color:var(--ink-3)' }, '▮▮▮▮')]);
  }));
  var arch = h('div', { class: 'k-arch' }, h('div', { class: 'k-arch__col' }, [
    box('Kho văn bản lớn → BPE', 'học luật gộp một lần, trước khi train mô hình', 'V mục', 1, '--c6'), arrow(),
    box('"Hà Nội là thủ đô"', 'văn bản vào', null, 2, null, null, true), arrow(),
    box('Tokens → IDs', 'cắt bằng luật đã học, đổi mỗi token thành số thứ tự', '(5,)', 2, '--c6', chips(true)), arrow(),
    box('Embedding matrix E', 'ID xₜ lấy hàng xₜ của E (V × d_model)', '(5, d_model)', 3, '--c3', vecRow), arrow(),
    box('+ position → Transformer', 'vị trí và attention: chương 06', '(5, d_model)', 4, '--c1'), arrow(),
    box('Softmax trên V token', 'chọn ID → giải mã ngược thành chữ', '(V,)', 5, '--c5')
  ]));
  stage.appendChild(arch);

  function paint() {
    Kit.$$('[data-step]', stage).forEach(function (el) {
      var on = el.getAttribute('data-step') === String(st.step);
      el.classList.toggle('is-on', on);
      el.classList.toggle('is-dim', !on);
    });
    q('[data-k=step]').textContent = st.step + ' / 5 · ' + NAME[st.step - 1];
    q('[data-k=shape]').textContent = SHAPE[st.step - 1];
    q('[data-k=learn]').textContent = LEARN[st.step - 1];
  }
  Kit.on('step', function (d) { if (d.el.id === 'pipeline-steps') { st.step = d.index + 1; paint(); } });
  paint();
});
