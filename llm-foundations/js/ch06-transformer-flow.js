/* ch06-transformer-flow.js — "Hành trình của dữ liệu qua Transformer" (chương 06, mục #block).
   Sơ đồ .k-arch dựng lại theo hai nút: pre-LN / post-LN và encoder–decoder; stepper #flow-steps (9 bước) tô khối đang xét.
   Shape với n = 4 token, d_model = 768, d_ff = 3072 (GPT-1, content/sources.md). Xác suất top-4 minh hoạ: softmax(4, 2, 1, 0.5). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-transformer-flow');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích và 9 bước của stepper ở data/06-transformer.json
    head: V.ui.btns([{ label: 'Pre-LN', pressed: true, attrs: { 'data-ln': 'pre' } }, { label: 'Post-LN', pressed: false, attrs: { 'data-ln': 'post' } },
      { label: 'Encoder–decoder', act: 'encdec', pressed: false }]),
    ui: V.ui.readouts([['step', 'Step'], ['shape', 'Tensor shape'], ['ln', 'Sublayer']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var stage = q('[data-stage]');
  var st = { pre: true, encdec: false, step: 1 };
  var SHAPE = ['(4,) — 4 ID', '(4, 768)', '(4, 768)', '(4, 768); bên trong (4, 3072)', '(4, 768)', '(4, 768)', '(4, V)', '(V,) — chỉ vị trí cuối', '1 token: "đô"'];
  var NAME = ['Tokenizer', 'Embedding + position', 'Masked attention', 'FFN', 'Repeat × N', 'Final LayerNorm', 'Linear → logits', 'Softmax', 'Next token'];
  var CAND = ['đô', 'phố', 'nhà', 'sông'], P = V.softmax([4, 2, 1, 0.5]);
  var barsBox = h('div', { class: 'k-arch__box', 'data-step': '8' });
  var bars = V.bars(barsBox, P, { labels: CAND, max: 1, w: 340, rowH: 24, labelW: 52, highlight: 0, label: 'Top 4 next-token probabilities (illustrative)' });
  bars.el.style.maxWidth = '420px';

  function box(name, note, shape, steps, o) {
    o = o || {};
    return h('div', { class: 'k-arch__box' + (o.io ? ' k-arch__box--io' : ''), 'data-step': steps, style: o.c ? '--c: var(' + o.c + ')' : null },
      [h('b', null, name), note ? h('span', null, note) : null, shape ? h('span', { class: 'k-arch__shape' }, shape) : null]);
  }
  function arrow() { return h('span', { class: 'k-arch__arrow', 'aria-hidden': 'true' }); }
  function ln(steps) { return box('LayerNorm', null, null, steps, { c: '--ink-4' }); }
  /* Một sublayer có residual: pre-LN = LN → F → ⊕ ; post-LN = F → ⊕ → LN. */
  function sub(inner, steps) {
    var kids = st.pre ? [ln(steps), arrow(), inner, arrow(), h('div', { class: 'k-arch__add', 'data-step': steps, 'aria-label': 'add residual' })]
      : [inner, arrow(), h('div', { class: 'k-arch__add', 'data-step': steps, 'aria-label': 'add residual' }), arrow(), ln(steps)];
    return h('div', { class: 'k-arch__res', 'data-label': 'residual', 'data-step': steps }, kids);
  }
  function encoder() {
    return h('div', { class: 'k-arch__col' }, [
      h('p', { class: 'k-arch__title' }, 'Encoder'),
      box('Source sentence', 'câu cần dịch', null, '1', { io: true }), arrow(),
      box('Embedding + position', null, '(m, d)', '2', { c: '--c3' }), arrow(),
      h('div', { class: 'k-arch__group', 'data-repeat': '× N', 'data-step': '5' }, [
        sub(box('Self-Attention', 'không mask: nhìn mọi vị trí', '(m, d)', '3', { c: '--c1' }), '3'), arrow(),
        sub(box('FFN', null, '(m, d)', '4', { c: '--c4' }), '4')
      ]), arrow(),
      box('Encoder output', 'thành K, V cho cross-attention của decoder', '(m, d)', '3', { io: true })
    ]);
  }
  function decoder() {
    var blk = [sub(box('Masked Multi-Head Attention', 'trộn thông tin giữa các token', '(4, 768)', '3', { c: '--c1' }), '3'), arrow()];
    if (st.encdec) blk.push(sub(box('Cross-Attention', 'Q từ decoder, K và V từ encoder', '(4, 768)', '3', { c: '--c2' }), '3'), arrow());
    blk.push(sub(box('FFN', '768 → 3072 → 768, từng token riêng', '(4, 768)', '4', { c: '--c4' }), '4'));
    return h('div', { class: 'k-arch__col' }, [
      h('p', { class: 'k-arch__title' }, st.encdec ? 'Decoder' : 'Decoder-only (GPT-style)'),
      box('"Hà Nội là thủ"', 'văn bản vào', null, '1', { io: true }), arrow(),
      box('Tokenizer', 'Hà · Nội · là · thủ', '(4,)', '1', { c: '--c6' }), arrow(),
      box('Embedding + position', '768 số mỗi token', '(4, 768)', '2', { c: '--c3' }), arrow(),
      h('div', { class: 'k-arch__group', 'data-repeat': '× N', 'data-step': '5' }, blk), arrow(),
      st.pre ? box('Final LayerNorm', null, '(4, 768)', '6', { c: '--ink-4' })
        : box('No final LayerNorm', 'post-LN: LayerNorm đã nằm sau mỗi sublayer', null, '6', { io: true }), arrow(),
      box('Linear', 'mỗi token trong vocabulary một điểm (logits)', '(4, V)', '7', { c: '--c5' }), arrow(),
      box('Softmax', 'chỉ hàng cuối ("thủ")', '(V,)', '8', { c: '--c5' }),
      barsBox, arrow(),
      box('"đô"', 'token tiếp theo, nối vào câu rồi lặp lại', null, '9', { io: true })
    ]);
  }
  function build() {
    V.clear(stage);
    var arch = h('div', { class: 'k-arch' + (st.encdec ? ' k-arch--cols' : '') }, st.encdec ? [encoder(), decoder()] : [decoder()]);
    stage.appendChild(arch);
    paint();
  }
  function paint() {
    var inGroup = st.step === 5;
    Kit.$$('[data-step]', stage).forEach(function (el) {
      var on = el.getAttribute('data-step') === String(st.step);
      if (el.classList.contains('k-arch__res')) return;
      if (el.classList.contains('k-arch__group')) { el.classList.toggle('is-on', on); return; }
      var leaf = on || (inGroup && el.closest('.k-arch__group'));
      el.classList.toggle('is-on', on);
      el.classList.toggle('is-dim', !leaf);
    });
    q('[data-k=step]').textContent = st.step + ' / 9 · ' + NAME[st.step - 1];
    q('[data-k=shape]').textContent = SHAPE[st.step - 1];
    q('[data-k=ln]').textContent = st.pre ? 'pre-LN: x + F(LN(x))' : 'post-LN: LN(x + F(x))';
  }
  Kit.on('step', function (d) { if (d.el.id === 'flow-steps') { st.step = d.index + 1; paint(); } });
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
  bars.update(P);
});
