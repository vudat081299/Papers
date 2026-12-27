/* Hình s-lab-drill: kiến nghị ngẫu nhiên, đồng hồ chuẩn bị rồi đồng hồ nói, bộ xương để đánh dấu. Kiến nghị: debate-argumentation-labs.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, L = window.DebateLab, fig = document.getElementById('s-lab-drill');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), T = function (k) { return V.ui.text(fig, k).textContent; };
  L.load(Kit, fig, function (D) {
    var motion = D.motions[0], phase = 'prep', text = h('p', { class: 'k-lead', 'aria-live': 'polite' });
    var side = L.select(Kit, 'Side', [['Ủng hộ', 'Ủng hộ'], ['Phản đối', 'Phản đối']]);
    var prep = L.select(Kit, 'Prep time', [[1, '1 phút'], [3, '3 phút'], [5, '5 phút'], [15, '15 phút'], [30, '30 phút']]), speak = L.select(Kit, 'Speaking time', [[1, '1 phút'], [4, '4 phút · reply'], [7, '7 phút · BP'], [8, '8 phút · WSDC']]);
    prep.el.value = '15'; speak.el.value = '7';
    V.ui(fig, { head: V.ui.btns([{ label: 'New motion', act: 'new' }]), ui: [V.ui.readouts([['clock', 'Time left'], ['state', 'State'], ['side', 'You speak for']]), V.ui.btns([{ label: 'Start', act: 'go' }, { label: 'Reset', act: 'zero' }])] });
    var bones = h('fieldset', { class: 'k-choices' }, [h('legend', null, 'Skeleton')].concat(D.skeleton.map(function (s) { return h('label', { class: 'k-choice' }, [h('input', { type: 'checkbox' }), h('span', null, s)]); })));
    stage.append(L.stack(Kit, [h('div', null, [h('p', { class: 'k-label' }, 'Motion'), text]), h('div', { class: 'k-controls k-controls--bare' }, [side.box, prep.box, speak.box]), bones]));
    Kit.use('dropdown').then(function () { Kit.dropdown.init(fig); });
    var out = function (k) { return fig.querySelector('[data-k=' + k + ']'); }, go = fig.querySelector('[data-act=go]');
    var clock = L.clock(function (left, running) {
      if (phase === 'prep' && running && left <= 0) { phase = 'speak'; clock.set(speak.el.value * 60); clock.toggle(); return; }
      out('clock').textContent = left >= 0 ? L.mmss(Math.ceil(left)) : '+' + L.mmss(-left);
      out('state').textContent = T(left < 0 ? 'over' : clock && !clock.fresh() || running || phase === 'speak' ? phase : 'idle');
      out('side').textContent = side.el.value;
      go.textContent = clock ? clock.label() : 'Start';
    });
    function reset() { phase = 'prep'; clock.set(prep.el.value * 60); }
    function next() {
      var i = D.motions.indexOf(motion), j = Math.floor(Math.random() * (D.motions.length - 1));
      motion = D.motions[j >= i ? j + 1 : j]; text.textContent = motion;
      bones.querySelectorAll('input').forEach(function (c) { c.checked = false; });
      reset();
    }
    [side, prep, speak].forEach(function (s) { s.el.addEventListener('change', reset); });
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'), a = b && b.dataset.act;
      if (a === 'go') clock.toggle();
      if (a === 'zero') reset();
      if (a === 'new') next();
    });
    text.textContent = motion; reset();
    V.hold(text, D.motions);
  });
});
