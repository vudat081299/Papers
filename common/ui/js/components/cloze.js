/* components/cloze.js — điền chỗ trống trong câu (css/components/cloze.css).
   <div class="k-quiz k-cloze"><p class="k-quiz__q">…</p><p class="k-cloze__text">She <span class="k-blank" data-answer="went"></span> home.</p><div class="k-quiz__explain">…</div></div>
   data-answer="CO₂|CO2|carbon dioxide": mọi cách viết được nhận, cách đầu là đáp án in ra. Không phân biệt hoa thường;
   data-accents="ignore" trên khung: bỏ qua dấu tiếng Việt.
   Ngân hàng từ: thêm data-bank (và data-extra="từ gây nhiễu | …") trên khung: bấm một từ thì vào ô đang chọn, bấm ô đã điền thì trả từ về. */
Kit.define('cloze', function (Kit) {
  'use strict';
  function setup(q) {
    var spots = Kit.$$('.k-blank', q), bank = q.hasAttribute('data-bank'), loose = q.getAttribute('data-accents') === 'ignore', cur = 0, chips = [];
    if (!spots.length) return;
    /* Chỉ số trên, dưới (₂ ²) so như chữ số thường. */
    function norm(s) { s = String(s).normalize('NFKC').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim(); return loose ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd') : s.normalize('NFC'); }
    var keys = spots.map(function (s) { return (s.getAttribute('data-answer') || '').split('|').map(function (t) { return t.trim(); }); });
    if (keys.some(function (k) { return !k[0]; })) return Kit.exercise.fail(q, 'Mỗi .k-blank cần data-answer.');
    var extra = (q.getAttribute('data-extra') || '').split('|').map(function (t) { return t.trim(); }).filter(Boolean);
    var wide = Math.max.apply(null, keys.map(function (k) { return k[0].length; }).concat(bank ? extra.map(function (t) { return t.length; }) : 0));
    var blanks = spots.map(function (s, i) {
      var name = Kit.t('Blank {n}', { n: i + 1 }), b = bank ? Kit.h('button', { class: 'k-blank k-blank--slot', type: 'button', 'aria-label': name }) : Kit.h('input', { class: 'k-blank', type: 'text', 'aria-label': name, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', lang: s.getAttribute('lang') });
      b.style.setProperty('--w', Math.max(4, wide) + 'ch');
      s.replaceWith(b);
      if (bank) b.addEventListener('click', function () { if (!done()) { give(i); aim(i); } });
      else b.addEventListener('keydown', function (e) { if (e.key !== 'Enter') return; e.preventDefault(); var nx = blanks.slice(i + 1).concat(blanks).filter(function (x) { return !x.value.trim(); })[0]; if (nx) nx.focus(); else q._kEx.grade(); });
      return b;
    });
    function done() { return q.classList.contains('is-done'); }
    function value(i) { return bank ? (blanks[i]._chip ? blanks[i]._chip.textContent : '') : blanks[i].value; }
    function empty() { return blanks.filter(function (b, i) { return !value(i).trim(); }).length; }
    function label(i) { blanks[i].setAttribute('aria-label', Kit.t('Blank {n}', { n: i + 1 }) + (value(i) ? ': ' + value(i) : '')); }
    function aim(i) { cur = i; blanks.forEach(function (b, k) { b.classList.toggle('is-aim', k === i && !done()); }); }
    function give(i) { var b = blanks[i]; if (!b._chip) return; b._chip.disabled = false; b._chip.classList.remove('is-used'); b._chip = null; b.textContent = ''; label(i); }
    function take(chip, keysOn) {
      if (done()) return;
      if (cur < 0 || value(cur)) { var f = blanks.findIndex(function (b, i) { return !value(i); }); if (f < 0) return; cur = f; }
      var b = blanks[cur];
      b._chip = chip; b.textContent = chip.textContent; chip.disabled = true; chip.classList.add('is-used'); label(cur);
      var nx = blanks.findIndex(function (x, i) { return !value(i); });
      q._kEx.hint(''); aim(nx);
      if (keysOn) { var c = chips.filter(function (x) { return !x.disabled; })[0]; (nx < 0 || !c ? Kit.$('.k-quiz__foot .k-btn', q) : c).focus(); }
    }
    if (bank) {
      var words = keys.map(function (k) { return k[0]; }).concat(extra);
      chips = Kit.exercise.shuffle(words.length).map(function (i) {
        var c = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--pill k-cloze__chip', type: 'button' }, words[i]);
        c.addEventListener('click', function (e) { take(c, !e.detail); });
        return c;
      });
      var last = Kit.$$('.k-cloze__text', q).pop() || blanks[blanks.length - 1].parentNode;
      last.after(Kit.h('div', { class: 'k-cloze__bank', role: 'group', 'aria-label': Kit.t('Word bank') }, chips));
      aim(0);
    }
    Kit.exercise.setup(q, {
      check: function () {
        if (empty()) return null;
        var good = 0;
        blanks.forEach(function (b, i) {
          var ok = keys[i].some(function (k) { return norm(k) === norm(value(i)); });
          if (ok) good++;
          b.classList.add(ok ? 'is-right' : 'is-wrong'); b.classList.remove('is-aim');
          if (bank) b.disabled = true; else b.readOnly = true;
          if (!ok) b.after(Kit.h('ins', { class: 'k-blank__fix' }, [Kit.h('span', { class: 'k-sr' }, Kit.t('Answer:') + ' '), keys[i][0]]));
        });
        chips.forEach(function (c) { c.disabled = true; });
        return { score: good, max: blanks.length };
      },
      missing: function () { return Kit.t('{n} left to fill.', { n: empty() }); },
      reset: function () {
        Kit.$$('.k-blank__fix', q).forEach(function (x) { x.remove(); });
        chips.forEach(function (c) { c.disabled = false; c.classList.remove('is-used'); });
        blanks.forEach(function (b, i) { b.classList.remove('is-right', 'is-wrong'); if (bank) { b.disabled = false; b._chip = null; b.textContent = ''; } else { b.readOnly = false; b.value = ''; } label(i); });
        if (bank) aim(0);
      },
      first: function () { return bank ? chips[0] : blanks[0]; }
    });
  }
  function all(root) { Kit.$$('.k-cloze', root).forEach(function (q) { if (!q._kEx) setup(q); }); }
  return { init: function () { all(); }, mount: all };
});
