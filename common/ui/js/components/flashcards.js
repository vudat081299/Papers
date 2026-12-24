/* components/flashcards.js — thẻ nhớ hai mặt (css/components/flashcards.css).
   <div class="k-quiz k-flash"><p class="k-quiz__q">…</p><ul class="k-flash__cards"><li><b>Mặt trước</b><div>Mặt sau</div></li>…</ul></div>
   Bấm thẻ, Enter hoặc phím cách: lật. Lật rồi mới chọn Again / Got it (phím 1, 2); ← →: xem thẻ trước, sau.
   Hết lượt: số thẻ đã nhớ, ôn lại riêng các thẻ Again hoặc làm lại từ đầu. Khung cao bằng thẻ cao nhất nên lật, sang thẻ không nhảy. */
Kit.define('flashcards', function (Kit) {
  'use strict';
  function setup(q) {
    var src = Kit.$('.k-flash__cards', q), lis = Kit.$$(':scope > li', src);
    if (q._kFlash || !lis.length) return;
    if (lis.some(function (li) { return li.children.length < 2; })) { q._kFlash = true; return Kit.exercise.fail(q, 'Mỗi thẻ cần hai phần tử: mặt trước rồi mặt sau, ví dụ <b>…</b><div>…</div>.'); }
    q._kFlash = true;
    var known = new Set(), deck = lis.map(function (_, i) { return i; }), at = 0, over = false, asked = 0;
    var cards = lis.map(function (li, i) {
      var side = Kit.$$(':scope > *', li), a = Kit.h('div', { class: 'k-flash__face k-flash__face--a' }, side[0]), b = Kit.h('div', { class: 'k-flash__face k-flash__face--b' }, side[1]);
      return Kit.h('div', { class: 'k-flash__card', role: 'button', tabindex: '-1', 'aria-label': Kit.t('Card {n}', { n: i + 1 }) }, Kit.h('div', { class: 'k-flash__in' }, [a, b]));
    });
    var end = Kit.h('div', { class: 'k-flash__end', tabindex: '-1' }, [Kit.h('p', { class: 'k-flash__sum' }), Kit.h('div', { class: 'k-btns' })]);
    var stage = Kit.h('div', { class: 'k-flash__stage' }, cards.concat(end));
    var dots = Kit.h('div', { class: 'k-segs k-flash__dots', 'aria-hidden': 'true', style: '--n: ' + lis.length }, lis.map(function () { return Kit.h('i'); }));
    var count = Kit.h('span', { class: 'k-quiz__hint', role: 'status' });
    var no = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button' }, Kit.t('Again')), yes = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button' }, Kit.t('Got it'));
    var foot = Kit.h('div', { class: 'k-quiz__foot' }, [count, no, yes]);
    src.replaceWith(stage); stage.after(dots); q.appendChild(foot);

    function flipped() { return cards[deck[at]].classList.contains('is-back'); }
    function flip() {
      if (over) return;
      var c = cards[deck[at]], back = c.classList.toggle('is-back');
      face(c, back); no.disabled = yes.disabled = !back;
    }
    function face(c, back) {
      var f = c.firstChild.children;
      f[0].setAttribute('aria-hidden', String(back)); f[1].setAttribute('aria-hidden', String(!back));
      c.setAttribute('aria-label', Kit.t(back ? 'Back:' : 'Front, press to flip:') + ' ' + f[back ? 1 : 0].textContent.trim());
    }
    function show(i, focus) {
      at = i; over = false;
      cards.forEach(function (c, k) { var on = k === deck[at]; c.classList.toggle('is-on', on); c.tabIndex = on ? 0 : -1; if (!on) c.classList.remove('is-back'); });
      var c = cards[deck[at]]; c.classList.remove('is-back'); face(c, false);
      end.classList.remove('is-on'); foot.classList.remove('is-over');
      no.disabled = yes.disabled = true;
      count.textContent = Kit.t('Card {n} of {total}', { n: at + 1, total: deck.length });
      paint();
      if (focus) c.focus({ preventScroll: true });
    }
    function paint() { cards.forEach(function (_, i) { dots.children[i].className = (known.has(i) ? 'is-good' : deck.indexOf(i) >= 0 && (over || deck.indexOf(i) < asked) ? 'is-bad' : '') + (!over && deck[at] === i ? ' is-now' : ''); }); }
    function rate(ok) {
      if (over || !flipped()) return;
      if (ok) known.add(deck[at]); else known.delete(deck[at]);
      asked = Math.max(asked, at + 1);
      if (at + 1 < deck.length) show(at + 1, true); else finish();
    }
    function finish() {
      over = true;
      cards.forEach(function (c) { c.classList.remove('is-on', 'is-back'); c.tabIndex = -1; });
      var left = cards.map(function (_, i) { return i; }).filter(function (i) { return !known.has(i); }), box = end.lastChild;
      end.firstChild.textContent = Kit.t('{n} of {total} cards remembered.', { n: known.size, total: cards.length });
      box.textContent = '';
      if (left.length) box.appendChild(Kit.h('button', { class: 'k-btn k-btn--primary', type: 'button', onclick: function () { deck = left; asked = 0; show(0, true); } }, Kit.t('Review {n} missed', { n: left.length })));
      box.appendChild(Kit.h('button', { class: 'k-btn', type: 'button', onclick: function () { reset(true); } }, Kit.t('Start over')));
      end.classList.add('is-on'); foot.classList.add('is-over');
      count.textContent = Kit.t('Deck finished'); paint();
      end.focus({ preventScroll: true });
      Kit.emit('exercise', { el: q, score: known.size, max: cards.length, done: true });
    }
    function reset(focus) { known.clear(); asked = 0; deck = cards.map(function (_, i) { return i; }); show(0, focus); Kit.emit('exercise', { el: q, score: 0, max: cards.length, done: false }); }
    stage.addEventListener('click', function (e) { if (e.target.closest('.k-flash__card') && !String(getSelection())) flip(); });
    no.addEventListener('click', function () { rate(false); });
    yes.addEventListener('click', function () { rate(true); });
    q.addEventListener('keydown', function (e) {
      if (over || e.ctrlKey || e.metaKey || e.altKey) return;
      var card = e.target.closest('.k-flash__card');
      if (card && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); flip(); }
      else if (e.key === '1') rate(false);
      else if (e.key === '2') rate(true);
      else if (e.key === 'ArrowRight' && at + 1 < deck.length) { e.preventDefault(); show(at + 1, true); }
      else if (e.key === 'ArrowLeft' && at) { e.preventDefault(); show(at - 1, true); }
    });
    q._kEx = { reset: function () { reset(false); } };
    show(0, false);
  }
  function all(root) { Kit.$$('.k-flash', root).forEach(setup); }
  return { init: function () { all(); }, mount: all };
});
