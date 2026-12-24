/* fields/cryptography/js/calc.js — phần tính của bộ Cryptography, không đụng tới DOM: Kit.cryptoCalc. Kiểm bằng tools/check.cjs.
   CHỈ ĐỂ DẠY HỌC. Mã này chạy lâu hay mau tuỳ khoá (lộ khoá qua thời gian), không được dùng cho sản phẩm thật.
   Byte là Array số 0…255; số lớn là BigInt.
   Chuỗi byte   utf8(s), text(b), hex(b), fromHex(s) (sai → null), xor(a, b), bits(b), flips(a, b) (số bit khác nhau), same(a, b), flip(b, i) (đổi bit thứ i, đếm từ trái)
   AES          (FIPS 197) SBOX, INV, xt(a) (nhân 02), gmul(a, b), schedule(key) → [khoá vòng 16 byte…], trace(key, block) → [{round, op, before, after, key}], enc(key, b), dec(key, b)
   Mode         (SP 800-38A, 38D) pad(b), unpad(b) (PKCS#7; sai → null), ecb, cbc, ctr, gcm: hàm mã hoá; unecb, uncbc: giải mã; ghash(H, aad, ct); inc32(b)
   SHA-256      (FIPS 180-4) sha(b), shaPad(độ dài, tính bằng byte) → byte đệm, shaBlocks(b) → [khối 64 byte…], shaIV, compress(H, khối), out(H) → 32 byte
   Mô-đun       mod(a, n), gcd, egcd(a, b) → {g, x, y, rows}, inv(a, n) (không có → null), pow(a, e, n), powSteps(a, e, n), isPrime(n), order(a, n)
   Đường cong   y² = x³ + ax + b: ecOn(P, C), ecAdd(P, Q, C), ecMul(k, P, C), ecPoints(C), ecOrder(P, C) với C = {a, b, p}, điểm [x, y] BigInt, null = O; ecReal(P, Q, a, trùng) trên số thực
   Shamir       poly(hệ số, x, p), lagrange([[x, y]…], p) → {secret, terms: [{x, y, l}]} */
Kit.define('crypto-calc', function () {
  'use strict';
  var X = {};
  function seq(n, fn) { var a = []; for (var i = 0; i < n; i++) a.push(fn(i)); return a; }

  /* ---- Byte ---- */
  X.utf8 = function (s) { return Array.from(new TextEncoder().encode(s)); };
  X.text = function (b) { return b.map(function (v) { return v >= 32 && v < 127 ? String.fromCharCode(v) : '·'; }).join(''); };
  X.hex = function (b, sep) { return b.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(sep || ''); };
  X.fromHex = function (s) { s = String(s).replace(/[\s:]|^0x/g, ''); return s.length % 2 || /[^0-9a-f]/i.test(s) ? null : (s.match(/../g) || []).map(function (h) { return parseInt(h, 16); }); };
  X.xor = function (a, b) { return a.slice(0, Math.min(a.length, b.length)).map(function (v, i) { return v ^ b[i]; }); };
  X.bits = function (v) { return ('0000000' + v.toString(2)).slice(-8); };
  function ones(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
  X.flips = function (a, b) { var n = 0; for (var i = 0; i < Math.max(a.length, b.length); i++) n += ones((a[i] || 0) ^ (b[i] || 0)); return n; };
  X.same = function (a, b) { return a.length === b.length && a.every(function (v, i) { return v === b[i]; }); };
  X.flip = function (b, i) { var c = b.slice(); c[i >> 3] ^= 128 >> (i & 7); return c; };
  function chunks(b, n) { var a = []; for (var i = 0; i < b.length; i += n) a.push(b.slice(i, i + n)); return a; }
  X.chunks = chunks;

  /* ---- AES ---- */
  X.xt = function (a) { return (a << 1 ^ (a & 128 ? 0x11b : 0)) & 255; };
  X.gmul = function (a, b) { var r = 0; while (b) { if (b & 1) r ^= a; a = X.xt(a); b >>= 1; } return r; };
  /* S-box tính từ định nghĩa: nghịch đảo trong GF(2⁸), rồi biến đổi affine với hằng số 63. */
  X.SBOX = seq(256, function (a) {
    var v = 0; if (a) for (v = 1; X.gmul(a, v) !== 1;) v++;
    var r = 0x63; for (var i = 0; i < 5; i++) r ^= (v << i | v >> (8 - i)) & 255;
    return r;
  });
  X.INV = []; X.SBOX.forEach(function (v, i) { X.INV[v] = i; });
  X.schedule = function (key) {
    var nk = key.length / 4, n = 4 * (nk + 7), w = chunks(key, 4), rc = 1;
    for (var i = nk; i < n; i++) {
      var t = w[i - 1].slice();
      if (i % nk === 0) { t = [t[1], t[2], t[3], t[0]].map(function (v) { return X.SBOX[v]; }); t[0] ^= rc; rc = X.xt(rc); }
      else if (nk > 6 && i % nk === 4) t = t.map(function (v) { return X.SBOX[v]; });
      w.push(X.xor(w[i - nk], t));
    }
    return seq(nk + 7, function (r) { return [].concat(w[4 * r], w[4 * r + 1], w[4 * r + 2], w[4 * r + 3]); });
  };
  /* Trạng thái ghi theo cột: byte i nằm ở hàng i % 4, cột i / 4. */
  var M = [2, 3, 1, 1], IM = [14, 11, 13, 9];
  function mix(s, m) { return s.map(function (_, i) { var c = i - i % 4, v = 0; for (var k = 0; k < 4; k++) v ^= X.gmul(s[c + k], m[(k - i % 4 + 4) % 4]); return v; }); }
  X.sub = function (s) { return s.map(function (v) { return X.SBOX[v]; }); };
  X.shift = function (s) { return s.map(function (_, i) { return s[(i + 4 * (i % 4)) % 16]; }); };      // byte ở (r, c) đến từ (r, c + r)
  X.mix = function (s) { return mix(s, M); };
  X.trace = function (key, block) {
    var ks = X.schedule(key), last = ks.length - 1, s = block, out = [];
    function step(r, op, next) { out.push({ round: r, op: op, before: s, after: next, key: ks[r] }); s = next; }
    step(0, 'AddRoundKey', X.xor(s, ks[0]));
    for (var r = 1; r <= last; r++) {
      step(r, 'SubBytes', X.sub(s)); step(r, 'ShiftRows', X.shift(s));
      if (r < last) step(r, 'MixColumns', X.mix(s));
      step(r, 'AddRoundKey', X.xor(s, ks[r]));
    }
    return out;
  };
  function cipher(ks, s) {
    s = X.xor(s, ks[0]);
    for (var r = 1; r < ks.length; r++) { s = X.shift(X.sub(s)); if (r < ks.length - 1) s = mix(s, M); s = X.xor(s, ks[r]); }
    return s;
  }
  function decipher(ks, s) {
    for (var r = ks.length - 1; r > 0; r--) { s = X.xor(s, ks[r]); if (r < ks.length - 1) s = mix(s, IM); var t = []; s.forEach(function (v, i) { t[(i + 4 * (i % 4)) % 16] = X.INV[v]; }); s = t; }
    return X.xor(s, ks[0]);
  }
  X.enc = function (key, b) { return cipher(X.schedule(key), b); };
  X.dec = function (key, b) { return decipher(X.schedule(key), b); };

  /* ---- Mode ---- */
  X.pad = function (b) { var n = 16 - b.length % 16; return b.concat(seq(n, function () { return n; })); };
  X.unpad = function (b) { var n = b[b.length - 1]; return b.length && b.length % 16 === 0 && n > 0 && n < 17 && b.slice(-n).every(function (v) { return v === n; }) ? b.slice(0, -n) : null; };
  function flat(a) { return [].concat.apply([], a); }
  X.ecb = function (key, b) { var ks = X.schedule(key); return flat(chunks(b, 16).map(function (p) { return cipher(ks, p); })); };
  X.unecb = function (key, b) { var ks = X.schedule(key); return flat(chunks(b, 16).map(function (p) { return decipher(ks, p); })); };
  X.cbc = function (key, iv, b) { var ks = X.schedule(key); return flat(chunks(b, 16).map(function (p) { return iv = cipher(ks, X.xor(p, iv)); })); };
  X.uncbc = function (key, iv, b) { var ks = X.schedule(key); return flat(chunks(b, 16).map(function (c) { var p = X.xor(decipher(ks, c), iv); iv = c; return p; })); };
  function inc(b, n) { b = b.slice(); for (var i = 15; i > 15 - n; i--) { b[i] = b[i] + 1 & 255; if (b[i]) break; } return b; }
  X.inc32 = function (b) { return inc(b, 4); };      // GCM: chỉ 32 bit cuối chạy
  X.inc = function (b) { return inc(b, 16); };       // CTR trong SP 800-38A, phụ lục F.5: cả khối chạy
  X.ctr = function (key, ctr, b, step) { var ks = X.schedule(key); return flat(chunks(b, 16).map(function (p) { var o = X.xor(p, cipher(ks, ctr)); ctr = (step || X.inc)(ctr); return o; })); };
  function big(b) { return BigInt('0x' + (X.hex(b) || '0')); }
  function unbig(v, n) { return X.fromHex(('0'.repeat(2 * n) + v.toString(16)).slice(-2 * n)); }
  X.big = big; X.unbig = unbig;
  var R = 0xe1n << 120n;
  function ghmul(x, y) { var z = 0n; for (var i = 127n; i >= 0n; i--) { if (x >> i & 1n) z ^= y; y = y & 1n ? y >> 1n ^ R : y >> 1n; } return z; }
  X.ghash = function (H, aad, ct) {
    var h = big(H), y = 0n;
    function eat(b) { chunks(b, 16).forEach(function (c) { y = ghmul(y ^ big(c.concat(seq(16 - c.length, function () { return 0; }))), h); }); }
    eat(aad); eat(ct); eat(unbig(BigInt(aad.length * 8), 8).concat(unbig(BigInt(ct.length * 8), 8)));
    return unbig(y, 16);
  };
  /** GCM với IV 12 byte → {ct, tag}. */
  X.gcm = function (key, iv, b, aad) {
    var j = iv.concat([0, 0, 0, 1]), ct = X.ctr(key, X.inc32(j), b, X.inc32);
    return { ct: ct, tag: X.gcmTag(key, iv, ct, aad) };
  };
  X.gcmTag = function (key, iv, ct, aad) { return X.xor(X.ghash(X.enc(key, seq(16, function () { return 0; })), aad || [], ct), X.enc(key, iv.concat([0, 0, 0, 1]))); };

  /* ---- SHA-256: hằng số là 32 bit đầu phần lẻ của căn bậc hai, bậc ba các số nguyên tố đầu ---- */
  function root(n, k) { var lo = 0n, hi = 1n << 40n, t = BigInt(n) << BigInt(32 * k); while (hi - lo > 1n) { var m = lo + hi >> 1n; if (m ** BigInt(k) <= t) lo = m; else hi = m; } return Number(lo & 0xffffffffn); }
  var P = []; for (var q = 2; P.length < 64; q++) if (P.every(function (d) { return q % d; })) P.push(q);
  var K = P.map(function (n) { return root(n, 3); });
  X.shaIV = P.slice(0, 8).map(function (n) { return root(n, 2); });
  function rr(x, n) { return x >>> n | x << 32 - n; }
  X.compress = function (H, block) {
    var w = chunks(block, 4).map(function (c) { return (c[0] << 24 | c[1] << 16 | c[2] << 8 | c[3]) >>> 0; }), s = H.slice(), i;
    for (i = 16; i < 64; i++) w[i] = w[i - 16] + (rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 7] + (rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ w[i - 2] >>> 10) >>> 0;
    for (i = 0; i < 64; i++) {
      var a = s[0], e = s[4], t1 = s[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + (e & s[5] ^ ~e & s[6]) + K[i] + w[i] >>> 0, t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + (a & s[1] ^ a & s[2] ^ s[1] & s[2]) >>> 0;
      s = [t1 + t2 >>> 0, a, s[1], s[2], s[3] + t1 >>> 0, e, s[5], s[6]];
    }
    return s.map(function (v, k) { return v + H[k] >>> 0; });
  };
  X.shaPad = function (n) { return [128].concat(seq((119 - n % 64) % 64, function () { return 0; }), unbig(BigInt(n) * 8n, 8)); };
  X.shaBlocks = function (b) { return chunks(b.concat(X.shaPad(b.length)), 64); };
  X.out = function (H) { return flat(H.map(function (v) { return [v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255]; })); };
  X.state = function (d) { return chunks(d, 4).map(function (c) { return (c[0] << 24 | c[1] << 16 | c[2] << 8 | c[3]) >>> 0; }); };
  X.sha = function (b) { return X.out(X.shaBlocks(b).reduce(X.compress, X.shaIV)); };

  /* ---- Số học mô-đun ---- */
  X.mod = function (a, n) { var r = a % n; return r < 0n ? r + n : r; };
  X.gcd = function (a, b) { while (b) { var t = a % b; a = b; b = t; } return a < 0n ? -a : a; };
  /** rows: [{a, b, q, r}…] của phép chia Euclid; x, y: a·x + b·y = g. */
  X.egcd = function (a, b) {
    var rows = [], x0 = 1n, x1 = 0n, y0 = 0n, y1 = 1n, t;
    while (b) { var q = a / b, r = a % b; t = x0 - q * x1; x0 = x1; x1 = t; t = y0 - q * y1; y0 = y1; y1 = t; rows.push({ a: a, b: b, q: q, r: r, x: x0, y: y0 }); a = b; b = r; }
    return { g: a, x: x0, y: y0, rows: rows };
  };
  X.inv = function (a, n) { var e = X.egcd(X.mod(a, n), n); return e.g === 1n ? X.mod(e.x, n) : null; };
  X.pow = function (a, e, n) { var r = 1n % n; a = X.mod(a, n); while (e > 0n) { if (e & 1n) r = r * a % n; a = a * a % n; e >>= 1n; } return r; };
  /** Bình phương và nhân, đọc số mũ từ bit thấp: [{i, bit, sq (a^(2^i)), acc (tích tới lúc này)}]. */
  X.powSteps = function (a, e, n) { var r = 1n % n, out = [], i = 0; a = X.mod(a, n); while (e > 0n || !i) { var b = e & 1n; if (b) r = r * a % n; out.push({ i: i++, bit: Number(b), sq: a, acc: r }); a = a * a % n; e >>= 1n; } return out; };
  X.isPrime = function (n) { if (n < 2n) return false; for (var d = 2n; d * d <= n; d++) if (n % d === 0n) return false; return true; };
  X.order = function (a, n) { a = X.mod(a, n); if (n < 2n || X.gcd(a, n) !== 1n) return null; for (var k = 1n, v = a; v !== 1n; k++) v = v * a % n; return k; };

  /* ---- Đường cong elliptic ---- */
  X.ecOn = function (P, C) { return P === null || X.mod(P[1] * P[1] - P[0] * P[0] * P[0] - C.a * P[0] - C.b, C.p) === 0n; };
  X.ecSlope = function (P, Q, C) { return P[0] === Q[0] ? X.mod((3n * P[0] * P[0] + C.a) * X.inv(2n * P[1], C.p), C.p) : X.mod((Q[1] - P[1]) * X.inv(Q[0] - P[0], C.p), C.p); };
  X.ecAdd = function (P, Q, C) {
    if (!P) return Q; if (!Q) return P;
    if (P[0] === Q[0] && X.mod(P[1] + Q[1], C.p) === 0n) return null;
    var s = X.ecSlope(P, Q, C), x = X.mod(s * s - P[0] - Q[0], C.p);
    return [x, X.mod(s * (P[0] - x) - P[1], C.p)];
  };
  X.ecMul = function (k, P, C) { var R = null; while (k > 0n) { if (k & 1n) R = X.ecAdd(R, P, C); P = X.ecAdd(P, P, C); k >>= 1n; } return R; };
  X.ecPoints = function (C) { var out = [], sq = {}, x, y; for (y = 0n; y < C.p; y++) { var s = y * y % C.p; (sq[s] = sq[s] || []).push(y); } for (x = 0n; x < C.p; x++) (sq[X.mod(x * x * x + C.a * x + C.b, C.p)] || []).forEach(function (v) { out.push([x, v]); }); return out; };
  X.ecOrder = function (P, C) { for (var k = 1n, Q = P; Q; k++) Q = X.ecAdd(Q, P, C); return k; };
  /** Trên số thực. P, Q: [x, y]; dbl: lấy tiếp tuyến tại P. → {s, R: giao điểm thứ ba, S: tổng} hoặc {O: true}. */
  X.ecReal = function (P, Q, a, dbl) {
    var up = Math.abs(P[0] - Q[0]) < 1e-9;
    if (dbl ? Math.abs(P[1]) < 1e-9 : up) return { O: true };
    var s = dbl ? (3 * P[0] * P[0] + a) / (2 * P[1]) : (Q[1] - P[1]) / (Q[0] - P[0]), x = s * s - P[0] - (dbl ? P[0] : Q[0]), y = P[1] + s * (x - P[0]);
    return { s: s, R: [x, y], S: [x, -y] };
  };

  /* ---- Shamir ---- */
  X.poly = function (c, x, p) { return c.reduceRight(function (s, v) { return X.mod(s * x + v, p); }, 0n); };
  X.lagrange = function (pts, p) {
    var terms = pts.map(function (a) { var l = 1n; pts.forEach(function (b) { if (b !== a) l = X.mod(l * b[0] * X.inv(b[0] - a[0], p), p); }); return { x: a[0], y: a[1], l: l }; });
    return { secret: terms.reduce(function (s, t) { return X.mod(s + t.y * t.l, p); }, 0n), terms: terms };
  };
  return X;
});
