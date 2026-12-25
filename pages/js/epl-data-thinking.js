/* pages/js/epl-data-thinking.js — hình tương tác của pages/epl-data-thinking.html.
   Số: pages/data/epl-data-thinking-figures.json. Lời: pages/data/epl-data-thinking.json (goal, caption, alt, texts của từng khối viz).
     xg[mùa] {r, n, p: [xG, bàn, số đội]} · crowd [ngày, khán giả, n | c | l] · ref.all / now {mean, p: [số trận, thẻ mỗi trận, biên dưới, biên trên, 1 nghiêm | −1 nhẹ | 0 | 9 ít trận]}
     lamps {t, s, score, z[5]} · cusum [ngày, đối thủ, sân nhà, hiệu số] · sprt[mùa] chuỗi H D A theo thứ tự trận · ideas [tên, rơi ở rây mấy, 0 = giữ].
   Mỗi hình: một hàm trong FIG, vẽ lại theo bề rộng thật (V.onResize).
   Nút Focus (thanh trên): ẩn phần đánh dấu attrs {"data-focus": …} trong JSON. out: ẩn; đặt ở h3, h4 thì ẩn tới tiêu đề cùng bậc hoặc tới khối có "in". only: chỉ hiện khi Focus. */
(function () {
  'use strict';
  var DATA = new URL('../data/epl-data-thinking-figures.json', document.currentScript.src).href;
  (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
    var V = Kit.viz, h = Kit.h, FIG = {};

    /** Khung chung: draw(w) vẽ vào hộp mới xoá; note(key) đổi lời dưới hình, giữ chỗ cho lời dài nhất. */
    function base(fig, draw) {
      var stage = fig.querySelector('[data-stage]'), box = stage.appendChild(h('div')), note = h('p', { class: 'k-mb-0', 'aria-live': 'polite' }), now = null;
      var o = {
        box: box, noteEl: note,
        redraw: function () { V.clear(box); draw(V.innerW(box, 270, 720)); },
        note: function (key) { if (key === now) return; now = key; V.clear(note).appendChild(V.ui.text(fig, key)); },
        start: function () {
          stage.appendChild(note);
          V.onResize(box, o.redraw);
          var keys = Kit.$$('template[data-k-text]', fig).map(function (t) { return t.getAttribute('data-k-text'); });
          V.hold(note, function (snap) { var k = now; keys.forEach(function (x) { now = null; o.note(x); snap(); }); now = null; if (k != null) o.note(k); });
        }
      };
      return o;
    }
    function svg(box, w, hh, label) { return V.svg(box, { w: w, h: hh, minFont: true, label: label }); }
    /** Nhóm nút chọn một: bấm nút nào thì nút ấy aria-pressed. */
    function pick(fig, attr, fn) {
      var bs = Kit.$$('[' + attr + ']', fig);
      bs.forEach(function (b) { b.addEventListener('click', function () { bs.forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); fn(b.getAttribute(attr)); }); });
    }
    function btn(attr, v, label, on) { var a = {}; a[attr] = v; return { label: label, pressed: !!on, attrs: a }; }
    function vline(s, x, y0, y1, color, dash) { return V.el('line', { x1: x, x2: x, y1: y0, y2: y1, stroke: color, 'stroke-width': 1.5, 'stroke-dasharray': dash || null }, s); }
    function hline(s, y, x0, x1, color, dash) { return V.el('line', { x1: x0, x2: x1, y1: y, y2: y, stroke: color, 'stroke-width': 1.5, 'stroke-dasharray': dash || null }, s); }

    /* ---- xG và bàn thắng ---- */
    FIG['viz-xg'] = function (fig, D) {
      var names = Object.keys(D.xg), cur = names[0];
      V.ui(fig, { ui: [V.ui.btns(names.map(function (n, i) { return btn('data-s', n, n, !i); })), V.ui.readouts([['r', 'Correlation'], ['n', 'xG values present']])] });
      var b = base(fig, function (w) {
        var s = svg(b.box, w, 300, 'Goals against xG, season ' + cur), f = V.frame(s, { m: { t: 14, r: 14, b: 40, l: 40 } });
        var x = V.linear([0, 6], [f.x0, f.x1]), y = V.linear([0, 9], [f.y0, f.y1]), P = D.xg[cur].p, n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
        V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 1, 2, 3, 4, 5, 6], yTicks: [0, 3, 6, 9], xLabel: 'xG in the file', yLabel: 'Goals scored' });
        P.forEach(function (p) {
          V.el('circle', { cx: x(p[0]), cy: y(p[1]), r: 2 + Math.sqrt(p[2]) * 1.1, fill: 'var(--c1)', 'fill-opacity': .32 }, s);
          n += p[2]; sx += p[0] * p[2]; sy += p[1] * p[2]; sxx += p[0] * p[0] * p[2]; sxy += p[0] * p[1] * p[2];
        });
        var k = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - k * sx) / n;
        V.el('line', { x1: x(0), y1: y(a), x2: x(6), y2: y(a + 6 * k), stroke: 'var(--c2)', 'stroke-width': 3, 'stroke-linecap': 'round' }, s);
        fig.querySelector('[data-k=r]').textContent = D.xg[cur].r.toFixed(3);
        fig.querySelector('[data-k=n]').textContent = D.xg[cur].n + ' / 760';
        b.note(cur === names[0] ? 'good' : 'flat');
      });
      pick(fig, 'data-s', function (v) { cur = v; b.redraw(); });
      b.start();
      V.legend(fig.querySelector('[data-stage]'), [{ label: 'Teams in a match', kind: 'dot', color: 'c1' }, { label: 'Linear regression', kind: 'line', color: 'c2' }]);
    };

    /* ---- Hai luật gắn nhãn đóng cửa ---- */
    FIG['viz-crowd'] = function (fig, D) {
      var mode = 'zero', day = function (t) { return Date.parse(t) / 864e5; };
      V.ui(fig, { ui: [V.ui.btns([btn('data-m', 'zero', 'Rule: attendance is 0', true), btn('data-m', 'cal', 'Rule: the calendar')])] });
      var b = base(fig, function (w) {
        var s = svg(b.box, w, 290, 'Attendance of each match from January 2020 to August 2021'), f = V.frame(s, { m: { t: 14, r: 12, b: 34, l: 44 } });
        var x = V.linear([day('2020-01-01'), day('2021-09-01')], [f.x0, f.x1]), y = V.linear([0, 80000], [f.y0, f.y1]);
        // nền theo nhãn lịch: gom các ngày liền nhau cùng nhãn
        var run = null, runs = [];
        D.crowd.forEach(function (c) { if (!run || run[0] !== c[2]) runs.push(run = [c[2], c[0], c[0]]); run[2] = c[0]; });
        runs.forEach(function (r) {
          if (r[0] === 'n') return;
          V.el('rect', { x: x(day(r[1])) - 2, y: f.y1, width: Math.max(4, x(day(r[2])) - x(day(r[1])) + 4), height: f.h, fill: r[0] === 'c' ? 'var(--viz-mute)' : 'var(--viz-alt)', 'fill-opacity': r[0] === 'c' ? .3 : .28 }, s);
        });
        V.axes(s, { x: x, y: y, frame: f, xTicks: ['2020-01-01', '2020-07-01', '2021-01-01', '2021-07-01'].map(day), yTicks: [0, 20000, 40000, 60000, 80000],
          fmtX: function (v) { return new Date(v * 864e5).toISOString().slice(0, 7); }, fmtY: function (v) { return v ? v / 1000 + 'K' : '0'; } });
        D.crowd.forEach(function (c) {
          var wrong = mode === 'zero' && (c[1] === 0) !== (c[2] === 'c'), col = wrong ? 'var(--c2)' : 'var(--c1)';
          V.el('circle', { cx: x(day(c[0])), cy: y(c[1] || 0), r: wrong ? 4 : 3, fill: col, 'fill-opacity': wrong ? .85 : .4 }, s);
        });
        b.note(mode);
      });
      pick(fig, 'data-m', function (v) { mode = v; b.redraw(); });
      b.start();
      V.legend(fig.querySelector('[data-stage]'), [{ label: 'Label is right', kind: 'dot', color: 'c1' }, { label: 'Label is wrong', kind: 'dot', color: 'c2' }, { label: 'Closed doors', kind: 'band', color: 'viz-ink' }, { label: 'Partly open', kind: 'band', color: 'viz-alt' }]);
    };

    /* ---- Năm đèn của một trận ---- */
    FIG['viz-lamps'] = function (fig, D) {
      var cur = 0, AX = ['Goals', 'On target', 'Cards', 'Fouls', 'Shock'];
      V.ui(fig, { ui: [V.ui.btns(D.lamps.map(function (l, i) { return btn('data-i', i, '#' + (i + 1) + ' ' + l.t + ' ' + l.score, !i); }))] });
      var b = base(fig, function (w) {
        var L = D.lamps[cur], on = L.z.filter(function (z) { return Math.abs(z) >= 2; }).length;
        b.box.appendChild(h('p', { class: 'k-label', lang: 'en' }, L.t + ' ' + L.score + ' · ' + L.s + ' · ' + on + ' lamps on'));
        var s = svg(b.box, w, 250, 'Five z-scores of ' + L.t), lw = w < 420 ? 78 : 96, x = V.linear([-3, 6], [lw + 26, w - 12]);
        vline(s, x(0), 6, 206, 'var(--viz-axis)');
        [-2, 2].forEach(function (v) { vline(s, x(v), 6, 206, 'var(--viz-ink)', '4 4'); V.text(s, x(v), 224, V.fmt(v), { 'font-size': 12, 'text-anchor': 'middle', fill: 'var(--ink-2)' }); });
        AX.forEach(function (name, i) {
          var z = L.z[i], y = 24 + i * 40, hot = Math.abs(z) >= 2;
          V.el('circle', { cx: 12, cy: y, r: 8, fill: hot ? 'var(--c2)' : 'none', stroke: hot ? 'var(--c2)' : 'var(--viz-mute)', 'stroke-width': 1.5 }, s);
          V.text(s, 28, y + 4, name, { 'font-size': 13, fill: 'var(--ink)', 'font-weight': hot ? 700 : 400 });
          V.el('rect', { x: Math.min(x(0), x(z)), y: y - 10, width: Math.max(1, Math.abs(x(z) - x(0))), height: 20, rx: 3, fill: hot ? 'var(--c2)' : 'var(--viz-2)' }, s);
          V.text(s, z >= 0 ? x(z) + 6 : x(0) + 6, y + 4, V.fmt(z, 2), { 'font-size': 12, fill: 'var(--ink)', stroke: 'var(--viz-bg)', 'stroke-width': 4, 'paint-order': 'stroke' });
        });
        V.text(s, x(0), 224, '0', { 'font-size': 12, 'text-anchor': 'middle', fill: 'var(--ink-2)' });
        V.text(s, x(1.5), 243, 'z: distance from normal', { 'font-size': 12, 'text-anchor': 'middle', fill: 'var(--ink-2)' });
        b.note(String(cur));
      });
      pick(fig, 'data-i', function (v) { cur = +v; b.redraw(); });
      b.start();
    };

    /* ---- Phễu ANOM của trọng tài ---- */
    FIG['viz-anom'] = function (fig, D) {
      var era = 'all';
      V.ui(fig, { ui: [V.ui.btns([btn('data-e', 'all', 'All 26 seasons', true), btn('data-e', 'now', '2021-22 to now')]), V.ui.readouts([['hi', 'Stricter'], ['ok', 'Normal'], ['lo', 'Softer'], ['few', 'Too few matches']])] });
      var b = base(fig, function (w) {
        var R = D.ref[era], P = R.p, xm = era === 'all' ? 600 : 160, s = svg(b.box, w, 320, 'Yellow cards per match against number of matches, one dot per referee'), f = V.frame(s, { m: { t: 14, r: 34, b: 40, l: 36 } });
        var x = V.linear([0, xm], [f.x0, f.x1]), y = V.linear([0, 8.4], [f.y0, f.y1]), J = P.filter(function (p) { return p[4] !== 9; }), k = 0;
        J.forEach(function (p) { k += (p[3] - R.mean) * Math.sqrt(p[0]) / J.length; });   // biên ≈ trung bình ± k / √số trận; k suy từ biên trong kho
        function edge(sign) { var pts = []; for (var i = 20; i <= xm; i += xm / 80) pts.push([x(i), y(R.mean + sign * k / Math.sqrt(i))]); return pts; }
        var up = edge(1), dn = edge(-1);
        V.el('path', { d: 'M' + up.concat(dn.slice().reverse()).map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L') + 'Z', fill: 'var(--viz-1)', 'fill-opacity': .8 }, s);
        V.axes(s, { x: x, y: y, frame: f, xTicks: era === 'all' ? [0, 200, 400, 600] : [0, 50, 100, 150], yTicks: [0, 2, 4, 6, 8], xLabel: 'Matches refereed', yLabel: 'Yellows per match' });
        [up, dn].forEach(function (e) { V.el('path', { d: 'M' + e.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'), fill: 'none', stroke: 'var(--c1)', 'stroke-width': 1.5 }, s); });
        hline(s, y(R.mean), f.x0, f.x1, 'var(--viz-ink)', '4 4');
        V.text(s, f.x1 + 4, y(R.mean) + 4, R.mean.toFixed(1), { 'font-size': 12, fill: 'var(--ink-2)' });
        var c = { hi: 0, ok: 0, lo: 0, few: 0 };
        P.forEach(function (p) {
          var t = p[4]; c[t === 1 ? 'hi' : t === -1 ? 'lo' : t === 9 ? 'few' : 'ok']++;
          V.el('circle', { cx: x(p[0]), cy: y(p[1]), r: t === 1 || t === -1 ? 5.5 : 4, fill: t === 9 ? 'none' : t === 1 ? 'var(--c2)' : t === -1 ? 'var(--c3)' : 'var(--viz-axis)', stroke: t === 9 ? 'var(--viz-axis)' : 'var(--surface)', 'stroke-width': 1.2 }, s);
        });
        if (era === 'all') P.filter(function (p) { return p[4] === 1; }).sort(function (a, z) { return z[1] - a[1]; }).forEach(function (p, i) {   // cao nhất là A; người vượt biên thẻ đỏ (nằm trong biên thẻ vàng) là C
          V.text(s, x(p[0]) + 9, y(p[1]) - 7, p[1] < p[3] ? 'C' : i ? 'B' : 'A', { 'font-size': 14, 'font-weight': 700, fill: 'var(--ink)' });
        });
        Object.keys(c).forEach(function (q) { fig.querySelector('[data-k=' + q + ']').textContent = c[q]; });
        b.note(era);
      });
      pick(fig, 'data-e', function (v) { era = v; b.redraw(); });
      b.start();
      V.legend(fig.querySelector('[data-stage]'), [{ label: 'Stricter', kind: 'dot', color: 'c2' }, { label: 'Softer', kind: 'dot', color: 'c3' }, { label: 'Normal', kind: 'dot', color: 'viz-axis' }, { label: 'Under 20 matches', kind: 'ring', color: 'viz-axis' }]);
    };

    /* ---- Hai cái xô ---- */
    FIG['viz-bucket'] = function (fig, D) {
      var C = D.cusum, NEW = 12, at = 0, st = [[0, 0, 0]], g = 0, bd = 0;
      C.forEach(function (m) {   // rò 0.5 mỗi trận, đầy 5 thì báo rồi đổ đi
        g = Math.max(0, g + m[3] - .5); bd = Math.max(0, bd - m[3] - .5);
        st.push([g, bd, g >= 5 ? 1 : bd >= 5 ? -1 : 0]);
        if (g >= 5) g = 0; if (bd >= 5) bd = 0;
      });
      function nice(id) { return id.split('_').map(function (x) { return x[0].toUpperCase() + x.slice(1); }).join(' '); }
      V.ui(fig, { ui: [V.ui.btns([{ label: 'Next match', act: 'next' }, { label: 'Back', act: 'back', ghost: true }, { label: 'Go to the alarm', act: 'alarm', ghost: true }]),
        V.ui.controls([V.ui.range({ label: 'Match', min: 0, max: C.length, step: 1, value: 0 })])] });
      var b = base(fig, function (w) {
        var S = st[at], m = C[at - 1], s = svg(b.box, w, 330, 'Two buckets after ' + at + ' matches, and goal difference of each match'), bw = Math.min(120, w * .3);
        V.text(s, 0, 14, m ? m[0] + ' · ' + (m[2] ? 'vs ' : 'at ') + nice(m[1]) + ' · goal difference ' + (m[3] > 0 ? '+' : '') + V.fmt(m[3]) : 'Before the season', { 'font-size': 13, 'font-weight': 650, fill: 'var(--ink)' });
        [['Good news', S[0], 'var(--c1)'], ['Bad news', S[1], 'var(--c2)']].forEach(function (q, i) {
          var cx = w * (i ? .72 : .28), y0 = 190, y1 = 46, y = V.linear([0, 5], [y0, y1 + 14]), full = q[1] >= 5;
          V.el('rect', { x: cx - bw / 2, y: y(q[1]), width: bw, height: Math.max(0, y0 - y(q[1])), fill: q[2], 'fill-opacity': full ? .95 : .55 }, s);
          V.el('path', { d: 'M' + (cx - bw / 2) + ' ' + y1 + 'V' + y0 + 'H' + (cx + bw / 2) + 'V' + y1, fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }, s);
          hline(s, y(5), cx - bw / 2, cx + bw / 2, 'var(--viz-ink)', '4 4');
          V.text(s, cx + bw / 2 + 5, y(5) + 4, '5', { 'font-size': 12, fill: 'var(--ink-2)' });
          V.text(s, cx, y0 + 18, q[0] + ': ' + q[1].toFixed(1) + (full ? ' · alarm' : ''), { 'font-size': 13, 'text-anchor': 'middle', 'font-weight': full ? 700 : 400, fill: 'var(--ink)' });
        });
        var sx = V.band(C.length, [0, w], .25), yy = V.linear([-3, 5], [322, 226]);
        hline(s, yy(0), 0, w, 'var(--viz-axis)');
        C.forEach(function (c, i) {
          V.el('rect', { x: sx.x(i), y: c[3] ? Math.min(yy(0), yy(c[3])) : yy(0) - 2, width: sx.bw, height: c[3] ? Math.abs(yy(c[3]) - yy(0)) : 4, rx: 2, fill: c[3] > 0 ? 'var(--c1)' : c[3] < 0 ? 'var(--c2)' : 'var(--viz-axis)', 'fill-opacity': i < at ? (i === at - 1 ? 1 : .5) : .13 }, s);
        });
        var xn = sx.x(NEW) - sx.bw * .17;
        vline(s, xn, 222, 324, 'var(--viz-ink)', '3 4');
        V.text(s, xn - 5, 234, 'New manager', { 'font-size': 12, 'text-anchor': 'end', fill: 'var(--ink-2)' });
        b.note(!at ? 'start' : S[2] ? 'alarm' : at === NEW + 1 ? 'new' : st[at - 1][2] ? 'after' : m[3] >= 4 && at > NEW ? 'big' : 'leak');
        fig.querySelector('[data-act=next]').disabled = at === C.length; fig.querySelector('[data-act=back]').disabled = !at;
      });
      var r = V.bind(fig.querySelector('input'), function (v) { at = v; if (b.box.isConnected && b.box.firstChild) b.redraw(); }, { fmt: function (v) { return v + ' / ' + C.length; } });
      function go(v) { r.set(Math.max(0, Math.min(C.length, v))); }
      fig.querySelector('[data-act=next]').addEventListener('click', function () { go(at + 1); });
      fig.querySelector('[data-act=back]').addEventListener('click', function () { go(at - 1); });
      fig.querySelector('[data-act=alarm]').addEventListener('click', function () { go(st.findIndex(function (q) { return q[2]; })); });
      b.start();
    };

    /* ---- Cán cân SPRT ---- */
    FIG['viz-sprt'] = function (fig, D) {
      var UP = Math.log(.6 / .5), DN = Math.log(.4 / .5), HI = Math.log(.9 / .05), LO = Math.log(.1 / .95);   // chủ nhà thắng 60% hay 50%; sai số 0.05 và 0.1
      var S = {}, names = Object.keys(D.sprt), cur = '2020-21', upto = 380;
      names.forEach(function (n) {
        var v = 0, path = [0], hit = 0;
        D.sprt[n].split('').forEach(function (c, i) { v += c === 'H' ? UP : c === 'A' ? DN : 0; path.push(v); if (!hit && (v >= HI || v <= LO)) hit = i + 1; });
        S[n] = { path: path, hit: hit };
      });
      V.ui(fig, { ui: [V.ui.controls([['label.k-control', ['span.k-control__label', 'Season'], ['select.k-select', { 'data-season': '' }].concat(names.map(function (n) { return ['option', n === cur ? { value: n, selected: '' } : { value: n }, n]; }))],
        V.ui.range({ label: 'Matches played', min: 1, max: 380, step: 1, value: 380 })]), V.ui.readouts([['v', 'Scale'], ['hit', 'Decided at match'], ['verdict', 'Verdict']])] });
      var b = base(fig, function (w) {
        var q = S[cur], s = svg(b.box, w, 300, 'Evidence for home advantage, season ' + cur), f = V.frame(s, { m: { t: 14, r: 14, b: 40, l: 40 } });
        var lo = Math.min.apply(null, q.path.concat(LO)), hi = Math.max.apply(null, q.path.concat(HI)), x = V.linear([0, 380], [f.x0, f.x1]), y = V.linear([Math.floor(lo) - 1, Math.ceil(hi) + 1], [f.y0, f.y1]);
        V.axes(s, { x: x, y: y, frame: f, xTicks: [0, 100, 200, 300, 380], xLabel: 'Matches played', yLabel: 'Evidence' });
        hline(s, y(HI), f.x0, f.x1, 'var(--c1)', '5 4'); hline(s, y(LO), f.x0, f.x1, 'var(--c2)', '5 4');
        V.text(s, f.x1, y(HI) - 6, 'Home advantage', { 'font-size': 12, 'text-anchor': 'end', fill: 'var(--ink-2)' });
        V.text(s, f.x1, y(LO) + 15, 'No advantage', { 'font-size': 12, 'text-anchor': 'end', fill: 'var(--ink-2)' });
        function line(a, z, o) { if (z > a) V.el('path', { d: 'M' + q.path.slice(a, z + 1).map(function (v, i) { return x(a + i).toFixed(1) + ' ' + y(v).toFixed(1); }).join('L'), fill: 'none', stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-opacity': o, 'stroke-linejoin': 'round' }, s); }
        var done = q.hit && q.hit <= upto, end = done ? q.hit : upto;
        line(0, end, 1); line(end, upto, .25);
        V.el('circle', { cx: x(end), cy: y(q.path[end]), r: 6, fill: !done ? 'var(--viz-axis)' : q.path[end] > 0 ? 'var(--c1)' : 'var(--c2)', stroke: 'var(--surface)', 'stroke-width': 2 }, s);
        var set = function (k, t) { fig.querySelector('[data-k=' + k + ']').textContent = t; };
        set('v', V.fmt(q.path[end], 2)); set('hit', done ? String(q.hit) : '—'); set('verdict', !done ? 'Not yet' : q.path[end] > 0 ? 'Home advantage' : 'No advantage');
        b.note(!done ? 'open' : q.path[end] > 0 ? 'home' : 'none');
      });
      fig.querySelector('[data-season]').addEventListener('change', function (e) { cur = e.target.value; b.redraw(); });
      V.bind(fig.querySelector('input[type=range]'), function (v) { upto = v; if (b.box.firstChild) b.redraw(); });
      b.start();
      V.hold(fig.querySelector('.k-readouts'), { verdict: 'Home advantage' });
    };

    /* ---- Con đường dữ liệu: nguồn → Bronze → Silver → phòng chờ, cổng → Gold → dashboard ---- */
    FIG['viz-road'] = function (fig) {
      var STEP = ['Whole road', '1 Bronze', '2 Silver', '3 Waiting room', '4 Gold'], A = V.arch;
      V.ui(fig, { ui: [V.ui.btns(STEP.map(function (n, i) { return btn('data-r', i, n, !i); }))] });
      function box(name, note, rows, step, o) { return A.box(name, Object.assign({ note: note, shape: rows, step: step }, o)); }
      var src = [box('Zenodo', 'matches, 85 columns', '', 1, { io: true }), box('Wikipedia', 'manager changes', '', 1, { io: true }), box('football-data', 'matches, odds', '', 1, { io: true })];
      var bro = [box('Raw matches', '', '9,880', 1), box('Raw manager changes', '', '278', 1), box('Raw odds', '', '9,880', 1), box('Quarantine', 'blocked rows, with reason', '', 1)];
      var sil = [box('Match', '', '9,880', 2), box('Team in a match', '', '19,760', 2), box('Match odds', '', '9,880', 2), box('Season totals', '', '520', 2), box('Names', 'team, referee, manager', '', 2)];
      var out = [box('Waiting room', 'BQ-1 to BQ-4, draft', '', 3), A.arrow(), box('Gate', 'checks every rule', '', 3), A.arrow(), box('Gold', 'BQ-1 to BQ-4', '', 4), A.arrow(), box('Dashboard', 'reads Gold only', '', 4, { io: true })];
      var root = A.build([A.col('Sources', src), A.col('Bronze · as is', bro), A.col('Silver · clean', sil), A.col('Gold · served', out)], { min: 150 });
      root.setAttribute('lang', 'en');
      var b = base(fig, function () {});
      fig.querySelector('[data-stage]').insertBefore(root, b.box);
      b.box.style.height = 'var(--s4)';
      src.forEach(function (e, i) { A.link(root, e, bro[i], { color: 'viz-4' }); });
      A.link(root, bro[0], sil[0], { color: 'viz-4', toAt: 'top' });
      A.link(root, bro[1], sil[0], { color: 'viz-4', toAt: 'bottom' });
      A.link(root, bro[2], sil[2], { color: 'viz-4' });
      A.link(root, sil[0], out[0], { color: 'viz-4' });
      pick(fig, 'data-r', function (v) { A.mark(root, +v || null); b.note(v); });
      b.start(); b.note('0');
    };

    /* ---- Cổng kiểm: chọn một lỗi, xem hôm nay dashboard hiện bản nào ---- */
    FIG['viz-gate'] = function (fig) {
      var OPT = [['clean', 'Nothing broken'], ['shots', '3 matches: on target > shots'], ['dup', 'A match counted twice'], ['future', 'A match from tomorrow'], ['xg', 'xG is back']];
      var RULE = [['Every finished season: 380 matches', '', 0], ['No duplicate match', 'dup', 1], ['No match in the future', 'future', 1], ['xG is never used', 'xg', 1], ['On target ≤ shots', 'shots', 0]], cur = 'clean';
      V.ui(fig, { ui: [V.ui.btns(OPT.map(function (o, i) { return btn('data-g', o[0], o[1], !i); }))] });
      var b = base(fig, function () {
        var red = RULE.some(function (r) { return r[2] && r[1] === cur; });
        b.box.appendChild(h('div', { class: 'k-tablewrap', lang: 'en' }, [h('table', { class: 'k-table k-table--compact' }, [
          h('thead', null, [h('tr', null, [h('th', null, 'Rule'), h('th', null, 'Today')])]),
          h('tbody', null, RULE.map(function (r) { var bad = r[1] === cur; return h('tr', null, [h('td', null, r[0]), h('td', { 'data-mark': !bad ? 'ok' : r[2] ? 'bad' : 'warn' }, !bad ? 'Pass' : r[2] ? 'Red: stop' : 'Yellow: go on')]); }))
        ])]));
        b.box.appendChild(h('ol', { class: 'k-flow k-flow--arrows', lang: 'en' }, [
          h('li', null, [h('b', null, 'Waiting room'), 'Today\'s version']),
          h('li', { class: red ? 'is-on' : null }, [h('b', null, 'Gate'), red ? 'Closed' : 'Open']),
          h('li', { class: red ? null : 'is-on' }, [h('b', null, 'Dashboard shows'), red ? 'Yesterday\'s version' : 'Today\'s version'])]));
        b.note(cur);
      });
      pick(fig, 'data-g', function (v) { cur = v; b.redraw(); });
      b.start();
    };

    /* ---- Bốn cái rây ---- */
    FIG['viz-funnel'] = function (fig, D) {
      var SV = ['All ideas', '1 Data', '2 Signal', '3 Decision', '4 Effort'], cur = 0;
      V.ui(fig, { ui: [V.ui.btns(SV.map(function (n, i) { return btn('data-n', i, n, !i); })), V.ui.readouts([['left', 'Ideas left'], ['out', 'Dropped here']])] });
      var b = base(fig, function () {
        b.box.appendChild(h('ul', { class: 'k-chips', lang: 'en' }, D.ideas.map(function (d) {
          var gone = d[1] && d[1] <= cur, now = d[1] && d[1] === cur;
          return h('li', { class: 'k-chip' + (now ? ' k-chip--danger' : gone ? ' k-chip--out' : cur === 4 ? ' k-chip--ok' : '') }, [d[0], gone ? h('span', { class: 'k-sr' }, ' (dropped)') : null]);
        })));
        fig.querySelector('[data-k=left]').textContent = D.ideas.filter(function (d) { return !d[1] || d[1] > cur; }).length;
        fig.querySelector('[data-k=out]').textContent = D.ideas.filter(function (d) { return d[1] && d[1] === cur; }).length;
        b.note(String(cur));
      });
      pick(fig, 'data-n', function (v) { cur = +v; b.redraw(); });
      b.start();
    };

    /* ---- Nút Focus ---- */
    (function () {
      var KEY = 'epl-data-thinking-focus', btn = Kit.$('[data-focus-toggle]'), art = Kit.$('.k-article'), out = [];
      if (!btn) return;
      Kit.$$('[data-focus=out]', art).forEach(function (e) {
        var lv = /^H([2-6])$/.test(e.tagName) ? +e.tagName[1] : 0, n = e.nextElementSibling;
        out.push(e);
        while (lv && n && n.getAttribute('data-focus') !== 'in' && !(/^H[2-6]$/.test(n.tagName) && +n.tagName[1] <= lv)) { out.push(n); n = n.nextElementSibling; }
      });
      function pressed() { return btn.getAttribute('aria-pressed') === 'true'; }
      function isOut(x) { return out.some(function (e) { return e.contains(x); }); }
      function outHash(hash) {
        var t = null;
        try { t = document.getElementById(decodeURIComponent(hash.slice(1))); } catch (e) { /* hash hỏng */ }
        return !!t && isOut(t);
      }
      function set(on) {
        out.forEach(function (e) { e.hidden = on; e.toggleAttribute('data-k-toc-skip', on); });
        Kit.$$('[data-focus=only]', art).forEach(function (e) { e.hidden = !on; });
        btn.setAttribute('aria-pressed', String(on));
        Kit.store.set(KEY, on ? '1' : '0');
        Kit.toc.rebuild();
      }
      /* Hình vừa hiện lại còn tự vẽ theo bề rộng: canh lại trong 0.7 giây, dừng ngay khi người đọc tự cuộn. */
      function hold(el, y) {
        var end = performance.now() + 700, evs = ['wheel', 'touchstart', 'keydown', 'mousedown'];
        function stop() { end = 0; evs.forEach(function (n) { removeEventListener(n, stop, true); }); }
        evs.forEach(function (n) { addEventListener(n, stop, { capture: true, passive: true }); });
        (function step() {
          if (performance.now() > end) return stop();
          var d = el.getBoundingClientRect().top - y;
          if (Math.abs(d) > 1) scrollBy({ top: d, behavior: 'instant' });
          requestAnimationFrame(step);
        })();
      }
      function seen(x) { return x.getClientRects().length > 0; }
      /* Giữ chỗ đang đọc: tiêu đề đang ở đầu màn đứng yên; nó bị ẩn thì tới tiêu đề còn hiện ngay sau. */
      btn.addEventListener('click', function () {
        var heads = Kit.$$('h2, h3', art).filter(function (x) { return seen(x) || isOut(x); }), at = -1, top = 0, to;
        heads.forEach(function (x, i) { if (seen(x) && x.getBoundingClientRect().top < 140) at = i; });
        if (at >= 0) top = heads[at].getBoundingClientRect().top;
        set(!pressed());
        if (at < 0) return;
        for (to = at; to < heads.length && !seen(heads[to]);) to++;
        if (to < heads.length) hold(heads[to], to === at ? top : 90);
      });
      /* Link tới phần đang ẩn: hiện lại cả trang rồi mới nhảy. */
      document.addEventListener('click', function (e) {
        var a = e.target.closest('a[href^="#"]');
        if (a && pressed() && outHash(a.getAttribute('href'))) set(false);
      }, true);
      if (Kit.store.get(KEY) === '1' && !outHash(location.hash)) set(true);
    })();

    /* Link tới một popup (href="#id" của dialog): mở popup thay vì nhảy. */
    function popup(hash) { var m = /^#[\w-]+$/.test(hash || '') && document.getElementById(hash.slice(1)); return m && m.matches('dialog.k-modal') ? m : null; }
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]'), m = a && popup(a.getAttribute('href'));
      if (m) { e.preventDefault(); Kit.modal.open(m); }
    });
    if (popup(location.hash)) Kit.modal.open(popup(location.hash));

    var figs = Object.keys(FIG).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (figs.length) fetch(DATA).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (D) { figs.forEach(function (f) { FIG[f.id](f, D); }); })
      .catch(function (e) { console.error('epl-data-thinking: figures failed', e); });
  });
})();
