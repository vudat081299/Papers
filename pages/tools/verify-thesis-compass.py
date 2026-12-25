#!/usr/bin/env python3
"""Tính lại độc lập các số của trang Thesis Compass, đối chiếu với chữ trên trang và năm hình. Cần Node.js trong PATH.

Chữ: pages/data/thesis-compass.json, pages/js/thesis-compass-glossary.js. Hình: chạy thật pages/js/thesis-compass.js trên DOM giả,
đọc readout và bản chữ, so với phép tính viết lại ở đây. Số đo thô của lần chạy thử không có trong repo nên chỉ kiểm được chúng khớp nhau."""

import datetime as dt
import json
import math
import re
import subprocess
from pathlib import Path
from statistics import NormalDist

PAGES = Path(__file__).resolve().parents[1]
DATA = json.loads((PAGES / 'data/thesis-compass.json').read_text(encoding='utf-8'))
JS = (PAGES / 'js/thesis-compass.js').read_text(encoding='utf-8')
GLOSSARY = (PAGES / 'js/thesis-compass-glossary.js').read_text(encoding='utf-8')

errors, count = [], 0


def check(ok, message):
    global count
    count += 1
    if not ok:
        errors.append(message)


def near(got, want, tol, message):
    check(abs(got - want) <= tol, f'{message}: tính ra {got:.6g}, trang ghi {want:g}')


def walk(node):
    if isinstance(node, dict):
        yield node
        for value in node.values():
            yield from walk(value)
    elif isinstance(node, list):
        for value in node:
            yield from walk(value)


def strings(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for value in node.values():
            yield from strings(value)
    elif isinstance(node, list):
        for value in node:
            yield from strings(value)


TEXT = '\n'.join(strings(DATA))
BLOCKS = list(walk(DATA))


def says(text, where='trang'):
    check(text in (TEXT if where == 'trang' else GLOSSARY), f'{where} không còn câu "{text}": tính lại rồi sửa cả hai nơi')


def table(*head):
    found = [b for b in BLOCKS if b.get('type') == 'table' and b['head'][:len(head)] == list(head)]
    check(len(found) == 1, f'bảng {head}: thấy {len(found)}')
    rows = [r['cells'] if isinstance(r, dict) else r for r in found[0]['rows']]
    return [[c['text'] if isinstance(c, dict) else c for c in row] for row in rows]


def figure(fig_id):
    return next(b for b in BLOCKS if b.get('type') == 'viz' and b.get('id') == fig_id)


def numbers(text):
    return [float(x.replace(',', '')) for x in re.findall(r'\d[\d,]*(?:\.\d+)?', text)]


# ---------- chạy năm hình trên DOM giả ----------
HARNESS = r"""
const figs = {}, binds = {};
let current = null;
function node() {
  const memo = {};
  const n = { attrs: {}, style: {}, children: [], on: {}, clientWidth: 760, textContent: '', hidden: false, disabled: false,
    setAttribute(k, v) { n.attrs[k] = String(v); }, removeAttribute(k) { delete n.attrs[k]; },
    getAttribute(k) { return k in n.attrs ? n.attrs[k] : null; },
    appendChild(c) { n.children.push(c); return c; }, contains() { return true; }, closest() { return null; },
    addEventListener(t, f) { (n.on[t] = n.on[t] || []).push(f); },
    querySelector(s) { return memo[s] || (memo[s] = node()); } };
  return n;
}
globalThis.window = {};
globalThis.document = { getElementById(id) { current = id; if (!figs[id]) figs[id] = node(); return figs[id]; } };
const start = document.getElementById('viz-roadmap').querySelector('[data-in=start]');
Object.assign(start, { value: '2026-12-21', min: '2026-11-01', max: '2027-06-30' });
document.getElementById('viz-roadmap').querySelector('[data-act=tet]').setAttribute('aria-pressed', 'true');
const none = () => null;
const ui = Object.assign(none, { range: none, btns: none, readouts: none, controls: none });
const V = { ui, dock: null, clear(n) { n.children = []; }, svg(p, o) { const n = node(); n.label = o.label; p.appendChild(n); return n; },
  el: node, text: node, line: node, circle: node, defs: node, colors: () => ({}), ticks: () => [], onResize: none, onTheme: none,
  linear: (d, r) => x => r[0] + (x - d[0]) / (d[1] - d[0]) * (r[1] - r[0]),
  bind(input, fn) { (binds[current] = binds[current] || []).push(fn); return { set: fn }; } };
const Kit = { viz: V, $$: () => [], uid: () => 'x', 
  h: (tag, attrs, kids) => Object.assign(node(), { tag, children: [].concat(kids === undefined ? [] : kids) }) };
const flat = n => n == null ? '' : typeof n !== 'object' ? String(n) : n.label ? n.label : (n.children || []).map(flat).join(n.tag === 'tr' ? ' | ' : ' ');
eval(require('node:fs').readFileSync(process.argv[2], 'utf8'));
for (const run of window.KIT_READY) run(Kit);
const out = (id, k) => figs[id].querySelector('[data-k="' + k + '"]').textContent;
const press = (id, seg, v) => figs[id].on.click.forEach(f => f({ target: { closest: () => ({ disabled: false, setAttribute: none,
  getAttribute: k => ({ 'data-seg': seg, 'data-v': v })[k] }) } }));
const read = (id, keys) => Object.fromEntries(keys.map(k => [k, out(id, k)]));
const chart = id => flat(figs[id].querySelector('figcaption details').querySelector('.k-details__body').querySelector('[data-tc-text]'));
const result = { agreement: [], gate: [], sim: {}, decisions: [], roadmap: [], compute: [] };

for (const [set, agg] of [['trio', 'mean'], ['trio', 'median'], ['trio', 'rmsse'], ['five', 'mean'], ['five', 'median']]) {
  press('viz-agreement', 'set', set); press('viz-agreement', 'agg', agg);
  result.agreement.push({ set, agg, ...read('viz-agreement', ['agree', 'gain', 'win']) });
}
result.agreementText = chart('viz-agreement');

const GATE = ['verdict', 'pass', 'flip'];
result.gateDefault = { ...read('viz-gate-check', GATE), text: flat(figs['viz-gate-check'].querySelector('[data-stage]')) };
for (const alpha of ['0.05', '0.0167']) {
  press('viz-gate-check', 'alpha', alpha);
  for (let i = 0; i <= 300; i++) { binds['viz-gate-check'][0](i / 100); result.gate.push({ alpha: +alpha, seed: i / 100, ...read('viz-gate-check', GATE) }); }
}
press('viz-gate-check', 'alpha', '0.05'); binds['viz-gate-check'][0](0.88);
binds['viz-gate-check'][1](1);
result.gateGap1 = flat(figs['viz-gate-check'].querySelector('[data-stage]'));
press('viz-gate-check', 'tab', 'b');
for (const rule of ['with', 'without']) { press('viz-gate-check', 'rule', rule); result.sim[rule] = read('viz-gate-check', ['b1', 'b2', 'b3', 'b4']); }
result.simText = chart('viz-gate-check');

result.decisionDefault = read('viz-decision-gates', ['action', 'rq', 'dl']);
for (const g1 of ['continue', 'middle', 'stop']) for (const rg of ['pass', 'fail']) for (const g3 of ['continue', 'middle', 'stop'])
  for (const b1 of ['yes', 'no']) for (const b2 of ['yes', 'no']) {
    for (const [k, v] of Object.entries({ g1, rg, g3, b1, b2 })) press('viz-decision-gates', k, v);
    result.decisions.push({ g1, rg, g3, b1, b2, ...read('viz-decision-gates', ['action', 'rq', 'dl']), text: chart('viz-decision-gates') });
  }

const ROAD = ['start', 'w2', 'sw', 'tet', 'buf', 'end'];
const tet = figs['viz-roadmap'].querySelector('[data-act=tet]');
for (const on of [true, false]) {
  for (let t = Date.UTC(2026, 10, 1); t <= Date.UTC(2027, 5, 30); t += 864e5) {
    start.value = new Date(t).toISOString().slice(0, 10);
    start.on.change.forEach(f => f());
    result.roadmap.push({ date: start.value, on, dl: out('viz-decision-gates', 'dl'), text: start.value === '2026-12-21' ? chart('viz-roadmap') : '', ...read('viz-roadmap', ROAD) });
  }
  if (on) tet.on.click.forEach(f => f());
}

const COMPUTE = ['arima', 'ets', 'prophet', 'lstm', 'tot', 't3', 'un'];
const set = (n, m, s, f) => { [n, m, s, f].forEach((v, i) => binds['viz-compute'][i](v)); };
const t3 = figs['viz-compute'].querySelector('[data-act=t3]');
result.computeDefault = read('viz-compute', COMPUTE);
for (const tier3 of [false, true]) {
  for (const n of [100, 300, 600, 1000]) for (const m of [4, 30, 34, 40]) for (const s of [1, 3, 5]) for (const f of [1, 2.5, 10]) {
    set(n, m, s, f); result.compute.push({ n, m, s, f, tier3, ...read('viz-compute', COMPUTE) });
  }
  t3.on.click.forEach(fn => fn());
}
process.stdout.write(JSON.stringify(result));
"""

run = subprocess.run(['node', '-', str(PAGES / 'js/thesis-compass.js')], input=HARNESS, text=True, capture_output=True)
if run.returncode:
    raise SystemExit(run.stderr)
FIG = json.loads(run.stdout)


# ---------- lần chạy thử: chênh lệch, số giai đoạn cần, sigma ----------
z = NormalDist().inv_cdf
Z = z(0.975) + z(0.8)
near(Z, 2.80, 0.005, 'z(0.975) + z(0.8)')
says(r'\dfrac{2.80\cdot s}{|\bar d|}')
gaps = {}
for pair, gap, sd, periods in table('Pair', 'Mean gap (absolute)'):
    gap, sd, periods = numbers(gap)[0], numbers(sd)[0], numbers(periods)[0]
    gaps[pair] = (gap, sd)
    need = (2.80 * sd / gap) ** 2
    near(math.ceil(need) if need < 10 else round(need, -1), periods, 0, f'số giai đoạn cần, {pair}')
AL, AP, PL = gaps['ARIMA–LSTM'], gaps['ARIMA–Prophet'], gaps['Prophet–LSTM']
near(-AP[0] + PL[0], -AL[0], 0.011, 'ba chênh lệch cộng lại')
corr = (AL[1] ** 2 - AP[1] ** 2 - PL[1] ** 2) / (2 * AP[1] * PL[1])
check(-1 <= corr <= 1, f'ba độ lệch chuẩn không thể cùng đúng: tương quan {corr:.2f}')
for a, b, want in (('0.878', '0.881', AL[0]), ('0.878', '0.927', AP[0]), ('0.927', '0.881', PL[0])):
    near(abs(100 * math.log(float(a) / float(b))), want, 0.12, f'log({a}/{b}) so với chênh lệch trung bình')
near(AL[1] / math.sqrt(16), 0.70, 0.005, 'sai số chuẩn của 0.30%')
near((2.80 * AL[1] / 1.0) ** 2, 61, 0.5, 'khoảng cách 1.0%')
exact = (2.80 * AL[1] / AL[0]) ** 2
near(exact, 678, 0.5, 'số giai đoạn ARIMA–LSTM')
says('con số 678 chỉ đúng nếu')
says('nên số giai đoạn cần có thể từ vài chục tới không giới hạn')
near((2.80 * AL[1] / (AL[0] + 2.131 * AL[1] / 4)) ** 2, 20, 5, 'cận dưới "vài chục"')

s_origin = math.sqrt(2.79 ** 2 - 1.70 ** 2)
s_seed = math.sqrt(1.35 ** 2 - 0.53 ** 2) / math.sqrt(2)
near(s_origin, 2.21, 0.005, 'σ_origin')
near(s_seed, 0.88, 0.005, 'σ_seed')
says(r'\sqrt{2.79^2-1.70^2}\approx2.21\%')
says(r'\sqrt{1.35^2-0.53^2}/\sqrt2\approx0.88\%')
says('khoảng 0.88% mỗi lần chạy, nhỏ hơn dao động giữa các giai đoạn (khoảng 2.2%)', 'glossary')

# Kendall W: Prophet cuối cả 16 giai đoạn, LSTM đầu 9, ARIMA đầu 7
m = 16
ranks = {'P': 3 * m, 'L': 9 * 1 + 7 * 2, 'A': 7 * 1 + 9 * 2}


def kendall(sums, m):
    n, mean = len(sums), sum(sums) / len(sums)
    return 12 * sum((r - mean) ** 2 for r in sums) / (m * m * (n ** 3 - n))


near(kendall(list(ranks.values()), m), 0.754, 0.0005, 'Kendall W, ba mô hình')
near(kendall([ranks['L'], ranks['A']], m), 0.016, 0.0005, 'Kendall W, ARIMA–LSTM')
check(kendall([3 * m, 1.5 * m, 1.5 * m], m) / 0.754 > 0.99, 'phần của W do Prophet luôn cuối')
says('LSTM đứng đầu 9 trên 16 giai đoạn, ARIMA 7')
says('gần như toàn bộ đến từ việc Prophet luôn cuối; riêng cặp ARIMA–LSTM chỉ 0.016')

for k, want in ((1, 20), (8, 67)):
    near(100 * k / (k + 4), want, 0.5, f'K/(K+4), K = {k}')
says('K/(K + 4): K = 1 cho 20%, K = 8 cho khoảng 67%')
near(100 * 25 / 27, 92.6, 0.05, 'đồng thuận 25/27 (bảng kappa của Gul)')
p_e = (26 / 27) ** 2 + (1 / 27) ** 2
near((25 / 27 - p_e) / (1 - p_e), -0.04, 0.005, 'kappa của mục ấy')
near(100 * 17 / 42, 40, 0.5, '17 trên 42 notebook')

# ---------- viz-gate-check ----------
rows = re.findall(r"name: '([^']+)', dbar: (-?[\d.]+), s: ([\d.]+), so: ([\d.]+), r: ([\d.]+), pAll: ([\d.]+), pTrim: ([\d.]+), lstm: (\w+)", JS)
check(len(rows) == 3, 'bảng PAIRS')
pairs = []
for name, dbar, s, so, r, p_all, p_trim, lstm in rows:
    dbar, s, so, r = map(float, (dbar, s, so, r))
    check((abs(dbar), s) == gaps[name], f'{name}: hình và bảng trong bài khác nhau')
    near(abs(dbar) / so, r, 0.005, f'|gap|/σ_origin, {name}')
    check(so < s, f'{name}: σ_origin phải nhỏ hơn SD')
    pairs.append((name, r, so, float(p_all), float(p_trim), lstm == 'true'))


def gate(alpha, seed):
    passed, only_b = [], False
    for name, r, so, p_all, p_trim, lstm in pairs:
        a, b, c, d = p_all < alpha, p_trim < alpha, r < 2, not lstm or so > seed
        if a and b and c and d:
            passed.append(name)
        only_b |= a and c and d and not b
    return ('Continue' if passed else 'Middle' if only_b else 'Stop'), passed


for row in FIG['gate']:
    verdict, passed = gate(row['alpha'], row['seed'])
    check((row['verdict'], row['pass']) == (verdict, ', '.join(passed) or 'none'), f"cổng ở α {row['alpha']}, σ_seed {row['seed']}: {row}")
check(all(r['verdict'] != 'Middle' for r in FIG['gate']), "caption nói hình không bao giờ ra 'Ở giữa'")
check(gate(0.05, 0.88)[0] == FIG['gateDefault']['verdict'] == 'Continue', 'cổng ở mặc định')
flip = next(i / 100 for i in range(301) if gate(0.05, i / 100)[0] != 'Continue')
near(flip, 2.21, 0, 'σ_seed làm cổng đổi')
check(FIG['gateDefault']['flip'] == '2.21%', 'readout σ_seed làm cổng đổi')
says('Kéo nhiễu seed lên: tới 2.21%')
check(f'≈ 678 (≈ {exact * 28 / 365.25:.1f} years)' in FIG['gateDefault']['text'], 'số giai đoạn, số năm ở mặc định')
check('≈ 61 (≈' in FIG['gateGap1'], 'số giai đoạn ở khoảng cách 1.00%')
near((2.80 * AP[1] / AP[0]) ** 2, 2.64, 0.01, 'ARIMA–Prophet trước khi làm tròn')

sim = [(float(a), float(b), int(c), json.loads(d), json.loads(e))
       for a, b, c, d, e in re.findall(r'real: ([\d.]+), seed: ([\d.]+), reps: (\d+), wo: (\[[^\]]+\]), w: (\[[^\]]+\])', JS)]
check(len(sim) == 7, 'bảng SIM')
for real, seed, reps, *rules in sim:
    for shares in rules:
        near(sum(shares), 100, 1, f'mô phỏng {real}/{seed}: tổng')
        check(all(abs(100 * round(p * reps / 100) / reps - p) <= 0.5 for p in shares), f'{shares} không ra từ {reps} lần chạy')


def span(real, col, rule=4):
    values = [row[rule][col] for row in sim if (row[0] > 0) == real]
    return f'{min(values)}–{max(values)}%'


simulated = {'b1': span(False, 2), 'b2': span(False, 0), 'b3': span(True, 2), 'b4': span(True, 0)}
check(FIG['sim']['with'] == simulated, f"readout mô phỏng {FIG['sim']['with']} khác {simulated}")
says(f'nó báo nhầm "đi tiếp" {simulated["b1"]} số lần')
says(f'khi kết luận đổi thật, nó nhận ra {simulated["b3"]}')
says(f'quy tắc ra "dừng" {simulated["b2"]} số lần khi không có dao động thật và {simulated["b4"]} khi có dao động 1.5–2%')
says(f"quy tắc báo nhầm 'đi tiếp' {simulated['b1']} số lần trong mô phỏng")
check(TEXT.count('ra tới 13%') == 2 and "'13%, 5%, 2% false" in JS, 'lần kiểm chứng độc lập 13%')

# ---------- viz-agreement ----------
cells = {k: float(v) for k, v in re.findall(r"\['(ARIMA|Prophet|LSTM)', ([\d.]+), 'var", JS)}
near(sum(cells.values()), 100, 0.05, 'tỉ lệ thắng ô của ba mô hình cộng lại')
near(float(re.search(r"d: '1 series × 1 period', v: ([\d.]+)", JS)[1]), cells['ARIMA'], 0, 'ARIMA ở 1 × 1, hai chỗ trong hình')
near(float(re.search(r"d: '300 series × 1 period', v: ([\d.]+)", JS)[1]), 100 * 7 / 16, 0.05, 'ARIMA ở 300 × 1')
says(f"(lần chạy thử: {cells['LSTM']}%)")
says(f"tỉ lệ thắng của LSTM tăng từ {cells['LSTM']}% lên 43.8%")
says(f"từ {cells['LSTM']}% lên 43.8%", 'glossary')
says(f"chỉ thắng khoảng {cells['ARIMA']:.0f}% số ô, ít hơn mức chọn bừa một trong ba; Prophet thắng khoảng {cells['Prophet']:.0f}%, LSTM khoảng {cells['LSTM']:.0f}%")
near(sum((v / 100) ** 2 for v in cells.values()), 0.345, 0.01, 'tỉ lệ đồng ý ở 1 × 1')
shares = {(a, b): json.loads(v) for a, b, v in re.findall(r"'(trio|five)\|(\w+)': \{ v: (\[[^\]]+\])", JS)}
for row in FIG['agreement']:
    v = shares[row['set'], row['agg']]
    gain = v[3] - v[0]
    check((row['agree'], row['gain']) == (f'{v[3]:.3f}', f"{'+' if gain >= 0 else '−'}{abs(gain):.3f}"), f'readout {row}')
# Chỉ còn hai mô hình tranh ngôi đầu mà hai nghiên cứu độc lập thì p² + (1 − p)² ≥ 0.5.
if min(shares['trio', 'mean'][2:]) < 0.5:
    says('nên không độc lập')
    check('nghiên cứu nhỏ độc lập' not in TEXT and 'two independent' not in JS, 'tỉ lệ dưới 0.5 không thể là của hai nghiên cứu độc lập')

# ---------- viz-decision-gates ----------
DECIDE = {(a.split(' ')[0], b): c for a, b, c in table('Experiment gate (week 6)')}
check('Đủ RQ1–RQ4' in DECIDE['Đi', 'Đạt'] and 'Bỏ RQ4' in DECIDE['Đi', 'Không đạt'], 'bảng quyết định, hai dòng đầu')
check(all(x in DECIDE['Dừng', 'Đạt'] for x in ('RQ2 vùng ít chuỗi', 'RQ4', '**bắt buộc**')), 'bảng quyết định, dòng ba')
check(all(x in DECIDE['Dừng', 'Không đạt'] for x in ('dự phòng', 'RQ2 vùng ít chuỗi', 'bắt buộc', 'sàn')), 'bảng quyết định, dòng bốn')
for d in FIG['decisions']:
    stop, passed, backup = d['g3'] == 'stop', d['rg'] == 'pass', d['b1'] == d['b2'] == 'yes'
    want = ('1234', 'Full plan', 'optional') if not stop and passed else ('123', 'Drop RQ4', 'optional') if not stop else \
        ('24', 'Narrow', 'mandatory') if passed else ('', 'Switch', 'n/a') if backup else ('2', 'Narrow', 'mandatory')
    kept = ''.join(re.findall(r'RQ(\d) kept', d['text']))
    check(d['rq'] == f'{len(kept)}/4' and kept == want[0] and d['action'].startswith(want[1]) and f'Tune branch: {want[2]}.' in d['text'],
          f'bảng quyết định trong hình: {d}')
    check(d['dl'].startswith('31/01/2027'), 'hạn ở hình quyết định')

# ---------- lịch ----------
START = dt.date(2026, 12, 21)


def dmy(day):
    return day.strftime('%d/%m/%Y')


def new_moon(k):
    """Ngày giờ trăng mới (giờ Việt Nam), Meeus chương 49, bỏ các số hạng dưới một phút."""
    t = k / 1236.85
    e = 1 - 0.002516 * t
    sun, moon, f, om = (math.radians(x) for x in (
        2.5534 + 29.10535670 * k, 201.5643 + 385.81693528 * k, 160.7108 + 390.67050284 * k, 124.7746 - 1.56375588 * k))
    jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * t * t
    jde += (-0.40720 * math.sin(moon) + 0.17241 * e * math.sin(sun) + 0.01608 * math.sin(2 * moon) + 0.01039 * math.sin(2 * f)
            + 0.00739 * e * math.sin(moon - sun) - 0.00514 * e * math.sin(moon + sun) + 0.00208 * e * e * math.sin(2 * sun)
            - 0.00111 * math.sin(moon - 2 * f) - 0.00057 * math.sin(moon + 2 * f) + 0.00056 * e * math.sin(2 * moon + sun)
            - 0.00042 * math.sin(3 * moon) + 0.00042 * e * math.sin(sun + 2 * f) - 0.00017 * math.sin(om))
    return dt.datetime(2000, 1, 1, 12) + dt.timedelta(days=jde - 2451545.0, hours=7, seconds=-70)


moons = [new_moon(k).date() for k in range(320, 360)]
tets = [dt.date(*map(int, x.split('-'))) for x in re.findall(r"iso\('(202\d-\d\d-\d\d)'\)", JS.split('var TET')[1].split(';')[0])]
for tet in tets:
    check(tet in moons and dt.date(tet.year, 1, 21) <= tet <= dt.date(tet.year, 2, 20), f'mùng 1 Tết {tet} không phải ngày trăng mới')
TET = tets[0]
check(TET.weekday() == 5 and (TET - START).days // 7 + 1 == 7, 'mùng 1 Tết là thứ Bảy tuần 7')
says(f'Mùng 1 Tết Đinh Mùi là thứ Bảy {dmy(TET)}, nằm trong tuần 7')
holiday = [dt.date(2027, 2, 4) + dt.timedelta(i) for i in range(7)]   # Thông báo 11483/TB-BNV
week8 = [d for d in holiday if (d - START).days // 7 + 1 == 8]
check(holiday[-1] == dt.date(2027, 2, 10) and len(week8) == 3, 'kỳ nghỉ lấn sang tuần 8')
says('04/02–10/02/2027 (Thông báo 11483/TB-BNV), lấn sang ba ngày đầu tuần 8')

check(START.weekday() == 0, 'ngày 1 là thứ Hai')
expected = 1
for weeks, dates, _, milestone in table('Week', 'Dates'):
    first, last = (numbers(weeks) * 2)[:2] if '–' not in weeks else numbers(weeks)
    check(first == expected, f'lộ trình hụt tuần {expected}')
    expected = last + 1
    a, b = START + dt.timedelta(7 * (first - 1)), START + dt.timedelta(7 * last - 1)
    check(dates in (f'{dmy(a)}–{dmy(b)}', f'{dmy(a)[:5]}–{dmy(b)}'), f'tuần {weeks}: {dates}, đúng là {dmy(a)}–{dmy(b)}')
    for day in re.findall(r'\d\d/\d\d/\d{4}', milestone):
        check(day == dmy(b), f'mốc tuần {weeks}: {day}, đúng là {dmy(b)}')
check(expected == 27, 'lộ trình đủ 26 tuần')
for label, week in (('quyết định tạm hết tuần 2', 2), ('quyết định cuối và hạn chuyển hướng hết tuần 6', 6), ('bản đầy đủ hết tuần 22', 22), ('sẵn sàng bảo vệ hết tuần 26', 26)):
    says(f'{label} ({dmy(START + dt.timedelta(7 * week - 1))})')
says('Hết tuần 6 là 31/01/2027 nếu bắt đầu 21/12/2026')
workdays = [d for d in (START + dt.timedelta(i) for i in range(14)) if d.weekday() < 5]
check((workdays[5], workdays[9]) == (dt.date(2026, 12, 28), dt.date(2027, 1, 1)), 'ngày 6–10')
says('Ngày 6–10 là 28/12/2026–01/01/2027')
coded = [int(x) for x in re.findall(r'[Mm]ã hoá (?:thêm )?(\d+) bài(?: có bấm giờ| \(đủ|"|$)', '\n'.join(row[2] for row in table('Day')), re.M)]
check(coded == [3, 3, 4, 10], f'số bài mã hoá mỗi ngày: {coded}')

PHASES = [2, 4, 5, 4, 2, 4, 'buffer', 2, 1]
for row in FIG['roadmap']:
    start = dt.date.fromisoformat(row['date'])
    index = (TET - start).days
    inside = 0 <= index < 182
    skip = index // 7 + 1 if inside and row['on'] else None
    buffer = 1 if skip else 2
    check(sum(buffer if p == 'buffer' else p for p in PHASES) + bool(skip) == 26, 'tổng số tuần')
    work = [w for w in range(1, 27) if w != skip]
    end = {n: dmy(start + dt.timedelta(7 * work[n - 1] - 1)) for n in (2, 6)}
    want = (dmy(start), end[2], end[6], str(buffer), dmy(start + dt.timedelta(181)))
    check(tuple(row[k] for k in ('start', 'w2', 'sw', 'buf', 'end')) == want, f'hình lộ trình {row}')
    check(row['dl'].startswith(end[6]), f'hạn ở hình quyết định, bắt đầu {start}')
default = next(r for r in FIG['roadmap'] if r['date'] == '2026-12-21' and r['on'])
for week in (12, 16, 18, 22, 25, 26):
    check(dmy(START + dt.timedelta(7 * week - 1)) in default['text'], f'hình lộ trình thiếu mốc tuần {week}')

# ---------- thời gian, giờ máy ----------
check(34 * 28 == 952 and 952 + 365 == 1317 and 1941 - 2 * 28 == 1885 and 1317 <= 1885, 'bố trí thời gian')
says('34 × 28 = 952 ngày; cộng 365 ngày huấn luyện là 1,317 ngày, nằm gọn trong 1,941 − 56 = 1,885 ngày')
check(3049 * 10 == 30490 and 10 * 7 == 70, 'M5: 3,049 mặt hàng × 10 cửa hàng; 10 cửa hàng × 7 ngành hàng')
PER = {'arima': (122, 402), 'ets': (9, 9), 'prophet': (20, 26)}
says('auto-ARIMA 122–402 giây; ETS khoảng 9 giây; Prophet 20–26 giây trên một lõi; LSTM huấn luyện chung khoảng 42 giây mỗi seed')


def hours(n, m, s, f):
    k = n / 300
    out = {name: tuple(x * k * m / 3600 for x in v) for name, v in PER.items()}
    out['lstm'] = tuple(sorted((42 * s * m * f / 3600, 42 * k * s * m * f / 3600)))
    out['tot'] = tuple(sum(v[i] for v in out.values()) for i in (0, 1))
    return out


def shown(v, digits):
    lo, hi = (f'{x:,.{digits}f}' for x in v)
    return f'{lo} h' if abs(v[0] - v[1]) < 0.005 else f'{lo}–{hi} h'


def same(got, want):
    a, b = numbers(got), numbers(want)
    step = 0.0101 if '.' in got and len(got.split('.')[1].split('–')[0].split(' ')[0]) == 2 else 0.101
    return len(a) == len(b) and all(abs(x - y) <= step for x, y in zip(a, b))


tier3 = tuple(33150 * x / 4 / 3600 for x in (5, 10))
check(170 * 13 * 15 == 33150 and 4 * 3 + 3 == 15, 'số lần huấn luyện tầng 3')
says('170 chuỗi × 13 giai đoạn × 15 lần = 33,150 lần huấn luyện')
check([round(33150 * x / 3600) for x in (5, 10)] == [46, 92], 'giờ lõi tầng 3')
says('46–92 giờ lõi nếu mỗi lần 5–10 giây, tức khoảng 11.5–23 giờ đồng hồ')
check([round(x, 1) for x in tier3] == [11.5, 23.0], 'giờ đồng hồ tầng 3')
near(23 / 300, 0.077, 0.0005, 'Prophet, giây mỗi chuỗi')
for row in [dict(FIG['computeDefault'], n=600, m=34, s=3, f=1, tier3=False)] + FIG['compute']:
    h = hours(row['n'], row['m'], row['s'], row['f'])
    for name in ('arima', 'ets', 'prophet', 'lstm'):
        check(same(row[name], shown(h[name], 2)), f'giờ máy {name}: {row}')
    check(same(row['tot'].split(';')[0], shown(h['tot'], 1)), f'giờ máy tổng: {row}')
    unmeasured, total = [], []
    for i in (0, 1):
        unmeasured.append(h['lstm'][i] * (1 - 1 / row['f']) + (tier3[i] if row['tier3'] else 0))
        total.append(h['tot'][i] + (tier3[i] if row['tier3'] else 0))
    share = sorted(100 * u / t for u, t in zip(unmeasured, total))
    check(abs(numbers(row['un'])[0] - share[0]) <= 1 and abs(numbers(row['un'])[-1] - share[1]) <= 1, f'phần chưa đo: {row}, tính ra {share}')
    if row['tier3']:
        check(numbers(row['t3'])[:4] == [11.5, 23.0, 46.0, 92.1], f'tầng 3: {row}')
text30 = hours(600, 30, 3, 1)
check([round(text30['arima'][0]), math.floor(text30['arima'][1] + 0.5)] == [2, 7], 'auto-ARIMA 600 × 30')
check([round(x) for x in text30['lstm']] == [1, 2] and text30['prophet'][1] < 1, 'LSTM, Prophet 600 × 30')
says('khoảng 2–7 giờ cho auto-ARIMA, 1–2 giờ cho LSTM 3 seed huấn luyện ngắn, dưới một giờ cho Prophet')

near(40 * 20 / 60, 13, 0.5, 'giờ mã hoá thấp')
near(60 * 40 / 60, 40, 0, 'giờ mã hoá cao')
says('khoảng 13–40 giờ mã hoá (40–60 bài × 20–40 phút)')
check([round(20 * x / 60) for x in (20, 40)] == [7, 13], 'giờ của người mã hoá thứ hai')
says('khoảng 7–13 giờ của người đó (20 bài × 20–40 phút)')

# ---------- cùng một điều ở hai chỗ ----------
short, full = table('Option', 'Contribution', 'Learning', 'Fallback'), table('Option', 'Contribution', 'Learning', 'Finish in ~6 months')
check(len(short) == len(full) == 7, 'bảy hướng')
for a, b in zip(short, full):
    score = [x.split(' ')[0] for x in b]
    check(a[1:] == [score[1], score[2], score[6], score[7]], f'điểm của "{a[0]}" khác nhau ở hai bảng: {a[1:]} và {score[1:]}')
abstract = next(s for s in strings(DATA) if s.startswith('Đề tài "So sánh ARIMA'))
near(len(abstract.split()), 200, 5, 'số từ của đoạn tóm tắt')
says('(200 từ)')
for number in sorted(set(re.findall(r'\d{1,3}(?:,\d{3})+|\d+\.\d+', GLOSSARY))):
    # 0.927 (MASE của Prophet) chỉ glossary ghi; đã kiểm với bảng chênh lệch ở trên.
    check(number in TEXT or number in JS or number == '0.927', f'glossary có số {number} mà trang không có')
for wrong, right in ((r'(?<!\d)5\d\d chuỗi sản phẩm', '600'), (r'\b(?:29|31) giai đoạn đánh giá', '30'), (r'\b[356] giai đoạn phát triển', '4')):
    check(not re.search(wrong, TEXT + GLOSSARY), f'cỡ thiết kế lệch, đúng là {right}')
for quiz in (b for b in BLOCKS if b.get('type') == 'quiz'):
    check(0 <= quiz['correct'] < len(quiz['options']), quiz['q'])

if errors:
    raise SystemExit('verify-thesis-compass: ' + str(len(errors)) + ' lỗi\n' + '\n'.join('  - ' + e for e in errors))
print(f'verify-thesis-compass: {count} phép đối chiếu, OK.')
