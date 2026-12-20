/* ch05-granularity.js — "Cắt theo từ, ký tự hay subword?" (chương 05, mục #why-subword). Đồ chơi, không phải tokenizer thật.
   Ba cách cắt cùng một dòng chữ, từ điển đều học từ Sennrich toy (low×5, lower×2, newest×6, widest×3):
   - Word: từ điển = 4 từ của kho; từ lạ → [OOV].   - Character: 11 ký hiệu (10 chữ cái + </w>).
   - Subword (BPE): 11 ký hiệu gốc + 10 luật gộp = 21 (js/ch05-bpe-core.js).
   Kiểm với mặc định "low lowest wider": word 3 token (2 OOV) · character 17 · BPE 8 (low</w> | low est</w> | wi d e r </w>). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-granularity');
  if (!fig || !window.CH05_BPE) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Type a few words (a–z)"], ["input.k-input", { "type": "text", "data-text": "", "autocomplete": "off", "spellcheck": "false", "aria-label": "Text to tokenize" } ] ], ["div.k-control", ["span.k-control__label", "Presets"], ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "low lowest wider" }, "low lowest wider"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "newest widest" }, "newest widest"], ["button.k-btn.k-btn--sm", { "type": "button", "data-preset": "lowly bowl" }, "lowly bowl"] ] ] ], ["dl.k-readouts", ["div", ["dt", "Word tokens"], ["dd", { "data-k": "word" }, "—"] ], ["div", ["dt", "Character tokens"], ["dd", { "data-k": "char" }, "—"] ], ["div", ["dt", "BPE tokens"], ["dd", { "data-k": "bpe" }, "—"] ] ] ] });
  var B = window.CH05_BPE, h = Kit.h, V = Kit.viz;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var model = B.learn(B.CORPORA.sennrich, 10);
  var WORDS = B.CORPORA.sennrich.words.map(function (w) { return w[0]; });
  var DEFAULT = 'low lowest wider';
  var inp = q('input[data-text]');

  function chip(s, c, o) {
    o = o || {};
    return o.bad ? h('span', { class: 'k-token k-token--unknown', title: o.title || null }, s)
      : h('span', { class: 'k-token', style: '--c: var(' + c + ')', title: o.title || null }, s);
  }
  function row(title, note, chips) {
    return h('div', { class: 'k-viz__panel', style: 'margin-bottom: var(--s3)' }, [
      h('p', { class: 'k-label' }, [title, h('span', { style: 'text-transform:none;letter-spacing:0;margin-left:8px;color:var(--ink-2)' }, note)]),
      h('div', { class: 'k-tokens', style: 'margin:0' }, chips.length ? chips : [h('span', { class: 'k-muted' }, '—')])
    ]);
  }
  function paint() {
    var words = inp.value.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 10);
    var wTok = [], cTok = [], bTok = [], oov = 0, cUnk = 0;
    function gap() { return h('span', { 'aria-hidden': 'true', style: 'width: 10px' }); }
    words.forEach(function (w, wi) {
      if (wi) { cTok.push(gap()); bTok.push(gap()); }
      var known = WORDS.indexOf(w) >= 0;
      if (!known) oov++;
      wTok.push(chip(known ? w : '[OOV]', known ? '--c1' : '--danger', { bad: !known, title: known ? null : '"' + w + '" không có trong từ điển 4 từ' }));
      Array.from(w).concat([B.EOW]).forEach(function (ch) {
        var unk = ch !== B.EOW && model.base.indexOf(ch) < 0;
        if (unk) cUnk++;
        cTok.push(chip(ch, unk ? '--danger' : '--ink-4', { bad: unk }));
      });
      B.segment(w, model, 10).forEach(function (x) {
        bTok.push(chip(x.s, x.unk ? '--danger' : x.s.length > 1 && x.s !== B.EOW ? '--c3' : '--ink-4', { bad: x.unk }));
      });
    });
    V.clear(stage);
    stage.appendChild(row('Word-level', 'vocabulary = 4 từ', wTok));
    stage.appendChild(row('Character-level', 'vocabulary = 11 ký hiệu', cTok));
    stage.appendChild(row('Subword (BPE)', 'vocabulary = 11 + 10 luật gộp = 21', bTok));
    var nC = cTok.filter(function (e) { return e.classList.contains('k-token'); }).length;
    var nB = bTok.filter(function (e) { return e.classList.contains('k-token'); }).length;
    out('word').textContent = wTok.length + (oov ? ' (' + oov + ' OOV)' : '');
    out('char').textContent = nC + (cUnk ? ' (' + cUnk + ' unknown)' : '');
    out('bpe').textContent = nB + (cUnk ? ' (' + cUnk + ' unknown)' : '');
  }
  inp.addEventListener('input', paint);
  Kit.$$('[data-preset]', fig).forEach(function (b) {
    b.addEventListener('click', function () { inp.value = b.getAttribute('data-preset'); paint(); });
  });
  q('[data-act=reset]').addEventListener('click', function () { inp.value = DEFAULT; paint(); });
  inp.value = DEFAULT;
  paint();
});
