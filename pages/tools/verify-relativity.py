#!/usr/bin/env python3
"""Kiểm số của pages/relativity.html: tính lại từng con số từ hằng số vật lý rồi đòi pages/data/relativity.json có đúng chuỗi ấy.

Mỗi phép kiểm là (cụm chữ phải có trên trang, giá trị tính lại, số ghi trên trang, sai số tương đối cho phép).
Cuối file kiểm hằng số trong pages/js/relativity-*.js còn khớp với lời văn.
Giới hạn đã biết: cụm chữ lặp lại hai nơi thì sửa lệch một nơi vẫn xanh.

Chạy:  python3 pages/tools/verify-relativity.py
Exit code: 1 nếu có phép kiểm không khớp.
"""
import json
import math
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent.parent
strings = []


def walk(x):
    if isinstance(x, str):
        strings.append(x)
    elif isinstance(x, (list, dict)):
        for v in (x.values() if isinstance(x, dict) else x):
            walk(v)


walk(json.loads((HERE / 'data/relativity.json').read_text(encoding='utf-8')))
TEXT = '\n'.join(strings).replace('**', '')
JS = '\n'.join(p.read_text(encoding='utf-8') for p in sorted((HERE / 'js').glob('relativity-*.js')))

c, G, g = 299792458.0, 6.6743e-11, 9.80665
GM_SUN, GM_EARTH, R_SUN = 1.32712440018e20, 3.986004418e14, 6.957e8
YEAR, DAY, ARCSEC, AU = 365.25 * 86400, 86400.0, 180 / math.pi * 3600, 1.495978707e11
TAU_MU = 2.1969811e-6


def gam(b):
    return 1 / math.sqrt(1 - b * b)


def z(b):
    return math.sqrt((1 + b) / (1 - b)) - 1


v_gps = math.sqrt(GM_EARTH / 2.656e7)
kin = v_gps ** 2 / 2 / c ** 2
NET = 4.4647e-10                         # độ lệch tần chuẩn của GPS (Ashby 2003), đã gồm geoid và Trái Đất quay
fly = lambda r: math.sqrt(1 - 1 / r)     # noqa: E731
T = 2 * 4.24 / 0.99
mercury = 6 * math.pi * GM_SUN / (c ** 2 * 5.790905e10 * (1 - 0.20563 ** 2)) * ARCSEC * 100 * YEAR / (87.9691 * DAY)
red_green = (650 / 530) ** 2

CHECKS = [
    ('4.7 × 10⁻⁹', 1.4 / c, 4.7e-9, .01), ('1.1 × 10⁻¹⁷', (1.4 / c) ** 2 / 2, 1.1e-17, .02),
    ('3.5 × 10⁻¹³', (250 / c) ** 2 / 2, 3.5e-13, .01), ('8.3 × 10⁻¹¹', kin, 8.3e-11, .01),
    ('4.9 × 10⁻⁹', (29780 / c) ** 2 / 2, 4.9e-9, .01),
    ('8 phút 20 giây', AU / c, 500, .005), ('1.3 giây', 3.844e8 / c, 1.3, .02), ('bảy vòng rưỡi', c / 40075e3, 7.5, .01),
    ('= 0.994c', 1.8 / 1.81, .994, .001),
    ('chừng 645 m', c * TAU_MU * .98, 645, .001), ('\\gamma = 5.03', gam(.98), 5.03, .001), ('11.0 μs', TAU_MU * 1e6 * gam(.98), 11.0, .005),
    ('bình 3.2 km', c * TAU_MU * .98 * gam(.98) / 1e3, 3.2, .02), ('còn 3.0 km', 15 / gam(.98), 3.0, .01),
    ('5.5 \\times 10^{17}', (gam(.99) - 1) * c ** 2, 5.5e17, .01), ('khoảng 17 nhà máy', (gam(.99) - 1) * c ** 2 / 1e9 / YEAR, 17, .03),
    ('gấp 3.7 lần', (gam(.99) - gam(.9)) / (gam(.9) - 1), 3.7, .005), ('động năng 9.01 mc²', gam(.995) - 1, 9.01, .001), ('động năng 6.09 mc²', gam(.99) - 1, 6.09, .001),
    ('\\approx 7250', 6800 / .93827, 7250, .001), ('khoảng 3 mét mỗi giây', c * (1 - math.sqrt(1 - (.93827 / 6800) ** 2)), 3, .06),
    ('T = 8.57', T, 8.57, .001), ('\\tau = 1.21', T / gam(.99), 1.21, .002), ('góp 8.40 năm', 2 * .99 * 4.24, 8.40, .001), ('góp 0.17 năm', T / gam(.99) ** 2, .17, .005),
    ('già thêm 8.1 năm', 8 / .99, 8.1, .003), ('già thêm 1.14 năm', 8 / .99 / gam(.99), 1.14, .001), ('10.7 năm', 8 / .6 / gam(.6), 10.7, .004),
    ('743\\ \\mathrm{Hz}', 700 * 343 / 323, 743, .001), ('661\\ \\mathrm{Hz}', 700 * 343 / 363, 661, .001), ('Tỷ số 1.124', 363 / 323, 1.124, .001),
    ('nghe 1,556 Hz', 700 / .45, 1556, .001), ('nghe 452 Hz', 700 / 1.55, 452, .001), ('khoảng 70 Hz', 2 * 10.5e9 / c, 70, .001),
    ('một phần năm tốc độ ánh sáng', (red_green - 1) / (red_green + 1), .2, .02), ('z = 0.44', z(.35), .44, .005), ('vào 701 nm', 486.1 * (1 + z(.35)), 701, .001),
    ('z = −0.31', z(-.35), -.31, .02), ('vào 337 nm', 486.1 * (1 + z(-.35)), 337, .001), ('chừng 55 km/s', 70 * .78, 55, .02), ('hai phần mười triệu', 59 / c, 2e-7, .02),
    ('2.08\\times10^{-43}', 8 * math.pi * G / c ** 4, 2.08e-43, .003), ('2.95 km', 2 * GM_SUN / c ** 2 / 1e3, 2.95, .002), ('8.87 mm', 2 * GM_EARTH / c ** 2 * 1e3, 8.87, .001),
    ('42.98″', mercury, 42.98, .0005), ('1.75″', 4 * GM_SUN / c ** 2 / R_SUN * ARCSEC, 1.75, .002),
    ('145 triệu năm', c ** 2 / g / 2 / YEAR / 1e6, 145, .005), ('3.6 × 10⁻¹⁷', g * .33 / c ** 2, 3.6e-17, .005), ('2.5 × 10⁻¹⁵', g * 22.5 / c ** 2, 2.5e-15, .02),
    ('9.7 × 10⁻¹³', g * 8849 / c ** 2, 9.7e-13, .006), ('khoảng 30 micro giây', g * 8849 / c ** 2 * YEAR * 1e6, 30, .02),
    ('2.12 × 10⁻⁶', GM_SUN / c ** 2 / R_SUN, 2.12e-6, .002), ('khoảng 67 giây', GM_SUN / c ** 2 / R_SUN * YEAR, 67, .002),
    ('3.87 km/s', v_gps / 1e3, 3.87, .002), ('−7.2 μs', -kin * DAY * 1e6, -7.2, .003), ('+45.8 μs', (NET + kin) * DAY * 1e6, 45.8, .001), ('+38.6 μs', NET * DAY * 1e6, 38.6, .001),
    ('khoảng 11.6 km mỗi ngày', NET * DAY * c / 1e3, 11.6, .005), ('phải dịch khoảng 0.4 vân', 2 * 11 / 5.5e-7 * (29780 / c) ** 2, .4, .02), ('ra 11.6 km', NET * DAY * c / 1e3, 11.6, .005), ('10.22999999543', 10.23 * (1 - NET), 10.22999999543, 1e-12), ('khoảng 46 ns', 4.442807633e-10 * .02 * math.sqrt(2.656e7) * 1e9, 46, .006),
    ('12.7 triệu km', 2 * 4.3e6 * GM_SUN / c ** 2 / 1e9, 12.7, .001), ('một phần mười hai', AU / (2 * 4.3e6 * GM_SUN / c ** 2), 12, .03),
    ('một phần vạn bán kính', 1 / fly(1.0001), 100, .001), ('chạy bằng 71%', fly(2), .71, .005), ('1.02 lần: 14%', fly(1.02), .14, .001), ('12 lần: 96%', fly(12), .96, .003),
    ('lên cao thêm 1.76 m', (9.8 * .6) ** 2 / 2 / 9.8, 1.76, .003), ('đi ngang 3.33 m', 10 / 3.6 * 1.2, 3.33, .002),
]
JS_NEEDS = ['G = 9.8, FLY = 1.2', 'F0 = 700, C = 343', 'LINES = [434.0, 486.1, 656.3]', 'return 1 / Math.sqrt(1 - b * b)', 'return Math.sqrt(1 - 1 / r)', 'return Math.sqrt((1 + b) / (1 - b))']

fails = []
for phrase, real, shown, tol in CHECKS:
    if phrase not in TEXT:
        fails.append(f'không thấy trên trang: "{phrase}"')
    if abs(real - shown) > tol * abs(shown):
        fails.append(f'"{phrase}": tính lại {real:.6g}, trang ghi {shown:.6g}')
fails += [f'JS thiếu: {s}' for s in JS_NEEDS if s not in JS]
print('\n'.join('✗ ' + f for f in fails) or f'✓ relativity: {len(CHECKS)} số và {len(JS_NEEDS)} hằng số trong JS khớp')
sys.exit(1 if fails else 0)
