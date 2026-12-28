#!/usr/bin/env python3
"""Kiểm số liệu của pages/phone-elo-ranking.html. Không cần mạng.

  A. TOÁN: ví dụ bốn máy, công thức căn((n+1)/3) (liệt kê hết hoán vị), RD sau một mô hình, xác suất Elo.
  B. HÌNH: pages/data/phone-elo-ranking-results.json đủ số; lời đổi theo trạng thái của hình đúng ở mọi trạng thái; bản chữ khớp.
  C. CHỮ: các số mô phỏng, WhisperKit, Wainer viết trong bài và ở trang Paper Topics khớp file ấy.

Chạy: python3 pages/tools/verify-phone-elo-ranking.py. Mã thoát 1 nếu có điều không khớp.
"""
import json
import math
import sys
from itertools import permutations
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data'
R = json.loads((DATA / 'phone-elo-ranking-results.json').read_text(encoding='utf-8'))
DOC = json.loads((DATA / 'phone-elo-ranking.json').read_text(encoding='utf-8'))
fails, checks = [], 0


def ok(cond, msg):
    global checks
    checks += 1
    if not cond:
        fails.append(msg)


def walk(n):
    if isinstance(n, str):
        yield n
    elif isinstance(n, dict):
        for v in n.values():
            yield from walk(v)
    elif isinstance(n, list):
        for v in n:
            yield from walk(v)


def blocks(n, **want):
    if isinstance(n, dict):
        if all(n.get(k) == v for k, v in want.items()):
            yield n
        for v in n.values():
            yield from blocks(v, **want)
    elif isinstance(n, list):
        for v in n:
            yield from blocks(v, **want)


TEXT = '\n'.join(walk(DOC)).replace('\u00a0', ' ')


def said(*parts):
    for p in parts:
        ok(p in TEXT, f'không thấy trong bài: {p!r}')


def pct(v):
    return f'{100 * v:.0f}'


def span(vals, unit='%'):
    lo, hi = pct(min(vals)), pct(max(vals))
    return f'{lo}–{hi}{unit}'


# A. Ví dụ bốn máy
write, read = [30, 28, 20, 12], [300, 320, 200, 120]


def unit(a):
    return [(v - min(a)) / (max(a) - min(a)) for v in a]


mix = [0.6 * w + 0.4 * r for w, r in zip(unit(write), unit(read))]
said(*(f'**{v:.3f}**' for v in mix), *(f'{v:.3f}' for v in unit(write) + unit(read)))
said(f'A hơn B có {mix[0] - mix[1]:.3f}, C hơn D tới {mix[2] - mix[3]:.3f}')
ok([sum(a > b for b in mix) for a in mix] == [3, 2, 1, 0], 'số trận thắng của bốn máy')
ok(40 * 39 // 2 == 780, 'số trận của 40 máy')


def elo(d):
    return 1 / (1 + 10 ** (-d / 400))


said(f'= {elo(400):.3f}$', f'Hơn 100 điểm: ${elo(100):.3f}$')


def rd_after(matches, rd=350, vol=0.06):
    """Glicko-2, kỳ đầu: mọi đối thủ 1500/350. Độ dao động gần như chưa đổi."""
    phi = rd / 173.7178
    g2 = 1 / (1 + 3 * phi ** 2 / math.pi ** 2)
    return 173.7178 / math.sqrt(1 / (phi ** 2 + vol ** 2) + matches * g2 / 4)


said(f'mỗi máy đấu 3 trận, RD còn khoảng **{rd_after(3):.0f}**', f'mỗi máy đấu 39 trận, RD còn khoảng **{rd_after(39):.0f}**')

for n in range(2, 8):
    perms = list(permutations(range(n)))
    true = sum((p[0] - p[1]) ** 2 for p in perms) / len(perms)
    ok(abs(true - n * (n + 1) / 6) < 1e-9, f'phương sai hiệu hạng, n = {n}')
    ok(abs(true / (n / 2) - (n + 1) / 3) < 1e-9, f'tỉ số phương sai, n = {n}')
ok(abs((1 / 12) / (1 / 4) - 1 / 3) < 1e-12, 'tương quan hai trận chung một máy')
said(f'căn bậc hai là {math.sqrt(5 / 3):.2f}')
formula = next(t for t in blocks(DOC, type='table') if t['head'][0] == 'Machines')
for row in formula['rows']:
    c = row['cells'] if isinstance(row, dict) else row
    b = R['bt'][c[0]]
    ok(c[1:] == [f"{math.sqrt((int(c[0]) + 1) / 3):.2f}", f"{b['sim']:.2f}", pct(b['cover95']) + '%'], f'bảng công thức, {c[0]} máy')
    ok(abs(2 * 0.5 * math.erfc(-1.96 / b['theory'] / 2 ** 0.5) - 1 - b['cover95']) < 0.012, f'độ phủ lý thuyết, {c[0]} máy')

# B. Hình
W = R['width']
for n, rows in W.items():
    ok(abs(rows['0'][0] / math.sqrt((int(n) + 1) / 3) - 1) < 0.035, f'width: {n} máy ngang sức phải gần công thức')
    bt = [rows[k][0] for k in ('0', '1', '3', '5', '10')]
    ok(bt == sorted(bt, reverse=True), f'width: {n} máy phải giảm dần')
for n, s in (('40', '0'), ('40', '3'), ('40', '5'), ('40', '10'), ('10', '5')):
    said(f'{W[n][s][0]:.2f} và {W[n][s][1]:.2f}')
ok(W['80']['3'][0] > W['10']['3'][0], 'cùng độ chênh, 80 máy hẹp hơn 10 máy')
OPP, START = [19, 20.3, 21.5, 22.7, 23.8, 24.6, 25.6, 26.7, 27.9, 29.2, 30.6], 25
wins = {m: sum(m > o for o in OPP) for m in (START, 22, 29)}
ok(wins == {25: 6, 22: 3, 29: 9}, 'hình trận đấu: số trận thắng')
js = (DATA.parent / 'js' / 'phone-elo-ranking-matches.js').read_text(encoding='utf-8')
ok(json.dumps(OPP) in js and 'START = 25' in js, 'hình trận đấu: đối thủ khác với script này')


def two(v):
    p = 10 ** max(0, math.floor(math.log10(v)) - 1)
    return f'{math.floor(v / p + 0.5) * p:.0f}'


REP = R['repeats']
for noise in ('normal', 'wk_iphone', 'slow5pct'):
    for gap in ('0.02', '0.05', '0.1', '0.2'):
        t, w, e = REP[noise][gap]
        if t is None:
            continue
        if gap == '0.2':
            ok(max(t, w, e) < 13, f'{noise}: chênh 20% phải cỡ chục lần')
        elif noise == 'normal':
            ok(t < w < e, f'nhiễu đều, {gap}: log t phải ít nhất, Elo nhiều nhất')
        elif noise == 'slow5pct':
            ok(w < e < t, f'lần đo tụt tốc độ, {gap}: Wilcoxon < Elo < log t')
        else:
            ok(max(t, w, e) / min(t, w, e) < 1.2, f'iPhone, {gap}: ba cách phải gần bằng nhau')
i10, i5 = REP['wk_iphone']['0.1'], REP['wk_iphone']['0.05']
said('chênh 10% cần ' + ', '.join(map(two, i10)), 'chênh 5% cần ' + ', '.join(map(two, i5)), 'Nhiễu đều 5.5%, chênh 5%: ' + ', '.join(map(two, REP['normal']['0.05'])),
     'tụt tốc độ, chênh 5%: ' + ', '.join(map(two, REP['slow5pct']['0.05'])))
ok(all(37 < v['20%'] < 45 and 140 < v['10%'] < 160 for v in R['models_needed'].values()), 'số mô hình cần có')

# C. Độ phủ của bảng
C = R['cover']
bars = next(blocks(DOC, type='chart', chart='bar'))
for n, a, b in bars['rows']:
    for shown, mode in ((a, 'shared'), (b, 'indep')):
        ok(abs(float(shown) - 100 * C[n][mode]['diff95']) < 0.06, f'biểu đồ độ phủ, {n} máy, {mode}')
said('**' + ', '.join(pct(C[n]['shared']['bar68']) + '%' for n in ('10', '20', '40', '80')) + '**',
     f"chỉ đúng {pct(C['40']['shared']['diff95'])}% số lần", f"còn mã của bảng chỉ hẹp {C['40']['shared']['factor']:.2f} lần", f"hệ số về {R['novol40']['shared']['factor']:.2f}", f"Bỏ đi thì đúng {pct(R['novol40']['indep']['diff95'])}%", f"40 máy đúng {pct(R['fixed_library40']['shared']['diff95'])}% thay vì {pct(C['40']['shared']['diff95'])}%",
     f"từ {C['80']['indep']['vol']:.2f} lên {C['80']['shared']['vol']:.2f}")

# WhisperKit
sp = list(R['split'].values())
half = next(t for t in blocks(DOC, type='table') if t['head'][0] == 'Method')
for row, key in zip(half['rows'], ('glicko_board', 'BT_naive', 'BT_boot_model', 'log_paired_t')):
    c = row['cells'] if isinstance(row, dict) else row
    want = [span([s[key][k] for s in sp]) for k in ('calib', 'remeasure', 'wrong_near')]
    ok([x.strip('*') for x in c[1:]] == want, f'bảng chia đôi, {key}: trang ghi {c[1:]}, số liệu {want}')
indep, sure = ('BT_naive', 'glicko_board'), ('log_paired_t',)


def over(keys, k):
    return span([s[m][k] for s in sp for m in keys])


said(f"Elo kết luận ngược chiều {over(indep, 'wrong_near')} số cặp, so thẳng tốc độ {over(sure, 'wrong_near')}", f"cũng xuống {over(('BT_boot_model',), 'wrong_near')}",
     f"ngược chiều ở {over(indep, 'wrong_near_own')} cặp sát nhau", f"chỉ {over(indep, 'flip_log')} bị nửa kia", f"chính mã của bảng lệch {over(('glicko_board',), 'remeasure')}, không xa",
     f"quá mức ở {over(('glicko_board',), 'remeasure')} số cặp, không xa mức 5%", f"con số ấy là **{over(('glicko_board',), 'remeasure')}**, tức sát ngưỡng", f"chỉ lệch {over(('glicko_board',), 'remeasure')}.",
     f"lệch có {over(('glicko_board',), 'remeasure')}", f"chỉ lệch ở {over(('glicko_board',), 'remeasure')} số cặp")
for k, name in (('librispeech-10mins all', 'thứ nhất'), ('earnings22-10mins all', 'thứ hai')):
    p = R['pairs'][k]
    said(f"từ {p['glicko']} xuống {p['glicko_by_model']} trong {p['pairs']} cặp ở tập" + (' âm thanh thứ nhất' if name == 'thứ nhất' else ' thứ hai'))
K = R['whisperkit']
ok(sum(K['kinds'].values()) == K['devices'], 'tổng số máy')
said(f"{K['sessions']:,} phiên đo, {K['devices']} máy ({K['kinds']['iPhone']} iPhone, {K['kinds']['iPad']} iPad, {K['kinds']['Mac']} Mac), {K['models']} mô hình",
     f"gộp lại {100 * K['iphone_sd']:.1f}%", f"Chỉ {K['iphone_pairs']} cặp, từ {len(K['iphone_by_model'])} đời máy", f"cỡ {100 * K['iphone_robust']:.1f}%",
     f"cỡ {span(K['machine_by_model'])}")

calm, shaky = K['iphone_by_model'].values()
ok(abs(math.sqrt((calm['sd'] ** 2 + shaky['sd'] ** 2) / 2) - K['iphone_sd']) < 0.0005, 'nhiễu gộp phải khớp hai đời iPhone')
for ph in (calm, shaky):
    for gap in ('0.05', '0.1'):
        need = 2 * (1.96 + 0.8416) ** 2 * ph['sd'] ** 2 / math.log1p(float(gap)) ** 2 + 2
        ok(abs(ph[gap] / need - 1) < 0.17, f"số lần đo theo nhiễu {ph['sd']}, chênh {gap}: {ph[gap]}, công thức cho {need:.1f}")
said(f"mỗi đời {calm['pairs']} cặp: một đời lệch {100 * calm['sd']:.1f}%, đời kia {100 * shaky['sd']:.1f}%", f"**{two(calm['0.1'])} tới {two(round(shaky['0.1'], -1))} lần** mỗi máy",
     f"**{two(calm['0.05'])} tới {two(round(shaky['0.05'], -1))} lần**", f"ra {two(i10[0])} và {two(i5[0])} lần")
more = [e / t - 1 for t, _, e in R['repeats_two_machines']['normal'].values()]
ok(0.57 < min(more) and max(more) < 0.83, f'Elo hai máy: cần nhiều hơn 60–80%, số liệu {more}')

# Tiêu chí dừng
S = R['stop']
own, hard = S['random_models']['own'] + S['fixed_models']['own'], S['random_models']['bt'] + S['fixed_models']['bt']
ok(max(own) < 0.9, 'tiêu chí cũ: không ô nào được quá 90%')
ok(min(S['half_noise']['own']) > 0.9, 'nhiễu một nửa: phải trên 90%')
said(f'đúng **{span(own)}**', f'chỉ còn {span(hard)}', f"đúng **{span(S['half_noise']['own'])}**", f"tức {span(S['half_noise']['noise'])}")

# Wainer
A = R['wainer']
line = next(blocks(DOC, type='chart', chart='line'))
for k, a, b in line['rows']:
    ok([a, b] == [pct(v) for v in A['split50'][str(k)]], f'biểu đồ Wainer, {k} thuật toán')
F = A['full']
big = [A['split50'][k][0] for k in ('10', '16')]
said(f'chính paper là {span(big)}', f'16 thuật toán thì {pct(big[1])}% số cặp', f'lên tới {pct(big[1])}%', f"gọi **{pct(A['sim_k10_n20_declared']['shared'])}%** số cặp")
said(f"chỉ đúng {pct(A['sim_k10_n20']['shared'])}%", f"thì đúng {pct(A['sim_k10_n20']['indep'])}%", f"**{F['decided_BBT_only']} trong {F['pairs']}** cặp", f"**{span(A['wrong_sign'])}**",
     f"{F['algos']} thuật toán và {F['datasets']} bộ dữ liệu", f"giảm {A['add']['2']['post_sd'] / A['add']['30']['post_sd']:.1f} lần", f"chỉ giảm {A['add']['2']['true_sd'] / A['add']['30']['true_sd']:.2f} lần")
ok(F['pairs'] == F['algos'] * (F['algos'] - 1) // 2 and F['decided_BBT'] - F['decided_bootstrap'] == F['decided_BBT_only'], 'số cặp Wainer')
said(f'tức {970 / 3757:.1%}')

# Trang Paper Topics, đề tài NEW-15, ghi cùng số
t = next(x for x in json.loads((DATA / 'paper-topics-list.json').read_text(encoding='utf-8'))['topics'] if x['id'] == 'NEW-15')
p = R['pairs']['librispeech-10mins all']
for want, key in ((f"chỉ đúng {pct(C['40']['shared']['diff95'])}% số lần", 'ev'), (f"từ {p['glicko']} xuống {p['glicko_by_model']} trên {p['pairs']}", 'ev'), (f'40 máy là {math.sqrt(41 / 3):.1f} lần', 'ev'),
                  (f"{over(('glicko_board',), 'remeasure')}, tức sát ngưỡng", 'stop'), (f'{span(big)}', 'stop')):
    ok(want in t[key], f'Paper Topics thiếu ở {key}: {want!r}')

print(f'{checks} phép kiểm, {len(fails)} lỗi')
for x in fails:
    print('✗', x)
sys.exit(bool(fails))
