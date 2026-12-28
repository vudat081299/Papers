/* components/cover.js — bìa sách vẽ bằng chữ và một hoạ tiết: tên sách ở trên, tác giả bên dưới, hoạ tiết phủ phần chân bìa.
   <span data-k-cover data-title="How to Lie with Statistics" data-by="Darrell Huff" data-tone="paper" data-art="bars"></span>
   data-tone: paper, ink, sky, coral, forest, sun, iris, mint (màu: --cover-* trong css/tokens/colors.css). data-art: tên trong ART dưới đây.
   Hoạ tiết vẽ trong khung 120 × 84, sát đáy; ba lớp màu: k-cover__a (màu điểm), k-cover__b (màu chữ), k-cover__c (màu chữ, mờ).
   Thêm hoạ tiết: ART.tên = function () { return chuỗi phần tử svg; }. Chọn hình nói đúng ý của cuốn sách.
   Xuất: Kit.cover.el({ title, by, tone, art }) → phần tử span.k-cover; Kit.cover.arts → tên các hoạ tiết. */
Kit.define('cover', function (Kit) {
  'use strict';
  function each(list, fn) { return list.map(fn).join(''); }
  function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
  function r1(v) { return Math.round(v * 10) / 10; }
  var ART = {
    /* Cột bị cắt chân: chênh lệch nhỏ trông thành lớn. */
    bars: function () {
      return each([14, 20, 28, 40, 58], function (h, i) { return '<rect class="' + (i === 4 ? 'k-cover__a' : 'k-cover__c') + '" x="' + (14 + i * 19) + '" y="' + (70 - h) + '" width="13" height="' + (h + 14) + '"/>'; })
        + '<path class="k-cover__cut" d="M9 71 ' + each(range(10), function (i) { return 'l5 ' + (i % 2 ? 5 : -5) + ' l5 ' + (i % 2 ? -5 : 5) + ' '; }) + '"/>';
    },
    /* Nhiều bước ngẫu nhiên quanh vạch xuất phát, một đường có hướng thì đi xa. */
    walk: function () {
      var steps = ['11010010110100101001', '00101101001011010110', '10010110110010010011', '01101001010110010110'];
      return each(steps, function (s) { var x = 0, y = 58; return '<path class="k-cover__c k-cover__line" d="M0 58' + each(s.split(''), function (c) { x += 6; y += c === '1' ? -4.5 : 4.5; return 'L' + x + ' ' + y; }) + '"/>'; })
        + '<path class="k-cover__a k-cover__line k-cover__line--main" d="M0 58L6 53 12 55 18 48 24 50 30 43 36 45 42 38 48 39 54 32 60 34 66 27 72 28 78 21 84 23 90 16 96 18 102 11 108 12 120 2"/>';
    },
    /* Cả một lưới sự việc, mắt chỉ thấy một ô cửa. */
    window: function () {
      var dots = each(range(6), function (r) { return each(range(9), function (c) { var on = r > 1 && r < 5 && c > 2 && c < 6; return '<circle class="' + (on ? 'k-cover__a' : 'k-cover__c') + '" cx="' + (12 + c * 12) + '" cy="' + (12 + r * 12) + '" r="' + (on ? 3.6 : 2) + '"/>'; }); });
      return dots + '<rect class="k-cover__b k-cover__line k-cover__line--main" x="40" y="28" width="40" height="40" rx="3"/>';
    },
    /* Hai lời đối nhau, một lời chồng lên lời kia. */
    talk: function () {
      return '<path class="k-cover__c" d="M20 8h52a8 8 0 0 1 8 8v22a8 8 0 0 1 -8 8H38l-12 12v-12h-6a8 8 0 0 1 -8 -8V16a8 8 0 0 1 8 -8z"/><path class="k-cover__a" d="M52 30h50a8 8 0 0 1 8 8v20a8 8 0 0 1 -8 8h-4v12l-12 -12H52a8 8 0 0 1 -8 -8V38a8 8 0 0 1 8 -8z"/>'
        + each([[56, 41, 40], [56, 49, 30], [56, 57, 36]], function (l) { return '<path class="k-cover__cut k-cover__cut--thin" d="M' + l[0] + ' ' + (l[1] - 1) + 'h' + l[2] + '"/>'; });
    },
    /* Đồng xu chồng lên nhau, chồng sau cao hơn chồng trước. */
    coins: function () {
      return each([2, 4, 7], function (n, i) {
        var x = 26 + i * 34;
        return each(range(n), function (k) { var y = 76 - k * 9; return '<path class="' + (i === 2 ? 'k-cover__a' : 'k-cover__c') + '" d="M' + (x - 14) + ' ' + (y - 4) + 'a14 4.6 0 0 1 28 0v4.4a14 4.6 0 0 1 -28 0z"/><ellipse class="k-cover__rim" cx="' + x + '" cy="' + (y - 4) + '" rx="14" ry="4.6"/>'; });
      });
    },
    /* Rừng trồng thẳng hàng, cây nào cũng như cây nào; một cây mọc tự nhiên. */
    trees: function () {
      return each(range(4), function (r) { return each(range(7), function (c) {
        var x = 12 + c * 16, y = 12 + r * 20;
        if (r === 1 && c === 4) return '<path class="k-cover__a" d="M' + x + ' ' + (y - 11) + 'c8 0 11 6 8 10c5 3 2 10 -5 9v6h-4v-5c-8 2 -12 -4 -8 -9c-4 -6 2 -12 9 -11z"/>';
        return '<path class="k-cover__c" d="M' + x + ' ' + (y - 7) + 'l5.5 11h-4v4h-3v-4h-4z"/>';
      }); });
    },
    /* Quỹ đạo quanh một tâm sáng, ta ở một chấm nhỏ. */
    orbit: function () {
      return each([25, 41, 57, 73], function (r) { return '<circle class="k-cover__c k-cover__line" cx="60" cy="92" r="' + r + '"/>'; }) + '<circle class="k-cover__a" cx="60" cy="92" r="15"/>'
        + each([[-58, 25, 2.6], [-128, 41, 3.4], [-42, 57, 4.4], [-112, 73, 2.6]], function (p, i) { var a = p[0] * Math.PI / 180; return '<circle class="' + (i === 2 ? 'k-cover__a' : 'k-cover__b') + '" cx="' + r1(60 + p[1] * Math.cos(a)) + '" cy="' + r1(92 + p[1] * Math.sin(a)) + '" r="' + p[2] + '"/>'; });
    },
    /* Một chồng sách. */
    books: function () {
      return each([[14, 70, 92, 'b'], [24, 57, 78, 'c'], [18, 44, 84, 'a'], [30, 31, 66, 'c'], [22, 18, 80, 'b']], function (b) {
        return '<rect class="k-cover__' + b[3] + '" x="' + b[0] + '" y="' + b[1] + '" width="' + b[2] + '" height="11" rx="2"/><path class="k-cover__cut k-cover__cut--thin" d="M' + (b[0] + 10) + ' ' + b[1] + 'v11M' + (b[0] + b[2] - 10) + ' ' + b[1] + 'v11"/>';
      });
    }
  };
  function el(o) {
    var art = Object.prototype.hasOwnProperty.call(ART, o.art) ? ART[o.art]() : '';
    if (o.art && !art) console.warn('Kit.cover: art is one of ' + Object.keys(ART).join(', ') + ', not', o.art);
    return Kit.h('span', { class: 'k-cover', 'data-tone': o.tone || 'paper', lang: 'en' }, [
      Kit.h('span', { class: 'k-cover__title' }, o.title), o.by ? Kit.h('span', { class: 'k-cover__by' }, o.by) : null,
      Kit.h('span', { class: 'k-cover__art', 'aria-hidden': 'true', html: '<svg viewBox="0 0 120 84" preserveAspectRatio="xMidYMax slice">' + art + '</svg>' })]);
  }
  function all(root) {
    Kit.$$('[data-k-cover]', root).forEach(function (n) { n.replaceWith(el({ title: n.getAttribute('data-title') || '', by: n.getAttribute('data-by'), tone: n.getAttribute('data-tone'), art: n.getAttribute('data-art') })); });
  }
  return { el: el, arts: Object.keys(ART), init: function () { all(); }, mount: all };
});
