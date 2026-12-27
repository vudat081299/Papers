#!/usr/bin/env python3
"""Kiểm số đo trong LỜI của football-data-platform.html: thời gian, số lần nhanh hơn, tỉ lệ phải khớp results/bench và results/pipeline của đồ án.

Mỗi dòng tính lại số từ CSV rồi tìm đúng câu trong file nội dung. Sửa câu thì sửa cả dòng kiểm ở đây. Mã thoát 1 nếu sai.
"""
import csv
import re
import statistics as st
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parents[1]
TEXT = (HERE / 'data/football-data-platform.json').read_text(encoding='utf-8')
bad = 0


def says(text):
    global bad
    if text not in TEXT:
        bad += 1
        print(f'SAI  không thấy “{text}”')


def rows(path):
    with open(HERE / 'project/results' / path, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


SUM = {r['code']: r for r in rows('bench/summary.csv')}


def m(code, variant):
    """Trung vị của một biến thể trong summary.csv."""
    v = re.search(re.escape(variant) + r': ([\d.]+)', SUM[code]['main'])
    return float(v.group(1))


def raw(code, metric, variant=None):
    return [r['value'] for r in rows(f'bench/{code}.csv') if r['metric'] == metric and variant in (None, r['variant'])]


# So các cách đếm
for name, v in (('DuckDB, Parquet', f"{m('M10', 'DuckDB, Parquet'):.2f}"), ('Spark, Parquet', f"{m('M3', 'Parquet'):.2f}"), ('DuckDB, JSON', f"{m('M10', 'DuckDB, JSON'):.2f}"),
                ('Spark, JSON', f"{m('M3', 'JSON'):.1f}"), ('MapReduce, JSON', f"{m('M9', 'MapReduce'):.0f}")):
    says(f'["{name}", "{v}"]')
says(f"Đếm trên nó nhanh hơn trên JSON {m('M3', 'JSON') / m('M3', 'Parquet'):.0f} lần")
says(f"mất {m('M1', '25%'):.0f}, {m('M1', '50%'):.0f} và {m('M1', '100%'):.0f} giây")
says(f"{m('M2', '1 executor') / m('M2', '3 executor'):.1f} lần: {m('M2', '1 executor'):.1f} còn {m('M2', '3 executor'):.1f} giây")

# File nhỏ
a, b = m('M4', 'nạp 400 file gốc'), m('M4', 'nạp 4 file gộp')
says(f'"{a:.0f} giây", "{b:.1f} giây"')
c, d = m('M4', 'MapReduce 400 file'), m('M4', 'MapReduce 4 file')
says(f"chậm gấp {a / b:.0f} lần, và MapReduce chậm gấp {c / d:.0f} lần")
e, f = m('M4', 'Spark đọc 400 file gz'), m('M4', 'Spark đọc 4 file gz')
says(f'"**{e:.1f} giây**", "{f:.1f} giây"')

# Ghép theo ngăn
a, b = m('M6', 'join theo khoảng'), m('M6', 'join theo ô 5 giây')
says(f'"41 MB", "{a:.2f}"')
says(f'"79 MB", "{b:.2f}"')
says(f"Số cặp giảm **{399999440 / 2154873:.0f} lần**. Thời gian chỉ giảm **{a / b:.1f} lần**")

# Luồng
for r in ('1 trận', '12 trận'):
    globals()['p' + r[:2].strip()] = st.mean(map(float, raw('M12', 'batch_p95', r)))
    globals()['l' + r[:2].strip()] = st.mean(map(float, raw('M12', 'latency_p95', r)))
says(f"mỗi lượt tính lâu gấp {p12 / p1:.1f}, từ khoảng {p1:.0f} lên {p12:.1f} giây")
says(f"chỉ thêm {l12 - l1:.1f} giây")

# Chịu lỗi
x = [float(v) for v in raw('F7', 'seconds_to_correct')]
says(f'{int(x[0])} và {x[1]:.0f} giây sau khi mất máy thì đủ số')
says(f"{m('F2', 'mất worker2'):.0f} giây (183–247) so với {m('M1', '50%'):.0f}")
says(f"bật lại {float(raw('F11', 'seconds_to_safemode_off')[0]):.0f} giây thì dùng được, đủ {raw('F11', 'files_after')[0]} file")
says(f"còn đọc được {m('S3', 'RF 1'):.0f} trên 80 khoá")
g = [r['hypothesis_holds'] for r in SUM.values()]
wrong = sum(v in ('sai', 'sai một phần') for v in g)
says(f"{len(g)} phép, đoán đúng {sum(v.startswith('đúng') for v in g)}, một phép chưa đẩy tải tới ngưỡng, {['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy'][wrong]} phép sai")

again = sorted((float(r['value']), r['variant']) for r in rows('bench/F3.csv') if r['metric'] == 'seconds')
redo = {r['variant']: r['value'] for r in rows('bench/F3.csv') if r['metric'] == 'maps_rerun'}
says('ba lần: {:.0f}, {:.0f} và {:.0f} giây'.format(*(v for v, _ in again)))
says('{}, {} và {} việc chạy lại'.format(*(redo[k] for _, k in again)))
f2 = raw('F2', 'tasks_redone')
says(f'chạy lại {f2[2]} việc đã xong; hai lần kia chỉ {f2[0]} việc')

# Kết quả năm câu hỏi: chỗ hai tập trái nhau, độ tin của khu nhận bóng, may rủi
band = {r['data']: r for r in rows('eda/bq2_band.csv') if r['band'] == '30-70'}
for k, digits in (('big4_2015_16', '+{:.1f} [−{:.1f}; {:.1f}]'), ('other_matches', '+{:.1f} [{:.1f}; {:.1f}]')):
    says(digits.format(*(abs(float(band[k][c])) for c in ('net', 'net_lo', 'net_hi'))))
at = next(r for r in rows('eda/bq5_where.csv') if r['half'] == 'kiểm' and r['metric'] == 'cuoi')
says(f"chỉ báo ở {float(at['share_alert']):.0%} số trận, và báo thì đúng {float(at['hit']):.1%}. Người khác cùng vị trí là {float(at['hit_control']):.1%}")
luck = [float(next(r['share'] for r in rows('eda/bq1_validation.csv') if r['data'].startswith('xáo') and r['group'].startswith('z>=2'))),
        float(next(r['share_alert_shuffled'] for r in rows('eda/bq_setpiece_validation.csv') if r['variant'].startswith('BQ1')))]
says(f'khoảng {min(luck) * 100:.0f}–{max(luck) * 100:.0f}% bị báo')

# Công bố
steps, wall = rows('pipeline/steps.csv'), {}
for r in steps:
    if r['label'] in ('gold_0206', 'gold_0207') and r['wall_seconds'] and r['step'] != 'dq_stream':
        wall.setdefault(r['label'], {})[r['started_at']] = int(r['wall_seconds'])
t = sorted(sum(v.values()) for v in wall.values())
says(f'mất {t[0]} tới {t[1]} giây')
q = [r for r in rows('pipeline/gold_check.csv') if r['run_id'].startswith('20261227T1258')]
says(f"**{sum(r['status'] == 'ĐẠT' for r in q)} trên {len(q)}** phép so khớp")

print(f'SAI: {bad} chỗ' if bad else 'ĐẠT: số đo trong lời khớp results/ của đồ án')
sys.exit(bool(bad))
