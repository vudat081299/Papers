#!/usr/bin/env python3
"""Kiểm nốt nhạc của pages/jazz-piano-theory.html: mỗi nốt trang phát ra phải khớp nhãn trang viết.

  A. HÌNH NGHE: tên nốt ghi dưới bàn phím = nốt phát ra; hợp âm ghi trên hình chứa đủ các nốt đệm; bass đúng gốc hoặc nốt sau gạch chéo.
  B. CÂU TRONG BÀI: hợp âm nối, fill, nối bè, drop 2, block chords, bebop, bao vây, tritone sub, upper structures.
  C. KHO LICK, PHÒNG TẬP, HAI FORM: độ dài, bậc, gam chứa hợp âm, số ô.
  D. ĐIỆU TRỐNG: backbeat, slow rock, waltz; tỉ lệ swing 2 : 1 trong JS.
  E. BẢNG VÀ SỐ: gam, mode, quãng, "đúng ba hợp âm", tần số, comma, nốt mốc, thứ tự ô có dấu nhắc.
  F. LIÊN KẾT trong trang trỏ tới id có thật.

Chạy: python3 pages/tools/verify-jazz-piano-theory.py. Mã thoát 1 nếu có điều không khớp. Không cần mạng.
"""
import json
import math
import re
import sys
from pathlib import Path

PAGES = Path(__file__).resolve().parents[1]
RAW = (PAGES / 'data' / 'jazz-piano-theory.json').read_text(encoding='utf-8')
DOC = json.loads(RAW)
D = {k: json.loads((PAGES / 'data' / f'jazz-piano-theory-{k}.json').read_text(encoding='utf-8'))
     for k in ('demos', 'grooves', 'licks', 'jam', 'ear', 'notation', 'harmonize')}
CORE = (PAGES / 'js' / 'jazz-piano-theory-core.js').read_text(encoding='utf-8')
fails, checks = [], 0


def ok(cond, msg):
    global checks
    checks += 1
    if not cond:
        fails.append(msg)
    return bool(cond)


def walk(n):
    yield n
    for c in n.values() if isinstance(n, dict) else n if isinstance(n, list) else ():
        yield from walk(c)


LET, NAT = 'CDEFGAB', [0, 2, 4, 5, 7, 9, 11]
ACC = {'♯♯': 2, '♯': 1, '': 0, '♭': -1, '♭♭': -2}
Q = {'': [0, 4, 7], 'm': [0, 3, 7], '°': [0, 3, 6], 'dim': [0, 3, 6], 'aug': [0, 4, 8], '+': [0, 4, 8], 'sus2': [0, 2, 7], 'sus4': [0, 5, 7],
     '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], 'add9': [0, 4, 7, 2], '6/9': [0, 4, 7, 9, 2], 'maj7': [0, 4, 7, 11], 'maj9': [0, 4, 7, 11, 2],
     'm7': [0, 3, 7, 10], 'm9': [0, 3, 7, 10, 2], 'm11': [0, 3, 7, 10, 2, 5], 'm(maj7)': [0, 3, 7, 11], 'm7♭5': [0, 3, 6, 10], '°7': [0, 3, 6, 9], '7': [0, 4, 7, 10],
     '7♭9': [0, 4, 7, 10, 1], '7♯9': [0, 4, 7, 10, 3], '7♯11': [0, 4, 7, 10, 6], '7♭13': [0, 4, 7, 10, 8], '7alt': [0, 4, 10, 1, 3, 6, 8],
     '7sus4': [0, 5, 7, 10], '9': [0, 4, 7, 10, 2], '13': [0, 4, 7, 10, 2, 9], 'maj7♯11': [0, 4, 7, 11, 6]}
SYM = re.compile(r'^([A-G])([♯♭]?)(.*?)(?:/([A-G])([♯♭]?))?$')


def pc(name):
    m = re.match(r'^([A-G])(♯♯|♯|♭♭|♭|)$', name)
    return (NAT[LET.index(m[1])] + ACC[m[2]]) % 12 if m else None


def chord(sym):
    m = SYM.match(sym) if not sym.endswith('6/9') else re.match(r'^([A-G])([♯♭]?)(6/9)()()$', sym)
    if not m or m[3] not in Q:
        return None
    r = pc(m[1] + m[2])
    return {'sym': sym, 'r': r, 'pcs': {(r + x) % 12 for x in Q[m[3]]}, 'b': pc(m[4] + (m[5] or '')) if m[4] else r}


def nn(m):
    return ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][m % 12] + str(m // 12 - 1)


def opt(fig, k):
    return next(o for o in D['demos'][fig]['o'] if o['k'] == k)


def notes(o, kinds='m'):
    return [e[2] for e in o['ev'] if (e[4] if len(e) > 4 else 'p') in kinds]


# ── A. Hình nghe ──
LOCKED = 'viz-block-chords/Locked hands'      # bè dưới nhân đôi giai điệu, không phải bass
EARLY = 'viz-comping/Anticipation'            # hợp âm ô sau vào sớm nửa phách
for fig, F in D['demos'].items():
    for o in F['o']:
        w = f'{fig}/{o["label"]}'
        if 'n' in o:
            low = [x for x in o.get('drone', [])] if '+' in o.get('names', '') else []
            got = [n % 12 for n in low + o['n']]
            want = [pc(x) for x in re.findall(r'[A-G](?:♯♯|♯|♭♭|♭)?', o.get('names', ''))]
            ok(want == got, f'{w}: ghi {o.get("names")}, phát {[nn(n) for n in low + o["n"]]}')
            ok(set(o.get('hot', [])) <= set(o['n']), f'{w}: nốt tô đậm không nằm trong nốt phát')
            continue
        end = max(e[0] + e[1] for e in o['ev'])
        ok(end <= o['total'] + 1e-6, f'{w}: nốt cuối tắt ở phách {end}, hình dài {o["total"]}')
        ch = o.get('ch') or []
        for i, c in enumerate(ch):
            C = chord(c[1])
            if not ok(C, f'{w}: không đọc được hợp âm {c[1]}'):
                continue
            t0, t1 = c[0], ch[i + 1][0] if i + 1 < len(ch) else o['total']
            ev = [e for e in o['ev'] if t0 - 1e-6 <= e[0] < t1 - 1e-6]
            up = {n % 12 for e in ev if len(e) < 5 or e[4] == 'p' for n in (e[2] if isinstance(e[2], list) else [e[2]])}
            bs = [n % 12 for e in ev if len(e) > 4 and e[4] == 'b' for n in (e[2] if isinstance(e[2], list) else [e[2]])]
            if bs and w != LOCKED:
                ok(bs[0] == C['b'], f'{w}: {c[1]} ở phách {t0} có bass {nn(bs[0])}')
            odd = {(x - C['r']) % 12 for x in up - C['pcs']}
            okay = {2, 6} if re.search(r'[^j]7$', c[1]) else {2}          # bậc 9 trong voicing jazz; ♯11 trên dominant
            ok(w == EARLY or odd <= okay, f'{w}: {c[1]} ở phách {t0} có nốt lạ {[nn((x + C["r"]) % 12) for x in odd]}')

# ── B. Câu trong bài ──
def tops(o):
    return [max(e[2]) if isinstance(e[2], list) else e[2] for e in o['ev'] if (len(e) < 5 or e[4] == 'p')]


def dist(o):
    v = [sorted(e[2]) for e in o['ev'] if len(e) < 5 or e[4] == 'p']
    return sum(abs(a - b) for x, y in zip(v, v[1:]) for a, b in zip(x, y))


vl = [dist(o) for o in D['demos']['viz-voice-leading']['o']]
ok(vl == [42, 12], f'nối bè: quãng đường {vl}')
for x in vl:
    ok(re.search(rf'\b{x} nửa cung', RAW), f'nối bè: bài không ghi {x} nửa cung')
v = [sorted(e[2]) for e in opt('viz-rootless', 'r')['ev'] if len(e) < 5 or e[4] == 'p']
ok(max(abs(a - b) for x, y in zip(v, v[1:]) for a, b in zip(x, y)) <= 2, 'rootless: có ngón đi quá hai nửa cung')
ok(sorted([64, 67, 71, 74][:2] + [71 - 12, 74]) == opt('viz-voicings', 'd2')['n'], 'drop 2: phải là E G B D hạ nốt cao thứ hai một quãng tám')
for e in opt('viz-block-chords', 'b')['ev']:
    if len(e) < 5 or e[4] == 'p':
        top = next(x[2] for x in opt('viz-block-chords', 'b')['ev'] if x[0] == e[0] and len(x) > 4)
        pcs = {n % 12 for n in e[2] + [top]}
        ok(pcs == ({0, 4, 7, 9} if top % 12 in (0, 4, 7, 9) else {11, 2, 5, 8}), f'block chords: {nn(top)} nhận sai hợp âm')
        ok(max(e[2]) < top, f'block chords: {nn(top)} không ở trên cùng')
G7 = chord('G7')['pcs']
beat = {k: [e[2] % 12 for e in opt('viz-bebop', k)['ev'] if 4 <= e[0] < 8 and e[0] % 1 == 0] for k in 'pb'}
ok(len(beat['p']) == 4 and sum(x in G7 for x in beat['p']) == 1, f'gam bảy nốt: phách ô G7 là {beat["p"]}')
ok(beat['b'] == [7, 5, 2, 11], f'gam bebop: phách ô G7 là {beat["b"]}, bài nói G F D B')
en = [e[2] for e in opt('viz-bebop', 'e')['ev']]
for i, t in ((2, 77), (10, 71), (16, 76)):
    ok(en[i] > t > en[i + 1] and en[i + 2] == t, f'bao vây: {nn(en[i])} {nn(en[i + 1])} {nn(en[i + 2])}')
ok(opt('viz-vocabulary', 'b')['ev'][0][2] % 12 == 7 and [e[2] % 12 for e in opt('viz-vocabulary', 'b')['ev'] if 4 <= e[0] < 8][::2] == [7, 11, 2, 5], 'vốn câu: gam bebop trên G7 phải rơi G B D F')
ok({n % 12 for n in (5, 11)} <= chord('G7')['pcs'] & chord('D♭7')['pcs'], 'tritone sub: G7 và D♭7 không chung F và B')
US = {'D': [2, 6, 9], 'Eb': [3, 7, 10], 'Gb': [6, 10, 1], 'Ab': [8, 0, 3], 'A': [9, 1, 4]}
for k, want in US.items():
    ok([n % 12 for n in opt('viz-upper-structures', k)['n']] == want, f'upper structure {k}')
fl = D['demos']['viz-fills']['o']
for o in fl:
    sung = [(e[0], e[0] + e[1]) for e in o['ev'] if len(e) > 4 and e[4] == 'v']
    fill = [(e[0], e[0] + e[1]) for e in o['ev'] if len(e) > 4 and e[4] == 'x']
    hit = any(a < y - .02 and x < b - .02 for a, b in fill for x, y in sung)
    ok(hit == ('Too much' in o['label']), f'fill "{o["label"]}": {"đè" if hit else "không đè"} lên giọng hát')
for o in D['demos']['viz-layers']['o']:
    vox = [e for e in o['ev'] if len(e) > 4 and e[4] == 'v']
    ok(len(vox) == len([e for e in D['demos']['viz-layers']['o'][0]['ev'] if len(e) > 4 and e[4] == 'v']) > 0, f'sáu lớp "{o["label"]}": thiếu giọng hát')
mel = [n for n, t, d in [(e[2], e[0], e[1]) for e in opt('viz-embellish', 'o')['ev']]]
ok([n % 12 for n in mel] == [0, 0, 7, 7, 9, 9, 7, 5, 5, 4, 4, 2, 2, 0], 'Twinkle: sai giai điệu')
strong = {e[0]: e[2] for e in opt('viz-embellish', 'o')['ev'] if e[0] % 2 == 0}
orn = {e[0]: e[2] for e in opt('viz-embellish', 'p')['ev']}
ok(all(orn.get(t) == n for t, n in strong.items()), 'Twinkle hoa mỹ: mất nốt khung ở phách 1 hoặc 3')

# ── C. Lick, phòng tập, form ──
LB = {'1': 0, '♭9': 1, '9': 2, '♯9': 3, '2': 2, '♭3': 3, '3': 4, '4': 5, '11': 5, '♯11': 6, '♭5': 6, '5': 7, '♯5': 8, '♭6': 8, '♭13': 8, '6': 9, '13': 9, '♭♭7': 9, '♭7': 10, '7': 11}
ok(len(D['licks']['licks']) == 15 and 'Fifteen licks' in RAW, 'kho lick: không đủ mười lăm câu')
for lk in D['licks']['licks']:
    w = f'lick {lk["id"]}'
    segs, t = [], 0
    for s, b in lk['ch']:
        segs.append((t, chord(s)))
        t += b
        ok(segs[-1][1], f'{w}: không đọc được {s}')
    ok(abs(sum(x[1] for x in lk['n']) - t) < 1e-9, f'{w}: câu và hợp âm dài khác nhau')
    info, u = [], 0
    for x in lk['n']:
        c = [c for a, c in segs if a <= u + 1e-9][-1]
        info.append(None if x[0] is None else {'on': u, 'n': x[0], 'c': c, 'iv': (x[0] - c['r']) % 12})
        if x[0] is not None and len(x) > 2 and x[2]:
            ok(LB[x[2]] == info[-1]['iv'], f'{w}: nhãn {x[2]} gắn sai cho {nn(x[0])}')
        if len(x) > 3 and x[3] == 'ct':
            ok(x[0] % 12 in c['pcs'], f'{w}: {nn(x[0])} không phải nốt hợp âm')
        u += x[1]
    k = lk.get('chk', {})
    if k.get('strong') == 'ct':
        for i, it in enumerate(info):
            if it and it['on'] % 1 == 0 and i not in k.get('allow', []):
                ok(it['n'] % 12 in it['c']['pcs'], f'{w}: {nn(it["n"])} ở phách {it["on"]} ngoài {it["c"]["sym"]}')
    for i, j, d in k.get('joins', []) + k.get('steps', []):
        ok(info[j]['n'] - info[i]['n'] == d, f'{w}: bước {i} → {j} không phải {d:+d}')
    for a, b, g in k.get('encl', []):
        ok(info[a]['n'] - info[g]['n'] == 1 and info[b]['n'] - info[g]['n'] == -1, f'{w}: {a}, {b} không bao vây {g}')
    if 'set' in k:
        ok(all(info[i]['n'] % 12 in k['set']['pcs'] for i in range(k['set']['from'], k['set']['to'] + 1) if info[i]), f'{w}: có nốt ngoài gam bài nói')
    for cl in k.get('claims', []):
        ok(LB[cl[1]] == info[cl[0]]['iv'] and (len(cl) < 3 or info[cl[0]]['on'] == cl[2]), f'{w}: nốt {cl[0]} không phải bậc {cl[1]}')
SC = D['jam']['scales']
for r in D['jam']['rooms']:
    allp = set()
    for s, b, sc in r['ch']:
        c = chord(s)
        ok({(x - c['r']) % 12 for x in c['pcs']} <= set(SC[sc]), f'phòng tập {r["id"]}: gam {sc} không chứa đủ nốt {s}')
        allp |= c['pcs']
    if r['one'] is None:
        ok(len(allp) > 7, f'phòng tập {r["id"]}: vẫn có thể có một gam chung')
    elif len(r['one']) == 7:
        ok(allp <= set(r['one']), f'phòng tập {r["id"]}: One scale thiếu nốt hợp âm')
bars = {r['id']: sum(x[1] for x in r['ch']) / 4 for r in D['jam']['forms'] + [x for x in D['jam']['rooms'] if x['id'] != 'blues']}
ok(bars['blues'] == 12 and bars['rcA'] == 8 and bars['rcB'] == 8, f'form: số ô {bars}')
ok(sum(x[1] for x in D['jam']['rooms'][0]['ch']) == 48, 'phòng tập: blues không đủ 12 ô')
alt = next(x for x in walk(DOC) if isinstance(x, dict) and x.get('id') == 'viz-forms')
alt = json.dumps(alt['alt'], ensure_ascii=False)
for f, head in (('blues', 'Jazz blues: '), ('rcA', 'Rhythm changes A: ')):
    line = re.search(head + r'(.*?)\.', alt)[1]
    got, t = [''] * int(bars[f]), 0
    for s, b, _ in next(r for r in D['jam']['forms'] if r['id'] == f)['ch']:
        got[int(t // 4)] = (got[int(t // 4)] + ' ' + s).strip()
        t += b
    ok(line.split(' | ') == got, f'form {f}: bản chữ khác bản phát')

# ── D. Điệu trống, swing ──
G = {k: {o['k']: o for o in v['o']} for k, v in D['grooves'].items()}


def row(o, name):
    return next(r[2] for r in o['rows'] if r[0] == name)


ok(row(G['viz-clap']['two'], 'Clap') == [2, 6], 'vỗ 2 và 4: sai ô')
s = G['viz-styles']['slow']
ok([x // s['per'] + 1 for x in row(s, 'Snare')] == [2, 4], 'slow rock: snare phải ở phách 2 và 4')
s = G['viz-styles']['waltz']
ok(row(s, 'Bass') == [0] and [x // s['per'] + 1 for x in row(s, 'Chords')] == [2, 3], 'waltz: bass ở 1, hợp âm ở 2 và 3')


def swing(b):
    k = math.floor(b + 1e-9)
    f = b - k
    return k + f * 4 / 3 if f < .5 else k + 2 / 3 + (f - .5) * 2 / 3


ok("f < .5 ? k + f * 4 / 3 : k + 2 / 3 + (f - .5) * 2 / 3" in CORE, 'swing: công thức trong JS đã đổi')
ok(abs((swing(.5) - swing(0)) / (swing(1) - swing(.5)) - 2) < 1e-9, 'swing: không phải 2 : 1')
for k, want in {'c': [0, 1.5], 'r': [.5, 2]}.items():
    ok([e[0] for e in opt('viz-comping', k)['ev'] if (len(e) < 5) and e[0] < 4] == want, f'comping {k}: sai chỗ đánh')

# ── E. Bảng và số ──
MAJ = [0, 2, 4, 5, 7, 9, 11]
rows = [r for x in walk(DOC) if isinstance(x, dict) and x.get('type') == 'table' for r in x['rows']]
cell = {}
for r in rows:
    m = re.match(r'\*\*(.+?)\*\*', r[0] if isinstance(r[0], str) else '')
    if m:
        cell.setdefault(m[1], []).append(r)
iv = lambda t: [int(x) for x in t.split()]
ALL = {m: sorted((x - MAJ[i]) % 12 for x in MAJ) for i, m in enumerate(['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'])}
MM = [0, 2, 3, 5, 7, 9, 11]
ALL['Altered'] = sorted((x - MM[6]) % 12 for x in MM)
LD = sorted((x - MM[3]) % 12 for x in MM)
seen = 0
for r in rows:
    if len(r) > 2 and r[1] in ALL and re.fullmatch(r'[\d ]+', r[2]):
        seen += 1
        ok(iv(r[2]) == ALL[r[1]], f'bảng chord scale: {r[1]} ghi {r[2]}')
ok(seen == 7, f'bảng chord scale: chỉ đọc được {seen} dòng')
ok({(x + 7) % 12 for x in ALL['Altered']} == {(x + 1) % 12 for x in LD} == {(x + 8) % 12 for x in MM}, 'G altered, D♭ Lydian dominant, A♭ melodic minor phải cùng nốt')
for o in D['demos']['viz-modes']['o']:
    ok([n - 60 for n in o['n'][:-1]] == ALL[o['label']], f'hình mode {o["label"]}')
order = [set(n % 12 for n in o['n']) for o in D['demos']['viz-modes']['o']]
ok(all(len(a - b) == 1 for a, b in zip(order, order[1:])), 'mode: mỗi bước phải đổi đúng một nốt')
WANT = {'Whole tone': [0, 2, 4, 6, 8, 10], 'Half–whole': [0, 1, 3, 4, 6, 7, 9, 10], 'Whole–half': [0, 2, 3, 5, 6, 8, 9, 11], 'Natural': ALL['Aeolian'], 'Harmonic': [0, 2, 3, 5, 7, 8, 11], 'Melodic': MM}
for k, want in WANT.items():
    ok(any(any(re.fullmatch(r'[\d ]+', c) and iv(c) == want for c in r[1:] if isinstance(c, str)) for r in cell.get(k, [])), f'bảng gam: {k}')
ok(len({frozenset((x + k) % 12 for x in WANT['Whole tone']) for k in range(12)}) == 2 and len({frozenset((x + k) % 12 for x in WANT['Half–whole']) for k in range(12)}) == 3, 'gam đối xứng: phải có 2 và 3 gam')
for k, add in (('Dominant', 11), ('Major', 8), ('Melodic minor', 8)):
    base = {'Dominant': ALL['Mixolydian'], 'Major': MAJ, 'Melodic minor': MM}[k]
    ok(any(re.fullmatch(r'[\d ]+', str(r[2])) and iv(r[2]) == sorted(base + [add]) for r in cell[k] if len(r) > 3), f'bảng bebop: {k}')
ok({x % 12 for x in (0, 2, 3, 4, 5, 7, 9, 10)} == {(x + 5) % 12 for x in (0, 2, 4, 5, 7, 9, 10, 11)}, 'C bebop Dorian phải trùng F bebop dominant')
TRI = {k: chord(k)['pcs'] for k in ('C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°')}
for p, l in zip(NAT, LET):
    r = next(r for r in rows if len(r) == 4 and r[0] == f'**{l}**' and r[1] in TRI)
    want = {{0: 1, 3: 2, 4: 2, 6: 3, 7: 3}[(p - chord(k)['r']) % 12]: k for k in TRI if p in TRI[k]}
    ok([want[1], want[2], want[3]] == r[1:], f'bảng ba hợp âm, nốt {l}: {r[1:]}')
for r in rows:                                    # bảng ký hiệu: tên nốt ↔ hợp âm ↔ bậc
    m = re.match(r'\*\*(C[^*/]*|C6/9)\*\*', str(r[0]))
    c = m and len(r) == 4 and chord(m[1])
    if c and re.fullmatch(r'([A-G][♯♭]*)( [A-G][♯♭]*)+', r[2]):
        ps = [pc(x) for x in r[2].split()]
        ok(set(ps) == c['pcs'], f'bảng ký hiệu: {m[1]} ghi {r[2]}')
        dg = [LB[x] for x in r[3].split()] if all(x in LB for x in r[3].split()) else None
        ok(dg is None or dg == ps, f'bảng ký hiệu: {m[1]} bậc {r[3]}')
c3 = 440 * 2 ** ((48 - 69) / 12)
for x, d in ((c3, 1), (c3 * 2, 1), (c3 * 3, 1), (c3 * 5, 1)):
    ok(f'{x:.{d}f}' in RAW, f'tần số: bài không ghi {x:.1f}')
c4 = c3 * 2
ok(f'{abs(5 * c4 - 4 * c4 * 2 ** (4 / 12)):.1f}' == '10.4' and '10.4 Hz' in RAW, 'nhịp rung quãng 3 trưởng phải là 10.4 Hz')
cents = 1200 * math.log2(1.5 ** 12 / 2 ** 7)
ok(f'{cents:.2f}' in RAW and f'{1.5 ** 12:.3f}' in RAW and f'{(1.5 ** 12 / 128 - 1) * 100:.2f}%' in RAW, 'comma: số trong bài không khớp')
for q, n in ((1.5, 700), (1.25, 400)):
    ok(f'{1200 * math.log2(q):.2f}' in RAW and f'{abs(n - 1200 * math.log2(q)):.2f}' in RAW, f'cent của {q}')
lm = dict(D['notation']['landmarks'])
for n, d in lm.items():
    ok(d == int(n[1]) * 7 + LET.index(n[0]), f'nốt mốc {n}: sai bậc')
ok(max(min(abs(x - d) for d in lm.values()) for x in range(14, 43)) == 3, 'nốt mốc: khoảng cách lớn nhất phải là 3')
ok(all(lm[a] + lm[b] == 56 for a, b in (('G4', 'F3'), ('C5', 'C3'), ('C6', 'C2'))), 'nốt mốc: không đối xứng qua C4')
R = D['notation']['roadmap']
tag = {b['n']: b['tags'] for b in R['bars']}
find = lambda t: next(n for n in tag if t in tag[n])
out, n, rep, ds = [], 1, False, False
while len(out) < 99:
    if 'volta1' in tag[n] and (rep or ds):
        n += 1
        continue
    out.append(n)
    if 'repEnd' in tag[n] and not rep:
        rep, n = True, find('repStart')
    elif 'toCoda' in tag[n] and ds:
        n = find('coda')
    elif 'dsAlCoda' in tag[n] and not ds:
        ds, n = True, find('segno')
    elif 'end' in tag[n]:
        break
    else:
        n += 1
ok(out == R['order'], f'thứ tự ô: chạy luật ra {out}')
for k, x in D['ear']['chords'].items():
    c = chord(k)
    ok(x['b'] % 12 == c['r'] and {y % 12 for y in x['t']} == c['pcs'], f'luyện tai: {k}')

# ── Hình khớp lời ──
emb = {x['k']: x['ev'] for x in D['demos']['viz-embellish']['o']}
at = [sorted(e[0] for e in emb[k] if e[0] < 4 and e[-1] in ('m', 'x')) for k in ('o', 'p')]
ok(at == [[0, 1, 2, 3], [0, 1.5, 2, 3.5]], f'tô điểm, ô 1: nốt 2 và 4 phải trễ nửa phách, dữ liệu là {at}')
lick = next(x for x in D['demos']['viz-vocabulary']['o'] if x['k'] == 'l')
ok([(e[2] - 67) % 12 for e in lick['ev'] if e[-1] == 'x'] == [3, 1], 'vốn câu, altered: nốt tô sáng phải là ♯9 rồi ♭9 của G7')

# ── F. Liên kết ──
ids = {x['id'] for x in walk(DOC) if isinstance(x, dict) and isinstance(x.get('id'), str)}
for x in re.findall(r'\]\(#([^)]+)\)', RAW):
    ok(x in ids, f'liên kết #{x}: không có mục này')
for f in list(D['demos']) + list(D['grooves']):
    ok(f in ids, f'dữ liệu hình {f}: trang không có hình này')

print(f'{checks} phép kiểm, {len(fails)} lỗi')
for m in fails:
    print('  ✗', m)
sys.exit(1 if fails else 0)
