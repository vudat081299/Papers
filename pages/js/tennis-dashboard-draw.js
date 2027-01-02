/* pages/js/tennis-dashboard-draw.js — phần chung của mọi hình: nhãn, màu, dấu của cú, thẻ hình, canvas bấm được, thẻ số đi theo chuột.
   TD.ui.init(Kit, texts) chạy một lần; sau đó U.h, U.V, U.T dùng được. Màu: mỗi loại cú một màu (vô lê là bản nhạt của cú cùng phía); san hô c2 chỉ dành cho cú hỏng; kết quả nói bằng dấu; cú đang chọn luôn là màu chữ (--ink) có vòng. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui = {};
  U.KIND = {
    forehand: { label: 'Forehand', color: 'c5' }, backhand: { label: 'Backhand', color: 'c4' }, forehand_volley: { label: 'Forehand volley', color: 'kind-fv' },
    backhand_volley: { label: 'Backhand volley', color: 'kind-bv' }, overhead: { label: 'Serve, smash', many: 'serves, smashes', color: 'c3' }, unknown: { label: 'Unknown', color: 'ink-3' }
  };
  U.OUT = { in: 'In', net: 'Net', out: 'Out', unsure: 'Unsure', missing: 'Not recorded' };
  U.ZONE = { inside: 'Inside the court', near: '0–1 m behind the baseline', mid: '1–2 m behind the baseline', far: 'Over 2 m behind the baseline' };
  U.MOVE = { standing: 'standing', between: 'moving', running: 'running' };

  U.init = function (Kit, T) { U.Kit = Kit; U.h = Kit.h; U.V = Kit.viz; U.T = T; };
  /** Các hình cổ tay cạnh nhau chung một thước để so được cỡ. figs: [{box, tall: cao mấy điểm ảnh, fig: U.paths, scene}]. */
  U.oneScale = function (figs) {
    var k = Infinity;
    figs.forEach(function (f) {
      if (f.box.clientWidth) k = Math.min(k, (f.box.clientWidth - 14) / (f.scene.bounds.w + .12), (f.tall - 14) / (f.scene.bounds.h + .12));
    });
    if (k < Infinity) figs.forEach(function (f) { f.fig.update(Object.assign({ scale: k }, f.scene)); });
  };
  U.say = function (s, o) {
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o[k] == null ? '' : typeof o[k] === 'number' ? U.int(o[k]) : o[k]; }).trim();
  };
  U.int = function (n) { return Math.round(n).toLocaleString('en-US'); };
  U.pct = function (p) { return Math.round(p * 100) + '%'; };
  /** Tỉ lệ vào sân đã đưa về cùng sức vung có thể ra ngoài 0–100%: phép so dùng số gốc, còn vẽ và ghi thì kẹp lại. */
  U.within = function (p) { return p == null ? null : Math.min(1, Math.max(0, p)); };
  U.count = function (n, one, many) { return U.int(n) + ' ' + (n === 1 ? one : many || one + 's'); };
  U.clock = function (s) {
    s = Math.max(0, Math.round(s)); var m = Math.floor(s / 60), r = ('0' + s % 60).slice(-2);
    return m >= 60 ? Math.floor(m / 60) + ':' + ('0' + m % 60).slice(-2) + ':' + r : m + ':' + r;
  };
  function when(o) { var f = new Intl.DateTimeFormat('en-GB', o); return function (ms) { return f.format(ms); }; }
  /** Cuộn tới phần vừa đổi vì một cú bấm. at: 'start' | 'nearest'. */
  U.reveal = function (el, at, now) { el.scrollIntoView({ block: at, behavior: now || U.V.reduced ? 'auto' : 'smooth' }); };
  U.day = when({ day: 'numeric', month: 'short' });
  U.date = when({ day: 'numeric', month: 'short', year: 'numeric' });
  U.full = when({ weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  U.vnDate = function (ms) { var d = new Date(ms); return ms ? d.getDate() + '/' + (d.getMonth() + 1) + '/' + d.getFullYear() : '?'; };
  U.hours = function (s) { var m = Math.round(s / 60); return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + ('0' + m % 60).slice(-2); };
  U.vnTime = function (s) { var m = Math.round(s / 60); return m < 1 ? Math.round(s) + ' giây' : m < 60 ? m + ' phút' : Math.floor(m / 60) + ' giờ ' + m % 60 + ' phút'; };
  U.lower = function (kind) { return U.KIND[kind].label.toLowerCase(); };
  U.lowers = function (kind) { return U.KIND[kind].many || U.lower(kind) + 's'; };
  U.depth = function (d) { return d <= 0 ? Math.abs(d).toFixed(1) + ' m inside the baseline' : d.toFixed(1) + ' m behind the baseline'; };

  /** Mọi chữ của một cú, cho thẻ số và trình đọc màn hình. */
  U.pull = function (s) { var g = TD.wrist.pull(s); return g == null ? null : Math.round(g) + ' g'; };
  U.stroke = function (s) {
    return [U.KIND[s.kind].label + ' · ' + U.OUT[s.outcome], [
      U.clock(s.t), s.swing == null ? null : U.int(s.swing) + ' °/s', U.pull(s), s.run == null ? null : s.run.toFixed(1) + ' m/s', s.depth == null ? null : U.depth(s.depth),
      s.bpm == null ? null : s.bpm + ' bpm'
    ].filter(Boolean).join(' · ')].join('\n');
  };

  U.btn = function (label, fn, o) {
    o = o || {}; return U.h('button', Object.assign({ class: 'k-btn k-btn--sm' + (o.cls ? ' ' + o.cls : ''), type: 'button', onclick: fn }, o.attrs), label);
  };
  /** Nút ‹ › để đi tới buổi hay cú bên cạnh. */
  U.hop = function (label, dir, fn) {
    return U.h('button', {
      class: 'k-icbtn k-icbtn--sm td-hop' + (dir > 0 ? ' is-next' : ''), type: 'button', 'aria-label': label, title: label, html: U.Kit.icon('chev'), onclick: fn
    });
  };
  /** Nhóm chọn một. items: [[giá trị, chữ]] */
  U.seg = function (label, items, value, fn) {
    var el = U.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': label }, items.map(function (it) {
      return U.h(
        'button',
        { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': String(it[0] === value), 'data-v': it[0], onclick: function () { el.set(it[0]); fn(it[0]); } }, it[1]
      );
    }));
    el.set = function (v) { U.Kit.$$('button', el).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); }); };
    return el;
  };
  U.select = function (label, fn) {
    var el = U.h('select', { class: 'k-select', 'data-k-size': 'sm', 'aria-label': label, onchange: function () { fn(el.value); } });
    // [[giá trị, chữ, dòng phụ]]; giống lần trước thì để yên cho danh sách đang mở
    el.fill = function (items, value) {
      var key = JSON.stringify(items);
      if (el.__key !== key) {
        el.__key = key; el.replaceChildren.apply(el, items.map(function (i) { return U.h('option', { value: i[0], 'data-hint': i[2] || null }, i[1]); }));
      }
      if (el.value !== String(value)) el.value = String(value);
    };
    return el;
  };

  /** Thẻ hình: đầu (tên, nút), sân khấu, chú giải, một câu. */
  U.card = function (title, o) {
    o = o || {};
    var h = U.h, stage = h('div', { class: 'k-viz__stage' }), note = h('p', { class: 'k-viz__caption' }), foot = h('div', { class: 'td-legend' }),
      tools = h('div', { class: 'k-btns' }, o.tools || []);
    var el = h('figure', { class: 'k-viz td-card' + (o.cls ? ' ' + o.cls : '') }, [
      h('header', { class: 'k-viz__head' }, [h('h3', { class: 'k-viz__title', lang: 'en' }, title), tools]), stage, foot, h('figcaption', null, note)]);
    return { el: el, stage: stage, foot: foot, tools: tools, title: U.Kit.$('h3', el), note: function (s) { note.textContent = s || ''; },
      /** Không có gì để vẽ: nói lý do ngay trong khung. */
      empty: function (s) { stage.replaceChildren(h('p', { class: 'td-none' }, s)); foot.replaceChildren(); } };
  };

  /* ---------- dấu kết quả: chấm đặc là vào, × là lưới, vòng rỗng là ngoài, gạch là không rõ, chấm nhỏ là chưa ghi ---------- */
  U.mark = function (c, out, x, y, r, color, bg) {
    c.beginPath(); c.lineWidth = 1.8;
    if (out === 'in') { c.fillStyle = color; c.arc(x, y, r, 0, 7); c.fill(); return; }
    if (out === 'missing') { c.fillStyle = color; c.arc(x, y, r * .5, 0, 7); c.fill(); return; }
    c.strokeStyle = color;
    if (out === 'net') { var d = r * .85; c.moveTo(x - d, y - d); c.lineTo(x + d, y + d); c.moveTo(x + d, y - d); c.lineTo(x - d, y + d); c.stroke(); return; }
    if (out === 'unsure') { c.moveTo(x - r, y); c.lineTo(x + r, y); c.stroke(); return; }
    c.arc(x, y, r * .92, 0, 7); c.fillStyle = bg; c.fill(); c.stroke();
  };
  U.ring = function (c, s, x, y, r, col) {                                                    // cú đang chọn
    c.beginPath(); c.arc(x, y, r + 6, 0, 7); c.fillStyle = col.bg; c.fill(); c.strokeStyle = col.ink; c.lineWidth = 2; c.stroke();
    U.mark(c, s.outcome, x, y, r, col.ink, col.bg);
  };
  U.colors = function (el) {
    var V = U.V, c = V.colors(el), k = {}; Object.keys(U.KIND).forEach(function (n) { var m = U.KIND[n].color; k[n] = V.resolve(m, el); });
    return {
      bg: c.bg, ink: c.ink, ink3: c.ink3, axis: c.axis, grid: c.grid, mute: c.mute, kind: k, c1: c.c1, miss: c.c2, v: c,
      mono: '500 11px ' + getComputedStyle(document.documentElement).getPropertyValue('--mono')
    };
  };
  U.dot = function (color) { var d = U.h('i', { class: 'k-swatch k-swatch--dot', 'aria-hidden': 'true' }); d.style.setProperty('--c', U.V.css(color)); return d; };
  U.legendMarks = function (outs) {
    var V = U.V, h = U.h,
      icon = {
        in: ['circle', { cx: 7, cy: 7, r: 4.5, fill: 'currentColor' }],
        net: ['path', { d: 'M3 3 11 11M11 3 3 11', stroke: 'currentColor', 'stroke-width': 1.8, fill: 'none' }],
        out: ['circle', { cx: 7, cy: 7, r: 4.3, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8 }],
        unsure: ['path', { d: 'M2.5 7h9', stroke: 'currentColor', 'stroke-width': 1.8 }], missing: ['circle', { cx: 7, cy: 7, r: 2.3, fill: 'currentColor' }]
      };
    return h('ul', { class: 'k-legend', lang: 'en' }, outs.map(function (o) {
      var s = V.el('svg', { width: 14, height: 14, viewBox: '0 0 14 14', 'aria-hidden': 'true' }); V.el(icon[o][0], icon[o][1], s); return h('li', null, [s, U.OUT[o]]);
    }));
  };
  U.legendKinds = function (kinds) {
    var box = U.h('div', { lang: 'en' }); U.V.legend(box, kinds.map(function (k) { return { label: U.KIND[k].label, kind: 'dot', color: U.KIND[k].color }; }));
    return box;
  };
  U.outsIn = function (strokes) { return TD.OUTCOMES.filter(function (o) { return strokes.some(function (s) { return s.outcome === o; }); }); };
  U.kindsIn = function (strokes) { var n = TD.stats.countBy(strokes, 'kind'); return TD.KINDS.filter(function (k) { return n[k]; }); };

  /** Thẻ số nhiều dòng, luôn nằm trong khung. */
  U.tip = function (host) {
    var t = U.h('div', { class: 'td-tip', 'aria-hidden': 'true', hidden: true });
    host.appendChild(t);
    return {
      show: function (x, y, text) {
        t.textContent = text; t.hidden = false;
        var w = t.offsetWidth, hh = t.offsetHeight, up = y - hh - 12;
        t.style.left = U.Kit.clamp(x - w / 2, 2, Math.max(2, host.clientWidth - w - 2)) + 'px'; t.style.top = (up < -6 ? y + 14 : up) + 'px';
      },
      hide: function () { t.hidden = true; }
    };
  };

  /** Canvas có thẻ số, bấm và phím mũi tên. o: {label, h (px hoặc fn(w)), draw(ctx, w, h, col), near(x, y) → cú, at(cú) → [x, y], keys: bool, drag(x0, x1, xong?)}.
      Phím ← → do trang xử lý qua TD.app.step. */
  U.canvas = function (stage, o) {
    var h = U.h, V = U.V, host = h('div', { class: 'td-plot', tabindex: '0', role: 'group', 'aria-label': o.label }), tip = null, last = null, down = null;
    stage.replaceChildren(host);
    var cv = V.canvas(host, { h: 10, label: o.label }), c = cv.canvas;
    c.setAttribute('aria-hidden', 'true');
    tip = U.tip(host);
    function draw() { if (cv.w < 2) return; var x = cv.ctx; x.save(); x.clearRect(0, 0, cv.w, cv.h); o.draw(x, cv.w, cv.h, U.colors(c)); x.restore(); }
    function size() { var w = host.clientWidth, want = typeof o.h === 'function' ? o.h(w) : o.h; if (w && c.style.height !== want + 'px') c.style.height = want + 'px'; }
    cv.onResize = draw;
    new ResizeObserver(function () { size(); }).observe(host);
    function point(e) { var r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function hover(e) {
      if (!U.Kit.follow(e, c)) return;
      var p = point(e), s = o.near(p[0], p[1]);
      if (down && o.drag && Math.abs(p[0] - down[0]) > 6) { down.moved = true; tip.hide(); o.drag(down[0], p[0], false); return; }
      if (s) { var a = o.at(s); tip.show(a[0], a[1] - 6, U.stroke(s)); } else tip.hide();
      c.style.cursor = s ? 'pointer' : o.drag ? 'crosshair' : '';
      last = s;
    }
    c.addEventListener('pointermove', hover);
    c.addEventListener('pointerleave', function () { if (!down) tip.hide(); });
    c.addEventListener('pointerdown', function (e) {
      if (e.button) return; down = point(e); if (o.drag && e.pointerType === 'mouse') c.setPointerCapture(e.pointerId); hover(e);
    });
    c.addEventListener('pointercancel', function () { if (down && down.moved) o.drag(0, 0, null); down = null; });
    c.addEventListener('pointerup', function (e) {
      var p = point(e), d = down; down = null;
      if (!d) return;
      if (d.moved) { o.drag(d[0], p[0], true); return; }
      if (Math.hypot(p[0] - d[0], p[1] - d[1]) > 12) return;
      var s = o.near(p[0], p[1]);
      TD.app.pick(s || null);
      if (e.pointerType !== 'mouse') setTimeout(function () { tip.hide(); }, 1600);
    });
    host.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); TD.app.step(e.key === 'ArrowRight' ? 1 : -1);
      } else if (e.key === 'Escape') { TD.app.pick(null); tip.hide(); }
    });
    size();
    return { draw: function () { size(); draw(); }, host: host, tip: tip, canvas: c, get last() { return last; } };
  };
  U.spot = function (pts, s) { for (var i = 0; i < pts.length; i++) if (pts[i].s === s) return [pts[i].x, pts[i].y]; return [0, 0]; };
  /** Cú gần con trỏ nhất trong bán kính reach. pts: [{s, x, y}] */
  U.nearest = function (pts, x, y, reach) {
    var best = null, d = reach * reach;
    pts.forEach(function (p) { var q = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y); if (q < d) { d = q; best = p.s; } });
    return best;
  };
})();
