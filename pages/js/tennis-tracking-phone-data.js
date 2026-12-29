/* pages/js/tennis-tracking-phone-data.js — dữ liệu và phép đếm của viz-phone-app: window.TENNIS.phone, không vẽ gì.
   Chỗ đứng lấy từ TENNIS_MEASURED.court (một iPhone, video thật). Loại cú, kết quả, tốc độ chạy, số của các buổi trước là ví dụ. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var T = window.TENNIS, D = T.device, R = window.TENNIS_MEASURED.court.rows, fig = document.getElementById('viz-phone-app');
  if (!fig) return;
  /* SCREEN: tên màn → hàm trả các phần tử; st: màn đang mở và lựa chọn trên từng màn. */
  var P = T.phone = { fig: fig, SCREEN: {}, st: { screen: 'home', many: false, kind: 'forehand', result: 'all', picked: null, filter: 'all', email: null, sends: false, short: false } };
  /** Chữ trên màn hình app: trường texts của khối viz; %a, %b là hai số điền vào. */
  P.say = function (key, a, b) { return Kit.viz.ui.text(fig, key).textContent.replace('%a', a).replace('%b', b); };
  function list(key) { return P.say(key).split(' | '); }
  function names(key) { var o = {}; list(key).forEach(function (t, i) { o[D.KINDS[i]] = t; }); return o; }
  P.KIND = names('kinds'); P.SHORT = names('kinds-short'); P.ZONES = list('zones');
  P.OUT = [['in', 'Vào', 'check'], ['out', 'Ngoài', 'out'], ['net', 'Lưới', 'net'], ['unsure', 'Không rõ', 'unsure']];
  P.NAME = { in: 'Vào', out: 'Ngoài', net: 'Lưới', unsure: 'Không rõ' };

  /* ---------- Buổi ví dụ: 24 cú ---------- */
  var r = T.rng(21), S = P.S = [], sec = 14;
  var seen = R.map(function (q, i) { return i; }).filter(function (i) { var q = R[i], p; if (q.length !== 5 || i < 4 || i > R.length - 5) return false; p = T.apply(T.CAMERA, [q[1], q[2]]); return p[0] > 260 && p[0] < 1660; });
  for (var i = 0; i < 24; i++) {
    var at = seen[Math.floor((i + 0.2 + r() * 0.6) * seen.length / 24)], q = R[at], u = r(), deep = q[1] - T.L, kind = deep < -2.4 ? (u < 0.6 ? 'fvolley' : 'bvolley') : i % 9 === 7 ? 'overhead' : i === 13 ? 'unknown' : u < 0.62 ? 'forehand' : 'backhand', run = kind === 'overhead' ? r() * 0.6 : r() * 3.4;
    sec += 6 + Math.round(r() * 14);
    S.push({ id: i, row: at, t: sec, kind: kind, by: kind === 'unknown' ? 'app chưa chắc loại' : 'app đoán loại', x: q[1], y: q[2], deep: deep, run: run, flag: i === 15, dps: Math.round((kind === 'overhead' ? 1550 : /volley/.test(kind) ? 820 : 1180) + r() * 520),
      out: i < 15 && i % 7 !== 5 ? (r() < (run >= 2 ? 0.5 : 0.22) ? (r() < 0.5 ? 'net' : 'out') : 'in') : null });
  }
  P.MINUTES = Math.ceil(sec / 60);

  /** Nhịp tim ví dụ ở giây t của buổi: lên dần khi đánh, xuống khi nghỉ. */
  P.bpm = function (t) { return Math.round(108 + 38 * (1 - Math.exp(-t / 80)) + 7 * Math.sin(t / 23) + 3 * Math.sin(t / 7)); };
  /** Đoạn có bóng: các cú cách nhau dưới 12 giây là cùng một đoạn (đối thủ đánh ở giữa), thêm 3 giây hai đầu. */
  P.plays = function () {
    return S.reduce(function (a, s) {
      var last = a[a.length - 1];
      if (last && s.t - last.ids[last.ids.length - 1].t < 12) last.ids.push(s); else a.push({ ids: [s] });
      return a;
    }, []).map(function (p, i) { return { id: i + 1, start: p.ids[0].t - 3, end: p.ids[p.ids.length - 1].t + 3, ids: p.ids.map(function (s) { return s.id; }) }; });
  };

  /* ---------- Tám buổi trước, chỉ hiện khi chọn Nine sessions ---------- */
  var AGO = [2, 4, 6, 8, 10, 13, 15, 17];      // cách buổi gần nhất mấy ngày, theo các ngày ở texts.past
  P.PAST = list('past').map(function (day, k) { return { day: day, ago: AGO[k], n: [130 + r() * 40, 50 + r() * 30, 8 + r() * 12, 5 + r() * 10, 14 + r() * 16, 4 + r() * 6].map(Math.round).reduce(function (a, b) { return a + b; }) }; });
  var LONG = P.LONG = { n: 480, sessions: 8, run: { n: 142, miss: 0.38 }, still: { n: 338, miss: 0.18 }, next: 960 };
  /* Kiểu hỏng của các buổi trước: chia theo đúng luật của buổi ví dụ, mỗi cú hỏng ra ngoài hoặc vướng lưới như nhau. */
  LONG.misses = Math.round(LONG.run.n * LONG.run.miss + LONG.still.n * LONG.still.miss);
  LONG.net = Kit.viz.range(LONG.misses).filter(function () { return r() < 0.5; }).length;

  /* ---------- Đếm ---------- */
  P.isMiss = function (s) { return s.out === 'net' || s.out === 'out'; };
  P.forehands = function () { return S.filter(function (s) { return s.kind === 'forehand'; }); };
  function clear(s) { return s.run < 1 || s.run >= 2; }      // rõ là đứng hoặc chạy
  /** Cú thuận tay chưa chấm; cú dùng được cho câu “hỏng khi nào” đứng trước. */
  P.open = function () { var a = P.forehands().filter(function (s) { return !s.out; }); return a.filter(clear).concat(a.filter(function (s) { return !clear(s); })); };
  P.tally = function (a) {
    var o = { all: a.length, in: 0, out: 0, net: 0, unsure: 0, missing: 0 };
    a.forEach(function (s) { o[s.out || 'missing']++; });
    o.done = o.all - o.missing; o.known = o.done - o.unsure;
    return o;
  };
  /** Vạch của vòng: [{n, miss}] mỗi phút, và phút có Mark. */
  P.ticks = function () {
    return Kit.viz.range(P.MINUTES).map(function (m) { var a = S.filter(function (s) { return Math.floor(s.t / 60) === m; }); return { n: a.length, miss: a.filter(P.isMiss).length }; });
  };
  P.marks = function () { return S.filter(function (s) { return s.flag; }).map(function (s) { return Math.floor(s.t / 60); }); };
  /** Buổi ví dụ góp gì cho câu “hỏng khi nào”. Buổi chấm chưa tới 80% số cú dùng được thì chưa tính cú nào. */
  P.report = function () {
    var use = P.forehands().filter(clear), done = use.filter(function (s) { return s.out; }), known = done.filter(function (s) { return s.out !== 'unsure'; });
    var running = known.filter(function (s) { return s.run >= 2; }).length, both = running && running < known.length, full = both && done.length >= 0.8 * use.length, all = P.tally(P.forehands());
    return { n: full ? known.length : 0, run: full ? running : 0, still: full ? known.length - running : 0, sessions: full ? 1 : 0, unfinished: both && !full ? known.length : 0, unsure: all.unsure, done: all.done, tooUnsure: all.unsure > 0.1 * all.done };
  };
});
