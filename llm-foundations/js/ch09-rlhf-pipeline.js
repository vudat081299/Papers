/* ch09-rlhf-pipeline.js — "RLHF 3 bước" (chương 09, mục #reward-model).
   Sơ đồ .k-arch ba cột (SFT · RM · PPO) như Figure 2 của InstructGPT; stepper #rlhf-steps (9 bước con) tô khối đang xét.
   Bảng xếp hạng: K ∈ [4, 9] câu, đổi thứ hạng bằng ↑ ↓; danh sách C(K,2) cặp (y_w, y_l). Mặc định K = 4, D > C > A > B →
   (D,C), (D,A), (D,B), (C,A), (C,B), (A,B). Số prompt theo §3.2: SFT ~13k, RM 33k, PPO 31k. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-rlhf-pipeline');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích và 9 bước của stepper ở data/09-finetuning-rlhf.json
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: V.ui.readouts([['stage', 'Stage'], ['human', 'Human role'], ['trained', 'Trained here'], ['rank', 'Ranking'], ['pairs', 'Pairs C(K,2)']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var LET = 'ABCDEFGHI'.split(''), RANK0 = ['D', 'C', 'A', 'B'];
  var st = { step: 1, rank: RANK0.slice() };
  var STAGE = ['1 · SFT', '2 · Reward model', '3 · PPO'];
  var HUMAN = ['writes demonstrations', 'compares & ranks', 'none — the RM scores'];
  var TRAINED = ['SFT model (from GPT-3)', 'reward model (6B)', 'policy (init from SFT)'];

  function box(name, note, steps, c, io) {
    return h('div', { class: 'k-arch__box' + (io ? ' k-arch__box--io' : ''), 'data-step': steps, style: c ? '--c: var(' + c + ')' : null },
      [h('b', null, name), note ? h('span', null, note) : null]);
  }
  function arrow() { return h('span', { class: 'k-arch__arrow', 'aria-hidden': 'true' }); }
  var rankNote = h('span', null, ''), pairNote = h('span', null, ''), kNote = h('span', null, '');
  var rankBox = h('div', { class: 'k-arch__box', 'data-step': '5', style: '--c: var(--c3)' }, [h('b', null, 'Labeler ranks'), rankNote]);
  var sampBox = h('div', { class: 'k-arch__box', 'data-step': '4', style: '--c: var(--c6)' }, [h('b', null, 'Model samples K answers'), kNote]);
  var rmBox = h('div', { class: 'k-arch__box', 'data-step': '6', style: '--c: var(--c4)' }, [h('b', null, 'Train reward model (6B) ∇'), pairNote, h('span', { class: 'k-arch__shape' }, '33k prompts')]);
  function col(title, kids, i) { return h('div', { class: 'k-arch__col', 'data-col': i }, [h('p', { class: 'k-arch__title' }, title)].concat(kids)); }
  var arch = h('div', { class: 'k-arch k-arch--cols', style: 'grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr)); align-items: start' }, [
    col('Step 1 · SFT', [
      box('Prompt', 'e.g. "Giải thích trọng lực cho trẻ 6 tuổi"', '1', null, true), arrow(),
      box('Labeler writes the answer', 'người viết câu mẫu', '2', '--c3'), arrow(),
      h('div', { class: 'k-arch__box', 'data-step': '3', style: '--c: var(--c1)' }, [h('b', null, 'Fine-tune GPT-3 ∇'), h('span', null, 'cross-entropy trên câu mẫu'), h('span', { class: 'k-arch__shape' }, '~13k prompts')])
    ], 0),
    col('Step 2 · Reward model', [
      box('Prompt', null, '4', null, true), arrow(), sampBox, arrow(), rankBox, arrow(), rmBox
    ], 1),
    col('Step 3 · PPO', [
      box('New prompt', 'chỉ từ API', '7', null, true), arrow(),
      box('Policy writes y', 'khởi tạo từ SFT', '7', '--c1'), arrow(),
      box('RM scores r', 'điểm reward model', '8', '--c4'), arrow(),
      box('− β · KL vs SFT', 'phạt khi đi xa SFT', '8', '--c2'), arrow(),
      h('div', { class: 'k-arch__box', 'data-step': '9', style: '--c: var(--c1)' }, [h('b', null, 'PPO update ∇'), h('span', null, '+ pre-training gradient (PPO-ptx)'), h('span', { class: 'k-arch__shape' }, '31k prompts')])
    ], 2)
  ]);
  stage.appendChild(arch);

  /* Bảng xếp hạng + cặp. */
  var rankPanel = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Step 2 · Ranking (best → worst) · use ↑ ↓'));
  var pairPanel = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'Step 2 · Pairs (y_w, y_l) for the reward model'));
  var list = h('ol', { style: 'list-style: none; margin: 0; padding: 0; display: grid; gap: 4px' });
  var chips = h('div', { style: 'display: flex; flex-wrap: wrap; gap: 4px' });
  rankPanel.appendChild(list); pairPanel.appendChild(chips);
  var ctlBox = h('div');
  rankPanel.appendChild(ctlBox);
  var kCtl = V.control(ctlBox, { label: 'K (answers ranked)', min: 4, max: 9, step: 1, value: 4, fmt: function (v) { return String(v); },
    onInput: function (v) { setK(v); } });
  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 240px; margin-top: var(--s4)' }, [rankPanel, pairPanel]);
  stage.appendChild(panels);

  function setK(k) {
    if (k === st.rank.length) return;
    var keep = st.rank.filter(function (l) { return LET.indexOf(l) < k; });
    LET.slice(0, k).forEach(function (l) { if (keep.indexOf(l) < 0) keep.push(l); });
    st.rank = keep; paint();
  }
  function move(i, d) {
    var j = i + d;
    if (j < 0 || j >= st.rank.length) return;
    var t = st.rank[i]; st.rank[i] = st.rank[j]; st.rank[j] = t;
    paint();
    var btn = list.children[j] && list.children[j].querySelector(d < 0 ? '[data-up]' : '[data-down]');
    if (btn && !btn.disabled) btn.focus();
  }
  function pairs() {
    var p = [];
    for (var i = 0; i < st.rank.length; i++) for (var j = i + 1; j < st.rank.length; j++) p.push([st.rank[i], st.rank[j]]);
    return p;
  }
  function paint() {
    var K = st.rank.length, P = pairs(), col = st.step <= 3 ? 0 : st.step <= 6 ? 1 : 2;
    V.clear(list);
    st.rank.forEach(function (l, i) {
      list.appendChild(h('li', { style: 'display: flex; align-items: center; gap: 6px' }, [
        h('span', { class: 'k-token', style: '--c: var(--c' + (i === 0 ? 3 : i === K - 1 ? 2 : 1) + '); min-width: 2.2em; justify-content: center' }, l),
        h('span', { class: 'k-muted', style: 'font-size: var(--fs-xs); min-width: 3.5em' }, '#' + (i + 1)),
        h('button', { class: 'k-icbtn k-icbtn--sm', type: 'button', 'data-up': '', 'aria-label': 'Move ' + l + ' up', disabled: i === 0 ? '' : null, onclick: function () { move(i, -1); } }, '↑'),
        h('button', { class: 'k-icbtn k-icbtn--sm', type: 'button', 'data-down': '', 'aria-label': 'Move ' + l + ' down', disabled: i === K - 1 ? '' : null, onclick: function () { move(i, 1); } }, '↓')
      ]));
    });
    V.clear(chips);
    P.forEach(function (p) { chips.appendChild(h('span', { class: 'k-chip', style: 'font-family: var(--mono)' }, '(' + p[0] + ', ' + p[1] + ')')); });
    var order = st.rank.join(' > ');
    rankNote.textContent = order;
    kNote.textContent = 'K = ' + K + ': ' + LET.slice(0, K).join(', ');
    pairNote.textContent = P.length + ' pairs = one batch element';
    Kit.$$('[data-step]', arch).forEach(function (el) {
      var on = el.getAttribute('data-step') === String(st.step);
      var c = +el.closest('[data-col]').getAttribute('data-col');
      el.classList.toggle('is-on', on);
      el.classList.toggle('is-dim', c !== col);
    });
    /* Không làm mờ bảng xếp hạng ở bước 1, 3: mờ thì chữ trong theme tối gần như mất (review UI #6). Nhãn "Step 2" đủ báo ngữ cảnh. */
    out('stage').textContent = STAGE[col] + ' (' + st.step + ' / 9)';
    out('human').textContent = HUMAN[col];
    out('trained').textContent = TRAINED[col];
    out('rank').textContent = order;
    out('pairs').textContent = 'C(' + K + ',2) = ' + K + '·' + (K - 1) + '/2 = ' + P.length;
  }
  Kit.on('step', function (d) { if (d.el.id === 'rlhf-steps') { st.step = d.index + 1; paint(); } });
  q('[data-act=reset]').addEventListener('click', function () {
    st.rank = RANK0.slice(); kCtl.set(4);
    if (Kit.stepper) Kit.stepper.go(q('#rlhf-steps'), 0);
    st.step = 1; paint();
  });
  paint();
});
