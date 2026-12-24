/* components/multi.js — câu hỏi có nhiều đáp án đúng (css/components/multi.css). Cùng markup với quiz một đáp án, thêm class k-multi:
   <div class="k-quiz k-multi"><p class="k-quiz__q">…</p><ul class="k-quiz__opts"><li><button class="k-quiz__opt" data-correct>…</button></li>…</ul><div class="k-quiz__explain">…</div></div>
   Mỗi lựa chọn là một ô đánh dấu (.k-check). Điểm = số chọn đúng − số chọn sai (không âm), trên số đáp án đúng. Đáp án đúng bị bỏ sót viền đứt. */
Kit.define('multi', function (Kit) {
  'use strict';
  function setup(q) {
    var opts = Kit.$$('.k-quiz__opt', q), max = opts.filter(function (b) { return b.hasAttribute('data-correct'); }).length, list = Kit.$('.k-quiz__opts', q), ask = Kit.$('.k-quiz__q', q);
    if (!max) return Kit.exercise.fail(q, 'Chưa có đáp án đúng: thêm data-correct vào các lựa chọn đúng.');
    function on(b) { return b.getAttribute('aria-checked') === 'true'; }
    function put(b, v) { b.setAttribute('aria-checked', String(v)); }
    ask.id = ask.id || Kit.uid('k-q');
    list.setAttribute('role', 'group'); list.setAttribute('aria-labelledby', ask.id);
    ask.appendChild(Kit.h('small', { class: 'k-multi__note' }, Kit.t('Choose all correct answers.')));
    opts.forEach(function (b) {
      b.type = 'button'; b.setAttribute('role', 'checkbox'); put(b, false);
      b.insertBefore(Kit.h('i', { class: 'k-check', 'aria-hidden': 'true' }), b.firstChild);
      b.parentNode.setAttribute('role', 'presentation');
      b.addEventListener('click', function () { if (!q.classList.contains('is-done')) { put(b, !on(b)); q._kEx.hint(''); } });
    });
    Kit.exercise.setup(q, {
      check: function () {
        if (!opts.some(on)) return null;
        var good = 0, bad = 0;
        opts.forEach(function (b) {
          var ok = b.hasAttribute('data-correct'), c = on(b);
          b.disabled = true;
          if (c) { b.classList.add(ok ? 'is-right' : 'is-wrong'); if (ok) good++; else bad++; }
          else if (ok) { b.classList.add('is-missed'); b.appendChild(Kit.h('span', { class: 'k-chip k-chip--ok k-multi__tag' }, Kit.t('missed'))); }
        });
        return { score: Math.max(0, good - bad), max: max, say: Kit.t(bad ? '{n} of {total} found, {extra} wrong' : '{n} of {total} found', { n: good, total: max, extra: bad }) };
      },
      missing: function () { return Kit.t('Choose at least one answer.'); },
      reset: function () {
        opts.forEach(function (b) { b.disabled = false; put(b, false); b.classList.remove('is-right', 'is-wrong', 'is-missed'); var t = Kit.$('.k-multi__tag', b); if (t) t.remove(); });
      },
      first: function () { return opts[0]; }
    });
  }
  function all(root) { Kit.$$('.k-multi', root).forEach(function (q) { if (!q._kEx && Kit.$('.k-quiz__opt', q)) setup(q); }); }
  return { init: function () { all(); }, mount: all };
});
