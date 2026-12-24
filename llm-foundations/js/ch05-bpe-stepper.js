/* ch05-bpe-stepper.js — "BPE từng bước" (chương 05, mục #bpe). Thuật toán: js/ch05-bpe-core.js (Algorithm 1 của Sennrich et al.).
   Trái: các từ dạng chip ký hiệu + ×tần suất (ký hiệu vừa gộp có viền). Giữa: bảng đếm cặp cho lần gộp kế tiếp (thắng / hoà).
   Phải: luật gộp đã học. Dưới: cắt từ người đọc gõ bằng các luật đã học tới lần gộp hiện tại.
   Kiểm: Sennrich toy → es 9, est 9, est</w> 9, lo 7, low 7, ne 6, new 6, newest</w> 6, low</w> 5, wi 3; "lower" @10 → low · e · r · </w>.
   Tiếng Việt đồ chơi → nh 12, nha 9, nha</w> 4, nhanh 3, nhanh</w> 3, nhan 2 (+ nhan</w> 2 ở lần 7, khi mọi từ đã thành một ký hiệu). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-bpe-stepper');
  if (!fig || !window.CH05_BPE) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "back" }, "← Back"], ["button.k-btn.k-btn--sm.k-btn--primary", { "type": "button", "data-act": "step" }, "Step →"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Corpus"], ["select.k-select", { "data-corpus": "", "aria-label": "Corpus", "style": "width:100%" }, ["option", { "value": "sennrich" }, "Sennrich toy — low×5, lower×2, newest×6, widest×3"], ["option", { "value": "vi" }, "Vietnamese toy (no diacritics) — nha×4, nhanh×3, nhan×2"] ] ], ["label.k-control", ["span.k-control__label", "Merges ", ["output", "0"] ], ["input.k-range", { "type": "range", "min": "0", "max": "10", "step": "1", "value": "0", "data-merges": "" } ] ], ["label.k-control", ["span.k-control__label", "Try a word"], ["input.k-input", { "type": "text", "data-try": "", "value": "lower", "autocomplete": "off", "spellcheck": "false", "aria-label": "Word to segment with the learned merges" } ] ] ], ["dl.k-readouts", ["div", ["dt", "Merges"], ["dd", { "data-k": "k" }, "—"] ], ["div", ["dt", "Vocabulary"], ["dd", { "data-k": "vocab" }, "—"] ], ["div", ["dt", "Last merge"], ["dd", { "data-k": "last" }, "—"] ], ["div", ["dt", "Next merge"], ["dd", { "data-k": "next" }, "—"] ], ["div", ["dt", "Symbols in corpus"], ["dd", { "data-k": "total" }, "—"] ], ["div", ["dt", "Your word"], ["dd", { "data-k": "try" }, "—"] ] ] ] });
  var B = window.CH05_BPE, h = Kit.h, V = Kit.viz;
  var MAX = 10;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var DEFAULT_TRY = { sennrich: 'lower', vi: 'nhanh nhan' };
  var st = { corpus: 'sennrich', k: 0, model: null, tryText: DEFAULT_TRY.sennrich };

  /* Khung: 3 bảng trên, 1 hàng thử cắt dưới */
  var top = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 100%' });
  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 220px' });
  function panel(title, parent) { var p = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, title)); (parent || panels).appendChild(p); return p; }
  var pWords = panel('Corpus · words as symbols', top), pPairs = panel('Pair counts · next merge'), pRules = panel('Learned merge rules');
  var wordsBox = h('div'), pairsBox = h('div'), rulesBox = h('ol', { style: 'margin:0;padding-left:2.4em;font:500 13px/1.7 var(--mono)' });
  pWords.appendChild(wordsBox); pPairs.appendChild(pairsBox); pRules.appendChild(rulesBox);
  var tryPanel = h('div', { class: 'k-viz__panel', style: 'margin-top: var(--s4)' }, h('p', { class: 'k-label' }, 'Your word(s) · cut with the rules learned so far'));
  var tryBox = h('div');
  tryPanel.appendChild(tryBox);
  stage.appendChild(top); stage.appendChild(panels); stage.appendChild(tryPanel);

  var COLORS = ['--c1', '--c3', '--c4', '--c5', '--c6', '--c2'];
  /* Luật gộp nào (0-based) đã tạo ra ký hiệu; −1 = ký tự gốc. Màu xoay vòng 6 token nên chip ghi kèm số luật "#n". */
  function ruleOf(sym, k) {
    var idx = -1;
    st.model.merges.slice(0, k).forEach(function (r, i) { if (r.out === sym) idx = i; });
    return idx;
  }
  function colorOf(sym, k) {
    var idx = ruleOf(sym, k);
    return idx < 0 ? 'var(--ink-4)' : 'var(' + COLORS[idx % COLORS.length] + ')';
  }
  function chip(sym, k, o) {
    o = o || {};
    var attrs = o.unk ? { class: 'k-token k-token--unknown' } : { class: 'k-token', style: '--c: ' + colorOf(sym, k) };
    if (o.fresh) attrs['aria-pressed'] = 'true';
    if (o.unk) attrs.title = 'Unknown: ký tự chưa gặp khi học';
    var idx = o.plain ? -1 : ruleOf(sym, k);
    return h('span', attrs, idx < 0 ? sym : [sym, h('small', null, '#' + (idx + 1))]);
  }
  function tokRow(children, extra) {
    return h('div', { class: 'k-tokens', style: 'margin: 0 0 var(--s2); align-items: center' }, children.concat(extra ? [extra] : []));
  }

  function fmtPair(a, b) { return a + ' + ' + b; }
  function paint() {
    var s = st.model.states[st.k], last = s.merge;
    /* từ */
    V.clear(wordsBox);
    s.words.forEach(function (w) {
      var chips = w.sym.map(function (x) { return chip(x, st.k, { fresh: last && x === last.out }); });
      wordsBox.appendChild(tokRow(chips, h('span', { class: 'k-muted', style: 'font: 500 12px var(--mono); margin-left: 4px' }, '×' + w.f)));
    });
    /* bảng cặp */
    V.clear(pairsBox);
    if (!s.pairs.length) {
      pairsBox.appendChild(h('p', { class: 'k-muted', style: 'margin:0;font-size:13px' }, V.ui.text(fig, 'no-pairs')));
    } else {
      var top = B.best(s.pairs);
      var sorted = s.pairs.slice().sort(function (x, y) { return y.n - x.n || x.order - y.order; });
      var rows = sorted.map(function (p) {
        var win = p === top, tie = !win && p.n === top.n;
        return h('tr', { class: win ? 'is-hl' : null }, [
          h('td', { style: 'font-family: var(--mono)' }, fmtPair(p.a, p.b)),
          h('td', { class: 'num' }, String(p.n)),
          h('td', null, win ? 'next' : tie ? 'tie' : '')
        ]);
      });
      var tbl = h('table', { class: 'k-table k-table--compact k-table--nowrap' }, [
        h('thead', null, h('tr', null, [h('th', null, 'Pair'), h('th', { class: 'num' }, 'Count'), h('th', null, 'Note')])),
        h('tbody', null, rows)
      ]);
      pairsBox.appendChild(h('div', { class: 'k-sheet', style: '--k-sheet-max: 300px; margin: 0' }, h('div', { class: 'k-sheet__scroll' }, tbl)));
    }
    /* luật */
    V.clear(rulesBox);
    var learned = st.model.merges.slice(0, st.k);
    if (!learned.length) rulesBox.appendChild(h('li', { class: 'k-muted', style: 'list-style:none;margin-left:-2.4em;font-family:var(--sans)' }, V.ui.text(fig, 'no-rules')));
    learned.forEach(function (r, i) {
      rulesBox.appendChild(h('li', { style: i === st.k - 1 ? 'font-weight:700;color:var(--ink)' : 'color:var(--ink-2)' },
        [r.a + ' + ' + r.b + ' → ', chip(r.out, st.k, { plain: true }), h('span', { class: 'k-muted' }, '  (' + r.n + ')')]));
    });
    /* thử cắt */
    V.clear(tryBox);
    var words = st.tryText.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
    var nTok = 0, nUnk = 0;
    words.forEach(function (w) {
      var seg = B.segment(w, st.model, st.k);
      nTok += seg.length;
      seg.forEach(function (x) { if (x.unk) nUnk++; });
      tryBox.appendChild(tokRow(seg.map(function (x) { return chip(x.s, st.k, { unk: x.unk }); }),
        h('span', { class: 'k-muted', style: 'font: 500 12px var(--mono); margin-left: 4px' }, '"' + w + '" → ' + seg.length + ' token' + (seg.length > 1 ? 's' : ''))));
    });
    if (!words.length) tryBox.appendChild(h('p', { class: 'k-muted', style: 'margin:0;font-size:13px' }, V.ui.text(fig, 'no-word')));
    /* readouts */
    var total = s.words.reduce(function (a, w) { return a + w.sym.length * w.f; }, 0);
    var nextP = s.pairs.length ? B.best(s.pairs) : null;
    out('k').textContent = st.k + ' / ' + st.maxK;
    out('vocab').textContent = st.model.base.length + ' + ' + st.k + ' = ' + (st.model.base.length + st.k);
    out('last').textContent = last ? fmtPair(last.a, last.b) + ' → ' + last.out + ' (' + last.n + ')' : '—';
    out('next').textContent = nextP && st.k < st.maxK ? fmtPair(nextP.a, nextP.b) + ' (' + nextP.n + ')' : '—';
    out('total').textContent = String(total);
    out('try').textContent = nTok + ' token' + (nTok === 1 ? '' : 's') + (nUnk ? ' · ' + nUnk + ' unknown' : '');
    q('[data-act=back]').disabled = st.k === 0;
    q('[data-act=step]').disabled = st.k >= st.maxK;
  }

  var slider = q('input[data-merges]');
  function setK(k) { sliderApi.set(Kit.clamp(k, 0, st.maxK)); }
  function load(corpus) {
    st.corpus = corpus;
    st.model = B.learn(B.CORPORA[corpus], MAX);
    st.maxK = st.model.merges.length;
    slider.max = String(st.maxK);
  }
  load('sennrich');
  var sliderApi = V.bind(slider, function (v) { if (st.model) { st.k = v; paint(); } }, { fmt: function (v) { return v + ' / ' + st.maxK; } });

  q('[data-act=step]').addEventListener('click', function () { setK(st.k + 1); });
  q('[data-act=back]').addEventListener('click', function () { setK(st.k - 1); });
  var sel = q('select[data-corpus]'), inp = q('input[data-try]');
  sel.addEventListener('change', function () {
    load(sel.value);
    st.tryText = DEFAULT_TRY[sel.value]; inp.value = st.tryText;
    setK(0);
  });
  inp.addEventListener('input', function () { st.tryText = inp.value; paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    sel.value = 'sennrich'; load('sennrich');
    st.tryText = DEFAULT_TRY.sennrich; inp.value = st.tryText;
    setK(0);
  });
  setK(0);
});
