/* ch07-shots-vs-size.js — "Zero/one/few-shot và fine-tuning" (chương 07, mục #gpt3).
   Trái: thẻ prompt theo Figure 2.1 của GPT-3 (ví dụ dịch Anh → Pháp, "cheese =>"); fine-tuning: mỗi ví dụ một bước ∇ cập nhật weight;
   zero/one/few-shot: ví dụ nằm trong prompt, weight đóng băng. Phải: TriviaQA GPT-3 175B (§3.1.2, Table 3.3): 0S 64.3, 1S 68.0, FS 71.2.
   Không vẽ đường cong theo kích thước (không có số liệu đã trích). Độ dài prompt đếm theo từ/ký hiệu — minh hoạ, không phải token thật. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-shots-vs-size');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-viz__body", ["div.k-btns", { "role": "group", "aria-label": "Mode" }, ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "ft", "aria-pressed": "false" }, "Fine-tuning"], ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "0", "aria-pressed": "true" }, "Zero-shot"], ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "1", "aria-pressed": "false" }, "One-shot"], ["button.k-btn.k-btn--sm", { "type": "button", "data-mode": "3", "aria-pressed": "false" }, "Few-shot"] ] ] ], "ui2": [ ["div.k-controls", ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "less", "aria-label": "Remove one example" }, "− example"], ["button.k-btn.k-btn--sm.k-btn--primary", { "type": "button", "data-act": "more", "aria-label": "Add one example" }, "+ example"] ] ], ["dl.k-readouts", ["div", ["dt", "Mode"], ["dd", { "data-k": "mode" }, "—"] ], ["div", ["dt", "Examples"], ["dd", { "data-k": "ex" }, "—"] ], ["div", ["dt", "Weights updated?"], ["dd", { "data-k": "w" }, "—"] ], ["div", ["dt", "Prompt length"], ["dd", { "data-k": "len" }, "—"] ], ["div", ["dt", "TriviaQA, 175B"], ["dd", { "data-k": "acc" }, "—"] ] ] ] });
  var V = Kit.viz, h = Kit.h;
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
  var bars = V.bars(pAcc, ACC, { labels: ACC_LAB, max: 100, w: 320, rowH: 30, labelW: 78, fmt: function (x) { return x.toFixed(1) + '%'; }, label: 'TriviaQA accuracy: zero-shot 64.3%, one-shot 68.0%, few-shot 71.2%' });
  var note = h('p', { class: 'k-muted', style: 'font-size: var(--fs-sm, .85rem); margin: .5rem 0 0' });
  pAcc.appendChild(note);

  var MONO = 'font-family: var(--mono); font-size: .85rem; padding: .35rem .5rem; border-radius: 6px; background: var(--chip); margin: .25rem 0; overflow-wrap: anywhere;';
  function line(text, tag, role) {
    return h('div', { style: MONO + (role === 'test' ? ' outline: 1.5px dashed var(--c2);' : '') }, [
      h('span', null, text),
      tag ? h('span', { class: 'k-chip' + (role === 'grad' ? ' k-chip--accent' : ' k-chip--outline'), style: 'margin-left: .5rem; font-family: var(--sans)' }, tag) : null
    ]);
  }
  function mode() { return st.ft ? 'Fine-tuning' : st.k === 0 ? 'Zero-shot' : st.k === 1 ? 'One-shot' : 'Few-shot'; }
  function words(arr) { return arr.join(' ').split(/\s+/).filter(Boolean).length; }

  function paint() {
    V.clear(pPrompt);
    var lines = [];
    if (st.ft) {
      pPrompt.appendChild(h('p', { class: 'k-label' }, 'Training: one gradient step per example'));
      for (var i = 0; i < st.k; i++) pPrompt.appendChild(line(EX[i], '∇ update weights', 'grad'));
      pPrompt.appendChild(h('p', { class: 'k-label', style: 'margin-top: .75rem' }, 'Then the prompt at test time'));
      pPrompt.appendChild(line(TEST, 'model answers', 'test'));
      lines = [TEST];
    } else {
      pPrompt.appendChild(h('p', { class: 'k-label' }, 'Prompt (weights frozen ❄)'));
      lines = [TASK].concat(EX.slice(0, st.k)).concat([TEST]);
      pPrompt.appendChild(line(TASK, 'task description'));
      for (var j = 0; j < st.k; j++) pPrompt.appendChild(line(EX[j], 'example ' + (j + 1)));
      pPrompt.appendChild(line(TEST, 'model answers', 'test'));
    }
    var idx = st.ft ? -1 : Math.min(st.k, 2);
    bars.update(ACC, { highlight: idx });
    note.textContent = st.ft ? 'GPT-3 không fine-tune; bài báo chỉ báo cáo ba chế độ in-context.'
      : 'Few-shot trong bài dùng nhiều ví dụ hơn (thường 10–100); ở đây chỉ hiện tối đa 3.';
    out('mode').textContent = mode();
    out('ex').textContent = st.ft ? st.k + ' (in training data)' : st.k + ' (in the prompt)';
    out('w').textContent = st.ft ? 'Yes — ' + st.k + ' gradient step' + (st.k > 1 ? 's' : '') : 'No — frozen';
    out('len').textContent = words(lines) + ' words & symbols';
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
  V.onTheme(function () { paint(); });
  paint();
});
