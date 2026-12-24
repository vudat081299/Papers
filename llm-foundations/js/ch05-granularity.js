/* ch05-granularity.js — "Cắt theo từ, ký tự hay subword?" (chương 05, mục #why-subword). Đồ chơi, không phải tokenizer thật.
   Ba cách cắt cùng một dòng chữ, từ điển đều học từ Sennrich toy (low×5, lower×2, newest×6, widest×3):
   - Word: từ điển = 4 từ của kho; từ lạ → [OOV].   - Character: 11 ký hiệu (10 chữ cái + </w>).
   - Subword (BPE): 11 ký hiệu gốc + 10 luật gộp = 21 (js/ch05-bpe-core.js).
   Ô gõ và preset nằm trên sân khấu (layout trong JSON: ui → stage → readouts) nên số dòng token đổi mà chúng không chạy.
   Kiểm với mặc định "low lowest wider": word 3 token (2 OOV) · character 17 · BPE 8 (low</w> | low est</w> | wi d e r </w>). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-granularity');
  if (!fig || !window.CH05_BPE) return;
  var B = window.CH05_BPE, h = Kit.h, V = Kit.viz;
  var PRESETS = ['low lowest wider', 'newest widest', 'lowly bowl'], DEFAULT = PRESETS[0];
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-viz__body', ['div.k-controls.k-controls--bare', { style: 'display: flex; flex-wrap: wrap' },
      ['label.k-control', { style: 'flex: 1 1 200px' }, ['span.k-control__label', 'Type a few words (a–z)'],
        ['input.k-input', { type: 'text', 'data-text': '', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Text to tokenize' }]],
      ['div.k-control', ['span.k-control__label', 'Presets'],
        ['div.k-btn-group.k-btn-group--wrap', { role: 'group', 'aria-label': 'Preset text' }].concat(PRESETS.map(function (p) {
          return ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': p, 'aria-pressed': 'false' }, p];
        }))]]]],
    readouts: V.ui.readouts([['word', 'Word tokens'], ['char', 'Character tokens'], ['bpe', 'BPE tokens']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var model = B.learn(B.CORPORA.sennrich, 10);
  var WORDS = B.CORPORA.sennrich.words.map(function (w) { return w[0]; });
  var inp = q('input[data-text]');

  /* id: số thứ tự trong từ điển của cách cắt ấy, in dưới token. Màu: ký tự gốc thẻ trắng, mảnh đã học ngọc (từ 3 ký tự trở lên đậm hơn), ngoài từ điển san hô. */
  function chip(s, kind, id, title) {
    return h('span', { class: 'k-token' + (kind === 'raw' ? ' k-token--plain' : kind === 'bad' ? ' k-token--unknown' : ''), title: title || null,
      style: kind === 'bad' ? '--c: var(--c2)' : kind === 'raw' ? 'min-width: 30px; padding-inline: 6px' : kind === 'long' ? 'background: color-mix(in oklab, var(--viz-3) 46%, var(--viz-card))' : null }, [s, h('small', null, id < 0 ? '—' : String(id))]);
  }
  function bpeId(s) { var i = model.base.indexOf(s); return i >= 0 ? i : model.merges.map(function (r) { return r.out; }).indexOf(s) + model.base.length; }
  function row(title, note, chips, caret) {
    return h('div', { class: 'k-viz__panel' }, [
      h('p', { class: 'k-label' }, [title, h('span', { style: 'margin-left: var(--s2); text-transform: none; letter-spacing: 0' }, note)]),
      h('div', { class: 'k-tokens k-tokens--ids k-mt-0 k-mb-0' }, caret || !chips.length ? chips.concat(h('span', { class: 'k-tokens__caret', 'aria-hidden': 'true' })) : chips)
    ]);
  }
  function paint(src) {
    var text = (src == null ? inp.value : src).trim().toLowerCase();
    var words = text.split(/\s+/).filter(Boolean).slice(0, 10);
    var wTok = [], cTok = [], bTok = [], oov = 0, cUnk = 0;
    function gap() { return h('span', { 'aria-hidden': 'true', style: 'width: var(--s2)' }); }
    words.forEach(function (w, wi) {
      if (wi) { cTok.push(gap()); bTok.push(gap()); }
      var known = WORDS.indexOf(w) >= 0;
      if (!known) oov++;
      wTok.push(chip(known ? w : '[OOV]', known ? 'long' : 'bad', WORDS.indexOf(w), known ? null : '"' + w + '" is not in the 4-word vocabulary'));
      Array.from(w).concat([B.EOW]).forEach(function (ch) {
        var unk = ch !== B.EOW && model.base.indexOf(ch) < 0;
        if (unk) cUnk++;
        cTok.push(chip(ch, unk ? 'bad' : 'raw', model.base.indexOf(ch)));
      });
      B.segment(w, model, 10).forEach(function (x) {
        bTok.push(chip(x.s, x.unk ? 'bad' : x.s === B.EOW || x.s.length === 1 ? 'raw' : x.s.length > 2 ? 'long' : 'learned', x.unk ? -1 : bpeId(x.s)));
      });
    });
    V.clear(stage);
    stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 100%' }, [
      row('Word-level', 'vocabulary: 4 words', wTok),
      row('Character-level', 'vocabulary: 11 symbols', cTok),
      row('Subword (BPE)', 'vocabulary: 11 + 10 = 21', bTok, true)]));
    function count(list) { return list.filter(function (e) { return e.classList.contains('k-token'); }).length; }
    out('word').textContent = wTok.length + (oov ? ' (' + oov + ' OOV)' : '');
    out('char').textContent = count(cTok) + (cUnk ? ' (' + cUnk + ' unknown)' : '');
    out('bpe').textContent = count(bTok) + (cUnk ? ' (' + cUnk + ' unknown)' : '');
    Kit.$$('[data-preset]', fig).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-preset') === text)); });
  }
  inp.addEventListener('input', function () { paint(); });
  Kit.$$('[data-preset]', fig).forEach(function (b) {
    b.addEventListener('click', function () { inp.value = b.getAttribute('data-preset'); paint(); });
  });
  q('[data-act=reset]').addEventListener('click', function () { inp.value = DEFAULT; paint(); });
  inp.value = DEFAULT;
  paint();
  /* Chừa chỗ cho preset cao nhất: đổi preset thì phần dưới hình đứng yên. */
  V.hold([stage, q('.k-readouts')], function (snap) { PRESETS.forEach(function (p) { paint(p); snap(); }); paint(); });
});
