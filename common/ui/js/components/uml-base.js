/* components/uml-base.js — phần dùng chung của bộ sơ đồ phân tích thiết kế: uml-key, uml-map, uml-usecase, uml-sequence, uml-activity, uml-decision, uml-state, uml-class, uml-layers.
   Vẽ ở bề rộng thật, chữ tự xuống dòng, hàng cao theo chữ; khung hẹp hơn NARROW thì mỗi sơ đồ đổi sang bố cục dọc.
   Máy: icon = person, watch, phone, camera, server, web; chart là một việc không thuộc riêng máy nào. Mỗi máy một màu nhạt (--uml-… trong css/components/uml.css), giống nhau ở mọi sơ đồ.
   Quy ước: nét liền là đang có; nét đứt (todo: true) là chưa có. Nét đứt không dùng cho việc khác.
   Xuất (Kit.umlBase):
   scene(f, draw, o)  khung svg và ô đọc dưới hình. draw(s) vẽ lại khi bề rộng đổi, trả về chiều cao; s = {W, slim, svg, back, front, spot}
                      o: {items: [{id, title, tag, text}], hint, keys: [{id, n, text, todo}], begin: id chọn sẵn lúc mở trang, onPick(id)}
   s.spot             làm nổi: add(g, [id…]) ghi phần tử sáng lên cùng các id ấy; hot(g, id, {label, x, y, w, h}) biến thành nút; pick(id), light(id)
   text, width, wrap, lh, line, head, arrow, box, icon, tile, badge, soon, travel, facts
   Có thứ đang chọn và hình cao hơn màn hình: ô đọc dính đáy màn hình, có nút đóng (cũng đóng bằng Esc), trang tự cuộn để nó không che thứ vừa bấm. */
Kit.define('uml-base', function (Kit) {
  'use strict';
  var V = Kit.viz, NARROW = 600, ctx = document.createElement('canvas').getContext('2d'), family = {};

  /* ---------- chữ ---------- */
  function face(o) {
    var k = o.mono ? '--mono' : '--sans';
    if (!family[k]) family[k] = getComputedStyle(document.documentElement).getPropertyValue(k);
    return (o.bold ? 650 : 400) + ' ' + (o.size || 14) + 'px ' + family[k];
  }
  function width(s, o) { ctx.font = face(o || {}); return ctx.measureText(s).width; }
  function wrap(s, w, o) {
    var out = [];
    String(s).split('\n').forEach(function (part) {
      var line = '';
      part.split(' ').forEach(function (word) {
        var next = line ? line + ' ' + word : word;
        if (line && width(next, o) > w) { out.push(line); line = word; } else line = next;
      });
      out.push(line);
    });
    return out;
  }
  function lh(o) { return Math.round((o.size || 14) * 1.32); }
  /** Chữ nhiều dòng; y là mép trên. o: {w, size, bold, mono, anchor, cls, halo: viền nền quanh chữ khi chữ nằm trên đường} → {w, h}. */
  function text(g, x, y, s, o) {
    o = o || {};
    var lines = Array.isArray(s) ? s : wrap(s, o.w || 9999, o), h = lh(o);
    lines.forEach(function (l, i) {
      V.text(g, x, y + h * (i + .76), l, { class: 'k-uml__t' + (o.bold ? ' is-bold' : '') + (o.mono ? ' is-mono' : '') + (o.halo ? ' is-halo' : '') + (o.cls ? ' ' + o.cls : ''), 'text-anchor': o.anchor || 'start', style: 'font-size:' + (o.size || 14) + 'px' });
    });
    return { w: Math.max.apply(null, lines.map(function (l) { return width(l, o); })), h: h * lines.length };
  }

  /* ---------- nét ---------- */
  function toward(p, q, a) { var L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) / L * a, p[1] + (q[1] - p[1]) / L * a]; }
  /** Đường gấp khúc bo góc qua các điểm. o: {r, todo, cls}. */
  function line(g, pts, o) {
    o = o || {};
    pts = pts.filter(function (p, i) { return !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > .5; });
    var r = o.r == null ? 9 : o.r, d = 'M' + pts[0];
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i], q = pts[i - 1], n = pts[i + 1];
      if (!n) { d += 'L' + p; break; }
      var a = Math.min(r, Math.hypot(p[0] - q[0], p[1] - q[1]) / 2), b = Math.min(r, Math.hypot(n[0] - p[0], n[1] - p[1]) / 2);
      d += 'L' + toward(p, q, a) + 'Q' + p + ' ' + toward(p, n, b);
    }
    return V.el('path', { d: d, class: 'k-uml__line' + (o.cls ? ' ' + o.cls : ''), 'stroke-dasharray': o.todo ? '5 4' : null }, g);
  }
  /** Đầu mũi tên tại (x, y), hướng (dx, dy). kind: bỏ trống là tam giác đặc; 'open' hai nét; 'own' hình thoi đặc, đuôi ở (x, y). */
  function head(g, x, y, dx, dy, kind) {
    if (kind === 'own') return V.el('path', { d: 'M' + [x, y] + 'L' + [x + dx * 8 - dy * 5, y + dy * 8 + dx * 5] + 'L' + [x + dx * 16, y + dy * 16] + 'L' + [x + dx * 8 + dy * 5, y + dy * 8 - dx * 5] + 'Z', class: 'k-uml__head' }, g);
    var s = 8, a = [x - dx * s - dy * s * .5, y - dy * s + dx * s * .5], b = [x - dx * s + dy * s * .5, y - dy * s - dx * s * .5];
    return V.el('path', { d: 'M' + a + 'L' + [x, y] + 'L' + b + (kind === 'open' ? '' : 'Z'), class: kind === 'open' ? 'k-uml__line' : 'k-uml__head' }, g);
  }
  /** Mũi tên: đường và đầu, hướng lấy từ đoạn cuối. o: như line, thêm head: kind. */
  function arrow(g, pts, o) {
    o = o || {};
    var n = pts.length, p = pts[n - 1], q = pts[n - 2], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, dx = (p[0] - q[0]) / L, dy = (p[1] - q[1]) / L;
    var e = line(g, pts.slice(0, -1).concat([[p[0] - dx * 2, p[1] - dy * 2]]), o);
    head(g, p[0], p[1], dx, dy, o.head);
    return e;
  }
  function box(g, x, y, w, h, o) { o = o || {}; return V.el('rect', { x: x, y: y, width: w, height: h, rx: o.r == null ? 9 : o.r, class: 'k-uml__box' + (o.cls ? ' ' + o.cls : ''), 'stroke-dasharray': o.todo ? '5 4' : null }, g); }

  /* ---------- máy ---------- */
  var TONES = { person: 'person', watch: 'watch', phone: 'phone', camera: 'phone', server: 'server', web: 'web', chart: 'person' };
  /** Hình vẽ nét của một máy, tâm (x, y), cỡ gốc khoảng 24px. */
  function icon(g, kind, x, y, scale) {
    var k = V.el('g', { class: 'k-uml__icon', transform: 'translate(' + x + ',' + y + ') scale(' + (scale || 1) + ')' }, g);
    function p(d, c) { V.el('path', { d: d, class: c }, k); }
    function r(a, b, w, h, rx) { V.el('rect', { x: a, y: b, width: w, height: h, rx: rx }, k); }
    if (kind === 'person') { V.el('circle', { cx: 0, cy: -4.500, r: 4.500 }, k); p('M-8.500,10C-8.500,1.500 8.500,1.500 8.500,10'); }
    else if (kind === 'watch') { p('M-3.800,-7.500L-3,-12H3L3.800,-7.500M-3.800,7.500L-3,12H3L3.800,7.500'); r(-7, -7.500, 14, 15, 4.500); p('M0,-3V.5L2.500,2'); }
    else if (kind === 'phone') { r(-6.500, -11.500, 13, 23, 3.500); p('M-2,8.300H2'); }
    else if (kind === 'camera') { r(-11, -7, 15, 14, 3.500); p('M4,-1.500L10.500,-5.500V5.500L4,1.500'); }
    else if (kind === 'server') { V.el('ellipse', { cx: 0, cy: -7.500, rx: 9, ry: 3.500 }, k); p('M-9,-7.500V7.500C-9,12.200 9,12.200 9,7.500V-7.500M-9,0C-9,4.700 9,4.700 9,0'); }
    else if (kind === 'web') { r(-12, -9.500, 24, 19, 3.500); p('M-12,-4.500H12M-6.500,5.500V1M-1.500,5.500V-1M3.500,5.500V2.500'); }
    else if (kind === 'chart') p('M-10,-10V10H10M-5,5V0M1,5V-6M7,5V-2');
    return k;
  }
  /** Ô vuông bo góc mang hình của máy; r là nửa cạnh. */
  function tile(g, kind, x, y, r) {
    var k = V.el('g', { class: 'k-uml__tile', 'data-tone': TONES[kind] }, g);
    V.el('rect', { x: x - r, y: y - r, width: 2 * r, height: 2 * r, rx: kind === 'person' ? r : r * .6 }, k);
    icon(k, kind, x, y, r / 20);
    return k;
  }
  /** Số trong vòng tròn. */
  function badge(g, x, y, n, r) {
    var k = V.el('g', { class: 'k-uml__no' }, g);
    V.el('circle', { cx: x, cy: y, r: r || 10 }, k);
    text(k, x, y - 8, String(n), { size: 12, bold: true, anchor: 'middle' });
    return k;
  }
  /** Nhãn "Chưa có", giữa là x, mép trên y. */
  function soon(g, x, y) {
    var s = Kit.t('Not built'), w = width(s, { size: 12, bold: true }) + 14;
    V.el('rect', { x: x - w / 2, y: y, width: w, height: 18, rx: 9, class: 'k-uml__soon' }, g);
    text(g, x, y + 1.500, s, { size: 12, bold: true, anchor: 'middle', cls: 'is-hot' });
  }

  /* ---------- làm nổi phần tử liên quan ---------- */
  function spot(f, onPick) {
    var parts = [], hots = [], pinned = null, soft = false, svg = null, api;      // soft: chọn sẵn lúc mở trang, chưa làm mờ gì
    function light(id) {
      if (!svg) return;
      if (soft && id === pinned) id = null;
      svg.classList.toggle('is-lit', id != null);
      parts.forEach(function (p) { p[0].classList.toggle('is-on', id != null && p[1].indexOf(id) >= 0); });
    }
    function mark() {
      hots.forEach(function (h) { h[0].setAttribute('aria-pressed', String(h[1] === pinned)); });
      light(pinned);
    }
    function pick(id) {
      soft = false; pinned = id; mark();
      var hit = hots.filter(function (h) { return h[1] === id; })[0];
      onPick(id, hit && hit[0]);
    }
    return api = {
      reset: function (s) { svg = s; parts = []; hots = []; },
      restore: mark,
      add: function (g, ids) { g.classList.add('k-uml__part'); parts.push([g, ids]); return g; },
      hot: function (g, id, o) {
        f.hot(g, { label: o.label, pressed: false, x: o.x, y: o.y, w: o.w, h: o.h, on: function () { pick(pinned === id && !soft ? null : id); } });
        hots.push([g, id]);
        g.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') light(id); });
        g.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') light(pinned); });
        return g;
      },
      begin: function (id) { soft = true; pinned = id; mark(); },
      pick: pick, light: light
    };
  }

  /* ---------- ô đọc dưới hình ---------- */
  function reader(f, o, pick) {
    var info = f.info(o.items, o.hint), keys = o.keys && o.keys.length ? keyList(o.keys, pick) : null;
    var close = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-uml__close', type: 'button', 'aria-label': Kit.t('Close'), html: Kit.icon('close'), onclick: function () { pick(null); } });
    var box = Kit.h('div', { class: 'k-uml__read' }, [info, close]);
    V.ui(f.fig, { ui: keys ? [keys, box] : [box] });
    f.fig.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('is-open')) pick(null); });
    return {
      show: function (id, open) {
        var k = o.items.findIndex(function (x) { return x.id === id; });
        info.show(k < 0 ? null : k); info.scrollTop = 0;
        if (keys) keys.show(id);
        box.classList.toggle('is-open', !!open && k >= 0);
      },
      /** Cuộn trang vừa đủ để ô đọc không che thứ vừa bấm. */
      clear: function (g) {
        var top = box.getBoundingClientRect().top, all = g.getBoundingClientRect(), r = all.height < top - 100 ? all : (Kit.$('.k-uml__no', g) || g).getBoundingClientRect(), over = Math.min(r.bottom + 10 - top, r.top - 84);
        if (over > 0 && r.bottom > 0) window.scrollBy({ top: over, behavior: V.reduced ? 'auto' : 'smooth' });
      }
    };
  }
  /** Danh sách số và tên ngắn, mỗi mục một nút; chỉ hiện khi khung hẹp, lúc trên hình chỉ còn số. */
  function keyList(items, pick) {
    var btns = items.map(function (it) { return Kit.h('button', { class: 'k-uml__key', type: 'button', onclick: function () { pick(it.id); } }, [Kit.h('b', null, String(it.n)), Kit.h('span', null, it.text + (it.todo ? ' (' + Kit.t('Not built').toLowerCase() + ')' : ''))]); });
    var el = Kit.h('div', { class: 'k-uml__keys' }, btns);
    el.show = function (id) { btns.forEach(function (b, i) { b.setAttribute('aria-pressed', String(items[i].id === id)); }); };
    return el;
  }

  /* ---------- khung vẽ ---------- */
  function scene(f, draw, o) {
    var s = {}, read = o && o.items ? reader(f, o, function (id) { s.spot.pick(id); }) : null;
    f.fig.classList.add('k-uml');
    s.spot = spot(f, function (id, g) {
      if (read) { read.show(id, true); if (g) read.clear(g); }
      if (o && o.onPick) o.onPick(id);
    });
    f.draw(function (w) {
      if (s.svg) s.svg.remove();
      var svg = s.svg = V.svg(f.stage, { w: w, h: 10, label: f.data.label });
      svg.classList.add('k-uml__svg');
      s.W = w; s.slim = w < NARROW; s.back = V.el('g', null, svg); s.front = V.el('g', null, svg);
      s.spot.reset(svg);
      var h = Math.ceil(draw(s));
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('height', h);
      s.spot.restore();
    }, { min: 280, max: 940 });
    if (o && o.begin != null) { s.spot.begin(o.begin); read.show(o.begin); }
    return s;
  }
  /** Chấm chạy dọc một đường, cho thấy chiều. Trả về hàm dừng. */
  function travel(svg, path, ms) {
    if (V.reduced || !path) return function () {};
    var L = path.getTotalLength(), dot = V.el('circle', { r: 5, class: 'k-uml__dot' }, svg);
    var run = V.tween(0, L, ms || 700, function (v) { var p = path.getPointAtLength(v); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); });
    run.then(function () { dot.remove(); });
    return function () { run.cancel(); dot.remove(); };
  }

  /** [[nhãn, lời]…] thành hàng cột cho f.info. */
  function facts(list) { return Kit.h('span', { class: 'k-uml__facts' }, list.map(function (x) { return Kit.h('span', null, [Kit.h('b', null, x[0]), x[1]]); })); }

  return { NARROW: NARROW, TONES: TONES, width: width, wrap: wrap, lh: lh, text: text, line: line, head: head, arrow: arrow, box: box, icon: icon, tile: tile, badge: badge, soon: soon, scene: scene, travel: travel, facts: facts };
});
