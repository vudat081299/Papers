/* pages/js/json-analysis-compare.js — màn Compare: hai ô JSON, bảng khác nhau hai cột hoặc một cột, chỉ hiện chỗ khác, đổi chỗ A và B.
   Xuất: JA.compare(box, T, {say, paste, example}) → {run()}. */
(function (root) {
  'use strict';
  var JA = root.JA = root.JA || {}, PAGE = 1500;

  JA.compare = function (box, T, on) {
    var Kit = root.Kit, h = Kit.h, view = innerWidth < 760 ? 'inline' : 'split', only = false, built = null, limit = PAGE, timer = 0, sides = {};
    function side(id) {
      var s = sides[id] = {}, name = 'JSON ' + id;
      s.input = h('textarea', { class: 'k-input ja-edit', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': name, placeholder: T.comparePlaceholder });
      s.input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(run, Math.min(900, 220 + s.input.value.length / 5000)); });
      s.chip = h('span', { class: 'k-chip', hidden: true });
      return h('section', { class: 'ja-side', 'aria-label': name }, [
        h('div', { class: 'ja-bar' }, [h('h2', { class: 'ja-title' }, name), s.chip, h('div', { class: 'ja-acts' }, [
          h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-label': 'Paste into ' + id, onclick: function () { on.paste(function (t) { s.input.value = t; run(); }); } }, 'Paste'),
          h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-label': 'Clear ' + id, onclick: function () { s.input.value = ''; run(); s.input.focus(); } }, 'Clear')])]),
        s.input]);
    }
    function press(v, label) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': String(v === view), 'data-v': v }, label); }
    var tabs = h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'Difference view' }, [press('split', 'Side by side'), press('inline', 'Inline')]);
    var sum = h('div', { class: 'ja-chips', role: 'status' }), out = h('div', { class: 'ja-diff', tabindex: '0', role: 'region', 'aria-label': 'Differences' });
    var check = h('input', { type: 'checkbox', role: 'switch', onchange: function () { only = check.checked; limit = PAGE; draw(); } });
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      view = b.dataset.v; Kit.$$('button', tabs).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); draw();
    });
    box.append(h('div', { class: 'ja-pair' }, [side('A'), side('B')]), h('div', { class: 'ja-bar ja-bar--line' }, [
      tabs, h('label', { class: 'k-choice' }, [check, h('span', null, 'Only differences')]),
      h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { var a = sides.A.input, b = sides.B.input, t = a.value; a.value = b.value; b.value = t; run(); } }, 'Swap A ↔ B'),
      h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', onclick: function () { sides.A.input.value = on.example.a; sides.B.input.value = on.example.b; run(); } }, 'Load example'), sum]), out);

    function chip(text, tone) { return h('span', { class: 'k-chip' + (tone ? ' k-chip--' + tone : '') }, text); }
    function status(s, res) {
      var n = res.notes.filter(function (a) { return a.start != null; }).length;
      s.chip.hidden = !s.input.value.trim();
      s.chip.className = 'k-chip k-chip--' + (!res.node ? 'danger' : res.strict ? 'ok' : 'warn');
      s.chip.textContent = !res.node ? 'Unreadable' : res.strict ? 'Valid' : n ? n + (res.capped ? '+' : '') + (n === 1 ? ' fix' : ' fixes') : 'Repaired';
    }
    function note(text) { built = null; out.replaceChildren(h('p', { class: 'ja-note' }, text)); }
    function run() {
      var a = sides.A.input.value, b = sides.B.input.value, ra = JA.parse(a), rb = JA.parse(b), s;
      clearTimeout(timer);
      status(sides.A, ra); status(sides.B, rb); sum.replaceChildren();
      if (!a.trim() || !b.trim()) return note(T.compareEmpty);
      if (!ra.node || !rb.node) return note(JA.say(T.compareUnreadable, { side: !ra.node ? 'A' : 'B' }));
      built = JA.diff(ra.node, rb.node); limit = PAGE; s = built.stats;
      if (!s.onlyA && !s.onlyB && !s.changed) { sum.append(chip('Identical', 'ok')); return note(T.identical); }
      sum.append(chip(s.onlyA.toLocaleString('en-US') + ' only in A', s.onlyA && 'danger'), chip(s.onlyB.toLocaleString('en-US') + ' only in B', s.onlyB && 'ok'), chip(s.changed.toLocaleString('en-US') + ' changed', s.changed && 'warn'));
      draw();
    }
    function line(c, sign, depth) {
      var cls = 'ja-cell' + (sign === '−' ? ' is-del' : sign === '+' ? ' is-add' : ''), code;
      if (!c) return h('div', { class: 'ja-cell is-gap' });
      code = c.mark ? [c.text.slice(0, c.mark[0]), h('b', null, c.text.slice(c.mark[0], c.mark[1])), c.text.slice(c.mark[1])] : c.text;
      return h('div', { class: cls, style: '--d:' + depth }, [h('span', { class: 'ja-sign' }, sign || ''), h('code', null, [c.key != null ? h('span', { class: 'ja-k' }, JSON.stringify(c.key) + ': ') : null, h('span', { class: c.t ? 'ja-v--' + c.t : 'ja-p' }, code), c.comma ? h('span', { class: 'ja-p' }, ',') : null])]);
    }
    function draw() {
      if (!built) return;
      var split = view === 'split', rows = built.rows.filter(function (r) { return !only || r.status !== 'same' || (r.open && r.diff) || (r.ref && r.ref.diff); }), top = out.scrollTop;
      var kids = split ? [h('div', { class: 'ja-diff__row ja-diff__head' }, [h('div', null, 'JSON A'), h('div', null, 'JSON B')])] : [];
      rows.slice(0, limit).forEach(function (r) {
        var del = r.status === 'del' || r.status === 'chg', add = r.status === 'add' || r.status === 'chg';
        if (split) kids.push(h('div', { class: 'ja-diff__row' }, [line(r.a, del ? '−' : '', r.depth), line(r.b, add ? '+' : '', r.depth)]));
        else { if (r.a) kids.push(line(r.a, del ? '−' : '', r.depth)); if (r.b && r.status !== 'same') kids.push(line(r.b, '+', r.depth)); }
      });
      if (rows.length > limit) kids.push(h('button', { class: 'k-btn k-btn--sm ja-more', type: 'button', onclick: function () { limit += PAGE; draw(); } }, 'Show more (' + (rows.length - limit).toLocaleString('en-US') + ' lines left)'));
      out.classList.toggle('is-split', split);
      out.replaceChildren.apply(out, kids);
      out.scrollTop = top;
    }
    note(T.compareEmpty);
    return { run: run };
  };
})(window);
