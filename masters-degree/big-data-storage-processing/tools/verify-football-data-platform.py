#!/usr/bin/env python3
"""Kiểm số của các hình trong masters-degree/big-data-storage-processing/football-data-platform.html.

  A. FILE SỐ: figures.json và evidence.json trùng bản sinh lại từ results/ của đồ án (đếm từng pha đã được kiểm khi sinh).
  B. LỜI: mỗi số viết tay trong alt, caption, texts, title của khối viz được tính lại từ CSV. Tìm không thấy câu cũng là lỗi:
     sửa câu thì sửa cả dòng kiểm ở đây.
  C. SỐ ĐO THẬT (chịu lỗi, hiệu năng, phân mảnh) trong hình kiến trúc, viz-faults, viz-perf, viz-placement: đối chiếu results/bench của đồ án.

Chạy: python3 masters-degree/big-data-storage-processing/tools/verify-football-data-platform.py. Mã thoát 1 nếu sai.
"""
import csv
import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PROJECT = ROOT / 'masters-degree/big-data-storage-processing/project'
spec = importlib.util.spec_from_file_location('fdp_build', ROOT / 'masters-degree/big-data-storage-processing/tools/build-football-data-platform-figures.py')
B = importlib.util.module_from_spec(spec)
spec.loader.exec_module(B)
bad = 0


def check(ok, what):
    global bad
    bad += not ok
    if not ok:
        print('SAI  ' + what)


def rows(name):
    with open(PROJECT / 'results' / (name + '.csv'), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


# A
built = B.build()
for name, data in built.items():
    p = ROOT / f'masters-degree/big-data-storage-processing/data/football-data-platform-{name}.json'
    check(p.exists() and p.read_text(encoding='utf-8') == B.dump(data), f'{p.name} cũ: chạy lại build-football-data-platform-figures.py')
F = built['figures']

# B
VIZ = {}


def walk(o):
    if isinstance(o, dict):
        if o.get('type') == 'viz':
            VIZ[o['id']] = json.dumps(o, ensure_ascii=False)
        for v in o.values():
            walk(v)
    elif isinstance(o, list):
        for v in o:
            walk(v)


walk(json.loads((Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'masters-degree/big-data-storage-processing/data/football-data-platform.json').read_text(encoding='utf-8')))
IDS = ['mess', 'small-files', 'architecture', 'bq1', 'bq2', 'bq3', 'bq4', 'bq5', 'faults', 'perf', 'placement']
for i in IDS:
    check('viz-' + i in VIZ, f'thiếu khối viz-{i}')


def says(fig, text):
    check(text in VIZ.get('viz-' + fig, ''), f'viz-{fig}: không thấy “{text}”')


def pct(v):
    return f'{round(v * 100)}%'


def tenth(v, lo, hi, what):
    check(lo <= v * 10 <= hi, f'{what}: {v:.3f} không nằm trong {lo}–{hi} phần mười')


q, fl, n = F['quality'], F['files'], lambda v: f'{v:,}'
says('mess', f"{n(F['matches']['all'])} trận")
says('mess', f"{n(q['Q01'][0])} dòng nhận bóng")
says('mess', f"{n(q['Q03'][0])} dòng, gần một phần ba")
check(.3 < q['Q03'][0] / q['Q03'][1] < 1 / 3, 'Q03 không phải gần một phần ba')
says('mess', f"{q['Q09'][0]} trận sai tỷ số")
says('mess', f"Một trong {q['Q26'][1]} file")
says('mess', f"chỉ đọc được {q['Q26'][1] - q['Q26'][0]} trên {q['Q26'][1]} file")
says('mess', f"{n(F['mess']['broken']['nul_bytes'])} byte")

says('small-files', f"{n(fl['files'])} small files become {fl['packed']}")
says('small-files', f"{n(fl['files'])} file, mỗi file khoảng {round(fl['mb'] / fl['files'])} MB, máy điều phối phải nhớ {n(2 * fl['files'])} mục, ba bản tốn {3 * fl['mb'] / 1000:.1f} GB")
says('small-files', f"{fl['packed']} file, mỗi file khoảng {round(fl['packedMb'] / fl['packed'])} MB, {2 * fl['packed']} mục, ba bản tốn {3 * fl['packedMb'] / 1000:.1f} GB")
says('small-files', f"{n(fl['events'])} sự kiện")

opp = {o['name'] + o['date']: o for o in F['opponents']}
lei, mu = opp['Leicester City2016-02-06'], opp['Manchester United2016-03-20']
a, b, c, d = lei['lanes'], mu['lanes'], lei['corners'], mu['corners']
check([a['level'], b['level'], c['level'], d['level'], a['top'], b['top'], c['top'], d['top']] == [0, 2, 0, 2, 0, 0, 0, 0], 'mức báo hoặc ô cao nhất của hai ví dụ đã đổi')
says('bq1', f"cánh trái {pct(a['rows'][0][1])} số lượt, mức chung của giải {pct(a['rows'][0][2])}: giữ cân")
says('bq1', f"cánh trái {pct(b['rows'][0][1])}, mức chung {pct(b['rows'][0][2])}: dồn người; trong trận, {b['rows'][0][3]} trên {b['played']} lượt")
says('bq4', f"ngắn {pct(c['rows'][0][1])}, mức chung {pct(c['rows'][0][2])}, chưa đủ khác")
says('bq4', f"ngắn {pct(d['rows'][0][1])}, mức chung {pct(d['rows'][0][2])}: cử người chống; trong trận chỉ {d['rows'][0][3]} trên {d['played']} quả")
L1, L4 = F['levels']['BQ1'], F['levels']['BQ4']
says('bq1', 'chỉ đúng 5 trên 10 lần'), tenth(L1[0]['hit'], 4.5, 5.5, 'BQ1 giữ cân')
says('bq1', 'gần 6 trên 10 lần đúng, nên chỉ nghiêng'), tenth(L1[1]['hit'], 5.6, 6, 'BQ1 nghiêng')
says('bq1', 'khoảng 6 trên 10 lần đúng; đem cùng lời khuyên ấy cho đội khác thì chỉ 5'), tenth(L1[2]['hit'], 5.5, 6.5, 'BQ1 dồn'), tenth(L1[2]['hit_control'], 4.5, 5.5, 'BQ1 đối chứng')
says('bq4', 'hơn 5 trên 10 lần đúng; đem cùng lời khuyên ấy cho đội khác thì chỉ 4'), tenth(L4[1]['hit'], 5.1, 5.5, 'BQ4 nghiêng'), tenth(L4[1]['hit_control'], 3.5, 4.5, 'BQ4 đối chứng')
says('bq4', 'gần 6 trên 10 lần đúng; đem cùng lời khuyên ấy cho đội khác thì chỉ 4'), tenth(L4[2]['hit'], 5.6, 6, 'BQ4 dồn'), tenth(L4[2]['hit_control'], 3.5, 4.5, 'BQ4 đối chứng')
v = next(r for r in rows('eda/bq_setpiece_validation') if r['data'] == 'bốn giải' and r['variant'] == 'goc5' and r['half'] == 'kiểm')
says('bq4', f"đúng {pct(float(v['hit']))} số lần, dưới mức 55%")
check(min(F['cornerXg'][:4]) == F['cornerXg'][0], 'phạt góc ngắn không còn ít nguy hiểm nhất')

z = F['press']['main']
near = sum(r['net'] * r['n_pressed'] for r in z[:2]) / sum(r['n_pressed'] for r in z[:2])
far = [r for r in rows('eda/bq2_metres') if r['unit'] == 'cú sút']
says('bq2', '0–18 m: thêm 2.0 cú sút, chắc'), says('bq2', '18–26 m: thêm 1.0 cú sút'), says('bq2', '26–61 m: thêm 0.1, nhưng 2,444 trận khác lại cho thêm 0.9')
band = {r['band']: r for r in far}
check(f"{float(band['0-20']['net']):.1f}" == '2.0' and float(band['0-20']['net_lo']) > 0, '0–18 m')
check(f"{float(band['20-30']['net']):.1f}" == '1.0', '18–26 m')
check(f"{float(band['30-70']['net']):.1f}" == '0.1' and float(band['30-70']['net_lo']) < 0, '26–61 m')
again = next(r for r in rows('eda/bq2_band') if r['band'] == '30-70' and r['data'] == 'other_matches')
check(f"{float(again['net']):.1f}" == '0.9' and float(again['net_lo']) > 0, '26–61 m ở các trận khác')
check(z[2]['net_lo'] > 0 > F['press']['xg'][2]['net_lo'], '18–26 m: cú sút chắc, xG chưa chắc')
check(all(r['net_lo'] > 0 for r in F['press']['xg'][:2]), 'xG của 18 m đầu phải chắc')

m = F['match']['minutes']
goals = [[r[1] for i, r in enumerate(m) if r[k] and (not i or r[k] > 0)] for k in (7, 8)]
check(goals == [[87], [3, 48, 60]], f'phút ghi bàn {goals}')
check([r[1] for r in m if r[6] == 2 and r[4] > 0] == [81], 'phút đỏ')
check([r[1] for r in m if r[6] == 1 and r[4] > 0] == [20, 73, 74, 75, 80], 'phút vàng')
says('bq3', 'Vàng ở phút 20, 73 tới 75 và 80. Đỏ ở phút 81')
says('bq3', 'Ba bàn thua ở phút 3, 48 và 60 đều không có cảnh báo')
red = F['match']['signals']['đỏ']
says('bq3', '7 tới 8 lần, mười phút sau vẫn còn lệch'), tenth(red['still'], 7, 8, 'BQ3 còn lệch')
says('bq3', '8 lần không có bàn thua'), tenth(1 - red['goal'], 7.5, 8.5, 'BQ3 không thủng lưới')

h = lei['hubs']
says('bq5', f"{h[0]['name']} có mặt trong {pct(h[0]['share'])} số đợt tấn công có cú sút, {h[1]['name']} {pct(h[1]['share'])}, {h[2]['name']} {pct(h[2]['share'])}")
check(not h[0]['zone'][3] and not h[1]['zone'][3], 'Mahrez, Vardy có khu báo')
w = next(x for x in mu['hubs'] if x['name'] == 'Anthony Martial')
says('bq5', f"{w['name']} nhận {pct(w['zone'][1])} số bóng ở cánh trái, 35 m cuối; người cùng vị trí {pct(w['zone'][2])}")
check(w['zone'][0] == 10 and w['zone'][3], 'khu của Martial không còn là cánh trái, 35 m cuối')
says('bq5', 'hơn một nửa số trận; chọn bừa ba người thì khoảng 3 trên 10'), tenth(F['hubs']['three'], 5.01, 6, 'BQ5 ba tên'), tenth(F['hubs']['three_random'], 2.5, 3.5, 'BQ5 chọn bừa')

at = next(r for r in rows('eda/bq5_where') if r['half'] == 'kiểm' and r['metric'] == 'cuoi')
says('bq5', 'đúng khoảng 4 trên 10 trận; người khác cùng vị trí là 3'), tenth(float(at['hit']), 3.5, 4.5, 'BQ5 khu'), tenth(float(at['hit_control']), 2.5, 3.5, 'BQ5 khu, đối chứng')

# C
bench = {}
for f in (PROJECT / 'results/bench').glob('[FMS][0-9]*.csv'):
    for r in rows('bench/' + f.stem):
        bench.setdefault((f.stem, r['metric']), []).append((r['variant'], r['value']))


def vals(code, metric, variant=None):
    out = [float(v) for a, v in bench.get((code, metric), []) if variant in (None, a)]
    check(bool(out), f'bench {code} không có {metric}')
    return out or [0.0]


T, P = F['faults'], F['perf']
f2, f4, f6, f7 = T['F2'], T['F4'], T['F6'], T['F7']
f2s, back, ok7 = sorted(vals('F2', 'seconds')), vals('F11', 'seconds_to_safemode_off', 'bật lại')[0], sorted(vals('F7', 'seconds_to_correct'))
half = sorted(vals('M1', 'seconds', '50%'))[1]
says('architecture', f"{back:.0f} giây sau dùng lại được, đủ {vals('F11', 'files_after')[0]:.0f} file")
says('architecture', f"từ {half:.0f} lên {f2s[1]:.0f} giây, lâu nhất {f2s[2]:.0f}, vẫn đủ dòng")
says('architecture', f"đủ số sau {ok7[0]:.0f} và {ok7[1]:.0f} giây")
says('architecture', 'tin chờ thêm vài giây, không mất tin nào'), check(max(vals('F4', 'max_ack_wait')) < 10 and not any(vals('F4', 'producer_errors') + vals('F4', 'teams_off')), 'F4')
says('architecture', 'mất một máy thì vẫn đọc, ghi được. Mất hai máy thì nó từ chối trả lời')
check(vals('F12', 'read_quorum', 'mất 1 node') == [80] and vals('F12', 'write_quorum_ok', 'mất 1 node') == [1] and vals('F12', 'read_quorum', 'mất 2 node') == [0], 'F12')

says('faults', f"{f7['app'][0]:.0f} giây có app mới ở máy khác, {f7['done'][0]:.0f} giây đủ số, 0 chỗ lệch")
says('faults', f"{f4['lost']:.0f} giây sau hai máy còn lại nhận việc, 0 tin lỗi")
says('faults', f"{f2s[1]:.0f} giây thay vì {half:.0f}, vẫn đủ {n(f2['rows'])} dòng")
check(f2['ok'] and f2['seen'] == 60.2 and not (f4['errors'] or f4['off'] or f7['off']), 'faults: có lần không đủ số, hoặc thời gian nhận ra không còn là khoảng một phút')
check(55 < f7['app'][0] and vals('F6', 'archive_duplicate_offsets') == [0] and vals('F6', 'bq3_same') == [82], 'F6, F7')
says('faults', 'Thử hai lần'), says('faults', 'Thử ba lần, mỗi lần {sent} tin'), says('faults', 'Hai trong ba lần'), says('faults', 'cả 82 phút khớp')
check(len(f7['done']) == 2 and len(f4['wait']) == len(f2['runs']) == 3 and sum(x > 20 for x in f4['slow']) == 2 and f6['kept'] == f4['sent'], 'số lần thử')
check(all(x > 0 for x in f2['redone']), 'F2: phải có việc làm lại')

says('perf', 'Four of our eleven bets were wrong'), says('perf', 'sáu lần đoán đúng, một lần chưa đo tới ngưỡng')
check([sum(v.startswith(k) for v in F['holds'].values()) for k in ('sai', 'đúng', 'chưa')] == [4, 6, 1], 'số phép đoán đúng, sai')
times = lambda k: P[k][0] / P[k][-1]
says('perf', f"chậm hơn {1 / times('M4'):.1f} lần"), says('perf', f"số cặp giảm {times('M6pairs'):.0f} lần nhưng chỉ nhanh {times('M6'):.1f} lần")
says('perf', f"mỗi lượt chậm {1 / times('M12'):.1f} lần"), says('perf', f"đo được {times('M2'):.1f} lần, {times('M2') / 3:.0%} mức lý tưởng")
says('perf', f"bớt được {times('M6pairs'):.0f} lần việc mà chỉ nhanh {times('M6'):.1f} lần")
says('perf', f"{sorted(vals('M3', 'input_mb', 'parquet'))[1]:.0f} MB thay vì {n(round(vals('M3', 'input_mb', 'json')[0]))} MB")
says('perf', 'phải chuyển gấp đôi')
moved = [sum(vals('M6', 'shuffle_remote_mb', v) + vals('M6', 'shuffle_local_mb', v)) for v in ('o_5_giay', 'khoang')]
check(1.8 < moved[0] / moved[1] < 2.2, 'M6: shuffle không còn gấp đôi')
fixed = P['M1'][0] - (P['M1'][2] - P['M1'][0]) / 3
says('perf', 'Khoảng 27 giây là phần cố định'), check(26 < fixed < 28.5, f'M1 phần cố định {fixed:.1f}'), says('perf', 'Mỗi câu hỏi 200 lần'), check(set(vals('M13', 'n', 'cassandra_truoc_tran')) == {200}, 'M13 số lần')
says('perf', f"bảng thật của nhóm có {fl['packed']} file"), says('perf', '4 file chỉ chia cho 4 phần việc'), check(set(vals('M4', 'partitions', 'gz4')) == {4}, 'M4 partitions')
says('perf', '16 file không chia đều')

S = F['placement']
count = [S['blocks'].count(m) for m in (1, 2, 3)]
says('placement', f'giữ {count[0]}, {count[1]} và {count[2]} khối, tắt máy 2 mất {count[1]} khối')
says('placement', f"chia {S['keys'][0]}, {S['keys'][1]} và {S['keys'][2]} khoá, tắt máy 3 mất {S['keys'][2]} khoá")
says('placement', f"còn đọc được {sum(S['keys'][:2])} trên {sum(S['keys'])} khoá")
says('placement', 'đọc tới khối số 2 thì báo lỗi'), check(vals('S2', 'bytes_read')[0] == 128 * 2 ** 20 and S['blocks'][1] == 2, 'S2: đọc dừng ở khối số 2')
says('placement', 'bật máy lại thì file nguyên vẹn'), check(vals('S2', 'sha256_match') == [1], 'S2 sha256')
says('placement', 'máy nào cũng đủ khối'), check(all(vals('S1', f'blocks_worker{m}', 'rf3') == vals('S1', 'blocks_total', 'rf3') for m in (1, 2, 3)), 'S1 RF 3')

print('SAI: %d chỗ' % bad if bad else 'ĐẠT: hai file số trùng bản sinh lại; mọi số viết tay trong 11 hình khớp CSV')
sys.exit(bool(bad))
