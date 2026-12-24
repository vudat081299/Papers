/* ch09-rlhf-pipeline.js — "RLHF 3 bước" (chương 09, mục #reward-model).
   Sơ đồ ba cột (V.arch: SFT · RM · PPO) như Figure 2 của InstructGPT; stepper #rlhf-steps (9 bước con) tô khối đang xét, mờ hai cột kia.
   Mẫu nhìn: hình thu nhỏ blocks-columns (khung đứt mỗi cột, đường san hô nối cột: mô hình train xong được dùng ở cột sau) và ranking.
   Dưới sơ đồ: thanh K, bảng xếp hạng (V.rank, thanh = tỉ lệ cặp thắng) và bảng tam giác C(K,2) cặp (y_w, y_l): hàng = câu thắng, cột = câu thua.
   Chỉ bấm được ở bước 2 (inert + .is-dim ở bước 1, 3). Bảng cặp cao cố định, bảng xếp hạng luôn giữ 5 hàng nên kéo K không làm trang nhảy.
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
  function group(kids) { var g = A.group(kids); g.style.paddingTop = 'var(--s3)'; return g; }
  var fit = A.box('Fine-tune GPT-3 ∇', { note: 'cross-entropy on demonstrations', shape: '~13k prompts', step: 3, color: 'c1' });
  var sample = A.box('Model samples K answers', { note: kNote, step: 4 });
  var train = A.box('Train reward model (6B) ∇', { note: pairNote, shape: '33k prompts', step: 6, color: 'c1' });
  var score = A.box('RM scores r', { note: 'the trained reward model', step: 8 });
  var arch = A.build([
    A.col('Step 1 · SFT', [
      A.box('Prompt', { note: 'e.g. "Giải thích trọng lực cho trẻ 6 tuổi"', step: 1, io: true }), A.arrow(),
      group([A.box('Labeler writes the answer', { note: 'a human demonstration', step: 2 }), A.arrow(), fit])]),
    A.col('Step 2 · Reward model', [
      A.box('Prompt', { step: 4, io: true }), A.arrow(),
      group([sample, A.arrow(), A.box('Labeler ranks', { note: rankNote, step: 5 }), A.arrow(), train])]),
    A.col('Step 3 · PPO', [
      A.box('New prompt', { note: 'API prompts only', step: 7, io: true }), A.arrow(),
      group([A.box('Policy writes y', { note: 'starts from SFT', step: 7 }), A.arrow(), score, A.arrow(),
        A.box('− β · KL vs SFT', { note: 'penalty for drifting from SFT', step: 8 }), A.arrow(),
        A.box('PPO update ∇', { note: '+ pre-training gradient (PPO-ptx)', shape: '31k prompts', step: 9, color: 'c1' })])])
  ], { min: 190 });

  /* Bảng xếp hạng + cặp. Thanh K đứng trên cả hai nên không chạy khỏi con trỏ khi danh sách dài ra. */
  var rankPanel = h('div', { class: 'k-viz__panel', style: 'padding-bottom: 5px' }, h('p', { class: 'k-label' }, 'Step 2 · Ranking, best first'));
  var pairPanel = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Step 2 · Pairs (winner, loser)'));
  var lab = h('div'), pairBox = h('div'), PH = 246;
  pairPanel.appendChild(pairBox);
  var kCtl = V.control(lab, { label: 'Step 2 · Answers to rank, K', min: 4, max: 9, step: 1, value: 4, fmt: String, onInput: function (v) { setK(v); } });
  var list = V.rank(rankPanel, items(st.rank), { label: 'Ranking, best first; the bar is the share of its pairs an answer wins', perCol: 5, hot: function (id, ids) { return id === ids[0]; },
    onChange: function (ids) { st.rank = ids; Kit.$$('.k-rank__m > i', list.el).forEach(function (b, i) { b.style.width = (100 * wins(i, ids.length)).toFixed(1) + '%'; }); paint(); } });
  /* Mọi bề rộng: 5 hàng một cột, từ mục thứ 6 sang cột bên. K = 4: bốn hàng chia đều đúng chiều cao ấy, không để trống một hàng. */
  var RH = matchMedia('(pointer: coarse)').matches ? 54 : 42;
  Object.assign(list.el.style, { gridAutoFlow: 'column', gridAutoColumns: 'minmax(0, 1fr)' });
  function rows() { list.el.style.gridTemplateRows = st.rank.length < 5 ? 'repeat(4, minmax(calc((' + 5 * RH + 'px + var(--s2)) / 4), auto))' : 'repeat(5, minmax(' + RH + 'px, auto))'; }
  rows();
  var work = h('div', { style: 'display: grid; gap: var(--s3); margin-top: var(--s5)' },
    [lab, h('div', { class: 'k-viz__panels', style: '--k-panel-min: 280px' }, [rankPanel, pairPanel])]);
  stage.appendChild(arch); stage.appendChild(work);
  A.link(arch, fit, sample, { toAt: 'top' }); A.link(arch, train, score);

  function wins(i, K) { return (K - 1 - i) / (K - 1); }
  /** Hai cột trên điện thoại: hàng chỉ đủ chỗ cho chữ và hai nút 44px, bỏ thanh và thu khoảng cách. */
  function meters() {
    var tight = st.rank.length > 5 && rankPanel.clientWidth < 420 && matchMedia('(max-width: 760px)').matches;
    Kit.$$('.k-rank__m', list.el).forEach(function (m) { m.style.display = tight ? 'none' : ''; });
    Kit.$$('.k-rank__item', list.el).forEach(function (li) { li.style.gap = tight ? '0' : ''; li.style.padding = tight ? '0 0 0 4px' : ''; });
  }
  function items(ids) { return ids.map(function (l, i) { return { id: l, label: l, score: wins(i, ids.length) }; }); }

  function setK(k) {
    if (k === st.rank.length) return;
    var keep = st.rank.filter(function (l) { return LET.indexOf(l) < k; });
    LET.slice(0, k).forEach(function (l) { if (keep.indexOf(l) < 0) keep.push(l); });
    st.rank = keep; list.set(items(keep)); rows(); meters(); paint();
  }
  /** Bảng tam giác: ô (hàng i, cột j > i) = cặp (thắng, thua). Khung cao cố định, ô co theo K. */
  function drawPairs() {
    V.clear(pairBox);
    var R = st.rank, K = R.length, W = V.innerW(pairBox, 220, 560), n = K * (K - 1) / 2, list = [];
    var svg = V.svg(pairBox, { w: W, h: PH, minFont: true }), k = V.fontK(svg), L = 24 * k, T = 24 * k, cw = Kit.px((W - L) / K), rh = Kit.px((PH - T) / K), gap = 3;
    svg.style.display = 'block'; Kit.snap(svg, [cw, rh]);
    R.forEach(function (w, i) {
      V.text(svg, L + (i + .5) * cw, T - 9, w, { 'text-anchor': 'middle', class: i ? 'k-t-strong' : 'k-t-muted' });
      V.text(svg, L / 2 - 2, T + (i + .5) * rh + 4 * k, w, { 'text-anchor': 'middle', class: 'k-t-strong' + (i ? i === K - 1 ? ' k-t-muted' : '' : ' k-t-c'), style: i ? null : '--c: var(--c2)' });
      R.forEach(function (l, j) {
        var on = j > i, x = L + j * cw + gap / 2, y = T + i * rh + gap / 2;
        V.el('rect', { x: x, y: y, width: cw - gap, height: rh - gap, rx: 4, fill: on ? i ? V.tint('viz-3', 74 - 48 * i / K) : V.tint('c2', 20) : V.tint('viz-grid', 70), stroke: on && !i ? 'var(--c2)' : 'none', 'stroke-width': 1.25 }, svg);
        if (!on) return;
        list.push('(' + w + ', ' + l + ')');
        V.text(svg, x + (cw - gap) / 2, y + (rh - gap) / 2 + 4 * k, cw > 46 * k ? list[list.length - 1] : w + ',' + l, { 'text-anchor': 'middle', class: 'k-t-mono', style: 'fill: ' + (i ? 'var(--ink)' : V.textColor('c2')) });
      });
    });
    svg.setAttribute('aria-label', n + ' pairs (winner, loser): ' + list.join(' '));
    return n;
  }
  function paint() {
    var K = st.rank.length, n = drawPairs(), col = st.step <= 3 ? 0 : st.step <= 6 ? 1 : 2, order = st.rank.join(K > 6 ? '\u200a>\u200a' : '\u2009>\u2009');
    rankNote.textContent = order;      // dấu cách hẹp: 9 chữ vẫn vừa một dòng
    kNote.textContent = 'K = ' + K + ': ' + (K > 6 ? 'A, B, …, ' + LET[K - 1] : LET.slice(0, K).join(', '));
    pairNote.textContent = n + ' pairs = one batch element';
    A.mark(arch, st.step, { scope: 'col' });
    work.classList.toggle('is-dim', col !== 1); work.inert = col !== 1;
    out('stage').textContent = STAGE[col];      // số bước con đã có ở thanh "Step n / 9" của stepper
    out('human').textContent = HUMAN[col];
    out('trained').textContent = TRAINED[col];
    out('pairs').textContent = 'C(' + K + ',2) = ' + K + '·' + (K - 1) + '/2 = ' + n;
  }
  Kit.on('step', function (d) { if (d.el.id === 'rlhf-steps') { st.step = d.index + 1; paint(); } });
  q('[data-act=reset]').addEventListener('click', function () {
    st.rank = RANK0.slice(); list.set(items(st.rank)); rows(); meters(); kCtl.set(4);
    if (Kit.stepper) Kit.stepper.go(q('#rlhf-steps'), 0);
    st.step = 1; paint();
  });
  paint();
  V.onResize(pairBox, drawPairs); V.onResize(rankPanel, meters);
  /* Chữ trong khối đổi theo K: giữ chỗ cho K = 9, sơ đồ không cao thêm khi kéo. */
  [[kNote, 'K = 6: A, B, C, D, E, F'], [rankNote, 'D > C > A > B > E > F > G > H > I'.replace(/ /g, '\u200a')], [pairNote, '36 pairs = one batch element']].forEach(function (p) {
    if (p[0] !== pairNote) p[0].parentNode.style.flex = '0 0 100%'; V.hold(p[0].closest('.k-arch__box'), function (snap) { var t = p[0].textContent; p[0].textContent = p[1]; snap(); p[0].textContent = t; });
  });
  V.hold(q('.k-readouts'), { stage: STAGE[1], human: HUMAN[2], trained: TRAINED[0], pairs: 'C(9,2) = 9·8/2 = 36' });      // chữ dài nhất, để bấm Next không đẩy phần dưới
});
