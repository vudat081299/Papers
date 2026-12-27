/* ch08-word-stress.js — bấm âm tiết được nhấn (chương 08, mục #stress). a: âm nhấn, từ 0; luật ở texts w1…w12 của khối viz.
   Chỗ nhấn khớp CMU Pronouncing Dictionary. langBase.say đi kèm module lang-annotated. Nút đọc dùng giọng của trình duyệt, máy không có giọng tiếng Anh thì tự ẩn. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-word-stress');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  var W = [['an·a·lyze', 0], ['a·nal·y·sis', 1], ['an·a·lyt·i·cal', 2], ['hy·poth·e·sis', 1], ['pa·ram·e·ter', 1], ['sig·nif·i·cant', 1],
    ['cor·re·la·tion', 2], ['meth·od·ol·o·gy', 2], ['prob·a·bil·i·ty', 2], ['de·vel·op·ment', 1], ['en·gi·neer', 2], ['al·go·rithm', 0]]
    .map(function (x) { return { s: x[0].split('·'), a: x[1] }; });
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.btns([{ label: 'Next word', act: 'next' }]), V.ui.readouts([['word', 'Word'], ['score', 'Score']])]
  });
  var row = h('div', { class: 'k-tokens k-mt-0', role: 'group', 'aria-label': 'Syllables', lang: 'en' }), out = h('p', { class: 'k-mb-0', 'aria-live': 'polite' });
  fig.querySelector('[data-stage]').append(row, out);
  var i = 0, done = 0, right = 0, picked = null, talk = null;

  function shape(w) { return w.s.map(function (s, k) { return k === w.a ? s.toUpperCase() : s; }).join('-'); }
  function note(k, ok) {
    out.replaceChildren();
    if (!ok && ok !== false) { out.append(V.ui.text(fig, 'ask')); return; }
    out.append(h('b', { lang: 'en' }, (ok ? '✓ ' : '✗ ') + shape(W[k])), ' · ', V.ui.text(fig, 'w' + (k + 1)));
  }
  function paint() {
    var w = W[i];
    row.replaceChildren.apply(row, w.s.map(function (s, k) {
      var on = picked != null && k === w.a, miss = picked === k && k !== w.a;
      return h('button', { class: 'k-token ' + (on ? 'is-active' : miss ? 'k-token--unknown' : 'k-token--plain'), type: 'button', style: 'height: 44px; padding: 0 var(--s4); font-size: 18px', 'aria-disabled': picked != null ? 'true' : null, onclick: function () { pick(k); } }, (on ? '✓ ' : miss ? '✗ ' : '') + s);
    }));
    if (talk) row.append(talk(w.s.join(''), 'en-US', 'Listen to the word'));
    note(i, picked == null ? null : picked === w.a);
    fig.querySelector('[data-k=word]').textContent = (i + 1) + ' / ' + W.length;
    fig.querySelector('[data-k=score]').textContent = right + ' / ' + done;
  }
  function pick(k) {
    if (picked != null) return;
    picked = k; done++; if (k === W[i].a) right++;
    paint();
    row.children[k].focus({ preventScroll: true });
  }
  fig.querySelector('[data-act=next]').addEventListener('click', function () { i = (i + 1) % W.length; picked = null; if (!i) done = right = 0; paint(); });
  fig.querySelector('[data-act=reset]').addEventListener('click', function () { i = done = right = 0; picked = null; paint(); });
  paint();
  /* Giữ chỗ cho từ dài nhất, kể cả khi hiện ✓ ✗, để nút Next word không chạy. */
  var hold = V.hold([row, out], function (snap) {
    var now = [i, picked];
    W.forEach(function (w, k) { i = k; picked = w.a === 0 ? w.s.length - 1 : 0; paint(); snap(); });
    i = now[0]; picked = now[1]; paint();
  });
  Kit.use('lang-annotated').then(function () { talk = Kit.langBase.say; hold.update(); });
});
