/* Hình s-lab-format: chọn thể thức và bài nói, bấm giờ, báo lúc được xen ngang. Thời lượng: debate-argumentation-labs.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, L = window.DebateLab, fig = document.getElementById('s-lab-format');
  if (!fig) return;
  var stage = fig.querySelector('[data-stage]'), T = function (k) { return V.ui.text(fig, k).textContent; };
  L.load(Kit, fig, function (D) {
    var F = D.formats[0], at = 0, format = L.select(Kit, 'Format', D.formats.map(function (f, i) { return [i, f.name]; })), list = h('fieldset', { class: 'k-choices' }), note = h('p', { class: 'k-muted' });
    V.ui(fig, { ui: [V.ui.readouts([['clock', 'Time left'], ['state', 'State'], ['poi', 'POI']]), V.ui.btns([{ label: 'Start', act: 'go' }, { label: 'Reset', act: 'zero' }, { label: 'Next speech', act: 'next', ghost: true }])] });
    stage.append(L.stack(Kit, [h('div', { class: 'k-controls k-controls--bare' }, format.box), note, list]));
    Kit.use('dropdown').then(function () { Kit.dropdown.init(fig); });
    var out = function (k) { return fig.querySelector('[data-k=' + k + ']'); }, go = fig.querySelector('[data-act=go]');
    var clock = L.clock(function (left, running) {
      var total = F.speeches[at].sec, main = F.poi && total >= 420, done = total - left;
      out('clock').textContent = left >= 0 ? L.mmss(Math.ceil(left)) : '+' + L.mmss(-left);
      out('state').textContent = T(left < 0 ? 'over' : left === total ? 'ready' : left <= 60 ? 'last' : 'run');
      out('poi').textContent = !main ? T('poi-none') : T(done >= 60 && left >= 60 ? 'poi-yes' : 'poi-no');
      if (go) go.textContent = clock ? clock.label() : 'Start';
    });
    function pick(i) { at = i; list.querySelectorAll('input')[i].checked = true; clock.set(F.speeches[i].sec); }
    function build() {
      note.textContent = F.note;
      list.replaceChildren.apply(list, [h('legend', null, 'Speech')].concat(F.speeches.map(function (s, i) {
        return h('label', { class: 'k-choice' }, [h('input', { type: 'radio', name: 'debate-speech', onchange: function () { pick(i); } }), h('span', null, (i + 1) + ' · ' + s.name + ' · ' + L.mmss(s.sec))]);
      })));
      pick(0);
    }
    format.el.addEventListener('change', function () { F = D.formats[+format.el.value]; build(); });
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'), a = b && b.dataset.act;
      if (a === 'go') clock.toggle();
      if (a === 'zero') pick(at);
      if (a === 'next') pick((at + 1) % F.speeches.length);
    });
    build();
    V.hold([note, list], function (snap) { var keep = F; D.formats.forEach(function (f) { F = f; build(); snap(); }); F = keep; build(); });
  });
});
