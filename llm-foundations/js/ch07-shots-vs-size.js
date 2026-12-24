/* ch07-shots-vs-size.js — "Zero/one/few-shot và fine-tuning" (chương 07, mục #gpt3).
   Trái: thẻ prompt theo Figure 2.1 của GPT-3 (ví dụ dịch Anh → Pháp, "cheese =>"); fine-tuning: mỗi ví dụ một bước ∇ cập nhật weight;
   zero/one/few-shot: ví dụ nằm trong prompt, weight đóng băng. Phải: TriviaQA GPT-3 175B (§3.1.2, Table 3.3): 0S 64.3, 1S 68.0, FS 71.2.
   Không vẽ đường cong theo kích thước (không có số liệu đã trích). Độ dài prompt đếm theo từ/ký hiệu — minh hoạ, không phải token thật. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-shots-vs-size');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {      // điều khiển (nhãn là của code); lời giải thích của hình ở data/07-pretraining.json
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-viz__body', ['div.k-btn-group', { role: 'group', 'aria-label': 'Mode' }].concat(
      [['ft', 'Fine-tuning'], ['0', 'Zero-shot'], ['1', 'One-shot'], ['3', 'Few-shot']].map(function (m) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-mode': m[0], 'aria-pressed': String(m[0] === '0') }, m[1]];
      }))]],
    ui2: [V.ui.controls([['div.k-btns',
      ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'less', 'aria-label': 'Remove one example' }, '− example'],
      ['button.k-btn.k-btn--sm.k-btn--primary', { type: 'button', 'data-act': 'more', 'aria-label': 'Add one example' }, '+ example']]]),
      V.ui.readouts([['ex', 'Examples'], ['w', 'Weights updated?'], ['len', 'Prompt length'], ['acc', 'TriviaQA, 175B']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var TASK = 'Dịch tiếng Anh sang tiếng Pháp:';
  var EX = ['sea otter => loutre de mer', 'peppermint => menthe poivrée', 'plush girafe => girafe peluche'];
  var TEST = 'cheese =>';
  var ACC = [64.3, 68.0, 71.2], ACC_LAB = ['Zero-shot', 'One-shot', 'Few-shot'];
  var st = { ft: false, k: 0 };

  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var pPrompt = h('div', { class: 'k-viz__panel' });
  var pAcc = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'TriviaQA accuracy, GPT-3 175B (paper)'));
  panels.appendChild(pPrompt); panels.appendChild(pAcc);
  stage.appendChild(panels);
  var bars = V.bars(pAcc, ACC, { labels: ACC_LAB, max: 100, w: 320, rowH: 30, labelW: 84, fmt: function (x) { return x.toFixed(1) + '%'; }, label: 'TriviaQA accuracy: zero-shot 64.3%, one-shot 68.0%, few-shot 71.2%' });
  var note = h('p', { class: 'k-muted', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm)' });
  pAcc.appendChild(note);

  function line(text, tag, test) {
    return h('p', { class: 'k-prompt-line' + (test ? ' k-prompt-line--test' : '') }, [h('span', null, text), h('span', { class: 'k-prompt-line__tag' }, tag)]);
  }
  function card(title, lines, next) {
    return h('div', { class: 'k-viz__panel', style: next ? 'margin-top: var(--s4)' : null }, [h('p', { class: 'k-label' }, title), h('div', { class: 'k-prompt' }, lines)]);
  }
  function words(arr) { return arr.join(' ').split(/\s+/).filter(Boolean).length; }

  function paint() {
    V.clear(pPrompt);
    var shown = EX.slice(0, st.k), test = line(TEST, 'model answers', true), text;
    if (st.ft) {
      text = [TEST];
      pPrompt.appendChild(card('Training: one gradient step per example', shown.map(function (e) { return line(e, '∇ update'); })));
      pPrompt.appendChild(card('Prompt at test time', [test], true));
    } else {
      text = [TASK].concat(shown, TEST);
      pPrompt.appendChild(card('Prompt: weights frozen', [line(TASK, 'task')].concat(shown.map(function (e, i) { return line(e, 'example ' + (i + 1)); }), test)));
    }
    var idx = st.ft ? -1 : Math.min(st.k, 2);
    bars.update(ACC, { highlight: idx });
    note.replaceChildren(V.ui.text(fig, st.ft ? 'note-ft' : 'note-shots'));   // chữ: data/07-pretraining.json, viz-shots-vs-size.texts
    out('ex').textContent = st.ft ? st.k + ' (in training data)' : st.k + ' (in the prompt)';
    out('w').textContent = st.ft ? 'Yes — ' + st.k + ' gradient step' + (st.k > 1 ? 's' : '') : 'No — frozen';
    out('len').textContent = words(text) + ' words & symbols';
    out('acc').textContent = st.ft ? 'not reported' : ACC[idx].toFixed(1) + '%';
    Kit.$$('[data-mode]', fig).forEach(function (b) {
      var m = b.getAttribute('data-mode');
      var on = st.ft ? m === 'ft' : m !== 'ft' && Math.min(+m, 2) === Math.min(st.k, 2);
      b.setAttribute('aria-pressed', String(on));
    });
    q('[data-act=less]').disabled = st.k <= (st.ft ? 1 : 0);
    q('[data-act=more]').disabled = st.k >= 3;
  }

  Kit.$$('[data-mode]', fig).forEach(function (b) {
    b.addEventListener('click', function () {
      var m = b.getAttribute('data-mode');
      if (m === 'ft') { st.ft = true; st.k = Math.max(1, st.k || 3); } else { st.ft = false; st.k = +m; }
      paint();
    });
  });
  q('[data-act=more]').addEventListener('click', function () { st.k = Math.min(3, st.k + 1); paint(); });
  q('[data-act=less]').addEventListener('click', function () { st.k = Math.max(st.ft ? 1 : 0, st.k - 1); paint(); });
  q('[data-act=reset]').addEventListener('click', function () { st.ft = false; st.k = 0; paint(); });

  /* Giữ chỗ theo trạng thái cao nhất, để đổi chế độ hay thêm ví dụ thì các nút bên dưới đứng yên. */
  function hold() {
    /* Màn hẹp: bốn chế độ không vừa một hàng thì xếp 2 × 2, không giấu nút sau mép cuộn. */
    var modes = q('.k-btn-group');
    modes.style.display = modes.style.gridTemplateColumns = '';
    if (modes.scrollWidth > modes.clientWidth) { modes.style.display = 'grid'; modes.style.gridTemplateColumns = '1fr 1fr'; }
    var keep = { ft: st.ft, k: st.k }, els = [pPrompt, note, q('.k-readouts')], max = [0, 0, 0];
    els.forEach(function (e) { e.style.minHeight = ''; });
    [[false, 0], [false, 3], [true, 3]].forEach(function (s) {
      st.ft = s[0]; st.k = s[1]; paint();
      els.forEach(function (e, i) { max[i] = Math.max(max[i], e.offsetHeight); });
    });
    els.forEach(function (e, i) { e.style.minHeight = max[i] + 'px'; });
    st.ft = keep.ft; st.k = keep.k; paint();
  }
  paint();
  V.onResize(fig, hold);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hold);
});
