/* ch07-paraphrase-check.js — so câu viết lại với câu gốc (chương 07, mục #paraphrase).
   Tách từ: chữ thường, [a-z0-9]+('[a-z]+)?. Đánh dấu mọi chuỗi RUN từ liền trở lên có trong bản gốc.
   Kiểm: mẫu Patchwriting 13/24 = 54%, chuỗi dài nhất 13; mẫu Paraphrase 0/17. Chỉ chạy trong trình duyệt, không gửi, không lưu. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-paraphrase-check');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h, RUN = 4;
  var SOURCE = 'Heavy rain slows traffic, but its effect on bus arrival times is strongest on routes that share lanes with private cars.';
  var SAMPLE = {
    patch: 'Heavy rain slows down traffic, but its impact on bus arrival times is strongest on routes that share lanes with private vehicles (Carter, 2021).',
    para: 'According to Carter (2021), heavy rain delays buses most where they have no lane of their own.'
  };
  function area(label, key) {
    return ['label.k-control', ['span.k-control__label', label], ['textarea.k-input', { rows: 5, lang: 'en', spellcheck: 'false', 'data-in': key }]];
  }
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Patchwriting', act: 'patch', pressed: true }, { label: 'Paraphrase', act: 'para', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-viz__body', ['div.k-viz__panels', { style: '--k-panel-min: 240px' }, area('Original', 'src'), area('Your version', 'own')]]],
    ui2: V.ui.readouts([['run', 'Shared run of 4+ words'], ['pct', 'Words inside runs'], ['n', 'Your words']])
  });
  var src = fig.querySelector('[data-in=src]'), own = fig.querySelector('[data-in=own]');
  var out = h('p', { class: 'k-mb-0 k-mt-0', lang: 'en', 'aria-live': 'polite' });
  fig.querySelector('[data-stage]').appendChild(out);

  function words(s) {
    var re = /[a-z0-9]+(?:['’][a-z]+)?/gi, m, list = [];
    while ((m = re.exec(s))) list.push({ w: m[0].toLowerCase().replace('’', "'"), a: m.index, b: m.index + m[0].length });
    return list;
  }
  /* Với mỗi vị trí của bản viết lại: chuỗi dài nhất bắt đầu ở đó mà bản gốc cũng có. */
  function runs(A, B) {
    var hit = B.map(function () { return false; }), longest = 0;
    B.forEach(function (_, j) {
      var best = 0;
      A.forEach(function (_, i) { var k = 0; while (i + k < A.length && j + k < B.length && A[i + k].w === B[j + k].w) k++; best = Math.max(best, k); });
      if (best >= RUN) { longest = Math.max(longest, best); for (var t = 0; t < best; t++) hit[j + t] = { end: hit[j + t] ? Math.max(hit[j + t].end, j + best) : j + best }; }
    });
    return { hit: hit, longest: longest };
  }
  function set(k, v) { fig.querySelector('[data-k=' + k + ']').textContent = v; }
  function paint() {
    var A = words(src.value), B = words(own.value);
    out.replaceChildren();
    ['patch', 'para'].forEach(function (k) { fig.querySelector('[data-act=' + k + ']').setAttribute('aria-pressed', String(src.value === SOURCE && own.value === SAMPLE[k])); });
    if (!A.length || !B.length) {
      out.lang = 'vi'; out.append(V.ui.text(fig, 'empty'));
      set('run', '—'); set('pct', '—'); set('n', String(B.length));
      return;
    }
    out.lang = 'en';
    var r = runs(A, B), at = 0, j = 0, n = 0;
    while (j < B.length) {
      if (!r.hit[j]) { j++; continue; }
      var e = j; while (e + 1 < B.length && r.hit[e + 1] && r.hit[e].end > e + 1) e++;
      out.append(own.value.slice(at, B[j].a), h('mark', { style: 'background: color-mix(in oklab, var(--c2) 24%, var(--viz-card)); color: var(--ink)' }, h('u', null, own.value.slice(B[j].a, B[e].b))));
      at = B[e].b; n += e - j + 1; j = e + 1;
    }
    out.append(own.value.slice(at));
    if (!n) out.append(h('br'), h('small', { class: 'k-muted', lang: 'vi' }, V.ui.text(fig, 'none')));
    set('run', r.longest ? r.longest + ' words' : 'none');
    set('pct', n + ' / ' + B.length + ' = ' + Math.round(100 * n / B.length) + '%');
    set('n', String(B.length));
  }
  function load(k) { src.value = SOURCE; own.value = SAMPLE[k]; paint(); }
  fig.querySelector('[data-act=patch]').addEventListener('click', function () { load('patch'); });
  fig.querySelector('[data-act=para]').addEventListener('click', function () { load('para'); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { load('patch'); });
  src.addEventListener('input', paint); own.addEventListener('input', paint);
  load('patch');
  V.hold(out, function (snap) { var a = src.value, b = own.value; load('patch'); snap(); load('para'); snap(); src.value = a; own.value = b; paint(); });
  V.hold(fig.querySelector('.k-readouts'), { run: '13 words', pct: '13 / 24 = 54%', n: '24' });
});
