/* ch05-bpe-stepper.js — "BPE từng bước" (chương 05, mục #bpe). Thuật toán: js/ch05-bpe-core.js (Algorithm 1 của Sennrich et al.).
   Từ trên xuống: các từ, mỗi từ hai tầng nối nhau bằng dải: hàng trên là lúc này (k lần gộp), hàng dưới là sau lần gộp kế tiếp; cặp sắp gộp và
   ký hiệu nó tạo ra màu san hô. Hết luật thì hai tầng là trước / sau lần gộp cuối. Rồi tới từ người đọc gõ, cắt bằng các luật đã học;
   bảng đếm cặp cho lần gộp kế tiếp (TOP cặp đầu + "n more") cạnh bảng luật gộp (đủ hàng từ đầu, luật chưa học để trống).
   Layout trong JSON: ui (kho, ô gõ) → stage → step (thanh Merges + Back / Step, dính đáy màn trên điện thoại) → readouts.
   Các bảng và readout giữ chiều cao của trạng thái cao nhất (reserve), nên bấm Step không làm nút chạy.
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
      ['div.k-btns', ['button.k-btn', { type: 'button', 'data-act': 'back' }, 'Back'], ['button.k-btn.k-btn--primary', { type: 'button', 'data-act': 'step' }, 'Step']]]]],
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
  var wordsBox = panel('Corpus', top), wordsLab = wordsBox.previousSibling, tryBox = panel('Your word · cut with the rules so far', top);
  var pairsBox = panel('Pair counts · next merge', low), rulesBox = panel('Learned merge rules', low);

  /* Luật gộp nào (0-based) đã tạo ra ký hiệu; −1 = ký tự gốc. Ký hiệu đã học ngọc, dài thì đậm hơn; chip ghi kèm số luật "#n". */
  function ruleOf(sym) { return st.model.merges.map(function (r) { return r.out; }).indexOf(sym); }
  function depth(sym) { return Math.min(52, 6 + 9 * sym.replace(B.EOW, '_').length); }
  function chip(sym, unk) {
    var idx = ruleOf(sym);
    return h('span', { class: 'k-token' + (unk ? ' k-token--unknown' : idx < 0 ? ' k-token--plain' : ''), title: unk ? 'Unknown: never seen while learning' : null,
      style: unk ? '--c: var(--c2)' : idx < 0 ? null : 'background: color-mix(in oklab, var(--viz-3) ' + depth(sym) + '%, var(--viz-card))' },
      idx < 0 ? sym : [sym, h('small', { style: 'font-size: 11px; color: var(--ink-2)' }, '#' + (idx + 1))]);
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

  /* Hai tầng của mỗi từ: states[i] ở trên, states[i + 1] ở dưới, dải nối ký hiệu với ký hiệu nó thành ra. Rộng thì hai từ một hàng. */
  function paintWords() {
    var i = Math.min(st.k, st.maxK - 1), end = st.k === st.maxK, A = st.model.states[i], Z = st.model.states[i + 1], rule = Z.merge;
    wordsLab.textContent = end ? 'Corpus · before merge ' + (i + 1) + ' → now' : 'Corpus · now → after merge ' + (i + 1);
    var W = V.innerW(wordsBox, 240), cols = W >= 600 ? 2 : 1, CH = 28, GAP = 30, RH = 2 * CH + GAP + 24, colW = W / cols, x0 = W < 300 ? 26 : 36, pad = W < 300 ? 5.5 : 9.5;
    V.clear(wordsBox);
    var svg = V.svg(wordsBox, { w: W, h: Math.ceil(A.words.length / cols) * RH - 12, label: (end ? 'Before merge ' : 'Now, then after merge ') + (i + 1) + ': ' + A.words.map(function (w, n) { return w.sym.join(' ') + ' (×' + w.f + ') → ' + Z.words[n].sym.join(' '); }).join('; ') });
    var probe = V.text(svg, 0, 0, '0000000000', { style: { font: '500 13px var(--mono)' } }), em = V.textBox(probe).w / 10 || 7.8, em11 = em * 11 / 13; probe.remove();
    function size(s) { var r = ruleOf(s); return s.length * em + 2 * pad + (r < 0 ? 0 : (String(r + 1).length + 1) * em11 + 5); }
    function lay(sym, mid) { var ws = sym.map(size), x = mid - (V.sum(ws) + 4 * (sym.length - 1)) / 2; return ws.map(function (w) { var p = { x: x, w: w }; x += w + 4; return p; }); }
    function token(p, y, s, hot, made) {
      var r = ruleOf(s);
      V.card(svg, p.x, y, p.w, CH, { r: 7, stroke: hot ? 'c2' : r < 0 ? 'viz-edge' : 'viz-4', width: hot ? 1.5 : 1.1, fill: made ? V.tint('c2', 14) : r < 0 ? 'viz-card' : 'color-mix(in oklab, var(--viz-3) ' + depth(s) + '%, var(--viz-card))' });
      var t = V.text(svg, p.x + pad, y + CH / 2 + 4.5, s, { style: { font: (hot ? 650 : 500) + ' 13px var(--mono)', fill: made ? V.textColor('c2') : 'var(--ink)' } });
      if (r >= 0) V.el('tspan', { dx: 5, text: '#' + (r + 1), style: { font: '500 11px var(--mono)', fill: made ? V.textColor('c2') : 'var(--ink-2)' } }, t);
    }
    A.words.forEach(function (w, n) {
      var z = Z.words[n], cx = n % cols * colW, y = 4 + Math.floor(n / cols) * RH, y2 = y + CH + GAP, j = 0;
      var full = V.sum(w.sym.map(size)) + 4 * (w.sym.length - 1), base = V.sum(st.model.states[0].words[n].sym.map(size)) + 4 * (st.model.states[0].words[n].sym.length - 1);
      var mid = cx + x0 + Math.max(full, base, size(z.sym.join(''))) / 2, pa = lay(w.sym, mid), pz = lay(z.sym, mid), top = [];
      z.sym.forEach(function (s, q) {
        var two = w.sym[j] !== s, from = pa.slice(j, j += two ? 2 : 1), tot = V.sum(from.map(function (p) { return p.w; })), u = pz[q].x;
        from.forEach(function (p) {
          var uw = pz[q].w * p.w / tot;
          V.ribbon(svg, [y + CH + 1, p.x + 1, p.x + p.w - 1], [y2, u + 1, u + uw - 1], { vertical: true, color: two ? 'c2' : 'viz-mute', from: two ? .14 : .1, to: two ? .5 : .3 });
          u += uw; top.push(two);
        });
      });
      V.text(svg, cx, y + CH / 2 + 4.5, '×' + w.f, { class: 'k-t-muted k-t-mono' });
      w.sym.forEach(function (s, q) { token(pa[q], y, s, top[q], false); });
      z.sym.forEach(function (s, q) { var made = s === rule.out; token(pz[q], y2, s, made, made); });
    });
  }
  function paintPairs(s) {
    V.clear(pairsBox);
    if (!s.pairs.length) { pairsBox.appendChild(h('p', { class: 'k-muted k-mb-0', style: 'font-size: var(--fs-sm)' }, V.ui.text(fig, 'no-pairs'))); return; }
    var win = B.best(s.pairs), list = s.pairs.slice().sort(function (x, y) { return y.n - x.n || x.order - y.order; });
    pairsBox.appendChild(sheet([['Pair'], ['Count', 'num'], ['Note']], list.slice(0, TOP).map(function (p) {
      return h('tr', { class: p === win ? 'is-hl' : null, style: p === win && st.k < st.maxK ? '--accent-soft: color-mix(in srgb, var(--c2) 13%, transparent); --accent-strong: var(--c2)' : null }, [mono(fmtPair(p)), h('td', { class: 'num' }, String(p.n)),
        h('td', null, p === win ? (st.k < st.maxK ? 'next' : 'top') : p.n === win.n ? 'tie' : '')]);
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
      tryBox.appendChild(tokRow(seg.map(function (x) { return chip(x.s, x.unk); }), '"' + w + '" → ' + plural(seg.length, 'token')));
    });
    if (!words.length) tryBox.appendChild(h('p', { class: 'k-muted k-mb-0' }, V.ui.text(fig, 'no-word')));
    out('try').textContent = plural(nTok, 'token') + (nUnk ? ' · ' + nUnk + ' unknown' : '');
  }
  function paint() {
    var s = st.model.states[st.k], next = s.pairs.length ? B.best(s.pairs) : null, base = st.model.base.length;
    paintWords(); paintPairs(s); paintRules(); paintTry();
    out('vocab').textContent = base + ' + ' + st.k + ' = ' + (base + st.k);
    out('last').textContent = s.merge ? fmtPair(s.merge) + ' → ' + s.merge.out + ' (' + s.merge.n + ')' : '—';
    out('next').textContent = next && st.k < st.maxK ? fmtPair(next) + ' (' + next.n + ')' : '—';
    out('total').textContent = String(s.words.reduce(function (a, w) { return a + w.sym.length * w.f; }, 0));
    q('[data-act=back]').disabled = st.k === 0;
    q('[data-act=step]').disabled = st.k >= st.maxK;
  }
  /* Chiều cao lớn nhất của từng bảng qua mọi lần gộp, ở bề rộng hiện tại. */
  var held = null;
  function reserve() {
    if (held) { held.update(); return; }
    held = V.hold([wordsBox, pairsBox, rulesBox, tryBox, q('.k-readouts')], function (snap) {
      var k = st.k;
      for (st.k = 0; st.k <= st.maxK; st.k++) { paint(); snap(); }
      st.k = k; paint();
    });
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
  V.onResize(wordsBox, paintWords);
  load('sennrich');
  var sliderApi = V.bind(slider, function (v) { st.k = v; paint(); }, { fmt: function (v) { return v + ' / ' + st.maxK; } });
  q('[data-act=step]').addEventListener('click', function () { setK(st.k + 1); });
  q('[data-act=back]').addEventListener('click', function () { setK(st.k - 1); });
  corpora.forEach(function (b) { b.addEventListener('click', function () { load(b.getAttribute('data-corpus')); setK(0); }); });
  inp.addEventListener('input', reserve);
  q('[data-act=reset]').addEventListener('click', function () { load('sennrich'); setK(0); });
});
