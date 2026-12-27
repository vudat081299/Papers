/* Hình lab-span — nhớ dãy số: đúng thì dài thêm một chữ số, sai hai lần ở cùng độ dài thì dừng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('lab-span');
  if (!fig) return;
  var T = function (k) { return V.ui.text(fig, k).textContent; }, len = 3, seq = '', wrong = 0, best = 0, timer = 0, asking = false;
  var show = h('p', { class: 'k-mb-0', style: 'font-size: var(--fs-h2); font-weight: 700; line-height: 1.3; min-height: 1.3em', 'aria-live': 'assertive' }), state = h('p', { class: 'k-control__hint', 'aria-live': 'polite' });
  var input = h('input', { class: 'k-input', inputmode: 'numeric', autocomplete: 'off', disabled: true }), ok = h('button', { class: 'k-btn', type: 'submit', disabled: true }, 'Check');
  var note = h('p', { class: 'k-viz__body k-mb-0', 'aria-live': 'polite' });
  var form = h('form', { onsubmit: function (e) { e.preventDefault(); check(); } }, [h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, 'Your answer'), input]), h('div', { class: 'k-btns', style: 'margin-top: var(--s3)' }, [ok])]);
  fig.querySelector('[data-stage]').append(h('div', { style: 'text-align: center' }, [state, show]), form);
  V.ui(fig, { head: V.ui.btns([{ label: 'Start', act: 'start' }]), ui: [V.ui.readouts([['len', 'Đang thử'], ['best', 'Dài nhất nhớ được']]), note] });
  function put(k, s) { fig.querySelector('dd[data-k="' + k + '"]').textContent = s; }
  function say(k) { V.clear(note).appendChild(V.ui.text(fig, k)); }
  function lock(on) { asking = !on; input.disabled = ok.disabled = on; }
  function present() {
    seq = ''; while (seq.length < len) seq += Math.floor(Math.random() * 10);
    lock(true); input.value = ''; show.textContent = seq; state.textContent = T('look'); put('len', len);
    timer = setTimeout(function () { show.textContent = '· · ·'; state.textContent = T('type'); lock(false); input.focus({ preventScroll: true }); }, 900 + 350 * len);
  }
  function check() {
    if (!asking) return;
    lock(true);
    if (input.value.replace(/\D/g, '') === seq) { best = len; len++; wrong = 0; put('best', best); state.textContent = T('right'); timer = setTimeout(present, 800); return; }
    wrong++; show.textContent = seq; state.textContent = T('wrong');
    if (wrong < 2) { timer = setTimeout(present, 1500); return; }
    say(best >= 9 ? 'high' : best >= 5 ? 'usual' : 'low'); state.textContent = T('end');
  }
  fig.querySelector('[data-act="start"]').addEventListener('click', function () { clearTimeout(timer); len = 3; wrong = best = 0; put('best', '—'); say('idle'); present(); });
  show.textContent = '· · ·'; state.textContent = T('ready'); put('len', '—'); say('idle');
  V.hold(note, function (snap) { ['high', 'usual', 'low', 'idle'].forEach(function (k) { say(k); snap(); }); });
});
