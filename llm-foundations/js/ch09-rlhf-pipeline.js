/* ch09-rlhf-pipeline.js — "RLHF 3 bước" (chương 09, mục #reward-model).
   Sơ đồ ba cột (V.arch: SFT · RM · PPO) như Figure 2 của InstructGPT; stepper #rlhf-steps (9 bước con) tô khối đang xét, mờ hai cột kia.
   Dưới sơ đồ: thanh K, bảng xếp hạng (V.rank) và danh sách C(K,2) cặp (y_w, y_l); chỉ bấm được ở bước 2 (inert + .is-dim ở bước 1, 3).
   K ∈ [4, 9]; mặc định K = 4, D > C > A > B → (D,C), (D,A), (D,B), (C,A), (C,B), (A,B). Số prompt theo §3.2: SFT ~13k, RM 33k, PPO 31k. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-rlhf-pipeline');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h, A = V.arch;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích và 9 bước của stepper ở data/09-finetuning-rlhf.json
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.readouts([['stage', 'Stage'], ['human', 'Human role'], ['trained', 'Trained here'], ['pairs', 'Pairs C(K,2)']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var LET = 'ABCDEFGHI'.split(''), RANK0 = ['D', 'C', 'A', 'B'];
  var st = { step: 1, rank: RANK0.slice() };
  var STAGE = ['1 · SFT', '2 · Reward model', '3 · PPO'];
  var HUMAN = ['writes demonstrations', 'compares & ranks', 'none — the RM scores'];
  var TRAINED = ['SFT model (from GPT-3)', 'reward model (6B)', 'policy (init from SFT)'];

  var kNote = h('span'), rankNote = h('span'), pairNote = h('span');    // chữ trong khối đổi theo K và thứ hạng
  var arch = A.build([
    A.col('Step 1 · SFT', [
      A.box('Prompt', { note: 'e.g. "Giải thích trọng lực cho trẻ 6 tuổi"', step: 1, io: true }), A.arrow(),
      A.box('Labeler writes the answer', { note: 'a human demonstration', step: 2, color: 'c3' }), A.arrow(),
      A.box('Fine-tune GPT-3 ∇', { note: 'cross-entropy on demonstrations', shape: '~13k prompts', step: 3, color: 'c1' })]),
    A.col('Step 2 · Reward model', [
      A.box('Prompt', { step: 4, io: true }), A.arrow(),
      A.box('Model samples K answers', { note: kNote, step: 4, color: 'c6' }), A.arrow(),
      A.box('Labeler ranks', { note: rankNote, step: 5, color: 'c3' }), A.arrow(),
      A.box('Train reward model (6B) ∇', { note: pairNote, shape: '33k prompts', step: 6, color: 'c4' })]),
    A.col('Step 3 · PPO', [
      A.box('New prompt', { note: 'API prompts only', step: 7, io: true }), A.arrow(),
      A.box('Policy writes y', { note: 'starts from SFT', step: 7, color: 'c1' }), A.arrow(),
      A.box('RM scores r', { note: 'the trained reward model', step: 8, color: 'c4' }), A.arrow(),
      A.box('− β · KL vs SFT', { note: 'penalty for drifting from SFT', step: 8, color: 'c2' }), A.arrow(),
      A.box('PPO update ∇', { note: '+ pre-training gradient (PPO-ptx)', shape: '31k prompts', step: 9, color: 'c1' })])
  ], { min: 190 });

  /* Bảng xếp hạng + cặp. Thanh K đứng trên cả hai nên không chạy khỏi con trỏ khi danh sách dài ra. */
  var rankPanel = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Step 2 · Ranking, best first'));
  var pairPanel = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Step 2 · Pairs (winner, loser)'));
  var lab = h('div'), chips = h('div', { class: 'k-tokens k-mt-0 k-mb-0' });
  pairPanel.appendChild(chips);
  var kCtl = V.control(lab, { label: 'Step 2 · Answers to rank, K', min: 4, max: 9, step: 1, value: 4, fmt: String, onInput: function (v) { setK(v); } });
  var list = V.rank(rankPanel, st.rank, { label: 'Ranking, best first', onChange: function (ids) { st.rank = ids; paint(); } });
  var work = h('div', { style: 'display: grid; gap: var(--s3); margin-top: var(--s5)' },
    [lab, h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [rankPanel, pairPanel])]);
  /* Màn rộng: danh sách chảy theo cột, 5 hàng một cột, giữ sẵn 5 hàng → K từ 4 tới 9 không đổi chiều cao. */
  V.onResize(stage, function (w) {
    list.el.style.cssText = w < 640 ? '' : 'grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); grid-template-rows: repeat(5, calc(var(--h-sm) + var(--s2) + 2px))';
  });
  stage.appendChild(arch); stage.appendChild(work);

  function setK(k) {
    if (k === st.rank.length) return;
    var keep = st.rank.filter(function (l) { return LET.indexOf(l) < k; });
    LET.slice(0, k).forEach(function (l) { if (keep.indexOf(l) < 0) keep.push(l); });
    st.rank = keep; list.set(keep); paint();
  }
  function pairs() {
    var p = [];
    st.rank.forEach(function (w, i) { st.rank.slice(i + 1).forEach(function (l) { p.push([w, l]); }); });
    return p;
  }
  function paint() {
    var K = st.rank.length, P = pairs(), col = st.step <= 3 ? 0 : st.step <= 6 ? 1 : 2, order = st.rank.join(' > ');
    V.clear(chips);
    P.forEach(function (p) { chips.appendChild(h('span', { class: 'k-chip k-mono' }, '(' + p[0] + ', ' + p[1] + ')')); });
    rankNote.textContent = order.replace(/ /g, '\u2009');      // dấu cách hẹp: 9 chữ vẫn vừa một dòng
    kNote.textContent = 'K = ' + K + ': ' + LET.slice(0, K).join(', ');
    pairNote.textContent = P.length + ' pairs = one batch element';
    A.mark(arch, st.step, { scope: 'col' });
    work.classList.toggle('is-dim', col !== 1); work.inert = col !== 1;
    out('stage').textContent = STAGE[col];      // số bước con đã có ở thanh "Step n / 9" của stepper
    out('human').textContent = HUMAN[col];
    out('trained').textContent = TRAINED[col];
    out('pairs').textContent = 'C(' + K + ',2) = ' + K + '·' + (K - 1) + '/2 = ' + P.length;
  }
  Kit.on('step', function (d) { if (d.el.id === 'rlhf-steps') { st.step = d.index + 1; paint(); } });
  q('[data-act=reset]').addEventListener('click', function () {
    st.rank = RANK0.slice(); list.set(st.rank.slice()); kCtl.set(4);
    if (Kit.stepper) Kit.stepper.go(q('#rlhf-steps'), 0);
    st.step = 1; paint();
  });
  paint();
});
