/* viz/theme-colors.js — mở namespace Kit.viz và đọc màu theme từ CSS (nên dark mode tự đúng).
   Xuất: V.colors() → {bg, surface, surface2, ink, ink2, ink3, ink4, line, accent, accentStrong, c1…c6, grid, axis};
   V.series(i) → màu chuỗi thứ i; V.rgb(css) → [r,g,b,a]; V.mix(a, b, t); V.seq(t) (nền → c1); V.div(t∈[−1,1]) (c2 ← nền → c1);
   V.onTheme(fn) — gọi lại khi đổi theme (vẽ lại biểu đồ). File này phải nạp đầu tiên trong nhóm viz. */
Kit.define('viz', function (Kit) {
  'use strict';
  var V = {};
  var probe = null, cache = null;
  function resolve(name) {
    if (!probe) { probe = document.createElement('span'); probe.style.display = 'none'; document.body.appendChild(probe); }
    probe.style.color = 'var(' + name + ')';
    return getComputedStyle(probe).color;
  }
  var MAP = { bg: '--bg', surface: '--surface', surface2: '--surface-2', ink: '--ink', ink2: '--ink-2', ink3: '--ink-3', ink4: '--ink-4',
    line: '--line', accent: '--accent', accentStrong: '--accent-strong', c1: '--c1', c2: '--c2', c3: '--c3', c4: '--c4', c5: '--c5', c6: '--c6',
    grid: '--c-grid', axis: '--c-axis', note: '--note', warn: '--warn', danger: '--danger', tip: '--tip' };
  V.colors = function () {
    if (cache) return cache;
    cache = {};
    Object.keys(MAP).forEach(function (k) { cache[k] = resolve(MAP[k]); });
    return cache;
  };
  V.series = function (i) { var c = V.colors(); return [c.c1, c.c2, c.c3, c.c4, c.c5, c.c6][((i % 6) + 6) % 6]; };
  /** 'rgb(1, 2, 3)', 'rgba(…)', 'color(srgb .1 .2 .3 / .5)', '#abc' → [r, g, b, a] (0–255, a 0–1). */
  V.rgb = function (s) {
    s = String(s).trim();
    var m;
    if ((m = s.match(/^#([0-9a-f]{3,8})$/i))) {
      var h = m[1]; if (h.length < 6) h = h.split('').map(function (c) { return c + c; }).join('');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length > 6 ? parseInt(h.slice(6, 8), 16) / 255 : 1];
    }
    if ((m = s.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?/))) return [m[1] * 255, m[2] * 255, m[3] * 255, m[4] == null ? 1 : +m[4]];
    if ((m = s.match(/rgba?\(([^)]+)\)/))) {
      var p = m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
      return [p[0], p[1], p[2], p[3] == null ? 1 : p[3]];
    }
    return [128, 128, 128, 1];
  };
  V.mix = function (a, b, t) {
    var x = V.rgb(a), y = V.rgb(b), k = Kit.clamp(t, 0, 1);
    var c = [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * k); });
    var al = x[3] + (y[3] - x[3]) * k;
    return al < 1 ? 'rgba(' + c.join(',') + ',' + al.toFixed(3) + ')' : 'rgb(' + c.join(',') + ')';
  };
  V.seq = function (t, to) { var c = V.colors(); return V.mix(c.surface, to || c.c1, t); };
  V.div = function (t) { var c = V.colors(); return t >= 0 ? V.mix(c.surface, c.c1, t) : V.mix(c.surface, c.c2, -t); };
  /** Chữ nên đen hay trắng trên nền màu này (độ sáng tương đối). */
  V.inkOn = function (bg) { var x = V.rgb(bg); var l = (0.2126 * x[0] + 0.7152 * x[1] + 0.0722 * x[2]) / 255; return l > 0.55 ? '#0b0f0c' : '#ffffff'; };
  V.onTheme = function (fn) { return Kit.on('theme', function () { cache = null; fn(V.colors()); }); };
  Kit.on('theme', function () { cache = null; });
  return V;
});
