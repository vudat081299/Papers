#!/usr/bin/env python3
"""Kiểm data/*-recipes.json: khuôn dữ liệu, id trỏ đúng, đơn vị, phút, lượng ghi trong bước so với danh sách,
nhiệt độ lõi của gia cầm, tỉ lệ của bánh, số quy đổi trong data/european-baking.json, và link #neo của năm trang."""
import json, math, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'data'
PAGES = ['vietnamese-home-cooking', 'korean-home-cooking', 'european-savoury', 'european-baking']
UNITS = set('g ml quả củ tép nhánh lá cây cái bìa mớ nhúm nắm lát thanh bát phần gói vắt con ổ mẻ tai củ/tép'.split()) | {'thìa canh', 'thìa cà phê'}
FRAC = {'½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3}
# Bước có ghi thêm một mốc khác (cỡ trứng khác, phần thịt khác, cách tốt hơn): phút của bước là mốc chính.
OTHER = {('trung-luoc', 2), ('long-xao-dua', 2), ('cookie-choc', 4)}
bad = []


def err(page, rid, msg):
    bad.append(f'{page}: {rid}: {msg}')


def num(s):
    s = s.strip()
    if s in FRAC: return FRAC[s]
    if s[-1:] in FRAC: return float(s[:-1]) + FRAC[s[-1]]
    return float(s)


def texts(r):
    for k in ('name', 'why', 'with'):
        if r.get(k): yield k, r[k]
    for i in r['ing']:
        yield 'ing', i['n']
        if i.get('note'): yield 'note', i['note']
    for s in r['steps']:
        for k in ('t', 'd', 'cue'): yield k, s[k]
    for t in r.get('tips', []): yield 'tip', t


def total(r, unit, cond=lambda n: True):
    return sum(i['q'] for i in r['ing'] if i['u'] == unit and cond(i['n']))


ALL = {}
for page in PAGES:
    d = json.loads((ROOT / f'{page}-recipes.json').read_text())
    R = {r['id']: r for r in d['recipes']}
    ALL[page] = R
    if len(R) != len(d['recipes']): err(page, '-', 'trùng id')
    keys = {k: {x[0] for x in d[s]} for k, s in (('cat', 'cats'), ('role', 'roles'), ('region', 'regions'), ('level', 'levels'), ('g', 'groups'))}
    sauces = {i for i, r in R.items() if r['cat'] == d['labels']['sauce']}
    for i, r in R.items():
        if not re.fullmatch(r'[a-z0-9]+(-[a-z0-9]+)*', i): err(page, i, 'id sai khuôn')
        for k in ('cat', 'role', 'region', 'level'):
            if r[k] not in keys[k]: err(page, i, f'{k} lạ: {r[k]}')
        for g in r['ing']:
            if g['u'] not in UNITS: err(page, i, f'đơn vị lạ: {g["u"]}')
            if g['g'] not in keys['g']: err(page, i, f'nhóm lạ: {g["g"]}')
            if not g['q'] > 0: err(page, i, f'lượng sai: {g["n"]}')
            if g.get('per') and g['u'] not in ('g', 'ml'): err(page, i, f'per chỉ dùng cho g, ml: {g["n"]}')
        for x, _ in r.get('dips', []):
            if x not in sauces: err(page, i, f'dips trỏ sai: {x}')
        for k, s in texts(r):
            if re.search(r'<[a-z/]|&[a-z]+;|—|  ', s): err(page, i, f'{k}: còn thẻ, gạch dài hoặc hai dấu cách: {s[:60]}')
            if re.search(r'\d,\d(?!\d\d)', s): err(page, i, f'{k}: dấu phẩy thập phân: {s[:60]}')
        for n, s in enumerate(r['steps'], 1):
            if s['m'] < 0 or s.get('r', 0) < 0 or s['m'] + s.get('r', 0) == 0: err(page, i, f'bước {n}: phút sai')
            for m in re.findall(r'(?<![\d.])(\d+(?:\.\d+)?)(?:–(\d+))? phút(?! cuối)', s['d']):
                if (i, n) not in OTHER and float(m[0]) > s['m'] + s.get('r', 0): err(page, i, f'bước {n}: chữ ghi {m[0]} phút, bước có {s["m"]}+{s.get("r", 0)}')
            for m in re.findall(r'(\d+(?:\.\d+)?)(?:–\d+)? (?:tiếng|giờ)', s['d']):
                if (i, n) not in OTHER and 'tối đa' not in s['d'] and float(m) * 60 > s['m'] + s.get('r', 0): err(page, i, f'bước {n}: chữ ghi {m} giờ, bước có {s["m"]}+{s.get("r", 0)}')
            for t in re.findall(r'(\d{2,3}) °C', s.get('heat', '')):
                if s['heat'].startswith('Lò') and not 100 <= int(t) <= 300: err(page, i, f'bước {n}: lò {t} °C')
        # tổng thìa ghi trong các bước không vượt tổng thìa của danh sách
        for unit in ('thìa canh', 'thìa cà phê'):
            have = sum(g['q'] * (3 if g['u'] == 'thìa canh' else 1) for g in r['ing'] if g['u'].startswith('thìa'))
            used = sum(num(m) * (3 if unit == 'thìa canh' else 1) for s in r['steps'] for m in re.findall(r'(\d*[½¼¾]|\d+(?:\.\d+)?) ' + unit, s['d']))
            if used > have + 4: err(page, i, f'các bước dùng {used:g} thìa cà phê gia vị, danh sách có {have:g}')
        for s in r['steps']:
            for m in re.findall(r'(\d+(?:\.\d+)?) (g|ml|lít) (?!mỗi)', s['d']):
                q = float(m[0]) * (1000 if m[1] == 'lít' else 1); u = 'ml' if m[1] == 'lít' else m[1]
                if u == 'g' and q > max([g['q'] for g in r['ing'] if g['u'] == 'g'] or [0]): err(page, i, f'bước ghi {q:g} g, lớn hơn mọi dòng của danh sách')
        poultry = [g['n'] for g in r['ing'] if re.match(r'(Gà|Đùi gà|Ức gà|Cánh|Ngan|Vịt)', g['n']) and g['u'] == 'g']
        if poultry and not any('74 °C' in s for _, s in texts(r)) and not any(s['m'] >= 40 for s in r['steps']):
            err(page, i, f'món gia cầm chưa ghi 74 °C: {poultry[0]}')
        ground = [g['n'] for g in r['ing'] if re.search(r'xay|[Gg]iò sống', g['n']) and re.search(r'[Tt]hịt|[Gg]iò', g['n']) and g['u'] == 'g']
        if ground and any(re.search(r'nặn|cuốn|cuộn|[Nn]hồi|hấp|Đổ hỗn hợp|dàn phẳng', s['d']) for s in r['steps']) and r['cat'] not in ('canh', 'jjigae', 'pasta', 'bap') and not any('71 °C' in s for _, s in texts(r)):
            err(page, i, f'thịt xay vo viên, nhồi, cuốn mà chưa ghi 71 °C: {ground[0]}')
        if r.get('dips') and re.search('[Kk]hông cần chấm', r.get('with', '')): err(page, i, 'có dips mà with ghi không cần chấm')
        # đồng hồ của một bước lấy r trước m: bước vừa nấu lâu vừa chờ thì phải tách đôi
        for n, s in enumerate(r['steps'], 1):
            if 0 < s.get('r', 0) <= 180 and s['m'] >= 20 and re.search('Lò [0-9]|Liu riu', s.get('heat', '')): err(page, i, f'bước {n}: nấu {s["m"]} phút và chờ {s["r"]} phút trong một bước, đồng hồ sẽ chỉ hẹn phần chờ')
        lon = [s for _, s in texts(r) if re.search('[Ll]uộc nguyên lon', s) and 'Đừng' not in s]
        if lon: err(page, i, 'luộc lon chưa mở')
        raw = [s for _, s in texts(r) if re.search('trứng sống|chưa chín hẳn|lòng đỏ (còn|vẫn) (lỏng|chảy|rung)', s)]
        if raw and not any('thai phụ' in s.lower() for _, s in texts(r)): err(page, i, 'có trứng chưa chín mà chưa có lời dặn người cần tránh')
    for c in d['combos']:
        for x, _ in c['items']:
            if x not in R: err(page, c['name'], f'trỏ sai: {x}')

# ── tỉ lệ bánh và bột: (trang, món, tử, mẫu, thấp, cao)
RATIO = [
    ('european-baking', 'baguette', r'Nước', r'Bột', .65, .78), ('european-baking', 'baguette', r'Muối', r'Bột', .018, .022),
    ('european-baking', 'baguette', r'Men', r'Bột', .002, .01), ('european-baking', 'croissant', r'Muối', r'Bột', .015, .024),
    ('european-baking', 'brioche', r'Muối', r'Bột', .012, .024), ('european-baking', 'brioche', r'Bơ', r'Bột', .3, .7),
    ('european-savoury', 'pizza-margherita', r'Nước', r'Bột', .6, .7), ('european-savoury', 'pizza-margherita', r'Muối', r'Bột', .018, .03),
    ('european-savoury', 'focaccia', r'Nước', r'Bột', .7, .85), ('european-savoury', 'focaccia', r'Muối', r'Bột', .018, .025),
    ('european-savoury', 'bechamel', r'Bơ', r'Bột', .99, 1.01), ('european-savoury', 'vinaigrette', r'Dầu', r'Giấm', 2.9, 3.1),
    ('european-savoury', 'quiche-lorraine', r'Bơ', r'Bột', .45, .55), ('european-savoury', 'roast-beef', r'Muối', r'Thăn', .01, .016),
]
for page, rid, a, b, lo, hi in RATIO:
    r = ALL[page][rid]
    pick = lambda p: sum(g['q'] for g in r['ing'] if g['u'] in ('g', 'ml') and re.match(p, g['n']))
    x = pick(a) / pick(b) if pick(b) else 0
    if not lo <= x <= hi: err(page, rid, f'tỉ lệ {a}/{b} = {x:.3f}, ngoài {lo}–{hi}')
r = ALL['vietnamese-home-cooking']
salt = lambda i, w: total(r[i], 'thìa canh', lambda n: n.startswith('Muối')) * 15 / w
if not .025 <= salt('dua-cai-muoi', 1500) <= .05: err('vietnamese-home-cooking', 'dua-cai-muoi', 'nước muối ngoài 2.5–5%')
if not .05 <= salt('ca-phao-muoi', 800) <= .06: err('vietnamese-home-cooking', 'ca-phao-muoi', 'phải có 3 thìa canh: 1 để xóc, 2 cho 800 ml nước')

# ── số quy đổi trên trang bánh
f = ROOT / 'european-baking.json'
if f.exists():
    t = f.read_text()
    for a, b in ((15, 18), (18, 20), (20, 24)):
        if not re.search(rf'{a} → {b} cm[^.]{{0,20}}?× {(b / a) ** 2:.2f}', t): err('european-baking', 'khuôn', f'{a} → {b} cm phải × {(b / a) ** 2:.2f}')
    for c, fh in re.findall(r'(\d{3}) °C = (\d{3}) °F', t):
        if abs(int(c) * 9 / 5 + 32 - int(fh)) > 8: err('european-baking', 'nhiệt', f'{c} °C ≠ {fh} °F')

# ── link trong chữ của năm trang trỏ tới id có thật; số món ở hero khớp dữ liệu
IDS, TEXT = {}, {}
for p in PAGES + ['food-fundamentals']:
    TEXT[p] = (ROOT / f'{p}.json').read_text()
    IDS[p] = set(re.findall(r'"id": "([^"]+)"', TEXT[p])) | set(ALL.get(p, {}))
    dup = set(ALL.get(p, {})) & set(re.findall(r'"id": "([^"]+)"', TEXT[p]))
    if dup: err(p, 'id', f'mục và công thức trùng id: {dup}')
for p, t in TEXT.items():
    for to, i in re.findall(r'\]\(([\w-]+\.html)?#([\w-]+)\)', t):
        q = to[:-5] if to else p
        if i not in IDS.get(q, ()): err(p, 'link', f'{to}#{i} không có')
    n = re.search(r'"(\d+) (?:món|công thức)', t[:900])
    if n and p in ALL and int(n[1]) != len(ALL[p]): err(p, 'hero', f'ghi {n[1]}, dữ liệu có {len(ALL[p])}')

if bad:
    print('\n'.join('✗ ' + b for b in bad)); sys.exit(1)
print('✓ ' + ', '.join(f'{p} {len(R)}' for p, R in ALL.items()) + ' công thức')
