/* Hình s-lab-build: điền năm ô, ráp theo thứ tự nói, chỉ ra ô trống hay quá ngắn. Ví dụ: debate-argumentation-labs.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('s-lab-build');
  if (!fig) return;
  var FIELDS = [['claim', 'Claim', 10], ['reason', 'Reason', 15], ['warrant', 'Warrant', 40], ['evidence', 'Evidence (optional)', 15], ['impact', 'Impact', 20]];
  var stage = fig.querySelector('[data-stage]'), T = function (k) { return V.ui.text(fig, k); };
  window.DebateLab.load(Kit, fig, function (D) {
    var side = 'prop', box = {};
    V.ui(fig, { head: V.ui.btns([{ label: 'Load example', act: 'demo' }, { label: 'Switch side', act: 'flip' }, { label: 'Clear', act: 'clear', ghost: true }]) });
    var fields = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, FIELDS.map(function (f) {
      box[f[0]] = h('textarea', { class: 'k-input', rows: 3, placeholder: D.examples.prop[f[0]], oninput: render });
      return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, f[1]), box[f[0]]]);
    }));
    var draft = h('div', { 'aria-live': 'polite' }), todo = h('ul');
    function panel(label, kid) { return h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, label), kid]); }
    stage.append(window.DebateLab.stack(Kit, [panel('Fill in', fields), h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [panel('In speaking order', draft), panel('Check', todo)])]));
    function val(k) { return box[k].value.trim(); }
    function render() {
      if (!val('claim')) draft.replaceChildren(h('p', { class: 'k-muted' }, T('empty')));
      else draft.replaceChildren.apply(draft, [['claim'], ['reason', 'because'], ['warrant', 'mechanism'], ['evidence', 'seen'], ['impact', 'so']].filter(function (p) { return val(p[0]); }).map(function (p) {
        var v = val(p[0]);
        if (p[0] === 'reason') v = v.replace(/^vì\s+/i, '');
        return h('p', null, [p[1] ? h('b', null, T(p[1]).textContent + ' ') : '', v]);
      }));
      var bad = FIELDS.filter(function (f) { return val(f[0]).length < f[2]; });
      todo.replaceChildren.apply(todo, bad.map(function (f) { return h('li', null, T((val(f[0]) ? 'thin-' : 'miss-') + f[0])); }));
      if (!bad.filter(function (f) { return f[0] !== 'evidence'; }).length) todo.prepend(h('li', null, T('full')));
    }
    function fill(d) { FIELDS.forEach(function (f) { box[f[0]].value = d ? d[f[0]] : ''; }); render(); }
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      if (b.dataset.act === 'clear') return fill(null);
      if (b.dataset.act === 'flip') side = side === 'prop' ? 'opp' : 'prop';
      fill(D.examples[side]);
    });
    render();
  });
});
