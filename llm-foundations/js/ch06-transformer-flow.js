/* ch06-transformer-flow.js — "Hành trình của dữ liệu qua Transformer" (chương 06, mục #block).
   Sơ đồ khối (V.arch) dựng lại theo hai điều khiển: pre-LN / post-LN và encoder–decoder; stepper #flow-steps (9 bước) tô khối đang xét.
   Encoder–decoder: V.arch.link nối Encoder output → Cross-Attention (ẩn khi hai cột xếp dọc; quan hệ ấy cũng ghi trong note của khối).
   Màu theo hình mini `blocks` / `blocks-columns`: chấm khối trên thang ngọc, san hô cho đường tắt (một cột) hoặc Cross-Attention và mũi tên của nó (hai cột).
   Shape với n = 4 token, d_model = 768, d_ff = 3072 (GPT-1, content/sources.md). Xác suất top-4 minh hoạ: softmax(4, 2, 1, 0.5). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-transformer-flow');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h, A = V.arch;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích và 9 bước của stepper ở data/06-transformer.json
    head: [['div.k-btns', ['div.k-btn-group', { role: 'group', 'aria-label': 'LayerNorm position' },
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-ln': 'pre', 'aria-pressed': 'true' }, 'Pre-LN'],
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-ln': 'post', 'aria-pressed': 'false' }, 'Post-LN']],
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'encdec', 'aria-pressed': 'false' }, 'Encoder–decoder']]],
    ui: V.ui.readouts([['shape', 'Tensor shape'], ['ln', 'Sublayer']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { pre: true, encdec: false, step: 1 }, root = null;
  var SHAPE = ['(4,): 4 IDs', '(4, 768)', '(4, 768)', '(4, 768), inside (4, 3072)', '(4, 768)', '(4, 768)', '(4, V)', '(V,): last position only', '1 token: "đô"'];
  var CAND = ['đô', 'phố', 'nhà', 'sông'], P = V.softmax([4, 2, 1, 0.5]);
  var barsBox = h('div');
  var bars = V.bars(barsBox, P, { labels: CAND, max: 1, w: 340, rowH: 24, labelW: 52, color: 'viz-3', highlight: 0, accent: 'c1', label: 'Top 4 next-token probabilities (illustrative)' });
  bars.el.style.maxWidth = '420px';

  function ln(step) { return A.box('LayerNorm', { step: step, color: 'viz-mute' }); }
  /* Một sublayer có residual: pre-LN = LN → F → ⊕ ; post-LN = F → ⊕ → LN. */
  function sub(inner, step) {
    return A.res(st.pre ? [ln(step), A.arrow(), inner, A.arrow(), A.add(step)] : [inner, A.arrow(), A.add(step), A.arrow(), ln(step)], { step: step });
  }
  function encoder(out) {
    return A.col('Encoder', [
      A.box('Source sentence', { note: 'to translate', step: 1, io: true }), A.arrow(),
      A.box('Embedding + position', { shape: '(m, d)', step: 2, color: 'viz-3' }), A.arrow(),
      A.group([
        sub(A.box('Self-Attention', { note: 'no mask: sees every position', shape: '(m, d)', step: 3, color: 'c1' }), 3), A.arrow(),
        sub(A.box('FFN', { shape: '(m, d)', step: 4, color: 'viz-3' }), 4)
      ], { repeat: '× N', step: 5 }), A.arrow(), out
    ]);
  }
  function decoder(cross) {
    var blk = [sub(A.box('Masked Multi-Head Attention', { note: 'mixes information across tokens', shape: '(4, 768)', step: 3, color: 'c1' }), 3), A.arrow()];
    if (cross) blk.push(sub(cross, 3), A.arrow());
    blk.push(sub(A.box('FFN', { note: '768 → 3072 → 768, each token alone', shape: '(4, 768)', step: 4, color: 'viz-3' }), 4));
    return A.col(cross ? 'Decoder' : 'Decoder-only (GPT-style)', [
      A.box('"Hà Nội là thủ"', { note: 'input text', step: 1, io: true }), A.arrow(),
      A.box('Tokenizer', { note: 'Hà · Nội · là · thủ', shape: '(4,)', step: 1, color: 'viz-2' }), A.arrow(),
      A.box('Embedding + position', { note: '768 numbers per token', shape: '(4, 768)', step: 2, color: 'viz-3' }), A.arrow(),
      A.group(blk, { repeat: '× N', step: 5 }), A.arrow(),
      st.pre ? A.box('Final LayerNorm', { shape: '(4, 768)', step: 6, color: 'viz-mute' })
        : A.box('No final LayerNorm', { note: 'post-LN: every sublayer already ends with one', step: 6, io: true }), A.arrow(),
      A.box('Linear', { note: 'one score (logit) per vocabulary token', shape: '(4, V)', step: 7, color: 'c1' }), A.arrow(),
      A.box('Softmax', { note: 'last row only ("thủ")', shape: '(V,)', step: 8, color: 'viz-5', body: barsBox }), A.arrow(),
      A.box('"đô"', { note: 'next token: append it and repeat', step: 9, io: true })
    ]);
  }
  function build() {
    V.clear(stage);
    if (st.encdec) {
      var out = A.box('Encoder output', { note: 'gives K and V to the decoder’s Cross-Attention', shape: '(m, d)', step: 3, color: 'viz-5' });
      var cross = A.box('Cross-Attention', { note: 'Q from the decoder, K and V from the encoder', shape: '(4, 768)', step: 3, hot: true });
      root = A.build([encoder(out), decoder(cross)]);
      root.style.setProperty('--k-on', 'var(--c1)');   // san hô để dành cho Cross-Attention và mũi tên nối cột; bước đang xét sáng màu ngọc
      stage.appendChild(root);
      /* Mũi tên vào khối Cross-Attention ở mép không có chữ "residual" (chữ nằm giữa đường tắt): post-LN mép trên, pre-LN mép dưới. */
      A.link(root, out, cross, { toAt: st.pre ? 'bottom' : 'top' });
    } else stage.appendChild(root = A.build(decoder(), { slim: true }));
    paint();
  }
  function paint() {
    A.mark(root, st.step, { dim: !!st.moved });   // lúc mới mở: thấy cả sơ đồ, chưa làm mờ gì
    q('[data-k=shape]').textContent = SHAPE[st.step - 1];
    q('[data-k=ln]').textContent = st.pre ? 'pre-LN: x + F(LN(x))' : 'post-LN: LN(x + F(x))';
  }
  Kit.on('step', function (d) { if (d.el.id === 'flow-steps') { st.moved = st.moved || d.index > 0; st.step = d.index + 1; paint(); } });
  var lnBtns = Kit.$$('[data-ln]', fig);
  function isPre(b) { return b.getAttribute('data-ln') === 'pre'; }
  function setPre(v) {
    st.pre = v;
    lnBtns.forEach(function (b) { b.setAttribute('aria-pressed', String(isPre(b) === v)); });
  }
  lnBtns.forEach(function (b) { b.addEventListener('click', function () { setPre(isPre(b)); build(); }); });
  var ed = q('[data-act=encdec]');
  var preBefore = st.pre;
  /* Bản gốc 2017 là post-LN: bật encoder–decoder thì chuyển sang post-LN (vẫn đổi lại được), tắt thì trả về kiểu đang chọn trước đó. */
  ed.addEventListener('click', function () {
    st.encdec = !st.encdec;
    ed.setAttribute('aria-pressed', String(st.encdec));
    if (st.encdec) { preBefore = st.pre; setPre(false); } else setPre(preBefore);
    build();
  });
  build();
});
