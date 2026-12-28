#!/usr/bin/env python3
"""So hằng số của Config.swift và config.py: cùng tên thì phải cùng giá trị; hằng số chỉ có một bên phải nằm trong ONE_SIDE."""
import ast
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SWIFT = (ROOT / 'app/TennisCore/Sources/TennisCore/Config.swift').read_text(encoding='utf-8')
PYTHON = (ROOT / 'analysis/tennis_tracking/config.py').read_text(encoding='utf-8')

# Chỉ một bên cần: giao diện app, bám người (chỉ app làm), giới hạn cảm biến, bit của file, khoảng ghép nhãn khi chấm điểm.
ONE_SIDE = {'gyrolimitdps', 'statusintervalseconds', 'calibrationminpoints', 'calibrationminnearbaseline', 'calibrationmaxrms',
            'trackgatebase', 'trackgatespeed', 'trackdoubt', 'trackdoubtaftergap', 'trackothersseconds',
            'flaggap', 'flagsaturated', 'labelmatchseconds', 'strokekinds'}


def key(name):
    return name.replace('_', '').lower()


def swift_value(text):
    text = text.strip()
    if m := re.fullmatch(r'([\d.]+)\.\.\.([\d.]+)', text):
        return tuple(map(float, m.groups()))
    if text.startswith('['):
        return tuple(re.sub(r'(?<!^)([A-Z])', r'_\1', s).lower() for s in re.findall(r'\.(\w+)', text))
    return float(text.replace('_', ''))


swift = {key(n): swift_value(v) for n, v in re.findall(r'public static let (\w+)(?:\s*:\s*[^=]+)?\s*=\s*([^\n/]+)', SWIFT)}
scope = {}
exec(compile(ast.parse(PYTHON), 'config.py', 'exec'), scope)
python = {key(n): v for n, v in scope.items() if n.isupper()}
python = {k: tuple(v) if isinstance(v, (tuple, list)) else float(v) for k, v in python.items()}

bad = [f'{k}: Swift {swift[k]}, Python {python[k]}' for k in sorted(swift.keys() & python.keys()) if swift[k] != python[k]]
bad += [f'{k}: chỉ có ở {"Swift" if k in swift else "Python"}' for k in sorted((swift.keys() ^ python.keys()) - ONE_SIDE)]
if bad:
    print('Hằng số Swift và Python lệch nhau:', *bad, sep='\n  ')
    sys.exit(1)
print(f'hằng số: {len(swift.keys() & python.keys())} cái khớp nhau')
