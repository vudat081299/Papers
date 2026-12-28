/* viz/theme-colors.js — mở namespace Kit.viz, đọc và pha màu từ token CSS (nên dark mode, bảng màu data-k-palette tự đúng).
   V.colors(el?) → {c1…c6, v1…v5 (thang ngọc), hot, hotSoft, alt, altSoft, bg, card, edge, mute, grid, axis, ink, ink2, ink3, ink4, surface, surface2, line, accent, accentStrong,
     note, warn, danger, tip}: màu đã tính ra rgb. el: đọc ở phạm vi phần tử ấy (hình có biến ghi đè hoặc data-k-palette); bỏ trống = cả trang.
   V.css(c) → chuỗi màu CSS: tên token không "--" ('c2', 'viz-3', 'danger'), 'var(--…)' hoặc màu bất kỳ. Mọi opts.color của helper đi qua hàm này.
   V.textColor(c) → màu chữ cùng tông với c, đủ đậm để đọc (≥ 4.5:1). V.resolve(c, el) → 'rgb(…)' của một chuỗi màu, kể cả var() và color-mix().
   V.series(i, el); V.rgb(css) → [r, g, b, a]; V.mix(a, b, t); V.ramp([màu…], t); V.seq(t, el) 0 → 1 trên thang ngọc (V.seq(t, màu): nền → màu ấy);
   V.div(t ∈ [−1, 1], el) san hô ← trung tính → ngọc; V.inkOn(nền) → chữ đen hay trắng.
   V.palette(el, tên | {main, hot, alt, c1, 'viz-3'…} | null) — đổi bảng màu của một phần tử lúc đang chạy rồi vẽ lại (null: về mặc định; bỏ trống p: chỉ vẽ lại); V.palettes: các tên có sẵn.
   V.onTheme(fn) — gọi lại khi đổi theme hoặc đổi bảng màu. File này phải nạp đầu tiên trong nhóm viz. */
Kit.define('viz', function (Kit) {
  'use strict';
  var V = {};
  var probe = null, cache = null, done = {};
  var MAP = { bg: '--viz-bg', surface: '--surface', surface2: '--surface-2', ink: '--ink', ink2: '--ink-2', ink3: '--ink-3', ink4: '--ink-4',
    line: '--line', accent: '--accent', accentStrong: '--accent-strong', c1: '--c1', c2: '--c2', c3: '--c3', c4: '--c4', c5: '--c5', c6: '--c6',
    v1: '--viz-1', v2: '--viz-2', v3: '--viz-3', v4: '--viz-4', v5: '--viz-5', hot: '--viz-hot', hotSoft: '--viz-hot-soft', alt: '--viz-alt', altSoft: '--viz-alt-soft',
    card: '--viz-card', edge: '--viz-edge', mute: '--viz-mute', grid: '--c-grid', axis: '--c-axis', note: '--note', warn: '--warn', danger: '--danger', tip: '--tip' };

  /** Chuỗi màu không còn var() → rgb; mỗi chuỗi chỉ đo một lần. */
  function flat(raw) {
    raw = String(raw).trim();
    if (!raw) return 'rgb(128, 128, 128)';
    if (done[raw]) return done[raw];
    if (!probe) { probe = document.createElement('span'); probe.style.cssText = 'display: none; forced-color-adjust: none'; document.body.appendChild(probe); }
    probe.style.color = ''; probe.style.color = raw;
    var v = V.rgb(getComputedStyle(probe).color);
    return (done[raw] = v[3] < 1 ? 'rgba(' + v.map(function (n, i) { return i < 3 ? Math.round(n) : +n.toFixed(3); }).join(', ') + ')' : 'rgb(' + v.slice(0, 3).map(Math.round).join(', ') + ')');
  }
  function scope(el) { return el && el.nodeType === 1 && el.isConnected ? el : document.body; }
  V.colors = function (el) {
    el = scope(el);
    if (!cache) { cache = new WeakMap(); Promise.resolve().then(function () { cache = null; }); }   // dùng chung trong một lượt vẽ
    var c = cache.get(el);
    if (c) return c;
    var cs = getComputedStyle(el);
    c = {};
    Object.keys(MAP).forEach(function (k) { c[k] = flat(cs.getPropertyValue(MAP[k])); });
    cache.set(el, c);
    return c;
  };
  V.css = function (c) { return c == null || c === '' ? null : /^(none|currentColor|inherit|transparent)$/i.test(c) ? c : /^[a-z][\w-]*$/i.test(c) ? 'var(--' + c + ', ' + c + ')' : c; };
  V.textColor = function (c) { return 'color-mix(in oklab, ' + V.css(c) + ' 66%, var(--ink))'; };
  V.resolve = function (c, el) {
    var cs = getComputedStyle(scope(el)), s = V.css(c), n = 0;
    while (/var\(/.test(s) && n++ < 8) s = s.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*))?\)/g, function (_, k, d) { return cs.getPropertyValue(k).trim() || d || 'gray'; });
    return flat(s);
  };
  V.series = function (i, el) { var c = V.colors(el); return [c.c1, c.c2, c.c3, c.c4, c.c5, c.c6][((i % 6) + 6) % 6]; };
  function oklab(L, a, b) {
    var l = Math.pow(L + .3963377774 * a + .2158037573 * b, 3), m = Math.pow(L - .1055613458 * a - .0638541728 * b, 3), s = Math.pow(L - .0894841775 * a - 1.291485548 * b, 3);
    return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s]
      .map(function (v) { v = Kit.clamp(v, 0, 1); return 255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055); });
  }
  /** '#abc', 'rgb(1, 2, 3)', 'rgba(…)', 'color(srgb .1 .2 .3 / .5)', 'oklab(.6 -.1 .03)', 'oklch(.6 .1 160)' → [r, g, b, a] (0–255, a 0–1). */
  V.rgb = function (s) {
    s = String(s).trim();
    var m;
    if ((m = s.match(/^#([0-9a-f]{3,8})$/i))) {
      var h = m[1]; if (h.length < 6) h = h.split('').map(function (c) { return c + c; }).join('');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length > 6 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
    }
    if ((m = s.match(/^(color\(srgb|oklab\(|oklch\(|rgba?\()([^)]+)\)/))) {
      var p = m[2].split(/[\s,/]+/).filter(Boolean).map(function (n) { return n === 'none' ? 0 : parseFloat(n); }), a = p[3] == null || isNaN(p[3]) ? 1 : p[3];
      return (m[1][0] === 'c' ? p.slice(0, 3).map(function (v) { return v * 255; }) : m[1] === 'oklch(' ? oklab(p[0], p[1] * Math.cos((p[2] || 0) * Math.PI / 180), p[1] * Math.sin((p[2] || 0) * Math.PI / 180)) : m[1][0] === 'o' ? oklab(p[0], p[1], p[2]) : p.slice(0, 3)).concat(a);
    }
    return [128, 128, 128, 1];
  };
  V.mix = function (a, b, t) {
    var x = V.rgb(a), y = V.rgb(b), k = Kit.clamp(t, 0, 1);
    var c = [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * k); });
    var al = x[3] + (y[3] - x[3]) * k;
    return al < 1 ? 'rgba(' + c.join(',') + ',' + al.toFixed(3) + ')' : 'rgb(' + c.join(',') + ')';
  };
  V.ramp = function (stops, t) {
    var n = stops.length - 1, x = Kit.clamp(+t || 0, 0, 1) * n, i = Math.min(n - 1, Math.floor(x));
    return V.mix(stops[i], stops[i + 1], x - i);
  };
  V.seq = function (t, to, el) {
    if (to && to.nodeType) { el = to; to = null; }
    var c = V.colors(el);
    return to ? V.mix(c.card, V.resolve(to, el), t) : V.ramp([c.v1, c.v2, c.v3, c.v4, c.v5], t);
  };
  V.div = function (t, el) {
    var c = V.colors(el), z = V.mix(c.card, c.grid, .7);
    return t >= 0 ? V.ramp([z, c.v2, c.v3, c.v4, c.v5], t) : V.ramp([z, V.mix(z, c.hot, .5), c.hot, c.c2, V.mix(c.c2, c.ink, .34)], -t);
  };
  /** Chữ đen hay trắng trên nền này: bên nào tương phản hơn (luôn ≥ 4.5:1). */
  V.inkOn = function (bg) {
    var x = V.rgb(bg).slice(0, 3).map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
    return .2126 * x[0] + .7152 * x[1] + .0722 * x[2] > .179 ? '#000000' : '#ffffff';
  };
  V.palettes = ['jade', 'iris', 'ocean', 'ember', 'slate'];
  var KEYS = { main: '--pal', hot: '--pal-hot', alt: '--pal-alt' };
  V.setPalette = function (el, p) {
    if (el.__kPal) el.__kPal.forEach(function (k) { el.style.removeProperty(k); });
    el.__kPal = [];
    if (p == null) el.removeAttribute('data-k-palette');
    else if (typeof p === 'string') el.setAttribute('data-k-palette', p);
    else Object.keys(p).forEach(function (k) {
      var name = KEYS[k] || '--' + k;
      if (KEYS[k]) el.setAttribute('data-k-palette', '');
      el.style.setProperty(name, V.css(p[k])); el.__kPal.push(name);
    });
    cache = null;
    return el;
  };
  V.palette = function (el, p) { if (p !== undefined) V.setPalette(el, p); Kit.emit('palette', { el: el }); return el; };
  V.onTheme = function (fn) {
    function run() { cache = null; fn(V.colors()); }
    var a = Kit.on('theme', run), b = Kit.on('palette', run);
    return function () { if (a) a(); if (b) b(); };
  };
  Kit.on('theme', function () { cache = null; });
  return V;
});
