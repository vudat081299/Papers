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
    ui: [['div.k-viz__body', ['div.k-btn-group.k-btn-group--pairs', { role: 'group', 'aria-label': 'Mode' }].concat(
      [['ft', 'Fine-tuning'], ['0', 'Zero-shot'], ['1', 'One-shot'], ['3', 'Few-shot']].map(function (m) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-mode': m[0], 'aria-pressed': String(m[0] === '3') }, m[1]];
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
  var K0 = 2, st = { ft: false, k: K0 };   // mở đầu: few-shot với hai ví dụ, như hình mini `prompt`

  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var pPrompt = h('div', { class: 'k-viz__panel', style: 'padding-top: var(--s2); isolation: isolate' });
  var pAcc = h('div', { class: 'k-viz__panel', style: 'padding-top: var(--s2)' });
  panels.appendChild(pPrompt); panels.appendChild(pAcc);
  stage.appendChild(panels);
  var bars = V.bars(pAcc, ACC, { card: 'TriviaQA, GPT-3 175B (paper)', labels: ACC_LAB, max: 100, w: 320, rowH: 42, fmt: function (x) { return x.toFixed(1) + '%'; }, label: 'TriviaQA accuracy: zero-shot 64.3%, one-shot 68.0%, few-shot 71.2%' });
  var note = h('p', { class: 'k-muted', style: 'margin: var(--s2) 0 0; font-size: var(--fs-sm)' });
  pAcc.appendChild(note);

  function line(text, tag, test) {   // "=>" của prompt gốc giữ nguyên chữ, chỉ tô màu; dòng cuối: chỗ trống model viết tiếp
    var kids = [];
    text.split('=>').forEach(function (t, i) { if (i) kids.push(' ', h('span', { class: 'k-prompt-line__arrow', style: 'margin: 0' }, '=>'), ' '); if (t.trim()) kids.push(t.trim()); });
    if (test) kids.push(h('span', { 'aria-hidden': 'true' }, [[1, 3], [0.6, 2], [0.3, 2]].map(function (o) { return h('span', { class: 'k-prompt__out', style: '--p: ' + o[0] }, '\u00a0'.repeat(o[1])); }).concat(h('span', { class: 'k-prompt__caret' }))));
    return h('p', { class: 'k-prompt-line' + (test ? ' k-prompt-line--test' : '') }, [h('span', null, kids), h('span', { class: 'k-prompt-line__tag' }, tag)]);
  }
  function card(title, sub, lines, next) {
    return h('div', { class: 'k-prompt' + (next ? '' : ' k-prompt--sheet'), style: next ? 'margin-top: var(--s4)' : null }, [h('p', { class: 'k-prompt__head' }, [h('b', null, title), h('span', null, sub)])].concat(lines));
  }
  function words(arr) { return arr.join(' ').split(/\s+/).filter(Boolean).length; }

  function paint() {
    V.clear(pPrompt);
    var shown = EX.slice(0, st.k), test = line(TEST, 'model answers', true), text;
    if (st.ft) {
      text = [TEST];
      pPrompt.appendChild(card('Training', 'one gradient step per example', shown.map(function (e) { return line(e, '∇ update'); })));
      pPrompt.appendChild(card('Prompt', 'at test time', [test], true));
    } else {
      text = [TASK].concat(shown, TEST);
      pPrompt.appendChild(card('Prompt', 'weights frozen', [line(TASK, 'task')].concat(shown.map(function (e, i) { return line(e, 'ex. ' + (i + 1)); }), test)));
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
  q('[data-act=reset]').addEventListener('click', function () { st.ft = false; st.k = K0; paint(); });

  paint();
  /* Giữ chỗ theo trạng thái cao nhất, để đổi chế độ hay thêm ví dụ thì các nút bên dưới đứng yên. */
  V.hold([pPrompt, note, q('.k-readouts')], function (snap) {
    var ft = st.ft, k = st.k;
    [[false, 0], [false, 3], [true, 3]].forEach(function (s) { st.ft = s[0]; st.k = s[1]; paint(); snap(); });
    st.ft = ft; st.k = k; paint();
  });
});
