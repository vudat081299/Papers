/* ch05-bpe-stepper.js — "BPE từng bước" (chương 05, mục #bpe). Thuật toán: js/ch05-bpe-core.js (Algorithm 1 của Sennrich et al.).
   Từ trên xuống: các từ dạng chip ký hiệu + ×tần suất (ký hiệu vừa gộp: .k-token.is-new); từ người đọc gõ, cắt bằng các luật đã học;
   bảng đếm cặp cho lần gộp kế tiếp (TOP cặp đầu + "n more") cạnh bảng luật gộp (đủ hàng từ đầu, luật chưa học để trống).
   Layout trong JSON: ui (kho, ô gõ) → stage → step (thanh Merges + Back / Step, dính đáy màn trên điện thoại) → readouts.
   Các bảng giữ chiều cao của trạng thái cao nhất (reserve), nên bấm Step không làm nút chạy.
   Kiểm: Sennrich toy → es 9, est 9, est</w> 9, lo 7, low 7, ne 6, new 6, newest</w> 6, low</w> 5, wi 3; "lower" @10 → low · e · r · </w>.
   Tiếng Việt đồ chơi → nh 12, nha 9, nha</w> 4, nhanh 3, nhanh</w> 3, nhan 2 (+ nhan</w> 2 ở lần 7, khi mọi từ đã thành một ký hiệu). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-bpe-stepper');
  if (!fig || !window.CH05_BPE) return;
  var B = window.CH05_BPE, h = Kit.h, V = Kit.viz;
  var MAX = 10, TOP = 6;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-viz__body', ['div.k-controls.k-controls--bare',
      ['div.k-control', ['span.k-control__label', 'Corpus'],
        ['div', ['div.k-btn-group', { role: 'group', 'aria-label': 'Corpus' },
          ['button.k-btn.k-btn--sm', { type: 'button', 'data-corpus': 'sennrich', 'aria-pressed': 'true' }, 'Sennrich toy'],
          ['button.k-btn.k-btn--sm', { type: 'button', 'data-corpus': 'vi', 'aria-pressed': 'false' }, 'Vietnamese toy']]]],
      ['label.k-control', ['span.k-control__label', 'Try a word'],
        ['input.k-input', { type: 'text', 'data-try': '', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Word to segment with the learned merges' }]]]]],
    step: [['div.k-viz__dock', ['div.k-controls',
      V.ui.range({ label: 'Merges', min: 0, max: MAX, step: 1, value: 0, attrs: { 'data-merges': '' } }),
      ['div.k-btns', ['button.k-btn', { type: 'button', 'data-act': 'back' }, '← Back'], ['button.k-btn.k-btn--primary', { type: 'button', 'data-act': 'step' }, 'Step →']]]]],
    readouts: V.ui.readouts([['vocab', 'Vocabulary'], ['last', 'Last merge'], ['next', 'Next merge'], ['total', 'Symbols in corpus'], ['try', 'Your word']])
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var DEFAULT_TRY = { sennrich: 'lower', vi: 'nhanh nhan' };
  var st = { corpus: null, k: 0, maxK: 0, model: null };

  function panel(title, parent) {
    var box = h('div');
    parent.appendChild(h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, title), box]));
    return box;
  }
  var top = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 100%' }), low = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  stage.appendChild(top); stage.appendChild(low);
  var wordsBox = panel('Corpus · words as symbols', top), tryBox = panel('Your word · cut with the rules so far', top);
  var pairsBox = panel('Pair counts · next merge', low), rulesBox = panel('Learned merge rules', low);

  var COLORS = ['--c1', '--c3', '--c4', '--c5', '--c6', '--c2'];
  /* Luật gộp nào (0-based) đã tạo ra ký hiệu; −1 = ký tự gốc. Màu xoay vòng 6 token nên chip ghi kèm số luật "#n". */
  function ruleOf(sym) {
    var idx = -1;
    st.model.merges.slice(0, st.k).forEach(function (r, i) { if (r.out === sym) idx = i; });
    return idx;
  }
  function color(idx) { return idx < 0 ? 'var(--ink-4)' : 'var(' + COLORS[idx % COLORS.length] + ')'; }
  function chip(sym, fresh, unk) {
    var idx = ruleOf(sym);
    return h('span', { class: 'k-token' + (unk ? ' k-token--unknown' : fresh ? ' is-new' : ''), style: unk ? null : '--c: ' + color(idx), title: unk ? 'Unknown: never seen while learning' : null },
      idx < 0 ? sym : [sym, h('small', null, '#' + (idx + 1))]);
  }
  function tokRow(chips, note) {
    return h('div', { class: 'k-tokens', style: 'align-items: center; margin: 0 0 var(--s2)' }, chips.concat(h('span', { class: 'k-muted k-mono', style: 'margin-left: var(--s1); font-size: var(--fs-xs)' }, note)));
  }
  function sheet(head, rows) {
    return h('div', { class: 'k-sheet k-mt-0 k-mb-0' }, h('div', { class: 'k-sheet__scroll' }, h('table', { class: 'k-table k-table--compact k-table--nowrap' }, [
      h('thead', null, h('tr', null, head.map(function (t) { return h('th', { class: t[1] || null }, t[0]); }))), h('tbody', null, rows)])));
  }
  function mono(x) { return h('td', { class: 'k-mono', style: 'font-size: var(--fs-xs)' }, x); }
  function plural(n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); }
  function fmtPair(p) { return p.a + ' + ' + p.b; }

  function paintWords(s) {
    V.clear(wordsBox);
    s.words.forEach(function (w) {
      wordsBox.appendChild(tokRow(w.sym.map(function (x) { return chip(x, s.merge && x === s.merge.out); }), '×' + w.f));
    });
  }
  function paintPairs(s) {
    V.clear(pairsBox);
    if (!s.pairs.length) { pairsBox.appendChild(h('p', { class: 'k-muted k-mb-0' }, V.ui.text(fig, 'no-pairs'))); return; }
    var win = B.best(s.pairs), list = s.pairs.slice().sort(function (x, y) { return y.n - x.n || x.order - y.order; });
    pairsBox.appendChild(sheet([['Pair'], ['Count', 'num'], ['Note']], list.slice(0, TOP).map(function (p) {
      return h('tr', { class: p === win ? 'is-hl' : null }, [mono(fmtPair(p)), h('td', { class: 'num' }, String(p.n)),
        h('td', null, p === win ? 'next' : p.n === win.n ? 'tie' : '')]);
    })));
    if (list.length > TOP) pairsBox.appendChild(h('p', { class: 'k-muted k-mb-0', style: 'margin-top: var(--s1); font-size: var(--fs-xs)' }, plural(list.length - TOP, 'more pair') + ', count ≤ ' + list[TOP].n));
  }
  function paintRules() {
    V.clear(rulesBox);
    rulesBox.appendChild(sheet([['#', 'num'], ['Rule'], ['Count', 'num']], st.model.merges.map(function (r, i) {
      if (i >= st.k) return h('tr', { class: 'is-dim' }, [h('td', { class: 'num' }, String(i + 1)), mono('—'), h('td', { class: 'num' }, '')]);
      var t = i === st.k - 1 ? 'b' : 'span';
      return h('tr', null, [h('td', { class: 'num' }, String(i + 1)),
        mono(h(t, null, fmtPair(r) + ' → ' + r.out)),
        h('td', { class: 'num' }, h(t, null, String(r.n)))]);
    })));
  }
  function paintTry() {
    V.clear(tryBox);
    var words = inp.value.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8), nTok = 0, nUnk = 0;
    words.forEach(function (w) {
      var seg = B.segment(w, st.model, st.k);
      nTok += seg.length;
      seg.forEach(function (x) { if (x.unk) nUnk++; });
      tryBox.appendChild(tokRow(seg.map(function (x) { return chip(x.s, false, x.unk); }), '"' + w + '" → ' + plural(seg.length, 'token')));
    });
    if (!words.length) tryBox.appendChild(h('p', { class: 'k-muted k-mb-0' }, V.ui.text(fig, 'no-word')));
    out('try').textContent = plural(nTok, 'token') + (nUnk ? ' · ' + nUnk + ' unknown' : '');
  }
  function paintStage() { var s = st.model.states[st.k]; paintWords(s); paintPairs(s); paintRules(); paintTry(); return s; }
  function paint() {
    var s = paintStage(), next = s.pairs.length ? B.best(s.pairs) : null, base = st.model.base.length;
    out('vocab').textContent = base + ' + ' + st.k + ' = ' + (base + st.k);
    out('last').textContent = s.merge ? fmtPair(s.merge) + ' → ' + s.merge.out + ' (' + s.merge.n + ')' : '—';
    out('next').textContent = next && st.k < st.maxK ? fmtPair(next) + ' (' + next.n + ')' : '—';
    out('total').textContent = String(s.words.reduce(function (a, w) { return a + w.sym.length * w.f; }, 0));
    q('[data-act=back]').disabled = st.k === 0;
    q('[data-act=step]').disabled = st.k >= st.maxK;
  }
  /* Chiều cao lớn nhất của từng bảng qua mọi lần gộp, ở bề rộng hiện tại. */
  function reserve() {
    var boxes = [wordsBox, pairsBox, rulesBox, tryBox], hi = [0, 0, 0, 0], k = st.k;
    boxes.forEach(function (b) { b.style.minHeight = ''; });
    for (st.k = 0; st.k <= st.maxK; st.k++) { paintStage(); boxes.forEach(function (b, i) { hi[i] = Math.max(hi[i], b.offsetHeight); }); }
    st.k = k;
    boxes.forEach(function (b, i) { b.style.minHeight = hi[i] + 'px'; });
    paint();
  }

  var slider = q('input[data-merges]'), inp = q('input[data-try]'), corpora = Kit.$$('[data-corpus]', fig);
  function setK(k) { sliderApi.set(Kit.clamp(k, 0, st.maxK)); }
  function load(corpus) {
    st.corpus = corpus; st.k = 0;
    st.model = B.learn(B.CORPORA[corpus], MAX);
    st.maxK = st.model.merges.length;
    slider.max = String(st.maxK);
    inp.value = DEFAULT_TRY[corpus];
    corpora.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-corpus') === corpus)); });
    reserve();
  }
  load('sennrich');
  var sliderApi = V.bind(slider, function (v) { st.k = v; paint(); }, { fmt: function (v) { return v + ' / ' + st.maxK; } });
  q('[data-act=step]').addEventListener('click', function () { setK(st.k + 1); });
  q('[data-act=back]').addEventListener('click', function () { setK(st.k - 1); });
  corpora.forEach(function (b) { b.addEventListener('click', function () { load(b.getAttribute('data-corpus')); setK(0); }); });
  inp.addEventListener('input', reserve);
  q('[data-act=reset]').addEventListener('click', function () { load('sennrich'); setK(0); });
  V.onResize(stage, reserve);
});
