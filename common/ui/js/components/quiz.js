/* components/quiz.js — tự kiểm nhiều lựa chọn.
   <div class="k-quiz"><p class="k-quiz__q">Câu hỏi?</p><ul class="k-quiz__opts">
     <li><button class="k-quiz__opt">Sai</button></li><li><button class="k-quiz__opt" data-correct>Đúng</button></li></ul>
   <div class="k-quiz__explain">Giải thích (ẩn tới khi trả lời)</div></div>
   Bấm một đáp án: khoá các nút, tô đúng / sai, hiện giải thích, nút Try again.
   Focus chuyển tới dòng kết quả (tabindex=-1) vì nút vừa bấm bị khoá; trình đọc màn hình đọc kết quả + giải thích nhờ focus,
   nên không cần vùng aria-live (vùng live nằm trong khối đang ẩn thì không được đọc). */
Kit.define('quiz', function (Kit) {
  'use strict';
  function setup(q) {
    var opts = Kit.$$('.k-quiz__opt', q), ex = Kit.$('.k-quiz__explain', q);
    if (!opts.length || q.classList.contains('k-multi') || Kit.$('.k-quiz__verdict', q)) return;   // k-multi: multi.js
    var good = opts.filter(function (o) { return o.hasAttribute('data-correct'); }).length;
    if (Kit.lint && good !== 1) Kit.lint('quiz', good ? good + ' correct answers, but one click ends the question; use k-multi (JSON: "multi": true)' : 'no answer has data-correct', q);
    if (ex) ex.hidden = true;
    var verdict = Kit.h('p', { class: 'k-quiz__verdict', tabindex: '-1' });
    if (ex) ex.insertBefore(verdict, ex.firstChild);
    var again = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', hidden: true }, Kit.t('Try again'));
    q.appendChild(Kit.h('div', { class: 'k-quiz__foot' }, again));
    opts.forEach(function (b, i) {
      b.type = 'button';
      b.setAttribute('data-key', String.fromCharCode(65 + i));
      b.addEventListener('click', function () {
        var right = b.hasAttribute('data-correct');
        opts.forEach(function (o) {
          o.disabled = true;
          if (o.hasAttribute('data-correct')) o.classList.add('is-right');
        });
        if (!right) b.classList.add('is-wrong');
        verdict.textContent = Kit.t(right ? 'Correct!' : 'Not quite. Here is why:');
        verdict.className = 'k-quiz__verdict ' + (right ? 'is-good' : 'is-bad');
        if (ex) ex.hidden = false;
        again.hidden = false;
        if (ex) verdict.focus(); else again.focus();
        Kit.emit('exercise', { el: q, score: right ? 1 : 0, max: 1, done: true });
      });
    });
    function reset() {
      opts.forEach(function (o) {
        o.disabled = false;
        o.classList.toggle('is-right', false);
        o.classList.toggle('is-wrong', false);
      });
      if (ex) ex.hidden = true;
      again.hidden = true;
      Kit.emit('exercise', { el: q, score: 0, max: 1, done: false });
    }
    again.addEventListener('click', function () { reset(); opts[0].focus(); });
    q._kEx = { reset: reset };   // thẻ gộp điểm (exercise.js)
  }
  function all(root) { Kit.$$('.k-quiz', root).forEach(setup); }
  return { init: function () { all(); }, mount: all };
});
