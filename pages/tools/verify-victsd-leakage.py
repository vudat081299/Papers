#!/usr/bin/env python3
"""Kiểm số liệu của pages/victsd-leakage.html. Không cần mạng.

  A. HÌNH: pages/data/victsd-leakage-results.json có đủ số; giá trị nằm trong khoảng 95%; mức giảm và phần tiêu đề thêm được khớp phép trừ.
  B. CHỮ: các số F1, macro F1, AUC viết trong bài khớp file ấy; ví dụ tính tay, design effect, phần trăm tính lại ra đúng.

Chạy: python3 pages/tools/verify-victsd-leakage.py. Mã thoát 1 nếu có điều không khớp.
"""
import json
import sys
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data'
CV = json.loads((DATA / 'victsd-leakage-results.json').read_text(encoding='utf-8'))['cv']
DOC = json.loads((DATA / 'victsd-leakage.json').read_text(encoding='utf-8'))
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


TEXT = '\n'.join(walk(DOC)).replace('\u00a0', ' ')


def said(*parts):
    for p in parts:
        ok(p in TEXT, f'không thấy trong bài: {p!r}')


def f(x, sign=False):
    return (f'{x:+.3f}' if sign else f'{x:.3f}').replace('-', '−')


for lab, metrics in CV.items():
    for met, d in metrics.items():
        at = f'{lab}/{met}'
        for name, m in d['models'].items():
            for k in ('random', 'group', 'drop'):
                v, lo, hi = m[k]
                ok(lo <= v <= hi, f'{at}/{name}/{k}: giá trị ngoài khoảng')
            ok(abs(m['random'][0] - m['group'][0] - m['drop'][0]) < 3e-5, f'{at}/{name}: mức giảm lệch')
        for fam, (a, b) in {'tfidf': ('comment+title', 'comment'), 'e5': ('e5_comment+title', 'e5_comment')}.items():
            for k in ('random', 'group'):
                ok(abs(d['models'][a][k][0] - d['models'][b][k][0] - d['gain'][fam][k][0]) < 3e-5, f'{at}/{fam}/{k}: phần thêm được lệch')

F1, MACRO, AUC, CON = CV['toxic']['f1'], CV['toxic']['macro'], CV['toxic']['auc'], CV['constructive']['f1']
# Bảng F1 của lớp toxic: mỗi ô là giá trị và khoảng 95%
for name in F1['models']:
    for k in ('random', 'group', 'drop'):
        v, lo, hi = F1['models'][name][k]
        said(f'**{f(v)}** {{small|[{f(lo)}; {f(hi)}]}}')
c, t, ct = (F1['models'][n] for n in ('comment', 'title', 'comment+title'))
g, e = F1['gain']['tfidf'], F1['gain']['e5']['group']
said(f"[[F1]] của lớp toxic tăng {f(g['random'][0])}", f"F1 lớp toxic {f(c['random'][0])} so với {f(c['group'][0])}",
     f"F1 lớp toxic là **{f(c['random'][0])}**, còn macro F1 là **{f(MACRO['models']['comment']['random'][0])}**",
     f"Chia ngẫu nhiên: {f(t['random'][0])} và {f(c['random'][0])}", f"chỉ đọc tiêu đề còn {f(t['group'][0])}",
     f"giảm {f(c['drop'][0])}, khoảng 95% là [{f(c['drop'][1])}; {f(c['drop'][2])}]",
     f"ghép tiêu đề đạt {f(ct['random'][0])}", f"còn {f(ct['group'][0])}, không hơn {f(c['group'][0])}", f"F1 lớp toxic giảm {f(ct['drop'][0])}",
     f"{f(g['group'][0])} với TF-IDF, khoảng 95% là [{f(g['group'][1])}; {str(round(g['group'][2], 4)).replace('-', '−')}]",
     f"{f(e[0])} với E5, khoảng [{f(e[1])}; {f(e[2])}]", f"cũng thấp hơn {f(-MACRO['gain']['tfidf']['group'][0])}", f"hơn đoán mò ({f(AUC['models']['title']['group'][0])})")
a = AUC['gain']['tfidf']['group']
said(f"{f(a[0])}, khoảng [{f(a[1])}; {f(a[2], True)}] có chứa 0")
ok(a[1] < 0 < a[2], 'khoảng AUC phải chứa 0')
k = CON['gain']['tfidf']['group']
said(f"giảm từ {f(CON['models']['comment']['random'][0])} xuống {f(CON['models']['comment']['group'][0])}",
     f"giảm từ {f(CON['models']['comment+title']['random'][0])} xuống {f(CON['models']['comment+title']['group'][0])}",
     f"{f(k[0], True)} với khoảng [{f(k[1])}; {f(k[2])}]")

# Lời đổi theo nút của hình: đúng dấu, đúng chuyện "khoảng có chứa 0" ở mọi trạng thái dùng chung lời ấy
for fam in ('tfidf', 'e5'):
    ok(all(CV['toxic'][m]['gain'][fam]['random'][1] > 0 for m in ('f1', 'macro', 'auc')), f'{fam}: tiêu đề phải giúp rõ khi chia ngẫu nhiên')
    ok(F1['gain'][fam]['group'][2] < 0 and MACRO['gain'][fam]['group'][2] < 0, f'{fam}: F1 trên bài mới phải thấp hơn')
    ok(AUC['gain'][fam]['group'][1] < 0 < AUC['gain'][fam]['group'][2], f'{fam}: AUC trên bài mới phải chứa 0')
for m in ('f1', 'macro', 'auc'):
    ok(CV['constructive'][m]['gain']['tfidf']['group'][1] > 0, f'constructive tfidf {m}: phải dương')
    ok(CV['constructive'][m]['gain']['e5']['group'][1] < 5e-4, f'constructive e5 {m}: phải chạm 0')


def score(tp, fp, pos=11, neg=89):
    fn, tn = pos - tp, neg - fp
    f1, f0 = 2 * tp / (2 * tp + fp + fn), 2 * tn / (2 * tn + fp + fn)
    return (tp + tn) / (pos + neg), f1, (f1 + f0) / 2, f0


acc, f1, macro, f0 = score(5, 6)
said(f'accuracy {acc:.0%}, F1 lớp toxic {f1:.3f}, macro F1 {macro:.3f}', f'= {f0:.3f}', f'= {macro:.3f}')
none, every = score(0, 0), score(11, 89)
said(f'{none[0]:.0%}, 0 và {none[2]:.3f}', f'{every[0]:.0%}, {every[1]:.3f} và {every[2]:.3f}')
ok(f(F1['floor']) == f'{every[1]:.3f}' and f(MACRO['floor']) == f'{none[2]:.3f}', 'mốc không cần mô hình')

said(f'{974 / 1000:.1%}', f'{1101 / 10000:.1%}', f'{3596 / 10000:.1%}', f'\\approx {1 + 36.31 * 0.2788:.1f}', '552')
ok(round(10000 / 18.11) == 552, 'cỡ hiệu dụng')
ok(2 * 2 * 5 * 3 == 60, 'số lần huấn luyện')
bars = next(b for p in DOC['blocks'] if p['type'] == 'part' for s in p['blocks'] for b in s['blocks'] if isinstance(b, dict) and b.get('chart') == 'bar')
ok(sum(r[1] for r in bars['rows']) == 274 and bars['rows'][0][1] * 2 == 274, 'tổng số bài trong biểu đồ')

# Hai phép thử với tiêu đề: thay bằng mã vô nghĩa, và để mô hình tự chọn trọng số
AB = json.loads((DATA / 'victsd-leakage-results.json').read_text(encoding='utf-8'))['ablation']
C = CV['toxic']['f1']['models']['comment'] if 'toxic' in CV and 'f1' in CV['toxic'] else None
said(f"mã vô nghĩa đạt F1 lớp toxic **{f(AB['random']['code']['mean'])}**", f"{f(AB['group']['code']['mean'])} so với")
if C:
    said(f"điểm vẫn tăng {f(AB['random']['code']['mean'] - C['random'][0])}", f"thấp hơn {f(C['group'][0] - AB['group']['weighted']['mean'])}")

# Trang Paper Topics, đề tài MD-11, ghi cùng số
ev = json.dumps(json.loads((DATA / 'paper-topics-list.json').read_text(encoding='utf-8')), ensure_ascii=False)
mc, mt = MACRO['models']['comment'], MACRO['models']['comment+title']
for p in (f"macro F1 giảm từ {f(mc['random'][0])} xuống {f(mc['group'][0])}", f"tăng lên {f(mt['random'][0])}, chia theo bài thì chỉ còn {f(mt['group'][0])}", f"Macro F1 chỉ giảm {f(mc['drop'][0])}"):
    ok(p in ev, f'Paper Topics thiếu: {p!r}')

print(f'{checks} phép kiểm, {len(fails)} lỗi')
for x in fails:
    print('✗', x)
sys.exit(bool(fails))
