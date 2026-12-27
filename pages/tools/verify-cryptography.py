#!/usr/bin/env python3
"""Tính lại các con số của page Cryptography và đối chiếu với chữ trong pages/data/cryptography.json. Lệch thì in ra, mã thoát 1.

Chạy: python3 pages/tools/verify-cryptography.py. Chỉ cần thư viện chuẩn.
AES, SHA-256 của hình do bộ ngành kiểm: node common/ui/fields/cryptography/tools/check.cjs. Số lần va chạm ở hình lab-bday là đo ngẫu nhiên.
"""
import hashlib
import hmac
import json
import math
import re
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
DATA = json.loads((PAGES / 'data/cryptography.json').read_text(encoding='utf-8'))
RAW = json.dumps(DATA, ensure_ascii=False)
JS = {n: (PAGES / f'js/cryptography-{n}.js').read_text(encoding='utf-8') for n in ('oracle', 'dlog', 'rsa-holes', 'zero-knowledge')}
bad = []


def ok(name, cond):
    if not cond:
        bad.append(name)


def says(text, cond=True):
    """Trang có nguyên văn `text`, và phép tính `cond` đúng."""
    ok(f'không thấy trên trang: {text}', text.replace('\\', '\\\\') in RAW)
    ok(f'tính lại không khớp: {text}', cond)


def find(ident, node=DATA):
    if isinstance(node, dict):
        if node.get('id') == ident:
            return node
        node = list(node.values())
    if isinstance(node, list):
        for x in node:
            r = find(ident, x)
            if r:
                return r


def is_prime(n):
    return n > 1 and all(n % d for d in range(2, math.isqrt(n) + 1))


# Thông điệp, one-time pad, lật bit
M = 'CHUYEN 100000 CHO BOB'
says('21 ký tự', len(M) == 21)
rows = {r['id']: r for r in find('lab-two-time')['data']['rows']}
ok('hai thông điệp dài bằng nhau', len(rows['m1']['text']) == len(rows['m2']['text']) == 21)
flip = {r['id']: r for r in find('lab-flip')['data']['rows']}
ok('lật bit: đoán = câu gửi, muốn = 900000', flip['o']['text'] == M and flip['w']['text'] == M.replace('100000', '900000'))
ok('viz-aes: đúng một khối', find('viz-aes')['data']['text'] == M[:16])

# Giới hạn sinh nhật
p23 = 1 - math.prod((365 - i) / 365 for i in range(23))
says('50.7%', round(p23 * 100, 1) == 50.7)
says('1.25 · 2^(n/2)', round(math.sqrt(math.pi / 2), 2) == 1.25)
says('1.18 · 2^(n/2)', round(math.sqrt(2 * math.log(2)), 2) == 1.18)
says('321 lần', round(math.sqrt(math.pi / 2 * 2**16)) == 321)
says('$2^{48}$ khối, khoảng 4 PB', 2**48 * 16 == 4 * 2**50 and 2 * 48 - 128 == -32)
says('$2^{16}$ khối, 512 KB', 2**16 * 8 == 512 * 2**10 and 2 * 16 - 64 == -32)
says('quanh $2^{32}$ khối, 32 GB', 2**32 * 8 == 32 * 2**30)
says('tối đa khoảng 64 GB', round((2**32 - 2) * 16 / 2**30) == 64)
says('256 \\times 16 = 4096', 256 * 16 == 4096)

# Padding oracle: dựng lại số câu hỏi không cần, chỉ kiểm cỡ
says('khoảng 4,000 câu hỏi', 3500 < 32 * 128 < 4500)
says('byte `36` lặp lại')
says('byte `5c` lặp lại')
k, msg = b'k', b'm'
inner = hashlib.sha256(bytes(b ^ 0x36 for b in k.ljust(64, b'\0')) + msg).digest()
ok('công thức HMAC', hashlib.sha256(bytes(b ^ 0x5c for b in k.ljust(64, b'\0')) + inner).digest() == hmac.new(k, msg, 'sha256').digest())

# Diffie–Hellman, logarit rời rạc
dh = find('lab-dh')['data']
ok('lab-dh', is_prime(dh['p']) and pow(pow(dh['g'], dh['a'], dh['p']), dh['b'], dh['p']) == pow(pow(dh['g'], dh['b'], dh['p']), dh['a'], dh['p']))
says('chỉ cần 9 hàng', dh['a'].bit_length() == 9)
says('19^6 \\bmod 23 = 2', pow(19, 6, 23) == 2 and pow(5, 15, 23) == 19)
says('5^6 \\bmod 23 = 8', pow(5, 6, 23) == 8)
says('8^{15} \\bmod 23 = 2', pow(8, 15, 23) == 2)
for step in find('viz-mitm')['data']['steps']:
    for b, e, n, r in re.findall(r'(\d+)\^(\d+) mod (\d+) = (\d+)', step['text']):
        ok(f'viz-mitm {b}^{e} mod {n}', pow(int(b), int(e), int(n)) == int(r))
ok('viz-mitm g^m', pow(5, 13, 23) == 21)
pairs = [(int(a), int(b)) for a, b in re.findall(r'\[(\d{4,}), (\d+)\]', JS['dlog'])]
ok('viz-dlog có bốn số nguyên tố', len(pairs) == 4)
for p, g in pairs:
    fs = [q for q in range(2, 4000) if (p - 1) % q == 0 and is_prime(q)]
    rest = p - 1
    for q in fs:
        while rest % q == 0:
            rest //= q
    fs += [rest] if rest > 1 else []
    ok(f'viz-dlog: {g} sinh ra cả nhóm mod {p}', is_prime(p) and all(pow(g, (p - 1) // q, p) != 1 for q in fs))
P = 15485863
says('7.7 triệu bước', round(P / 2e6, 1) == 7.7)
says('7,900 bước', round(2 * math.isqrt(P), -2) == 7900)
says('tối đa 48 phép nhân', 2 * P.bit_length() == 48)
says('$2^{266}$', round(80 * math.log2(10)) == 266)
says('1 / 355', round(1024 * math.log(2) / 2) == 355)
says('6 phép nhân thay vì 24', bin(25)[2:] == '11001' and 4 + 2 == 6)

# RSA
r = find('lab-rsa')['data']
N, phi = r['p'] * r['q'], (r['p'] - 1) * (r['q'] - 1)
d = pow(r['e'], -1, phi)
says('N = 3{,}233', N == 3233)
ok('viz-rsa-holes: N, E, D', f'N = {N}, E = {r["e"]}, D = {d}' in JS['rsa-holes'])
ok('viz-rsa-holes: PIN không trùng bản mã, giải mã ra t·m', len({pow(m, r['e'], N) for m in range(100)}) == 100
   and all(pow(pow(m, r['e'], N) * pow(t, r['e'], N) % N, d, N) == m * t % N for m in range(100) for t in range(2, 10)))
sizes = [row for row in find('s-nt')['blocks'] if isinstance(row, dict) and row.get('head', [''])[0] == 'Security level'][0]['rows']
ok('khoá RSA dài gấp năm từ 128 lên 256', int(sizes[4][2].replace(',', '')) / int(sizes[2][2].replace(',', '')) == 5)
ok('khoá elliptic dài gấp đôi mức an toàn', all(int(x[3]) == 2 * int(x[0].split()[0]) for x in sizes))

# ElGamal, sigma protocol
e = find('viz-elgamal')['data']
u, h = pow(e['g'], e['r'], e['p']), pow(e['g'], e['x'], e['p'])
ok('viz-elgamal', is_prime(e['p']) and e['m'] * pow(h, e['r'], e['p']) * pow(u, -e['x'], e['p']) % e['p'] == e['m'])
ok('viz-sigma', pow(2, 7, 23) == 13 and pow(2, 4, 23) == 16 and (4 + 5 * 7) % 11 == 6 and pow(2, 6, 23) == 16 * pow(13, 5, 23) % 23 == 18 and pow(2, 11, 23) == 1)

# Đường cong, Shamir, tô ba màu
c = find('lab-ec')['data']
ok('lab-ec: P, Q nằm trên đường cong', is_prime(c['p']) and all((y * y - x**3 - c['a'] * x - c['b']) % c['p'] == 0 for x, y in (c['P'], c['Q'])))
s = find('lab-shamir')['data']
ok('lab-shamir', is_prime(s['p']) and s['secret'] < s['p'] and len(s['use']) == s['k'] - 1)
says('từ 0 tới 250', s['p'] == 251)
says('còn 0.9%', round((8 / 9)**40 * 100, 1) == 0.9)
says('dưới 1% từ 40 vòng', (8 / 9)**40 < .01 <= (8 / 9)**39)
edges = [tuple(map(int, x)) for x in re.findall(r'\[(\d), (\d)\]', JS['zero-knowledge'])]
honest, cheat = ([int(x) for x in re.search(n + r' = \[([\d, ]+)\]', JS['zero-knowledge'])[1].split(',')] for n in ('HONEST', 'CHEAT'))
ok('lab-zk: 9 cạnh, cách tô thật đúng, cách gian hỏng một cạnh', len(edges) == 9 and all(honest[a] != honest[b] for a, b in edges) and sum(cheat[a] == cheat[b] for a, b in edges) == 1)

for b in bad:
    print('✗', b)
print(f'verify-cryptography: {len(bad)} chỗ lệch' if bad else 'verify-cryptography: mọi số khớp')
sys.exit(1 if bad else 0)
