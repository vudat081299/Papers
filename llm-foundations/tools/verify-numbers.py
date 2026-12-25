#!/usr/bin/env python3
"""Tính lại các con số của khoá và đối chiếu với chữ đang hiện trên trang.

Chạy:  python3 llm-foundations/tools/verify-numbers.py [NN …]      (không tham số: mọi chương)

Mỗi chương một file numbers/chNN.py, có hàm checks(c). Trong đó gọi:
    c('tên phép tính', giá_trị_tính, '0.6457')                 số chép đúng như trên trang: chấm thập phân, phẩy hàng nghìn
    c('tên', giá_trị, '101,770', 'tổng cộng 101,770 parameter')  thêm đoạn chữ chứa số, khi riêng con số dễ trùng chỗ khác
Đạt khi giá trị làm tròn đúng bằng số trên trang và đoạn chữ ấy còn trong data/NN-*.json.
Số có từ hai chữ số thập phân hoặc có dấu phẩy hàng nghìn mà không phép kiểm nào nhắc tới thì phải nằm trong GIVEN của file ấy
({nguồn: 'các số'}: chép từ bài báo hoặc cho sẵn); nhờ vậy sửa sót một chỗ trong nhiều chỗ lặp cùng số cũng bị báo. Chỉ dùng thư viện chuẩn.
"""
import glob, importlib.util, json, os, re, sys

sys.dont_write_bytecode = True      # khỏi để lại __pycache__ trong repo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def texts(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, (list, dict)):
        for v in (node.values() if isinstance(node, dict) else node):
            yield from texts(v)


def norm(s):
    s = s.replace('{,}', ',').replace('{.}', '.').replace('−', '-').replace('\u00a0', ' ').replace('\u202f', ' ')
    return re.sub(r'\s+', ' ', s)


def parse(shown):
    """Trả (giá trị, nửa đơn vị của chữ số cuối)."""
    m = re.search(r'-?\d+(?:,\d{3})*(?:\.\d+)?', norm(shown))
    if not m:
        raise ValueError('không thấy số trong ' + repr(shown))
    whole, _, frac = m.group(0).partition('.')
    return float(whole.replace(',', '') + '.' + (frac or '0')), 0.5 * 10 ** -len(frac)


def numbers(s):
    s = re.sub(r'https?://[^\s)]+|(?:arXiv|doi):\S+', ' ', s)
    return set(re.findall(r'(?<![\w.,])(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+\.\d{2,})(?!\d)', s))


def run(nn):
    page = norm('\n'.join(texts(json.load(open(glob.glob(f'{ROOT}/data/{nn}-*.json')[0], encoding='utf-8')))))
    spec = importlib.util.spec_from_file_location('ch' + nn, f'{ROOT}/tools/numbers/ch{nn}.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    bad, count, seen = [], 0, numbers(' '.join(mod.GIVEN.values()))

    def c(name, value, shown, find=None):
        nonlocal count
        count += 1
        want, half = parse(shown)
        seen.update(numbers(norm(shown)), numbers(norm(find or '')))
        if abs(value - want) > half * (1 + 1e-9) + 1e-12:
            bad.append(f'{name}: tính ra {value:.10g}, trang ghi {shown}')
        if norm(find or shown) not in page:
            bad.append(f'{name}: không còn thấy {find or shown!r} trong data/{nn}-*.json')

    mod.checks(c)
    bad += [f'{x}: có trong data/{nn}-*.json, không phép kiểm nào phủ, không có trong GIVEN' for x in sorted(numbers(page) - seen)]
    return count, bad


def main():
    want = sys.argv[1:] or sorted(re.search(r'ch(\d+)', f).group(1) for f in glob.glob(f'{ROOT}/tools/numbers/ch*.py'))
    total, failed = 0, 0
    for nn in want:
        count, bad = run(nn)
        total += count
        failed += len(bad)
        print(f'ch{nn}: {count} số' + (', sạch' if not bad else ''))
        for b in bad:
            print('  ✗ ' + b)
    print(f'{total} số, {failed} lỗi')
    return 1 if failed or not total else 0


if __name__ == '__main__':
    sys.exit(main())
