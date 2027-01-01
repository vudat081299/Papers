/* pages/js/tennis-tracking-phone-data.js — dữ liệu và phép đếm của viz-phone-app: window.TENNIS.phone, không vẽ gì.
   Chỗ đứng lấy từ TENNIS_MEASURED.court (một iPhone, video thật). Loại cú, kết quả, tốc độ chạy, kiểu đánh, số của các buổi trước là ví dụ.
   Luật chọn, luật đếm theo tennis-tracking/docs/SPEC.md mục 4: Lời khuyên. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var T = window.TENNIS, V = Kit.viz, D = T.device, R = window.TENNIS_MEASURED.court.rows, fig = document.getElementById('viz-phone-app');
  if (!fig) return;
  /* SCREEN: tên màn → hàm trả các phần tử; st: màn đang mở và lựa chọn trên từng màn. each: chấm từng cú thay vì chỉ bấm cú hỏng (hình không tự chạy thì phải thế). */
  var P = T.phone = { fig: fig, SCREEN: {}, ENOUGH: 30, st: { screen: 'home', many: false, kind: 'forehand', result: 'all', picked: null, filter: 'all', email: null, sends: false, saves: false, spot: [-6, 10.97], opt: {}, pace: 1, each: V.reduced } };
  /** Nhịp gửi trực tiếp: tên, và hình trễ bao nhiêu giây trong ví dụ (một nhịp rưỡi cộng 0,1 giây gói đi; nhịp 0,2 thì 0,5 giây). */
  P.PACES = [['0,2', '0,5'], ['1', '1,6'], ['2', '3,1'], ['5', '7,6']];
  /** Chữ trên màn hình app: trường texts của khối viz; %a, %b, %c là số điền vào. */
  P.say = function (key, a, b, c) { return V.ui.text(fig, key).textContent.replace('%a', a).replace('%b', b).replace('%c', c); };
  function list(key) { return P.say(key).split(' | '); }
  function names(key) { var o = {}; list(key).forEach(function (t, i) { o[D.KINDS[i]] = t; }); return o; }
  P.KIND = names('kinds'); P.SHORT = names('kinds-short'); P.ZONES = list('zones');
  P.OUT = [['in', 'Vào', 'check'], ['out', 'Ngoài', 'out'], ['net', 'Lưới', 'net'], ['unsure', 'Không rõ', 'unsure']];
  P.NAME = { in: 'Vào', out: 'Ngoài', net: 'Lưới', unsure: 'Không rõ' };
  P.GROUND = D.KINDS.slice(0, 4);

  /** Vùng đứng: trong sân, 0–1 m, 1–2 m, hơn 2 m sau vạch. */
  P.zone = function (deep) { return deep < 0 ? 0 : deep < 1 ? 1 : deep < 2 ? 2 : 3; };
  P.metres = function (deep) { return (deep <= 0 ? 'trong sân ' : 'sau vạch cuối ') + Math.abs(deep).toFixed(1) + ' m'; };
  P.percent = function (v) { return Math.round(v * 100) + '%'; };

  /* ---------- Buổi ví dụ: 88 cú ---------- */
  var r = T.rng(21), S = P.S = [], sec = 14, RISK = [0.18, 0.18, 0.36, 0.34];
  var seen = V.range(R.length).filter(function (i) { var q = R[i], p; if (q.length !== 5 || i < 4 || i > R.length - 5) return false; p = T.apply(T.CAMERA, [q[1], q[2]]); return p[0] > 260 && p[0] < 1660; });
  var BACK = seen.filter(function (i) { return R[i][1] - T.L > -2.4; }), FRONT = seen.filter(function (i) { return R[i][1] - T.L <= -2.4; });
  function shuffled(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  var kinds = shuffled([].concat.apply([], [41, 36, 3, 2, 5, 1].map(function (n, k) { return V.range(n).map(function () { return D.KINDS[k]; }); })));
  var rally = 0, used = {};
  kinds.forEach(function (kind, i) {
    var from = /volley/.test(kind) ? FRONT : BACK, k = used[from === BACK] = (used[from === BACK] || 0) + 1, at = from[(k * 23 + 7) % from.length], q = R[at], deep = q[1] - T.L;
    rally = rally > 0 ? rally - 1 : 3 + Math.floor(r() * 5);
    sec += rally ? 5 + Math.round(r() * 4) : 19 + Math.round(r() * 20);
    var way = kind === 'forehand' ? k % 6 === 4 ? 'B' : 'A' : null, base = { overhead: 1550, fvolley: 820, bvolley: 820 }[kind] || (way === 'B' ? 780 : 1180), run = kind === 'overhead' ? r() * 0.6 : r() * 3.4;
    S.push({ id: i, row: at, t: sec, kind: kind, by: kind === 'unknown' ? 'app chưa chắc loại' : 'app đoán loại', x: q[1], y: q[2], deep: deep, run: run, flag: false, way: way, dps: Math.round(base + (r() + r() - 1) * 330 + 160), snap: (r() - 0.5) * 0.05,
      out: r() < RISK[P.zone(deep)] + (run >= 2 ? 0.08 : 0) ? (r() < 0.5 ? 'net' : 'out') : 'in' });
  });
  function own(kind) { return S.filter(function (s) { return s.kind === kind; }); }
  /* Một cú đi khác mọi kiểu, một cú đánh dấu, hai cú không rõ. Vài cú cuối của mỗi loại chưa chấm: tám cú thuận, trái, vô-lê và ba cú khác. */
  function isMiss(s) { return s.out === 'net' || s.out === 'out'; }
  P.isMiss = isMiss;
  var fh = own('forehand'), lost = fh.filter(isMiss);
  lost[1].way = 'odd'; lost[2].flag = true; fh[9].out = 'unsure'; own('backhand')[12].out = 'unsure';
  [['forehand', 4], ['backhand', 2], ['fvolley', 1], ['bvolley', 1], ['overhead', 2], ['unknown', 1]].forEach(function (q) { own(q[0]).slice(-q[1]).forEach(function (s) { s.out = null; }); });
  P.MINUTES = Math.ceil(sec / 60);

  /** Nhịp tim ví dụ ở giây t của buổi: lên dần khi đánh, xuống khi nghỉ. */
  P.bpm = function (t) { return Math.round(110 + 34 * (1 - Math.exp(-t / 240)) + 9 * Math.sin(t / 61) + 3 * Math.sin(t / 17)); };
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
  var IN = { forehand: [0.72, 0.69, 0.74, 0.66, 0.73, 0.7, 0.75, 0.67], backhand: [0.65, 0.6, 0.66, 0.62, 0.68, 0.59, 0.64, 0.61] };
  P.PAST = list('past').map(function (day, k) { return { day: day, ago: AGO[k], n: 84 + Math.round(r() * 22), rate: IN.forehand[k] }; });
  /* Tám buổi ấy cộng lại, theo bốn vùng đứng: [số cú rõ kết quả, số cú hỏng]. usable: cú thuận tay rõ là đang chạy hoặc đã đứng lại. */
  P.LONG = { sessions: 8, zones: { forehand: [[102, 24], [104, 23], [118, 48], [28, 8]], backhand: [[80, 28], [84, 31], [84, 33], [24, 8]] }, others: [64, 18], out: 55, net: 48, usable: 264 };

  /* ---------- Đếm ---------- */
  P.ground = function () { return S.filter(function (s) { return P.GROUND.indexOf(s.kind) >= 0; }); };
  P.forehands = function () { return own('forehand'); };
  function clear(s) { return s.run < 1 || s.run >= 2; }      // rõ là đứng hoặc chạy
  /** Cú thuận, trái, vô-lê chưa chấm: từng loại một, vì một loại chỉ được tính khi gần chấm xong. */
  P.open = function () { return [].concat.apply([], P.GROUND.map(own)).filter(function (s) { return !s.out; }); };
  /** Còn thiếu chừng mấy cú rõ kết quả thì lời khuyên mới đủ chắc; loại cú nào chấm chưa tới 80% thì chưa tính. Chỉ dùng khi xem một buổi. */
  P.TOLD = 960;
  P.toGo = function () { return P.TOLD - P.GROUND.reduce(function (sum, kind) { var t = P.tally(own(kind)); return sum + (t.all && t.done >= 0.8 * t.all ? t.known : 0); }, 0); };
  P.tally = function (a) {
    var o = { all: a.length, in: 0, out: 0, net: 0, unsure: 0, missing: 0 };
    a.forEach(function (s) { o[s.out || 'missing']++; });
    o.done = o.all - o.missing; o.known = o.done - o.unsure;
    return o;
  };
  /** Tỷ lệ vào sân của một loại: từ 30 cú rõ kết quả và đã chấm 80% số cú, chưa đủ thì null. */
  P.rate = function (kind) { var t = P.tally(own(kind)); return t.known >= P.ENOUGH && t.done >= 0.8 * t.all ? t.in / t.known : null; };
  P.rates = function () { return ['forehand', 'backhand'].map(function (k) { return { kind: k, n: own(k).length, value: P.rate(k), earlier: P.st.many ? IN[k].slice().reverse() : [] }; }); };
  /** Bốn vùng đứng của một loại: [{title, n, miss}]; long: cộng cả tám buổi trước. Buổi chưa chấm đủ loại ấy thì null. */
  P.zones = function (kind, long) {
    var a = own(kind), t = P.tally(a), old = long && P.st.many ? P.LONG.zones[kind] : null, now = t.done >= 0.8 * t.all;
    if (!now && !old) return null;
    return P.ZONES.map(function (title, z) {
      var here = now ? a.filter(function (s) { return P.zone(s.deep) === z && s.out && s.out !== 'unsure'; }) : [];
      return { title: title, n: here.length + (old ? old[z][0] : 0), miss: here.filter(isMiss).length + (old ? old[z][1] : 0) };
    }).filter(function (o) { return o.n; });
  };
  /** Ô mất nhiều bóng nhất, khi có chín buổi: thuận tay, 1–2 m sau vạch, so với cú thuận tay ở chỗ khác. */
  P.lost = function () {
    var z = P.zones('forehand', true), here = z.filter(function (o) { return o.title === P.ZONES[2]; })[0], rest = z.filter(function (o) { return o !== here; });
    function sum(k) { return rest.reduce(function (a, o) { return a + o[k]; }, 0); }
    var today = P.tally(P.ground()), L = P.LONG, old = L.zones.forehand.concat(L.zones.backhand, [L.others]).reduce(function (a, q) { return a + q[0]; }, 0);
    return { title: P.KIND.forehand + ', ' + here.title.toLowerCase(), n: here.n, miss: here.miss / here.n, others: sum('n'), otherMiss: sum('miss') / sum('n'), size: old + today.known, sessions: L.sessions + 1 };
  };
  /** Ba cú nên xem lại: mỗi lý do góp một cú, hết lượt thì quay lại từ đầu. Lý do “mất nhiều bóng nhất” chỉ có khi đã đủ buổi. */
  P.picks = function () {
    var late = S.slice().reverse(), miss = late.filter(isMiss), mine = miss.filter(function (s) { return s.kind === 'forehand' && P.zone(s.deep) === 2; });
    var pools = { marked: late.filter(function (s) { return s.flag; }), lost: P.st.many ? mine : [], odd: miss.filter(function (s) { return s.way === 'odd'; }), running: miss.filter(function (s) { return s.run >= 2; }).sort(function (a, b) { return b.run - a.run; }), miss: miss }, out = [];
    function has(s) { return out.some(function (p) { return p.s === s; }); }
    function take(why, s) { if (s && out.length < 3) out.push({ s: s, why: why }); }
    ['marked', 'lost', 'odd', 'running', 'miss'].forEach(function (why) {
      var s = pools[why].filter(function (x) { return !has(x); })[0];
      take(why, s);
      if (why === 'lost' && s) take('pair', S.filter(function (x) { return x.kind === s.kind && x.out === 'in' && P.zone(x.deep) === 2 && !has(x); }).sort(function (a, b) { return Math.abs(a.t - s.t) - Math.abs(b.t - s.t); })[0]);
    });
    return out;
  };
  /** Vạch của vòng: [{n, miss}] mỗi phút, và phút có Mark. */
  P.ticks = function () {
    return V.range(P.MINUTES).map(function (m) { var a = S.filter(function (s) { return Math.floor(s.t / 60) === m; }); return { n: a.length, miss: a.filter(isMiss).length }; });
  };
  P.marks = function () { return S.filter(function (s) { return s.flag; }).map(function (s) { return Math.floor(s.t / 60); }); };
  /** Buổi ví dụ góp gì cho câu “chạy thì có hỏng nhiều hơn không”. Buổi chấm chưa tới 80% số cú dùng được thì chưa tính cú nào. */
  P.report = function () {
    var use = P.forehands().filter(clear), done = use.filter(function (s) { return s.out; }), known = done.filter(function (s) { return s.out !== 'unsure'; });
    var running = known.filter(function (s) { return s.run >= 2; }).length, both = running && running < known.length, full = both && done.length >= 0.8 * use.length, all = P.tally(P.forehands());
    return { n: full ? known.length : 0, run: full ? running : 0, still: full ? known.length - running : 0, sessions: full ? 1 : 0, unfinished: both && !full ? known.length : 0, unsure: all.unsure, done: all.done, tooUnsure: all.unsure > 0.1 * all.done };
  };
});
