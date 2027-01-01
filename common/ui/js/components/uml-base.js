/* components/uml-base.js — phần dùng chung của bộ sơ đồ phân tích thiết kế: uml-map, uml-usecase, uml-sequence, uml-activity, uml-decision, uml-state, uml-class, uml-layers.
   Một đơn vị trong hình là 1px, không phóng theo màn hình: rộng nhất MOST, đứng sát lề trái. Mọi chữ trong hình cùng một cỡ với chữ của bảng và lời dưới hình (--fs-sm); phân cấp bằng độ đậm và màu.
   Chữ tự xuống dòng, hàng cao theo chữ; khung hẹp hơn NARROW thì mỗi sơ đồ đổi sang bố cục dọc. Hình của máy: uml-devices.js.
   Quy ước chung:
   - Nét mảnh, không mảng màu. Mỗi máy một màu nhấn nhỏ. Mảng đặc màu chữ chỉ dành cho thứ đang chọn.
   - Nét màu chữ là đang có. Nét đứt màu cam, đứng yên, kèm chữ "Chưa có" (todo: true) là chưa có.
   - flow: true: đường có thứ đang đi trên đó. Đường đang nói tới thì nét đứt chảy theo chiều vẽ; giảm chuyển động hoặc in ra giấy thì là nét liền. Hình ra khỏi màn hình thì dừng (.is-away).
   Xuất (Kit.umlBase):
   scene(f, draw, o)  khung svg và ô đọc. draw(s) vẽ lại khi bề rộng đổi, trả về chiều cao; s = {W, slim, svg, back, front, spot}; đặt s.up (số âm) khi hình có phần nằm trên y = 0
                      o: {max: bề rộng lớn nhất thay cho MOST; panel: {el, show(id)} thay cho ô đọc; items: [{id, title, tag, text}], hint, side: ô đọc nằm cạnh hình khi khung rộng từ WIDE (không có thì nằm dưới), keys: [{id, n, text, todo}], begin: id chọn sẵn lúc mở trang, onPick(id)}
   s.spot             làm nổi: add(g, [id…]) ghi phần tử sáng lên cùng các id ấy; hot(g, id, {label, x, y, w, h}) biến thành nút; pick(id), light(id)
   text, width, wrap, even, lh, line, head, arrow, curve, pill, box, badge, soon
   Ô đọc nằm dưới hình mà hình cao hơn màn hình: có thứ đang chọn thì ô ấy dính đáy màn hình, có nút đóng (cũng đóng bằng Esc). */
Kit.define('uml-base', function (Kit) {
  'use strict';
  var V = Kit.viz, NARROW = 600, WIDE = 900, MOST = 880, FS = 0, ctx = document.createElement('canvas').getContext('2d'), family = '';
  var seen = 'IntersectionObserver' in window ? new IntersectionObserver(function (l) { l.forEach(function (e) { e.target.classList.toggle('is-away', !e.isIntersecting); }); }) : null;

  /* ---------- chữ ---------- */
  function fs() { return FS = FS || parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs-sm')) || 14; }
  function face(o) {
    family = family || getComputedStyle(document.documentElement).getPropertyValue('--sans');
    return (o.bold ? 650 : 400) + ' ' + fs() + 'px ' + family;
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
  /** Như wrap, các dòng dài gần bằng nhau: không để một chữ lẻ ở dòng cuối. */
  function even(s, w, o) {
    var out = wrap(s, w, o), n = out.length, next;
    for (var k = w - 8; n > 1 && k > w * .45; k -= 8) { next = wrap(s, k, o); if (next.length > n || next.some(function (l) { return width(l, o) > w; })) break; out = next; }
    return out;
  }
  function lh() { return Math.round(fs() * 1.3); }
  /** Chữ nhiều dòng; y là mép trên. o: {w, bold, anchor, cls, halo: viền nền quanh chữ khi chữ nằm trên đường} → {w, h}. */
  function text(g, x, y, s, o) {
    o = o || {};
    var lines = Array.isArray(s) ? s : wrap(s, o.w || 9999, o), h = lh();
    lines.forEach(function (l, i) {
      V.text(g, x, y + h * (i + .76), l, { class: 'k-uml__t' + (o.bold ? ' is-bold' : '') + (o.halo ? ' is-halo' : '') + (o.cls ? ' ' + o.cls : ''), 'text-anchor': o.anchor || 'start' });
    });
    return { w: Math.max.apply(null, lines.map(function (l) { return width(l, o); })), h: h * lines.length };
  }

  /* ---------- nét ---------- */
  function toward(p, q, a) { var L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) / L * a, p[1] + (q[1] - p[1]) / L * a]; }
  function stroke(g, d, o) { return V.el('path', { d: d, class: 'k-uml__line' + (o.todo ? ' is-todo' : o.flow ? ' k-uml__flow' : '') + (o.cls ? ' ' + o.cls : '') }, g); }
  /** Đường gấp khúc bo góc qua các điểm. o: {r, todo, flow, cls}. */
  function line(g, pts, o) {
    o = o || {};
    pts = pts.filter(function (p, i) { return !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > .5; });
    var r = o.r == null ? 12 : o.r, d = 'M' + pts[0];
    for (var i = 1; i < pts.length; i++) {
      var p = pts[i], q = pts[i - 1], n = pts[i + 1];
      if (!n) { d += 'L' + p; break; }
      var a = Math.min(r, Math.hypot(p[0] - q[0], p[1] - q[1]) / 2), b = Math.min(r, Math.hypot(n[0] - p[0], n[1] - p[1]) / 2);
      d += 'L' + toward(p, q, a) + 'Q' + p + ' ' + toward(p, n, b);
    }
    return stroke(g, d, o);
  }
  /** Đầu mũi tên tại (x, y), hướng (dx, dy). kind: bỏ trống là tam giác đặc; 'open' hai nét; 'own' hình thoi, đuôi ở (x, y). */
  function head(g, x, y, dx, dy, kind) {
    function at(a, b) { return [x + dx * a - dy * b, y + dy * a + dx * b]; }
    if (kind === 'own') return V.el('path', { d: 'M' + [x, y] + 'L' + at(7, 4.500) + 'L' + at(14, 0) + 'L' + at(7, -4.500) + 'Z', class: 'k-uml__head' }, g);
    return V.el('path', { d: 'M' + at(-7.500, 4) + 'L' + [x, y] + 'L' + at(-7.500, -4) + (kind === 'open' ? '' : 'Z'), class: kind === 'open' ? 'k-uml__line' : 'k-uml__head' }, g);
  }
  /** Mũi tên: đường và đầu, hướng lấy từ đoạn cuối. o: như line, thêm head: kind. */
  function arrow(g, pts, o) {
    o = o || {};
    var n = pts.length, p = pts[n - 1], q = pts[n - 2], L = Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, dx = (p[0] - q[0]) / L, dy = (p[1] - q[1]) / L;
    var e = line(g, pts.slice(0, -1).concat([[p[0] - dx * 3, p[1] - dy * 3]]), o);
    head(g, p[0], p[1], dx, dy, o.head);
    return e;
  }
  /** Mũi tên cong từ a tới b; p, q là hai điểm kéo. Trả về điểm giữa đường. */
  function curve(g, a, p, q, b, o) {
    var L = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1, dx = (b[0] - q[0]) / L, dy = (b[1] - q[1]) / L;
    stroke(g, 'M' + a + 'C' + p + ' ' + q + ' ' + [b[0] - dx * 3, b[1] - dy * 3], o || {});
    head(g, b[0], b[1], dx, dy);
    return [(a[0] + 3 * p[0] + 3 * q[0] + b[0]) / 8, (a[1] + 3 * p[1] + 3 * q[1] + b[1]) / 8];
  }
  function box(g, x, y, w, h, o) { o = o || {}; return V.el('rect', { x: x, y: y, width: w, height: h, rx: o.r == null ? 10 : o.r, class: 'k-uml__box' + (o.todo ? ' is-todo' : '') + (o.cls ? ' ' + o.cls : '') }, g); }
  /** Chữ trên một viên cùng màu nền; khi nút chứa nó đang được chọn, viên tô đặc và chữ đảo màu. Như text, (x, y) là mép trên của chữ. → {x, y, w, h} của viên. */
  function pill(g, x, y, s, o) {
    var r = V.el('rect', { class: 'k-uml__pill' }, g), t = text(g, x, y, s, o), px = 9, py = 3, left = o.anchor === 'middle' ? x - t.w / 2 : o.anchor === 'end' ? x - t.w : x, b = { x: left - px, y: y - py, w: t.w + 2 * px, h: t.h + 2 * py };
    ['x', 'y'].forEach(function (k) { r.setAttribute(k, b[k]); }); r.setAttribute('width', b.w); r.setAttribute('height', b.h); r.setAttribute('rx', Math.min(12, b.h / 2));
    return b;
  }
  /** Số nhỏ của một mũi tên hay một bước. */
  function badge(g, x, y, n, r) {
    var k = V.el('g', { class: 'k-uml__no' }, g);
    V.el('circle', { cx: x, cy: y, r: r || 11 }, k);
    text(k, x, y - lh() / 2, String(n), { bold: true, anchor: 'middle' });
    return k;
  }
  /** Chữ "Chưa có", giữa là x, mép trên y. */
  function soon(g, x, y) { text(g, x, y, Kit.t('Not built'), { bold: true, anchor: 'middle', cls: 'is-hot' }); }

  /* ---------- làm nổi phần tử liên quan ---------- */
  function spot(f, onPick) {
    var parts = [], hots = [], pinned = null, soft = false, svg = null, api;      // soft: chọn sẵn lúc mở trang, chưa làm mờ gì
    function light(id) {
      if (!svg) return;
      svg.classList.toggle('is-lit', id != null && !(soft && id === pinned));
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
    if (o.panel) return panel(f, o.panel, pick);
    var info = f.info(o.items, o.hint), keys = o.keys && o.keys.length ? keyList(o.keys, pick) : null;
    var close = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-uml__close', type: 'button', 'aria-label': Kit.t('Close'), html: Kit.icon('close'), onclick: function () { pick(null); } });
    var box = Kit.h('div', { class: 'k-uml__read' }, [info, close]);
    V.ui(f.fig, { ui: keys ? [keys, box] : [box] });
    f.fig.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box.classList.contains('is-open')) pick(null); });
    /* Lời đang hiện dài hơn ô thì báo còn chữ ở dưới. */
    function more() { var on = Kit.$('.is-on', info); info.classList.toggle('is-more', !!on && on.offsetHeight > info.clientHeight + 4); }
    new ResizeObserver(more).observe(info);
    return {
      show: function (id, open) {
        var k = o.items.findIndex(function (x) { return x.id === id; });
        info.show(k < 0 ? null : k); info.scrollTop = 0; more();
        if (keys) keys.show(id);
        box.classList.toggle('is-open', !!open && k >= 0);
      },
      /** Cuộn trang vừa đủ để ô đọc không che thứ vừa bấm; ô đọc đứng cạnh hình thì không phải cuộn. */
      clear: function (g) {
        var top = box.getBoundingClientRect().top, all = g.getBoundingClientRect(), r = all.height < top - 100 ? all : (Kit.$('.k-uml__no', g) || g).getBoundingClientRect(), over = Math.min(r.bottom + 10 - top, r.top - 84);
        if (over > 0 && r.bottom > 0 && box.getBoundingClientRect().left < f.stage.getBoundingClientRect().right - 10) window.scrollBy({ top: over, behavior: V.reduced ? 'auto' : 'smooth' });
      }
    };
  }
  /** Ô đọc do hình tự dựng (bảng dữ liệu): dài ngắn tự do nên không dính đáy; chọn xong mà đầu ô còn ở cuối màn hình thì cuộn cho nó lên. */
  function panel(f, p, pick) {
    var box = Kit.h('div', { class: 'k-uml__read k-uml__panel' }, p.el);
    V.ui(f.fig, { ui: [box] });
    f.fig.addEventListener('keydown', function (e) { if (e.key === 'Escape' && f.stage.contains(e.target)) pick(null); });
    return {
      show: function (id) { p.show(id); },
      clear: function () { var over = box.getBoundingClientRect().top - innerHeight * .55; if (over > 0) window.scrollBy({ top: over, behavior: V.reduced ? 'auto' : 'smooth' }); }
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
    var s = {}, read = o && (o.items || o.panel) ? reader(f, o, function (id) { s.spot.pick(id); }) : null;
    f.fig.classList.add('k-uml');
    /* Khung đủ rộng (.is-wide): ô đọc hoặc lời của bước đứng cạnh hình. Đang ẩn trong tab thì tạm đoán theo màn hình. */
    function breadth() { var w = f.fig.clientWidth || (s.svg ? 0 : innerWidth - 64); if (w) f.fig.classList.toggle('is-wide', w >= WIDE); }
    breadth(); new ResizeObserver(breadth).observe(f.fig);
    if (o && o.side) f.fig.classList.add('k-uml--side');
    if (seen) seen.observe(f.fig);
    s.spot = spot(f, function (id, g) {
      if (read) { read.show(id, true); if (g) read.clear(g); }
      if (o && o.onPick) o.onPick(id);
    });
    f.draw(function (w) {
      if (s.svg) s.svg.remove();
      var svg = s.svg = V.svg(f.stage, { w: w, h: 10, label: f.data.label });
      svg.classList.add('k-uml__svg');
      s.W = w; s.up = 0; s.slim = w < NARROW; s.back = V.el('g', null, svg); s.front = V.el('g', null, svg);
      s.spot.reset(svg);
      var h = Math.ceil(draw(s));
      svg.setAttribute('viewBox', '0 ' + s.up + ' ' + w + ' ' + (h - s.up)); svg.setAttribute('height', h - s.up); svg.style.width = w + 'px';
      s.spot.restore();
    }, { min: 280, max: o && o.max || MOST });
    if (o && o.begin != null) { s.spot.begin(o.begin); read.show(o.begin); }
    return s;
  }

  return { NARROW: NARROW, WIDE: WIDE, width: width, wrap: wrap, even: even, lh: lh, text: text, line: line, head: head, arrow: arrow, curve: curve, pill: pill, box: box, badge: badge, soon: soon, scene: scene };
});
