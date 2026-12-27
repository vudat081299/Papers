/* Hình viz-frame-picker: chọn mục tiêu → khung → điền từng phần → bản nháp.
   Khung, gợi ý, ví dụ: pages/data/structured-speaking-frames.json. Lời của hình: khối viz trong structured-speaking.json. */
(function () {
  'use strict';
  var DATA = new URL('../data/structured-speaking-frames.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var V = Kit.viz, h = Kit.h, fig = document.getElementById('viz-frame-picker');
    if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), T = function (k) { return V.ui.text(fig, k).textContent; };
    Promise.all([fetch(DATA).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }), Kit.use('code-block')]).then(function (a) { build(a[0]); })
      .catch(function (e) { stage.textContent = T('error'); console.error(e); });

    function build(D) {
      var goal = D.goals[0], id = goal.frames[0], typed = {};      // typed: chữ đã điền của từng khung, giữ khi đổi qua lại
      var goals = select(D.goals.map(function (g) { return [g.n, g.n + ' · ' + g.label, g.when]; })), frames = select([]);
      var pickers = h('div', { class: 'k-controls k-controls--bare' }, [control('Goal', goals), control('Frame', frames)]);
      var note = h('p', { class: 'k-control__hint' }), when = h('p', { class: 'k-control__hint' }), fields = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
      var draft = h('p', { 'aria-live': 'polite' }), status = h('p', { class: 'k-muted' });
      var copy = Kit.codeBlock.copyButton(text), clear = h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button' }, 'Clear');

      function values() { return typed[id] = typed[id] || D.frames[id].parts.map(function () { return ''; }); }
      function text() { return values().map(function (v) { return v.trim(); }).filter(Boolean).join(' '); }
      function options(list) { return list.map(function (o) { return h('option', { value: o[0], 'data-hint': o[2] }, o[1]); }); }
      function select(list) { return h('select', { class: 'k-select' }, options(list)); }
      function control(label, el) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, label), el]); }
      function write() {
        var t = text(), miss = D.frames[id].parts.filter(function (p, i) { return !values()[i].trim(); }).map(function (p) { return p.name; });
        draft.textContent = t || T('empty');
        status.textContent = !t ? '' : miss.length ? T('missing') + ' ' + miss.join(', ') : T('full');
        copy.disabled = clear.disabled = !t;
      }
      function showFrame(next) {
        id = next;
        when.textContent = D.frames[id].when;
        fields.replaceChildren.apply(fields, D.frames[id].parts.map(function (p, i) {
          var box = h('textarea', { class: 'k-input', rows: 2, placeholder: p.example, oninput: function () { values()[i] = box.value; write(); } });
          box.value = values()[i];
          return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, (i + 1) + ' · ' + p.name), box, h('span', { class: 'k-control__hint' }, p.hint)]);
        }));
        write();
      }
      function showGoal(g) {
        goal = g; note.textContent = g.note;
        frames.replaceChildren.apply(frames, options(g.frames.map(function (f, i) { return [f, D.frames[f].name, T(i ? 'backup' : 'main')]; })));
        showFrame(g.frames[0]);
      }
      goals.addEventListener('change', function () { showGoal(D.goals.filter(function (g) { return String(g.n) === goals.value; })[0]); });
      frames.addEventListener('change', function () { showFrame(frames.value); });
      clear.addEventListener('click', function () { typed[id] = null; showFrame(id); });
      function panel(label, kids) { return h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, label)].concat(kids)); }
      [panel('Pick', [pickers, when, note]), panel('Fill in', fields), panel('Draft', [draft, status, h('div', { class: 'k-btns' }, [copy, clear])])]
        .forEach(function (p) { stage.appendChild(h('div', { class: 'k-viz__panels' }, p)); });
      showGoal(goal);
    }
  });
})();
