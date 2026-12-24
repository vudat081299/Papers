#!/usr/bin/env node
/* fields/cryptography/tools/check.cjs — kiểm phần tính của bộ Cryptography, không cần trình duyệt.
   node common/ui/fields/cryptography/tools/check.cjs   (thoát mã 1 khi có chỗ sai)
   Đối chiếu với OpenSSL (module crypto của Node) và, nếu máy có, hashlib + thư viện cryptography của Python:
   AES (FIPS 197), ECB / CBC / CTR (SP 800-38A), GCM (SP 800-38D), SHA-256 (FIPS 180-4), bội điểm P-256 và secp256k1; phần mô-đun, Shamir: thử vét cạn.
   Thêm: mọi khối JSON trong kits/cryptography.html, kits/data/cryptography.json, README.md, và các con số viết trong ví dụ giao thức. */
'use strict';
const fs = require('fs'), path = require('path'), nc = require('crypto'), { spawnSync } = require('child_process'), here = path.join(__dirname, '..'), root = path.join(here, '../../../..');
global.Kit = { define(n, f) { this[n.replace(/-(.)/g, (_, c) => c.toUpperCase())] = f(this); } };
require(path.join(here, 'js/calc.js'));
const X = Kit.cryptoCalc, bad = []; let n = 0;
function ok(c, m) { n++; if (!c) bad.push(m); }
function eq(a, b, m) { ok(String(a) === String(b), m + ': ' + a + ', phải là ' + b); }
const H = X.fromHex, hex = X.hex, rnd = (k) => [...nc.randomBytes(k)];
function ssl(mode, key, iv, data, o = {}) {
  const c = nc.createCipheriv('aes-' + key.length * 8 + '-' + mode, Buffer.from(key), iv && Buffer.from(iv));
  if (o.raw) c.setAutoPadding(false);
  if (o.aad) c.setAAD(Buffer.from(o.aad));
  const out = [...c.update(Buffer.from(data)), ...c.final()];
  return mode === 'gcm' ? { ct: out, tag: [...c.getAuthTag()] } : out;
}

/* ---- Vector trong chuẩn; mỗi vector so cả với OpenSSL để chắc là chép đúng ---- */
[['FIPS 197 B', '2b7e151628aed2a6abf7158809cf4f3c', '3243f6a8885a308d313198a2e0370734', '3925841d02dc09fbdc118597196a0b32'],
  ['FIPS 197 C.1', '000102030405060708090a0b0c0d0e0f', '00112233445566778899aabbccddeeff', '69c4e0d86a7b0430d8cdb78070b4c55a'],
  ['FIPS 197 C.2', '000102030405060708090a0b0c0d0e0f1011121314151617', '00112233445566778899aabbccddeeff', 'dda97ca4864cdfe06eaf70a0ec0d7191'],
  ['FIPS 197 C.3', '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f', '00112233445566778899aabbccddeeff', '8ea2b7ca516745bfeafc49904b496089']].forEach(([m, k, p, c]) => {
  eq(hex(ssl('ecb', H(k), null, H(p), { raw: 1 })), c, m + ', OpenSSL'); eq(hex(X.enc(H(k), H(p))), c, m); eq(hex(X.dec(H(k), H(c))), p, m + ', giải mã');
  const t = X.trace(H(k), H(p)), nr = H(k).length / 4 + 6;
  eq(hex(t[t.length - 1].after), c, m + ', từng bước');
  ok(t.every((s, i) => !i || String(s.before) === String(t[i - 1].after)), m + ': bước sau nối bước trước'); ok(!t.some((s) => s.round === nr && s.op === 'MixColumns'), m + ': vòng cuối không có MixColumns');
});
eq(new Set(X.SBOX).size, 256, 'S-box là một hoán vị'); eq([0x00, 0x53, 0xff].map((v) => hex([X.SBOX[v]])), '63,ed,16', 'S-box[00, 53, ff]');
/* MixColumns: nhân tiếp với ma trận nghịch đảo phải về trạng thái cũ */
for (let i = 0; i < 50; i++) { const s = rnd(16), M = [14, 11, 13, 9], back = X.mix(s).map((_, j, a) => { const c = j - j % 4; let v = 0; for (let k = 0; k < 4; k++) v ^= X.gmul(a[c + k], M[(k - j % 4 + 4) % 4]); return v; }); eq(hex(back), hex(s), 'InvMixColumns(MixColumns)'); }
const K = H('2b7e151628aed2a6abf7158809cf4f3c'), P4 = H('6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411e5fbc1191a0a52eff69f2445df4f9b17ad2b417be66c3710'), IV = H('000102030405060708090a0b0c0d0e0f'), CT = H('f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff');
[['SP 800-38A F.1.1 ECB', X.ecb(K, P4), ssl('ecb', K, null, P4, { raw: 1 }), '3ad77bb40d7a3660a89ecaf32466ef97'], ['SP 800-38A F.2.1 CBC', X.cbc(K, IV, P4), ssl('cbc', K, IV, P4, { raw: 1 }), '7649abac8119b246cee98e9b12e9197d'], ['SP 800-38A F.5.1 CTR', X.ctr(K, CT, P4), ssl('ctr', K, CT, P4), '874d6191b620e3261bef6864990db6ce']].forEach(([m, a, b, first]) => { eq(hex(a), hex(b), m); eq(hex(a.slice(0, 16)), first, m + ', khối 1'); });
[['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'], ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'], ['abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq', '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1']].forEach(([s, d]) => { eq(nc.createHash('sha256').update(s).digest('hex'), d, 'SHA-256 OpenSSL "' + s + '"'); eq(hex(X.sha(X.utf8(s))), d, 'SHA-256 "' + s + '"'); });

/* ---- Ngẫu nhiên, so OpenSSL ---- */
for (let i = 0; i < 400; i++) {
  const key = rnd([16, 24, 32][i % 3]), iv = rnd(16), b = rnd(i % 150), aad = rnd(i % 41), m = 'ngẫu nhiên #' + i + ' ';
  if (i % 5 === 0) iv.fill(255, 1);      // bộ đếm tràn nhiều byte
  eq(hex(X.ecb(key, X.pad(b))), hex(ssl('ecb', key, null, b)), m + 'ECB'); eq(hex(X.unpad(X.unecb(key, X.ecb(key, X.pad(b))))), hex(b), m + 'ECB giải mã');
  eq(hex(X.cbc(key, iv, X.pad(b))), hex(ssl('cbc', key, iv, b)), m + 'CBC'); eq(hex(X.unpad(X.uncbc(key, iv, X.cbc(key, iv, X.pad(b))))), hex(b), m + 'CBC giải mã');
  eq(hex(X.ctr(key, iv, b)), hex(ssl('ctr', key, iv, b)), m + 'CTR');
  const g = X.gcm(key, iv.slice(0, 12), b, aad), w = ssl('gcm', key, iv.slice(0, 12), b, { aad }); eq(hex(g.ct) + hex(g.tag), hex(w.ct) + hex(w.tag), m + 'GCM');
  eq(hex(X.sha(b)), nc.createHash('sha256').update(Buffer.from(b)).digest('hex'), m + 'SHA-256');
}
/* Length extension: tính tiếp từ digest = băm thẳng */
for (let i = 0; i < 140; i += 7) { const a = rnd(i), glue = X.shaPad(i), add = rnd(11), full = a.concat(glue, add), go = X.chunks(add.concat(X.shaPad(full.length)), 64).reduce((s, b) => X.compress(s, b), X.state(X.sha(a))); eq(hex(X.out(go)), hex(X.sha(full)), 'length extension ' + i); }
/* Lật một bit: đúng như lời trong hình */
for (let i = 0; i < 40; i++) {
  const p = rnd(48), iv = rnd(16), bit = 128 + i, d = (a, b, k) => X.flips(a.slice(16 * k, 16 * k + 16), b.slice(16 * k, 16 * k + 16));
  const c = X.cbc(K, iv, p), q = X.uncbc(K, iv, X.flip(c, bit)), e = X.cbc(K, iv, X.flip(p, bit)); ok(d(p, q, 0) === 0 && d(p, q, 1) > 20 && d(p, q, 2) === 1, 'CBC giải mã, lật bit'); ok(d(c, e, 0) === 0 && d(c, e, 1) > 20 && d(c, e, 2) > 20, 'CBC mã hoá, lật bit');
  eq(X.flips(X.ctr(K, iv, X.flip(X.ctr(K, iv, p), bit)), p), 1, 'CTR lật bit'); const g = X.gcm(K, iv.slice(0, 12), p, []); ok(!X.same(X.gcmTag(K, iv.slice(0, 12), X.flip(g.ct, bit), []), g.tag), 'GCM: thẻ phải khác');
}

/* ---- Mô-đun ---- */
for (let m = 2n; m < 60n; m++) for (let a = 0n; a < m; a++) {
  let v = 1n % m; for (let k = 0n; k < 12n; k++) { eq(X.pow(a, k, m), v, 'pow'); v = v * a % m; }
  const inv = X.inv(a, m), brute = [...Array(Number(m)).keys()].find((x) => BigInt(x) * a % m === 1n % m); ok(inv == null ? brute === undefined : inv === BigInt(brute), 'nghịch đảo ' + a + ' mod ' + m);
  const s = X.powSteps(a, 45n, m); eq(s[s.length - 1].acc, X.pow(a, 45n, m), 'bình phương và nhân');
}
for (let i = 0; i < 300; i++) { const a = BigInt(nc.randomInt(1, 1e9)), b = BigInt(nc.randomInt(1, 1e9)), e = X.egcd(a, b); eq(a * e.x + b * e.y, e.g, 'egcd'); ok(e.rows.every((r) => r.a === r.q * r.b + r.r), 'hàng Euclid'); e.rows.slice(1).forEach((r, k) => eq(a * r.x + b * r.y, e.rows[k].r, 'cột hệ số')); }
eq([...Array(1000).keys()].filter((v) => X.isPrime(BigInt(v))).length, 168, 'số nguyên tố dưới 1000');

/* ---- Đường cong: so OpenSSL trên đường cong thật, rồi luật nhóm trên đường cong nhỏ ---- */
[['prime256v1', { p: 2n ** 256n - 2n ** 224n + 2n ** 192n + 2n ** 96n - 1n, a: -3n }], ['secp256k1', { p: 2n ** 256n - 2n ** 32n - 977n, a: 0n }]].forEach(([name, C]) => {
  const pub = (k) => { const e = nc.createECDH(name); e.setPrivateKey(Buffer.from(k.toString(16).padStart(64, '0'), 'hex')); const u = e.getPublicKey('hex'); return [BigInt('0x' + u.slice(2, 66)), BigInt('0x' + u.slice(66))]; };
  const G = pub(1n); C.a = X.mod(C.a, C.p); C.b = X.mod(G[1] ** 2n - G[0] ** 3n - C.a * G[0], C.p);
  [2n, 3n, 12345n, X.big(rnd(31))].forEach((k) => eq(X.ecMul(k, G, C), pub(k), name + ' × ' + k));
});
[[-2n, 2n, 97n], [0n, 7n, 79n], [2n, 3n, 23n]].forEach(([a, b, p]) => {
  const C = { a: X.mod(a, p), b, p }, L = X.ecPoints(C), N = BigInt(L.length + 1), same = (u, v) => String(u) === String(v);
  let cnt = 1; for (let x = 0n; x < p; x++) for (let y = 0n; y < p; y++) if (X.ecOn([x, y], C)) cnt++; eq(N, cnt, 'đếm điểm mod ' + p); ok((Number(p) + 1 - cnt) ** 2 <= 4 * Number(p), 'Hasse mod ' + p);
  L.slice(0, 20).forEach((P, i) => { const Q = L[(i * 7 + 3) % L.length], R = L[(i * 11 + 5) % L.length]; ok(X.ecOn(X.ecAdd(P, Q, C), C), 'tổng nằm trên đường cong'); ok(same(X.ecAdd(X.ecAdd(P, Q, C), R, C), X.ecAdd(P, X.ecAdd(Q, R, C), C)), 'kết hợp'); ok(X.ecMul(N, P, C) === null && N % BigInt(X.ecOrder(P, C)) === 0n, 'cấp của điểm'); });
});
{ const a = -2, b = 2, y = (x) => Math.sqrt(x ** 3 + a * x + b), r = X.ecReal([-1.6, y(-1.6)], [.6, y(.6)], a, false), t = X.ecReal([1.2, y(1.2)], [1.2, y(1.2)], a, true); [r, t].forEach((q) => ok(Math.abs(q.S[1] ** 2 - (q.S[0] ** 3 + a * q.S[0] + b)) < 1e-9, 'tổng trên số thực')); ok(X.ecReal([.5, 1], [.5, -1], a, false).O, 'đường thẳng đứng → O'); }

/* ---- Shamir: mọi nhóm k mảnh ra đúng bí mật; thiếu một mảnh thì mọi bí mật đều có đúng một đa thức ---- */
{ const p = 97n, c = [42n, 7n, 3n], S = [1n, 2n, 3n, 4n, 5n].map((x) => [x, X.poly(c, x, p)]); eq(S.map((s) => s[1]), '52,68,90,21,55', 'các mảnh');
  for (let m = 0; m < 32; m++) { const g = S.filter((_, i) => m >> i & 1); if (g.length >= 3) eq(X.lagrange(g, p).secret, 42n, 'Shamir'); }
  const hits = {}; for (let s = 0n; s < p; s++) for (let u = 0n; u < p; u++) { const v = X.mod(S[0][1] - s - u, p); if (X.poly([s, u, v], 3n, p) === S[2][1]) hits[s] = (hits[s] || 0) + 1; } ok(Object.keys(hits).length === 97 && Object.values(hits).every((v) => v === 1), 'thiếu một mảnh: mỗi bí mật một đa thức'); }

/* ---- Python ---- */
const cases = [...Array(60)].map((_, i) => { const key = rnd([16, 24, 32][i % 3]), iv = rnd(16), b = rnd(16 * (1 + i % 5)), g = X.gcm(key, iv.slice(0, 12), b, iv); return [key, iv, b, X.cbc(key, iv, b), X.ctr(key, iv, b), g.ct.concat(g.tag), X.sha(b)].map((v) => hex(v)); });
const py = spawnSync('python3', ['-c', `
import sys, json, hashlib
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms as A, modes as M
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
f = bytes.fromhex; bad = 0
def e(k, m, b): c = Cipher(A.AES(k), m).encryptor(); return c.update(b) + c.finalize()
for r in json.load(sys.stdin):
    k, iv, b, cbc, ctr, gcm, sha = map(f, r)
    bad += e(k, M.CBC(iv), b) != cbc or e(k, M.CTR(iv), b) != ctr or AESGCM(k).encrypt(iv[:12], b, iv) != gcm or hashlib.sha256(b).digest() != sha
print(bad)`], { input: JSON.stringify(cases), encoding: 'utf8' });
if (py.status === 0) eq(py.stdout.trim(), '0', 'Python cryptography, hashlib'); else console.log('  (bỏ qua Python: chưa cài thư viện cryptography)');

/* ---- Ví dụ trong trang ---- */
const M = (g, e, p) => Number(X.pow(BigInt(g), BigInt(e), BigInt(p)));
eq([M(5, 6, 23), M(5, 15, 23), M(19, 6, 23), M(8, 15, 23)], '8,19,2,2', 'Diffie–Hellman'); eq([M(5, 13, 23), M(21, 6, 23), M(8, 13, 23), M(21, 15, 23), M(19, 13, 23)], '21,18,18,7,7', 'kẻ đứng giữa');
eq([M(2, 7, 23), M(2, 4, 23), (4 + 5 * 7) % 11, M(2, 6, 23), 16 * M(13, 5, 23) % 23, X.order(2n, 23n)], '13,16,6,18,18,11', 'Schnorr');
const TLS = ['ClientHello', 'ServerHello', 'EncryptedExtensions', 'Certificate', 'CertificateVerify', 'Finished', 'Finished'];      // bắt tay đầy đủ, RFC 8446 mục 2
const blocks = [];
['kits/cryptography.html', 'common/ui/fields/cryptography/README.md'].forEach((f) => { const p = path.join(root, f); if (!fs.existsSync(p)) return; const s = fs.readFileSync(p, 'utf8'); for (const m of s.matchAll(/<figure class="k-viz k-crypto-(\w+)"[\s\S]*?<script type="application\/json">([\s\S]*?)<\/script>/g)) { try { blocks.push([f, m[1], JSON.parse(m[2])]); } catch (e) { bad.push(f + ' ' + m[1] + ': ' + e.message); } } });
(function walk(v) { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.type === 'data-figure' && /^crypto-/.test(v.name)) blocks.push(['bài mẫu', v.name.slice(7), v.data]); Object.values(v).forEach(walk); } })(JSON.parse(fs.readFileSync(path.join(root, 'kits/data/cryptography.json'), 'utf8')));
blocks.forEach(([f, name, d]) => {
  const at = f + ' ' + name;
  ok(fs.existsSync(path.join(here, 'js', name + '.js')), at + ': không có component này');
  if (d.key) ok([16, 24, 32].includes(H(d.key).length), at + ': độ dài khoá');
  if (name === 'curve' && d.p) ['P', 'Q'].forEach((k) => d[k] && ok(X.ecOn(d[k].map(BigInt), { a: BigInt(d.a), b: BigInt(d.b), p: BigInt(d.p) }), at + ': ' + k + ' không nằm trên đường cong'));
  if (name === 'shamir') ok(X.isPrime(BigInt(d.p)) && d.secret < d.p, at + ': p, secret');
  if (name === 'pubkey') ['p', 'q'].forEach((k) => d[k] && ok(X.isPrime(BigInt(d[k])), at + ': ' + k + ' không nguyên tố'));
  if (name === 'protocol' && JSON.stringify(d).includes('ClientHello')) { const s = d.steps.filter((x) => TLS.includes(x.name)); eq(s.map((x) => x.name), TLS, at + ': thứ tự TLS 1.3'); ok(s.every((x, i) => !!x.sealed === i > 1), at + ': từ sau ServerHello mọi thông điệp đều mã hoá');
    const app = d.steps.findIndex((x) => (x.learn || []).includes('application keys')), fin = d.steps.map((x, i) => x.name === 'Finished' ? i : -1).filter((i) => i >= 0);      // RFC 8446, mục 7.1: khoá dữ liệu gắn với bản ghi tới Finished của server
    ok(app > fin[0] && app < fin[1] && d.steps[fin[1]].sealed === 'handshake keys', at + ': khoá dữ liệu có sau Finished của server, Finished của client vẫn dùng khoá bắt tay'); }
});
ok(blocks.length > 0, 'không tìm thấy khối JSON nào');
console.log(bad.length ? bad.slice(0, 40).join('\n') + '\n' + bad.length + ' / ' + n + ' SAI' : 'Cryptography: ' + n + ' phép kiểm, ' + blocks.length + ' khối JSON, đều đúng');
process.exit(bad.length ? 1 : 0);
