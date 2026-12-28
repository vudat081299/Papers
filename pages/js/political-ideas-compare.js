/* viz-compare — chọn hai trong chín hệ tư tưởng, đọc cạnh nhau trên sáu câu hỏi. Mọi chữ trong bảng ở trường "texts" của khối viz:
   "<hệ>-<câu hỏi>", "name-<hệ>", "q-<câu hỏi>". */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-compare');
  if (!fig) return;
  var V = Kit.viz, P = window.PoliticalFigures(Kit), text = function (k) { return V.ui.text(fig, k); };
  var T = P.vi ? { first: 'Thứ nhất', second: 'Thứ hai', swap: 'Đổi chỗ', random: 'Ngẫu nhiên', all: 'Xem cả chín', question: 'Câu hỏi', title: 'Chín hệ tư tưởng, sáu câu hỏi', system: 'Hệ tư tưởng' }
    : { first: 'First', second: 'Second', swap: 'Swap', random: 'Surprise me', all: 'Show all nine', question: 'Question', title: 'Nine systems, six questions', system: 'System' };
  var S = ['liberal', 'marx', 'ml', 'vn', 'socdem', 'hayek', 'conserv', 'anarch', 'fascism'], Q = ['own', 'rule', 'fair', 'decide', 'person', 'change'];
  var pair = ['liberal', 'marx'], name = {};
  S.forEach(function (s) { name[s] = text('name-' + s).textContent; });

  function select(label, i) {
    var id = Kit.uid('k-cmp');
    return Kit.h('div', { class: 'k-control' }, [Kit.h('label', { class: 'k-control__label', for: id }, label),
      Kit.h('select', { class: 'k-select', id: id, 'data-pick': i }, S.map(function (s) { return Kit.h('option', { value: s }, name[s]); }))]);
  }
  V.ui(fig, {
    head: V.ui.btns([{ label: T.swap, act: 'swap' }, { label: T.random, act: 'random' }, { label: T.all, act: 'all' }]),
    ui: [V.ui.controls([select(T.first, 0), select(T.second, 1)])]
  });
  var stage = fig.querySelector('[data-stage]'), picks = Kit.$$('[data-pick]', fig), act = function (n) { return fig.querySelector('[data-act=' + n + ']'); };
  var heads = [Kit.h('th', { scope: 'col' }, ''), Kit.h('th', { scope: 'col' }, '')];
  var rows = Q.map(function (q) { return [Kit.h('td', null, ''), Kit.h('td', null, '')]; });
  var table = Kit.h('table', { class: 'k-table k-table--stack', style: 'table-layout: fixed; width: 100%' }, [
    Kit.h('thead', null, Kit.h('tr', null, [Kit.h('th', { scope: 'col', style: 'width: 26%' }, T.question)].concat(heads))),
    Kit.h('tbody', null, Q.map(function (q, i) { return Kit.h('tr', null, [Kit.h('td', { role: 'rowheader' }, Kit.h('b', null, text('q-' + q)))].concat(rows[i])); }))
  ]);
  stage.appendChild(Kit.h('div', { class: 'k-tablewrap', style: 'margin: 0' }, table));

  function fill(a, b) {
    [a, b].forEach(function (s, j) {
      heads[j].textContent = name[s];
      Q.forEach(function (q, i) { rows[i][j].replaceChildren(text(s + '-' + q)); rows[i][j].setAttribute('data-label', name[s]); });
    });
  }
  function paint() {
    fill(pair[0], pair[1]);
    picks.forEach(function (p, i) { if (p.value !== pair[i]) p.value = pair[i]; });
  }
  picks.forEach(function (p, i) {
    p.addEventListener('change', function () {
      pair[i] = p.value;
      if (pair[0] === pair[1]) pair[1 - i] = S[(S.indexOf(p.value) + 1) % S.length];
      paint();
    });
  });
  act('swap').addEventListener('click', function () { pair.reverse(); paint(); });
  act('random').addEventListener('click', function () {
    var a, b;
    do { a = S[Math.floor(Math.random() * S.length)]; b = S[Math.floor(Math.random() * S.length)]; } while (a === b || (pair.indexOf(a) >= 0 && pair.indexOf(b) >= 0));
    pair = [a, b]; paint();
  });
  /* Đổi hệ thì khung đứng yên. Bảng: ô nào cũng cao bằng chữ dài nhất từng rơi vào nó. Thẻ (màn hẹp): giữ chiều cao của cặp dài nhất. */
  function hold() {
    if (!stage.getClientRects().length) return;
    var cells = rows.reduce(function (a, r) { return a.concat(r); }, []).concat(heads), max = cells.map(function () { return 0; });
    cells.forEach(function (c) { c.style.height = ''; }); stage.style.minHeight = '';
    if (getComputedStyle(cells[0]).display === 'block') {
      var tall = S.map(function (s) { fill(s, s); return stage.offsetHeight; }).sort(function (a, b) { return b - a; });
      stage.style.minHeight = Math.ceil((tall[0] + tall[1]) / 2) + 'px'; paint();
      return;
    }
    S.forEach(function (s) { fill(s, s); cells.forEach(function (c, i) { max[i] = Math.max(max[i], c.offsetHeight); }); });
    cells.forEach(function (c, i) { c.style.height = max[i] + 'px'; });
    paint();
  }
  hold();
  V.onResize(stage, hold);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(hold);

  var sheet = null;
  act('all').addEventListener('click', function () {
    (Kit.modal ? Promise.resolve() : Kit.use('modal')).then(function () {
      if (!sheet) {
        var full = Kit.h('table', { class: 'k-table k-table--sticky-col', style: 'table-layout: fixed; width: max(100%, 1020px)' }, [
          Kit.h('thead', null, Kit.h('tr', null, [Kit.h('th', { scope: 'col', style: 'width: 128px' }, T.system)].concat(Q.map(function (q) { return Kit.h('th', { scope: 'col', style: 'white-space: normal' }, text('q-' + q)); })))),
          Kit.h('tbody', null, S.map(function (s) { return Kit.h('tr', null, [Kit.h('td', { role: 'rowheader' }, Kit.h('b', null, name[s]))].concat(Q.map(function (q) { return Kit.h('td', null, text(s + '-' + q)); }))); }))
        ]);
        sheet = Kit.modal.create({ title: T.title, body: Kit.h('div', { class: 'k-tablewrap' }, full), wide: true, sheet: true });
        if (Kit.scrollHint) Kit.scrollHint.scan(sheet);
      }
      Kit.modal.open(sheet);
    });
  });
});
