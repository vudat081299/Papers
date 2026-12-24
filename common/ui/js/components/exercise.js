/* components/exercise.js — phần chung của mọi bài tập (numeric, multi, match, order, cloze, flash) và thẻ gộp điểm .k-exercise (css/components/exercise.css).
   Mỗi bài là một thẻ .k-quiz: p.k-quiz__q, phần làm bài, div.k-quiz__explain (ẩn tới khi chấm), hàng cuối có dòng nhắc và nút Check / Try again cùng một chỗ.
   Kit.exercise.setup(q, {check() → {score, max, say (chữ thay dòng kết quả khi chưa đúng)} | null (chưa làm xong), missing() → lời nhắc, reset(), first() → phần tử nhận focus khi làm lại}).
   Chấm xong: focus sang dòng kết quả, phát k:exercise {el, score, max, done}. Làm lại: done false.
   Kit.exercise.fail(q, câu báo): markup sai, hiện khung báo thay cho phần làm bài.
   Thẻ gộp: section.k-exercise > h3.k-exercise__title + nhiều .k-quiz (kể cả .k-quiz một đáp án); điểm mỗi câu = score / max. */
Kit.define('exercise', function (Kit) {
  'use strict';
  var t = Kit.t;
  /* Dòng kết quả: say là câu đã dịch; why: bên dưới có lời giải thích. */
  function why(say, has) { return has ? t('{say}. Here is why:', { say: say }) : say; }
  function emit(q, r, done) { Kit.emit('exercise', { el: q, score: r ? r.score : 0, max: r ? r.max : 1, done: done }); }

  function setup(q, o) {
    if (q._kEx) return false;
    var ex = Kit.$('.k-quiz__explain', q), own = !!ex && !!ex.textContent.trim();
    if (!ex) q.appendChild(ex = Kit.h('div', { class: 'k-quiz__explain' }));
    ex.hidden = true;
    var verdict = Kit.h('p', { class: 'k-quiz__verdict', tabindex: '-1' });
    ex.insertBefore(verdict, ex.firstChild);
    var hint = Kit.h('p', { class: 'k-quiz__hint', role: 'status' });
    var check = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button' }, t('Check'));
    var again = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', hidden: true }, t('Try again'));
    q.appendChild(Kit.h('div', { class: 'k-quiz__foot' }, [hint, check, again]));
    function grade() {
      if (q.classList.contains('is-done')) return;
      var r = o.check();
      if (!r) { hint.textContent = o.missing ? o.missing() : ''; return; }
      hint.textContent = '';
      verdict.textContent = r.score === r.max ? t('Correct!') : why(r.say || (r.score > 0 ? t('{n} of {total} correct', { n: r.score, total: r.max }) : t('Not quite')), own);
      verdict.className = 'k-quiz__verdict ' + (r.score === r.max ? 'is-good' : 'is-bad');
      q.classList.add('is-done');
      ex.hidden = false; check.hidden = true; again.hidden = false;
      verdict.focus({ preventScroll: true });
      verdict.scrollIntoView({ block: 'nearest' });
      emit(q, r, true);
    }
    function reset(quiet) {
      q.classList.remove('is-done');
      hint.textContent = ''; ex.hidden = true; check.hidden = false; again.hidden = true;
      o.reset();
      emit(q, null, false);
      var f = quiet !== true && (o.first ? o.first() : null);
      if (f) f.focus();
    }
    check.addEventListener('click', grade);
    again.addEventListener('click', reset);
    q._kEx = { grade: grade, reset: function () { reset(true); }, hint: function (t) { hint.textContent = t || ''; }, explain: ex, verdict: verdict };
    return q._kEx;
  }

  function fail(q, msg) {
    var ex = Kit.$('.k-quiz__explain', q); if (ex) ex.hidden = true;
    q._kEx = { reset: function () {} };
    console.error('Kit.exercise: ' + msg, q);
    q.appendChild(Kit.h('div', { class: 'k-callout k-callout--danger', role: 'alert' }, [Kit.h('p', { class: 'k-callout__title', lang: 'en' }, 'Exercise markup problem'), Kit.h('p', null, msg)]));
  }

  /* Trộn thứ tự 0…n−1: nhiều nhất một phần tư số mục còn đứng ở chỗ cũ. */
  function shuffle(n) {
    var a = [], i, j, x;
    for (i = 0; i < n; i++) a.push(i);
    if (n < 2) return a;
    do { for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); x = a[i]; a[i] = a[j]; a[j] = x; } } while (a.filter(function (v, k) { return v === k; }).length > (n < 4 ? n - 2 : n / 4));
    return a;
  }

  /* ---- Thẻ gộp điểm ---- */
  function card(c) {
    if (c._kCard) return;
    var qs = Kit.$$('.k-quiz', c), res = new Map(), title = Kit.$('.k-exercise__title', c);
    var bar = Kit.h('span', { class: 'k-segs k-exercise__bar', 'aria-hidden': 'true', style: '--n: ' + qs.length }, qs.map(function () { return Kit.h('i'); }));
    var out = Kit.h('span', { class: 'k-exercise__score', role: 'status' });
    var over = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', disabled: true }, t('Start over'));
    var head = Kit.h('header', { class: 'k-exercise__head' });
    c.insertBefore(head, c.firstChild);
    if (title) { head.appendChild(title); title.id = title.id || Kit.uid('k-ex'); c.setAttribute('aria-labelledby', title.id); }
    head.append(out, over, bar);
    function paint() {
      var sum = 0, n = 0;
      qs.forEach(function (q, i) {
        var r = res.get(q);
        bar.children[i].className = !r ? '' : r.score === r.max ? 'is-good' : r.score ? 'is-part' : 'is-bad';
        if (r) { n++; sum += r.score / r.max; }
      });
      out.textContent = n === qs.length ? t('Score {n} / {total}', { n: Math.round(sum * 10) / 10, total: n }) : t('{n} of {total} done', { n: n, total: qs.length });
      c.classList.toggle('is-done', n === qs.length);
      over.disabled = !n;
    }
    c._kCard = { take: function (d) { if (d.done) res.set(d.el, d); else res.delete(d.el); paint(); }, has: function (q) { return qs.indexOf(q) >= 0; } };
    over.addEventListener('click', function () {
      qs.forEach(function (q) { if (res.has(q) && q._kEx) q._kEx.reset(); });
      var f = Kit.$('button:not(:disabled), input:not(:disabled)', qs[0]); if (f) f.focus({ preventScroll: true });
      c.scrollIntoView({ block: 'nearest' });
    });
    paint();
  }
  function all(root) { Kit.$$('.k-exercise', root).forEach(card); }
  return {
    setup: setup, fail: fail, shuffle: shuffle, mount: all,
    init: function () {
      all();
      Kit.on('exercise', function (d) { var c = d.el.closest('.k-exercise'); if (c && c._kCard && c._kCard.has(d.el)) c._kCard.take(d); });
    }
  };
});
