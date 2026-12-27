/* pages/js/json-analysis-tree.js — cây JSON gập mở được. Chỉ vẽ những hàng đang thấy, nên file vài trăm nghìn nút vẫn cuộn, mở hết được.
   Phím: ↑ ↓ PageUp PageDown Home End đi; → mở, vào trong; ← gập, ra ngoài; Enter, Space gập / mở hoặc chép giá trị; C chép cả nhánh thành JSON.
   Xuất: JA.tree(box, {copy(text, key), at(info), empty(why)}) → {show(node, query) → số chỗ khớp, all(mở?), redraw()}. */
(function (root) {
  'use strict';
  var JA = root.JA = root.JA || {}, EXTRA = 12, LONG = 400;

  JA.tree = function (box, on) {
    var Kit = root.Kit, h = Kit.h, node = null, q = null, found = null, shut = new Set(), rows = [], cur = 0, H = 26, from = -1, to = -1, frame = 0;
    var pad = h('div', { class: 'ja-tree__pad' }), id = Kit.uid('ja-row');
    box.classList.add('ja-tree');
    Object.entries({ role: 'tree', tabindex: '0', 'aria-label': 'JSON structure' }).forEach(function (a) { box.setAttribute(a[0], a[1]); });
    box.appendChild(pad);

    function list() {
      rows = [];
      if (node) (function add(x, key, depth, up, dup) {
        if (found && !found.keep.has(x)) return;
        var me = { x: x, key: key, depth: depth, up: up, dup: dup, open: !!x.children && x.children.length > 0 && !shut.has(x) }, at = rows.push(me) - 1;
        if (!me.open) return;
        x.children.forEach(function (c, i) { add(c.node || c, x.t === 'obj' ? c.key : i, depth + 1, at, c.dup); });
        rows.push({ x: x, close: true, depth: depth, up: at });
      })(node, null, 0, -1, false);
      cur = Math.min(cur, Math.max(0, rows.length - 1));
    }
    function marked(s) {
      var out = [], p = 0, tail = s.length > LONG ? '…' : '';
      s = s.slice(0, LONG);
      if (found) JA.ranges(s, q).forEach(function (r) { out.push(s.slice(p, r[0]), h('mark', null, s.slice(r[0], r[1]))); p = r[1]; });
      out.push(s.slice(p) + tail);
      return out;
    }
    function size(x) { var n = x.children.length, w = x.t === 'obj' ? 'field' : 'item'; return n.toLocaleString('en-US') + ' ' + w + (n === 1 ? '' : 's'); }
    function draw(r, i) {
      var x = r.x, kids = [], o = x.t === 'obj' ? '{}' : '[]', branch = !!x.children;
      if (r.close) return h('div', { class: 'ja-row ja-row--close', role: 'none', style: '--d:' + r.depth, 'data-i': i }, h('span', { class: 'ja-p' }, o[1]));
      kids.push(h('span', { class: 'ja-row__fold', 'aria-hidden': 'true', html: branch && x.children.length ? Kit.icon('chev') : '' }));
      if (r.key !== null) kids.push(typeof r.key === 'number' ? h('span', { class: 'ja-i' }, r.key + ':') : h('span', { class: 'ja-k' }, ['"'].concat(marked(r.key), '":')));
      if (r.dup) kids.push(h('span', { class: 'k-chip k-chip--sm k-chip--warn' }, 'duplicate key'));
      if (branch) kids.push(h('span', { class: 'ja-p' }, r.open ? o[0] : x.children.length ? o[0] + '…' + o[1] : o), h('span', { class: 'ja-n' }, size(x)));
      else kids.push(h('span', { class: 'ja-v ja-v--' + x.t }, x.t === 'str' ? ['"'].concat(marked(x.v), '"') : marked(JA.scalar(x))));
      kids.push(h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost ja-row__copy', type: 'button', tabindex: '-1', 'aria-label': branch ? 'Copy branch as JSON' : 'Copy value', title: branch ? 'Copy branch as JSON (C)' : 'Copy value (Enter)', html: Kit.icon('copy') }));
      return h('div', { class: 'ja-row' + (i === cur ? ' is-at' : '') + (found && q.mode === 'path' && found.hits.has(x) ? ' is-hit' : '') + (r.dup ? ' is-dup' : ''), role: 'treeitem', id: id + '-' + i, style: '--d:' + r.depth, 'data-i': i,
        'aria-level': r.depth + 1, 'aria-selected': String(i === cur), 'aria-expanded': branch && x.children.length ? String(r.open) : null }, kids);
    }
    function paint(force) {
      frame = 0;
      var a = Math.max(0, Math.floor(box.scrollTop / H) - EXTRA), b = Math.min(rows.length, Math.ceil((box.scrollTop + box.clientHeight) / H) + EXTRA);
      if (!force && a === from && b === to) return;
      from = a; to = b;
      pad.style.height = rows.length * H + 'px';
      pad.style.setProperty('--y', a * H + 'px');
      pad.replaceChildren(h('div', { class: 'ja-tree__view', role: 'none' }, rows.slice(a, b).map(function (r, i) { return draw(r, a + i); })));
      if (cur >= a && cur < b) box.setAttribute('aria-activedescendant', id + '-' + cur); else box.removeAttribute('aria-activedescendant');
    }
    function redraw() { H = parseFloat(getComputedStyle(box).getPropertyValue('--row')) || 26; from = -1; paint(true); }
    function tell() {
      var r = rows[cur], path = [], p;
      if (!r) return on.at(null);
      for (p = r; p && p.key !== null; p = rows[p.up]) path.unshift(p.key);
      on.at({ path: path.map(function (k) { return typeof k === 'number' ? '[' + k + ']' : /^[A-Za-z_$][\w$]*$/.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']'; }).join('').replace(/^\./, ''), value: r.x.children ? size(r.x) : JA.scalar(r.x) });
    }
    function go(i) {
      i = Kit.clamp(i, 0, rows.length - 1);
      while (rows[i].close) i--;
      cur = i;
      var y = i * H;
      if (y < box.scrollTop) box.scrollTop = y; else if (y + H > box.scrollTop + box.clientHeight) box.scrollTop = y + H - box.clientHeight;
      paint(true); tell();
    }
    function step(d) { var i = cur + d; while (rows[i] && rows[i].close) i += d; if (rows[i]) go(i); }
    function fold(i) {
      var r = rows[i];
      if (!r.x.children || !r.x.children.length) return;
      if (shut.has(r.x)) shut.delete(r.x); else shut.add(r.x);
      cur = i; list(); paint(true); tell();
    }
    function copy(i, branch) { var x = rows[i].x; if (x.children || branch) on.copy(JA.stringify(x, true), 'branch'); else on.copy(JA.scalar(x), 'value'); }

    box.addEventListener('scroll', function () { if (!frame) frame = requestAnimationFrame(function () { paint(); }); }, { passive: true });
    box.addEventListener('click', function (e) {
      var el = e.target.closest('.ja-row'), i;
      if (!el || String(getSelection())) return;
      i = +el.dataset.i;
      if (rows[i].close) return fold(rows[i].up);
      if (e.target.closest('.ja-row__copy')) { go(i); return copy(i); }
      if (rows[i].x.children) fold(i); else { go(i); if (e.target.closest('.ja-v')) copy(i); }
    });
    box.addEventListener('keydown', function (e) {
      if (!rows.length || e.ctrlKey || e.metaKey || e.altKey) return;
      var r = rows[cur], page = Math.max(1, Math.floor(box.clientHeight / H) - 1), k = e.key;
      if (k === 'ArrowDown') step(1); else if (k === 'ArrowUp') step(-1); else if (k === 'PageDown') go(cur + page); else if (k === 'PageUp') go(cur - page);
      else if (k === 'Home') go(0); else if (k === 'End') go(rows.length - 1);
      else if (k === 'ArrowRight') { if (r.open) step(1); else fold(cur); } else if (k === 'ArrowLeft') { if (r.open) fold(cur); else if (r.up >= 0) go(r.up); }
      else if (k === 'Enter' || k === ' ') { if (r.x.children) fold(cur); else copy(cur); } else if (k === 'c' || k === 'C') copy(cur, true); else return;
      e.preventDefault();
    });
    new ResizeObserver(function () { if (box.clientHeight) redraw(); }).observe(box);

    return {
      redraw: redraw,
      show: function (x, query) {
        if (x !== node) { node = x; shut = new Set(); cur = 0; box.scrollTop = 0; }
        q = query; found = x && q && q.active && !q.error ? JA.find(x, q) : null;
        if (found) { shut = new Set(); cur = 0; box.scrollTop = 0; }
        list(); redraw(); tell();
        on.empty(!x ? 'none' : rows.length ? '' : 'nomatch');
        return found ? found.count : 0;
      },
      all: function (open) {
        shut = new Set();
        if (!open && node) (function walk(x, top) { if (!x.children) return; if (!top) shut.add(x); x.children.forEach(function (c) { walk(c.node || c, false); }); })(node, true);
        cur = 0; box.scrollTop = 0; list(); redraw(); tell();
      }
    };
  };
})(window);
