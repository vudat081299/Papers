/* Hình s-lab-matrix: ba lập luận × năm nước phản bác. Câu nói: debate-argumentation-labs.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('s-lab-matrix');
  if (!fig) return;
  var MOVES = [['Deny', 'Reason'], ['De-link', 'Warrant'], ['Minimise', 'Impact'], ['Non-unique', 'Link to the motion'], ['Turn', 'The whole argument']];
  var stage = fig.querySelector('[data-stage]'), arg = 0, move = 1;
  window.DebateLab.load(Kit, fig, function (D) {
    var pick = window.DebateLab.select(Kit, 'Argument', D.refutations.map(function (a, i) { return [i, a.title]; }));
    var btns = V.ui.btns(MOVES.map(function (m, i) { return { label: (i + 1) + ' · ' + m[0], pressed: i === move, attrs: { 'data-move': i } }; }));
    var aim = h('p', { class: 'k-label' }), say = h('p', { 'aria-live': 'polite' }), risk = h('p');
    stage.append(window.DebateLab.stack(Kit, [h('div', { class: 'k-controls k-controls--bare', style: '--k-control-min: 100%' }, pick.box), btns,
      h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [h('div', { class: 'k-viz__panel' }, [aim, say]), h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, 'Watch out'), risk])])]));
    Kit.use('dropdown').then(function () { Kit.dropdown.init(fig); });
    function render() {
      var r = D.refutations[arg].replies[move];
      aim.textContent = 'Say it · aims at: ' + MOVES[move][1]; say.textContent = r.say; risk.textContent = r.risk;
      btns.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === move)); });
    }
    pick.el.addEventListener('change', function () { arg = +pick.el.value; render(); });
    btns.addEventListener('click', function (e) { var b = e.target.closest('[data-move]'); if (b) { move = +b.dataset.move; render(); } });
    render();
    function each(k) { return [].concat.apply([], D.refutations.map(function (a) { return a.replies.map(function (r) { return r[k]; }); })); }
    V.hold(say, each('say')); V.hold(risk, each('risk'));
  });
});
