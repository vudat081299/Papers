"""Tính lại các số trong pages/data/chemistry.json và kiểm bảng của chemistry-data.json. Chạy: python3 pages/tools/verify-chemistry.py"""
import json
import math
import pathlib
import sys

DATA = pathlib.Path(__file__).resolve().parent.parent / 'data'
TEXT = (DATA / 'chemistry.json').read_text(encoding='utf-8')
TABLE = json.loads((DATA / 'chemistry-data.json').read_text(encoding='utf-8'))
R, F, NA = 8.314462618, 96485.33, 6.02214076e23
bad = []


def has(name, value, spec, shown):
    """value tính lại, định dạng theo spec, phải ra đúng chuỗi shown, và shown phải có trong trang."""
    got = format(value, spec)
    if got != shown.replace('−', '-'):
        bad.append(f'{name}: tính ra {got}, trang ghi {shown}')
    if shown not in TEXT:
        bad.append(f'{name}: không thấy {shown} trong trang')


has('Khối lượng Cl', .7576 * 34.969 + .2424 * 36.966, '.2f', '35.45')
has('ΔH đốt CH₄, nước lỏng', -393.5 + 2 * -285.8 + 74.8, '.1f', '−890.3')
has('Nhiệt lượng kế', 100 * 4.18 * 6.2, ',.0f', '2,592')
has('Nung vôi', 178300 / 160.6, ',.0f', '1,110')
has('ΔG° pin Daniell', -2 * F * 1.10 / 1000, '.0f', '−212')
has('Áp suất thẩm thấu', 2 * .154 * .08206 * 310, '.1f', '7.8')
has('Hiệu suất ATP', 32 * 30.5 / 2870 * 100, '.0f', '34')
has('H₂ từ HCl', .02 * 22.4, '.3f', '0.448')
if 463 / (40.7 / 2) < 20 or 'yếu hơn hơn hai mươi lần' not in TEXT:
    bad.append('Liên kết O–H so với một liên kết hydro không còn hơn 20 lần')
has('Tuổi C-14', 2 * 5730, ',.0f', '11,460')

ka = 1.8e-5
h = (-ka + math.sqrt(ka * ka + 4 * ka * .1)) / 2
has('pH CH₃COOH 0.1 M', -math.log10(h), '.2f', '2.88')
has('Độ phân ly', h / .1 * 100, '.1f', '1.3')
has('pH NH₃ 0.1 M', 14 + math.log10(h), '.2f', '11.12')
kb = 1e-14 / 10 ** -4.76
has('pH tương đương', 14 + math.log10(math.sqrt(kb * .05)), '.1f', '8.7')
has('pH trung tính 100 °C', -math.log10(math.sqrt(5.1e-13)), '.1f', '6.1')
has('Arrhenius 25 → 35 °C', math.exp(50000 / R * (1 / 298.15 - 1 / 308.15)), '.1f', '1.9')


def tail(ea, t):
    x = ea * 1000 / R / t
    return math.erfc(math.sqrt(x)) + 2 * math.sqrt(x / math.pi) * math.exp(-x)


has('Phần vượt 10 kJ, 300 K', tail(10, 300) * 100, '.1f', '4.6')
has('Phần vượt 10 kJ, 400 K', tail(10, 400) * 100, '.1f', '11.1')
if not .9e-8 < tail(50, 300) < 1.1e-8:
    bad.append('Phần vượt 50 kJ ở 300 K không còn cỡ 1 phần 100 triệu')
fission = 1 / 235.04 * NA * 200e6 * 1.602e-19 / 1000   # khoảng 200 MeV mỗi phân hạch
if round(fission / 1e7) != 8:
    bad.append(f'Phân hạch 1 g U-235: {fission:.2e} kJ')

cells = [c['E'] for c in TABLE['halfCells']]
if cells != sorted(cells):
    bad.append('halfCells không xếp theo E° tăng dần')
if len(TABLE['vsepr']) != 13:
    bad.append('vsepr phải có 13 tổ hợp')
for d in '123':
    for a in ('nucleophile', 'base', 'bulky', 'weak'):
        for s in ('protic', 'aprotic'):
            for t in ('cool', 'hot'):
                now = dict(degree=d, agent=a, solvent=s, heat=t)
                rule = next((r for r in TABLE['mechanisms'] if all(now[k] == v for k, v in r['when'].items())), None)
                if not rule:
                    bad.append(f'mechanisms: không có dòng cho {now}')
                elif d == '3' and 'SN2' in (rule['main'], rule.get('minor')) or d == '1' and {'SN1', 'E1'} & {rule['main'], rule.get('minor')}:
                    bad.append(f'mechanisms: sai bậc carbon ở {now}')

print('\n'.join(bad) if bad else 'chemistry: mọi số khớp')
sys.exit(1 if bad else 0)
