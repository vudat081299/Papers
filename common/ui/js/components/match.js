/* components/match.js — ghép cặp (css/components/match.css). Viết sẵn từng cặp đúng, kit trộn cột phải:
   <div class="k-quiz k-match"><p class="k-quiz__q">…</p><ul class="k-match__pairs"><li><b>Nam Cao</b><span>Chí Phèo</span></li>…</ul><div class="k-quiz__explain">…</div></div>
   Hai vế phải giống hệt nhau (hai con vật cùng một lớp) thì nối vế nào cũng đúng.
   Ba cách làm: bấm một ô bên trái rồi một ô bên phải (thứ tự nào cũng được); chuột kéo từ ô này sang ô kia (chạm: kéo từ chấm tròn);
   bàn phím: Enter chọn, focus tự sang cột kia; mũi tên đi giữa các ô, Esc bỏ chọn. Bấm một ô đã nối: gỡ dây. */
Kit.define('match', function (Kit) {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg';
  function setup(q) {
    var src = Kit.$('.k-match__pairs', q), rows = Kit.$$(':scope > li', src), n = rows.length, link = [], sel = null, L = [], R = [], skip = false;
    if (n < 2) return;
    if (rows.some(function (li) { return li.children.length < 2; })) return Kit.exercise.fail(q, 'Mỗi cặp cần hai phần tử, ví dụ <li><b>…</b><span>…</span></li>.');
    var svg = document.createElementNS(NS, 'svg'), rubber = document.createElementNS(NS, 'path'), lines = [];
    svg.setAttribute('class', 'k-match__lines'); svg.setAttribute('aria-hidden', 'true');
    rubber.setAttribute('class', 'k-match__rubber');
    function item(node, side, id) {
      var b = Kit.h('button', { class: 'k-match__item', type: 'button', 'aria-pressed': 'false' }, [node, Kit.h('span', { class: 'k-num k-match__dot', 'aria-hidden': 'true' }, side ? '' : String(id + 1)), Kit.h('span', { class: 'k-sr' })]);
      b._side = side; b._id = id;
      b.addEventListener('click', function (e) { if (skip) { skip = false; return; } press(b, !e.detail); });
      b.addEventListener('pointerdown', drag);
      return b;
    }
    rows.forEach(function (li, i) { var a = li.children[0], b = li.children[1]; L.push(item(a, 0, i)); R.push(item(b, 1, i)); link.push(-1); });   // link[trái] = id bên phải
    var order = Kit.exercise.shuffle(n), RR = order.map(function (i) { return R[i]; });
    var board = Kit.h('div', { class: 'k-match__board' }, [
      Kit.h('div', { class: 'k-match__col', role: 'group', 'aria-label': Kit.t('Left') }, L), Kit.h('div', { class: 'k-match__col', role: 'group', 'aria-label': Kit.t('Right') }, RR)]);
    L.forEach(function () { var p = document.createElementNS(NS, 'path'); lines.push(p); svg.appendChild(p); });
    svg.appendChild(rubber); board.appendChild(svg);
    src.replaceWith(board);

    function of(b) { return b._side ? link.indexOf(b._id) : (link[b._id] >= 0 ? b._id : -1); }   // chỉ số dây của một ô, −1: chưa nối
    function text(b) { var im = Kit.$('img', b); return b.firstChild.textContent.trim() || b.firstChild.alt || (im ? im.alt : ''); }
    function same(i, j) { return i === j || i >= 0 && R[i].firstChild.innerHTML === R[j].firstChild.innerHTML && R[i].firstChild.textContent.trim() !== ''; }
    function pick(b) { sel = b; L.concat(R).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); board.classList.toggle('is-picking', !!b); }
    function cut(b) { var i = of(b); if (i >= 0) link[i] = -1; }
    function join(a, b) {
      var l = a._side ? b : a, r = a._side ? a : b;
      cut(l); cut(r); link[l._id] = r._id; pick(null); paint();
      ex.hint(Kit.t('Linked {a} to {b}.', { a: text(l), b: text(r) }));
    }
    function press(b, keys) {
      if (q.classList.contains('is-done')) return;
      if (sel && sel._side !== b._side) {
        join(sel, b);
        if (keys) { var nx = L.filter(function (x) { return of(x) < 0; })[0]; (nx || Kit.$('.k-quiz__foot .k-btn', q)).focus(); }
        return;
      }
      if (sel === b) { pick(null); ex.hint(''); return; }
      if (of(b) >= 0) { cut(b); paint(); }
      pick(b);
      ex.hint(Kit.t(b._side ? 'Choose an item on the left to link to {name}.' : 'Choose an item on the right to link to {name}.', { name: text(b) }));
      if (keys) { var to = (b._side ? L : RR).filter(function (x) { return of(x) < 0; })[0]; if (to) to.focus(); }
    }
    /* Toạ độ mép trong của một ô, tính trong khung. */
    function port(b) { return [b.offsetLeft + (b._side ? 0 : b.offsetWidth), b.offsetTop + b.offsetHeight / 2]; }
    function curve(a, b) { var m = (a[0] + b[0]) / 2; return 'M' + a + 'C' + m + ' ' + a[1] + ' ' + m + ' ' + b[1] + ' ' + b; }
    function paint() {
      var done = q.classList.contains('is-done');
      L.forEach(function (l, i) {
        var r = link[i] < 0 ? null : R[link[i]];
        lines[i].setAttribute('d', r ? curve(port(l), port(r)) : '');
        lines[i].setAttribute('class', !done ? '' : same(link[i], i) ? 'is-right' : 'is-wrong');
        l.classList.toggle('is-linked', !!r);
        l.lastChild.textContent = r ? ', ' + Kit.t('linked to {name}', { name: text(r) }) : '';
      });
      R.forEach(function (r) {
        var i = link.indexOf(r._id);
        r.classList.toggle('is-linked', i >= 0);
        r.children[1].textContent = i >= 0 ? i + 1 : '';
        r.lastChild.textContent = i >= 0 ? ', ' + Kit.t('linked to {name}', { name: text(L[i]) }) : '';
      });
    }
    function over(e) { var t = document.elementFromPoint(e.clientX, e.clientY); t = t && t.closest('.k-match__item'); return t && board.contains(t) ? t : null; }
    function drag(e) {
      var b = this, dot = e.target.closest('.k-match__dot'), x0 = e.clientX, y0 = e.clientY, going = false, hit = null;
      skip = false;
      if (e.button || q.classList.contains('is-done') || (e.pointerType !== 'mouse' && !dot)) return;
      b.setPointerCapture(e.pointerId);
      function move(ev) {
        if (!going && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 7) return;
        if (!going) { going = true; cut(b); paint(); pick(b); }
        var q0 = board.getBoundingClientRect(), p = [ev.clientX - q0.left, ev.clientY - q0.top], t = over(ev);
        rubber.setAttribute('d', curve(port(b), p));
        if (hit) hit.classList.remove('is-over');
        hit = t && t._side !== b._side ? t : null;
        if (hit) hit.classList.add('is-over');
      }
      function end() {
        b.removeEventListener('pointermove', move); b.removeEventListener('lostpointercapture', end);
        rubber.setAttribute('d', '');
        if (hit) hit.classList.remove('is-over');
        if (!going) return;
        skip = true; setTimeout(function () { skip = false; }, 0);   // cú bấm sinh ra khi thả
        if (hit) join(b, hit); else pick(null);
      }
      b.addEventListener('pointermove', move); b.addEventListener('lostpointercapture', end);
    }
    board.addEventListener('keydown', function (e) {
      var b = e.target.closest('.k-match__item'); if (!b) return;
      if (e.key === 'Escape' && sel) { e.preventDefault(); e.stopPropagation(); pick(null); ex.hint(''); return; }
      var col = b._side ? RR : L, i = col.indexOf(b), to = { ArrowDown: col[i + 1], ArrowUp: col[i - 1], ArrowRight: b._side ? null : RR[i], ArrowLeft: b._side ? L[i] : null }[e.key];
      if (/^Arrow/.test(e.key)) { e.preventDefault(); if (to) to.focus(); }
    });
    var ex = Kit.exercise.setup(q, {
      check: function () {
        var left = link.filter(function (x) { return x < 0; }).length, good = 0, miss = link.map(function (_, i) { return i; }).filter(function (i) { return !same(link[i], i); });
        if (left) return null;
        pick(null);
        q.classList.add('is-done');
        link.forEach(function (r, i) {
          var ok = same(r, i);
          if (ok) good++;
          L[i].classList.add(ok ? 'is-right' : 'is-wrong'); R[r].classList.add(ok ? 'is-right' : 'is-wrong');
          if (ok) return;
          var to = miss.splice(miss.findIndex(function (k) { return same(k, r); }), 1)[0];
          R[r].insertBefore(Kit.h('span', { class: 'k-chip k-chip--sm k-match__fix' }, [Kit.h('span', { class: 'k-sr' }, Kit.t('Answer:') + ' '), String(to + 1)]), R[r].lastChild);   // số ô bên trái đúng ra phải nối
        });
        L.concat(R).forEach(function (b) { b.setAttribute('aria-disabled', 'true'); });
        paint();
        q.classList.remove('is-done');
        return { score: good, max: n };
      },
      missing: function () { return Kit.t('{n} left to match.', { n: link.filter(function (x) { return x < 0; }).length }); },
      reset: function () {
        link = link.map(function () { return -1; });
        L.concat(R).forEach(function (b) { b.classList.remove('is-right', 'is-wrong'); b.removeAttribute('aria-disabled'); });
        Kit.$$('.k-match__fix', board).forEach(function (x) { x.remove(); });
        pick(null); paint();
      },
      first: function () { return L[0]; }
    });
    new ResizeObserver(paint).observe(board);
  }
  function all(root) { Kit.$$('.k-match', root).forEach(function (q) { if (!q._kEx) setup(q); }); }
  return { init: function () { all(); }, mount: all };
});
