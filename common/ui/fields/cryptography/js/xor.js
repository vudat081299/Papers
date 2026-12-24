/* fields/cryptography/js/xor.js — XOR rows: các hàng byte xếp thẳng cột, hàng kết quả tính bằng XOR; chọn một byte để xem từng bit. figure.k-viz.k-crypto-xor.
   JSON: { "rows": [ { "id", "label", "text" | "hex" | "random": true, "editable"?, "repeat"? } | { "id", "label", "xor": ["id", "id"…], "overlap"? } ],
           "show"?: "hex" | "text", "at"?: 0, "hot"?: "id" }
   random: byte ngẫu nhiên của trình duyệt, tự dài theo hàng dài nhất, có nút New key. repeat: lặp lại cho đủ dài (khoá Vigenère).
   xor: các hàng phải dài bằng nhau; overlap: true thì chỉ tính phần chung. hot: hàng tô màu nhấn, mặc định hàng xor cuối. */
Kit.define('crypto-xor', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X, MAX = 48;

  return Kit.dataFigure.module('k-crypto-xor', function (f) {
    var d = f.data, rows = d.rows || [], by = {};
    f.need(Array.isArray(d.rows) && rows.length >= 2 && rows.length <= 8, '"rows" cần từ 2 tới 8 hàng.');
    rows = rows.map(function (r, i) {
      var id = String(r.id || r.label || i);
      f.need(!by[id], 'Hai hàng cùng id "' + id + '".');
      var o = by[id] = { id: id, label: r.label || id, xor: r.xor, random: !!r.random, repeat: !!r.repeat, edit: !!r.editable, overlap: !!r.overlap, src: r.hex == null && typeof r.text === 'string' ? r.text : null };
      if (r.xor) {
        f.need(Array.isArray(r.xor) && r.xor.length >= 2, '"' + id + '": "xor" cần ít nhất hai id.');
        r.xor.forEach(function (x) { f.need(by[x] && by[x] !== o, '"' + id + '": không thấy hàng "' + x + '" ở phía trên.'); });
      } else if (!r.random) { o.b = C.bytes(f, r.hex != null ? { hex: r.hex } : r.text, id); f.need(o.b.length <= MAX, '"' + id + '" dài ' + o.b.length + ' byte; tối đa ' + MAX + '.'); }
      else o.b = r.hex != null ? C.bytes(f, { hex: r.hex }, id) : [];
      return o;
    });
    var given = rows.filter(function (r) { return !r.xor && !r.random && !r.repeat; }), results = rows.filter(function (r) { return r.xor; });
    f.need(given.length, 'Cần ít nhất một hàng có "text" hoặc "hex".');
    var hot = d.hot != null ? by[d.hot] : results[results.length - 1];
    f.need(!d.hot || hot, '"hot": không có hàng "' + d.hot + '".');
    var show = d.show === 'text' ? 'text' : 'hex', at = 0, first = rows.map(function (r) { return r.b; });

    function roll(n) { return Array.from(crypto.getRandomValues(new Uint8Array(n))); }
    function compute() {
      var n = Math.max.apply(null, given.map(function (r) { return r.b.length; }));
      rows.forEach(function (r) {
        if (r.random && r.b.length < n) r.b = r.b.concat(roll(n - r.b.length));
        r.v = r.xor ? r.xor.map(function (x) { return by[x].v; }).reduce(X.xor) : r.repeat ? V.range(n).map(function (i) { return r.b[i % r.b.length]; }) : r.random ? r.b.slice(0, n) : r.b;
      });
      return n;
    }
    compute();
    results.forEach(function (r) {
      var len = r.xor.map(function (x) { return by[x].v.length; }), free = r.overlap || r.xor.some(function (x) { return by[x].edit; });
      f.need(free || len.every(function (l) { return l === len[0]; }), '"' + r.id + '": ' + r.xor.map(function (x, i) { return x + ' dài ' + len[i] + ' byte'; }).join(', ') + '. XOR cần dài bằng nhau; muốn lặp khoá thì thêm "repeat": true ở hàng khoá, chỉ lấy phần chung thì thêm "overlap": true.');
    });
    var size = Math.max.apply(null, rows.map(function (r) { return r.v.length; }));      // số cột đứng yên khi gõ
    at = Kit.clamp(Math.round(+d.at || 0), 0, size - 1);

    /* Điều khiển */
    var head = [f.choice({ label: 'Show bytes as', options: [['hex', 'Hex'], ['text', 'Text']], value: show, onChange: function (v) { show = v; paint(); } })];
    if (rows.some(function (r) { return r.random; })) head.unshift(h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { rows.forEach(function (r) { if (r.random) r.b = roll(size); }); compute(); paint(); } }, 'New key'));
    var fields = rows.filter(function (r) { return r.edit && !r.xor; }).map(function (r) {
      var hint = h('span', { class: 'k-control__hint' }), start = r.src != null ? r.src : X.text(r.b);
      var input = h('input', { class: 'k-input', type: 'text', value: start, spellcheck: 'false', autocomplete: 'off', oninput: function () {
        var b = X.utf8(input.value), over = b.length > size;
        input.setAttribute('aria-invalid', String(over));
        r.b = b.slice(0, size); say(b.length); compute(); paint();
      } });
      function say(n) { hint.textContent = n > size ? 'First ' + size + ' of ' + n + ' bytes' : n + ' of ' + size + ' bytes'; }
      say(r.b.length);
      return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, r.label), input, hint]);
    });
    V.ui(f.fig, { head: head, ui: fields.length ? [V.ui.controls(fields)] : [] });

    fields.forEach(function (l) { V.hold(l.lastChild, 'First 48 of 999 bytes'); });

    /* Khung: hàng số thứ tự (nút, đi bằng phím mũi tên), rồi từng hàng byte */
    var idx = V.range(size).map(function (i) {
      return h('button', { class: 'k-crypto-xor__i', type: 'button', 'aria-label': 'Byte ' + (i + 1), onclick: function () { pick(i); } }, String(i + 1));
    });
    var nav = h('div', { class: 'k-crypto-xor__cells', role: 'group', 'aria-label': 'Choose a byte' }, idx);
    nav.addEventListener('keydown', function (e) {
      var t = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: size - 1 }[e.key];
      if (t == null) return;
      e.preventDefault(); pick(Kit.clamp(t, 0, size - 1)); idx[at].focus();
    });
    rows.forEach(function (r) {
      r.cells = V.range(size).map(function (i) { return h('span', { class: 'k-crypto-xor__c', onclick: function () { pick(i); } }); });
      r.sr = h('span', { class: 'k-sr' });
      r.row = h('div', { class: 'k-crypto-xor__row' + (r.xor ? ' is-out' : '') + (r === hot ? ' is-hot' : '') }, [
        h('div', { class: 'k-crypto-xor__l' }, [h('b', null, r.label), r.xor ? h('small', null, [].concat.apply([], r.xor.map(function (x, i) { return [i ? h('span', { class: 'k-crypto-xor__op' }, ' ⊕ ') : null, by[x].label]; }))) : null, r.sr]),
        h('div', { class: 'k-crypto-xor__cells', 'aria-hidden': 'true' }, r.cells)]);
    });
    var grid = h('div', { class: 'k-crypto-xor__in' }, [h('div', { class: 'k-crypto-xor__row' }, [h('div', { class: 'k-crypto-xor__l' }, h('small', null, 'Byte')), nav])].concat(rows.map(function (r) { return r.row; })));
    var bitHead = h('p', { class: 'k-label' }), bits = h('div', { class: 'k-crypto-xor__bits', role: 'status' }, [bitHead, h('div', { class: 'k-crypto-xor__bt' }, rows.map(function (r) {
      r.bits = V.range(8).map(function () { return h('i'); }); r.hex = h('code'); r.ch = h('span', { class: 'k-crypto-xor__ch' });      // giữ nguyên phần tử: bit nào đổi thì màu bit ấy chuyển
      return h('div', { class: 'k-crypto-xor__br' + (r.xor ? ' is-out' : '') + (r === hot ? ' is-hot' : '') }, [h('span', { class: 'k-crypto-xor__bl' }, r.label), h('span', { class: 'k-crypto-xor__bs' }, r.bits), r.hex, r.ch]);
    }))]);
    f.stage.append(h('div', { class: 'k-crypto-xor__scroll', 'data-k-scroll-x': '' }, grid), bits);
    f.stage.style.setProperty('--n', size);

    function show1(v) { return v == null ? '' : show === 'hex' ? X.hex([v]) : v === 32 ? '␣' : X.text([v]); }
    function pick(i) {
      at = i; paint();
      var box = Kit.$('.k-crypto-xor__scroll', f.stage), b = idx[i];
      if (box.scrollWidth > box.clientWidth) { var l = b.offsetLeft - box.clientWidth / 2; box.scrollTo({ left: l, behavior: V.reduced ? 'auto' : 'smooth' }); }
    }
    function paint() {
      idx.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === at)); b.tabIndex = i === at ? 0 : -1; });
      rows.forEach(function (r) {
        r.cells.forEach(function (c, i) {
          var v = r.v[i];
          c.textContent = show1(v);
          c.classList.toggle('is-on', i === at); c.classList.toggle('is-none', v == null); c.classList.toggle('is-odd', show === 'text' && v != null && (v < 32 || v > 126));
        });
        r.sr.textContent = ': ' + (show === 'hex' ? X.hex(r.v, ' ') : X.text(r.v));
      });
      bitHead.textContent = 'Byte ' + (at + 1) + ', bit by bit';
      rows.forEach(function (r) {
        var v = r.v[at], b = v == null ? '—' : X.bits(v);
        r.bits.forEach(function (c, i) { c.textContent = b[i] || ''; c.className = v == null ? 'is-none' : b[i] === '1' ? 'is-1' : ''; });
        r.hex.textContent = v == null ? '' : X.hex([v]);
        r.ch.textContent = v == null ? '' : v === 32 ? 'space' : v > 32 && v < 127 ? '“' + String.fromCharCode(v) + '”' : 'not a letter';
      });
    }
    f.draw(function (w) {
      C.cells(grid, w - 4 - (w > 560 ? 164 : 0), size, 3, 27, 44);
      C.cells(bits, 999, 8, w > 560 ? 3 : 2, 20, w > 560 ? 22 : 20);
    });
    paint();
  });
});
