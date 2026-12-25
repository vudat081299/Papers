#!/usr/bin/env python3
"""Tính lại các số của trang epl-data-thinking từ dữ liệu gốc, đối chiếu với hai file JSON của trang, báo chỗ lệch (mã thoát 1).

Chạy: python3 pages/tools/verify-epl-data-thinking.py [--cache THƯ_MỤC]
Cần: pandas, numpy; mạng tới zenodo.org, football-data.co.uk, en.wikipedia.org. Mất 40 đến 60 giây, gần hết là tải.
Dữ liệu tải vào thư mục tạm rồi xoá. --cache giữ lại để lần sau khỏi tải; đừng trỏ --cache vào trong repo.
Thiếu pandas, numpy hay mất mạng thì in một dòng BỎ QUA, thoát 0. Chỉ Wikipedia không tải được thì bỏ qua riêng phần HLV.
Không kiểm được ở đây, vì là lịch sử của project chứ không nằm trong dữ liệu: số bài kiểm, số luật của cổng, 77.9 MB / 70 file,
"đạt 15, trượt 6", bản đầu 51 trận lạ.
"""

import argparse
import csv
import http.client
import io
import json
import math
import re
import sys
import tempfile
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

try:
    import numpy as np
    import pandas as pd
except ImportError as e:
    print(f'BỎ QUA verify-epl-data-thinking: chưa cài {e.name} (pip install pandas numpy)')
    sys.exit(0)

PAGES = Path(__file__).resolve().parents[1]
AGENT = {'User-Agent': 'papers-page-check/1.0 (non-commercial)'}
ZENODO = 'https://zenodo.org/api/records/22055597/files/EPL_Match_Data_2000_2026.csv/content'
SEASONS = [f'{y}-{(y + 1) % 100:02d}' for y in range(2000, 2026)]
# Bản ghim của 26 bài "20xx–xx Premier League" trên Wikipedia, mục Managerial changes, theo thứ tự SEASONS.
REVISIONS = [1371813087, 1377477843, 1384505570, 1377475949, 1377460135, 1379044704, 1386821162, 1384509247, 1386715734,
             1378398479, 1386946937, 1386951607, 1388014945, 1388327983, 1386681979, 1389066107, 1386694186, 1378397285,
             1388134856, 1386500947, 1388358177, 1383732454, 1376677138, 1385234693, 1385234983, 1387837949]
DAY = pd.Timedelta(days=1)
OFFLINE = (OSError, http.client.HTTPException)   # URLError, HTTPError, hết giờ, đứt giữa chừng

page = json.loads((PAGES / 'data/epl-data-thinking.json').read_text(encoding='utf-8'))
figs = json.loads((PAGES / 'data/epl-data-thinking-figures.json').read_text(encoding='utf-8'))
errors, passed, skipped = [], 0, []


def check(what, got, want, tol=0):
    """got: số vừa tính; want: số trang đang ghi."""
    global passed
    same = abs(got - want) <= tol + 1e-9 if tol else got == want
    if same:
        passed += 1
    else:
        errors.append(f'{what}: tính ra {got}, trang ghi {want}')


def walk(node):
    if isinstance(node, dict):
        yield node
        for v in node.values():
            yield from walk(v)
    elif isinstance(node, list):
        for v in node:
            yield from walk(v)


BY_ID = {n['id']: n for n in walk(page) if 'id' in n}
BY_TITLE = {n['title']: n for n in walk(page) if isinstance(n.get('title'), str)}


def strings(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, (dict, list)):
        for v in (node.values() if isinstance(node, dict) else node):
            yield from strings(v)


def say(where, *texts):
    """Mỗi câu (đã ghép số vừa tính) phải có trong khối có id ấy; '' là cả trang."""
    global passed
    body = '\n'.join(strings(BY_ID[where] if where else page))
    for t in texts:
        if t in body:
            passed += 1
        else:
            errors.append(f'#{where or "cả trang"}: không thấy "{t}" (số vừa tính)')


def value(cell):
    return cell.get('v', cell.get('text')) if isinstance(cell, dict) else cell


def number(text):
    return float(str(text).replace(',', '').replace('−', '-').replace('*', ''))


def rows(block):
    return [[value(c) for c in (r['cells'] if isinstance(r, dict) else r)] for r in block]


def signed(x, digits=2):
    return ('+' if x > 0 else '−' if x < 0 else '') + f'{abs(x):.{digits}f}'


# ---------------------------------------------------------------- tải
def get(url, path, tries=3):
    if not path.exists():
        for k in range(tries):
            try:
                with urllib.request.urlopen(urllib.request.Request(url, headers=AGENT), timeout=60) as r:
                    path.write_bytes(r.read())
                break
            except urllib.error.HTTPError as e:
                if k == tries - 1:
                    raise
                time.sleep(20 if e.code == 429 else 2)
            except OFFLINE:
                if k == tries - 1:
                    raise
                time.sleep(2)
    return path


def slug(text):
    text = unicodedata.normalize('NFKD', text).encode('ascii', 'ignore').decode().lower()
    return re.sub('[^a-z0-9]+', '_', text).strip('_')


def load(cache):
    raw = pd.read_csv(get(ZENODO, cache / 'zenodo.csv'), dtype=str, keep_default_na=False)
    m = raw.copy()
    for c in raw.columns:
        if re.search(r'^(Year|Month|Day|Round|Attendance|XG|(Home|Away)(Goal|Shot|OnTarget|Foul|Yellow|Red)|SeasonPoints)', c):
            m[c] = pd.to_numeric(raw[c].replace('', np.nan))
    m['season'] = ['20' + s[:2] + '-' + s[2:] for s in raw.Season]
    m['d'] = pd.to_datetime(dict(year=m.Year, month=m.Month, day=m.Day))
    m['t'] = raw.Time.str.rstrip(':')
    m['h'], m['a'] = raw.HomeTeam.map(slug), raw.AwayTeam.map(slug)
    m['id'] = m.season + '_' + m.h + '_' + m.a

    def odds_file(s):
        code = s[2:4] + s[5:]
        return s, get(f'https://www.football-data.co.uk/mmz4281/{code}/E0.csv', cache / f'fd-{code}.csv').read_bytes()

    rename = {"Nott'm Forest": 'Nottingham', 'Sheffield United': 'Sheffield'}
    out = []
    with ThreadPoolExecutor(4) as pool:
        for s, data in pool.map(odds_file, SEASONS):
            text = data.decode('utf-8-sig') if data[:3] == b'\xef\xbb\xbf' else data.decode('latin-1')
            for r in csv.DictReader(io.StringIO(text)):
                if not r.get('HomeTeam'):
                    continue
                for src in ('Avg', 'BbAv', 'B365', 'WH', 'IW'):   # trung bình thị trường, thiếu thì lấy một nhà cái
                    try:
                        o = [float(r[src + k]) for k in 'HDA']
                    except (KeyError, ValueError, TypeError):
                        continue
                    if min(o) > 1:
                        break
                else:
                    raise ValueError(f'{s}: một trận không có tỷ lệ cược')
                h, a = (slug(rename.get(r[k].strip(), r[k].strip())) for k in ('HomeTeam', 'AwayTeam'))
                dd, mm, yy = r['Date'].split('/')
                out.append((f'{s}_{h}_{a}', f'{yy if len(yy) == 4 else "20" + yy}-{mm:0>2}-{dd:0>2}', int(r['FTHG']), int(r['FTAG']),
                            (r.get('Time') or '').strip().zfill(5), *o))
    o = pd.DataFrame(out, columns='id fd_date fd_h fd_a fd_time oh od oa'.split())
    m = m.merge(o, on='id', how='left', validate='1:1')
    return raw, m


# ---------------------------------------------------------------- kiểm từng mục
def one_row_and_columns(raw, m):
    check('số trận', len(m), 9880)
    check('mùa đủ 380 trận', set(m.groupby('season').size()), {380})
    check('trận trùng', int(m.id.duplicated().sum()), 0)
    check('tỷ số, ngày khớp football-data.co.uk', int(((m.HomeGoal != m.fd_h) | (m.AwayGoal != m.fd_a) | (m.d.dt.strftime('%Y-%m-%d') != m.fd_date)).sum()), 0)
    want = np.select([m.HomeGoal > m.AwayGoal, m.HomeGoal < m.AwayGoal], ['H', 'A'], 'D')
    check('tỷ số lệch kết quả', int((want != raw.Result).sum()), 0)

    data = BY_ID['viz-columns']['data']
    cols = [c['name'] for c in data['columns']]
    check('tên và thứ tự 85 cột', cols, list(raw.columns))
    hidden = {'Referee', 'HomeManager', 'AwayManager'}
    for row in rows(data['rows']):
        q = dict(zip(cols, row))
        r = raw[(raw.Season == q['Season']) & (raw.HomeTeam == q['HomeTeam']) & (raw.AwayTeam == q['AwayTeam'])].iloc[0]
        for c in cols:
            if c in hidden:
                continue
            try:
                same = float(r[c]) == number(q[c])
            except ValueError:
                same = r[c].strip() == q[c].strip()
            check(f'viz-columns {q["HomeTeam"]} – {q["AwayTeam"]}, {c}', same, True)
    runs = next(n for n in walk(page) if n.get('type') == 'units')['runs']
    tone = Counter()
    for k, n in runs:
        tone[k] += n
    table = {value(r[0]): int(r[1]) for r in next(n for n in walk(BY_ID['open-the-file']) if n.get('head', [''])[0] == 'Decision')['rows']}
    check('33 + 7 + 45 cột', [tone['ok'], tone['bad'], tone['leak']], list(table.values()))
    check('cột đánh dấu sai hẳn', sum(c.get('mark') == 'bad' for c in data['columns']), tone['bad'])

    wrong = m.d.dt.strftime('%a') != raw.WeekDay
    late = m.season >= '2019-20'
    say('viz-columns', f'Sai {wrong.sum():,} dòng')
    say('second-look-summary' if 'blocks' in BY_ID['second-look-summary'] else '', f'sai {wrong.sum():,} dòng')
    check('thứ sai trước 2019-20', int((wrong & ~late).sum()) <= 10, True)
    check('giờ khớp football-data.co.uk, %', round(100 * (m.t.str.zfill(5) == m.fd_time)[late].mean()), 15)
    rounds = m[late].groupby('season').Round.nunique()
    say('viz-columns', f'{rounds.min()} đến {rounds.max()} số vòng', f'Trống {100 * m.XGHome.isna().mean():.1f}%')

    # Cột phong độ: đúng là kết quả các trận TRƯỚC trận ấy, mới nhất đứng đầu.
    form, meet, bad = defaultdict(list), defaultdict(list), 0
    flip = {'H': 'A', 'A': 'H', 'D': 'D'}
    for r in m.sort_values(['d', 't', 'id'])[['h', 'a', 'Result', 'HomeForm', 'AwayForm', 'H2HForm']].itertuples(index=False):
        pair = meet[frozenset((r.h, r.a))]
        bad += ''.join(form[r.h][-5:])[::-1] != r.HomeForm.strip()
        bad += ''.join(form[r.a][-5:])[::-1] != r.AwayForm.strip()
        bad += ''.join(x if host == r.h else flip[x] for x, host in pair[-5:])[::-1] != r.H2HForm.strip()
        form[r.h].append({'H': 'W', 'D': 'D', 'A': 'L'}[r.Result])
        form[r.a].append({'H': 'L', 'D': 'D', 'A': 'W'}[r.Result])
        pair.append((r.Result, r.h))
    check('ba cột phong độ sai', bad, 0)
    check('IsDerby = cùng thành phố', bool(((raw.IsDerby == 'Yes') == (raw.HomeCity == raw.AwayCity)).all()), True)


def visible_errors(m):
    chart = rows(BY_TITLE['Matches with an xG value']['rows'])
    have = (m.XGHome.notna() & m.XGAway.notna()).groupby(m.season).sum()
    check('trận có xG mỗi mùa', list(have), [r[1] for r in chart])
    over = m[(m.HomeOnTargetShot > m.HomeShot) | (m.AwayOnTargetShot > m.AwayShot)]
    got = [[str(r.d)[:10], r.HomeTeam, r.AwayTeam, *(str(int(v)) for v in (r.HomeShot, r.HomeOnTargetShot, r.AwayShot, r.AwayOnTargetShot))] for r in over.itertuples()]
    check('ba trận trúng đích nhiều hơn sút', got, rows(BY_ID['viz-impossible']['data']['rows']))
    for day, match, score, points, champion in rows(BY_ID['viz-leak']['data']['rows']):
        r = find(m, day, match)
        check(f'viz-leak {match}', [f'{r.HomeGoal:.0f}–{r.AwayGoal:.0f}', f'{r.SeasonPointsHome:.0f}', r.PremierLeagueHome], [score, points, champion])


def find(m, day, match):
    h, a = match.split(' – ')
    q = m[(m.HomeTeam == h) & (m.AwayTeam == a)]
    q = q[(q.d == day) if len(day) == 10 else (q.season == day)]
    return q.iloc[0]


def crowd_label(m):
    lim = m.d.between('2020-12-02', '2021-01-03') | m.d.between('2021-05-17', '2021-05-23')
    return np.where(lim, 'l', np.where(m.d.between('2020-06-17', '2021-05-23'), 'c', 'n'))


def hidden_errors(raw, m):
    alt = []
    for s, f in figs['xg'].items():
        g = m[m.season == s]
        x, y = np.r_[g.XGHome, g.XGAway], np.r_[g.HomeGoal, g.AwayGoal]
        x, y = x[~np.isnan(x)], y[~np.isnan(x)]
        r = np.corrcoef(x, y)[0, 1]
        alt.append(f'{r:.3f}')
        check(f'tương quan xG {s}', round(r, 3), f['r'])
        check(f'chấm xG {s}', dict(Counter(zip(x.round(2), y))), {(a, b): n for a, b, n in f['p']})
    say('viz-xg', f'2018-19 là {alt[0]}; các mùa sau lần lượt ' + ', '.join(alt[1:]))
    for s, match, score, xh, xa, shots in rows(BY_ID['viz-xg-rows']['data']['rows']):
        r = find(m, s, match)
        check(f'viz-xg-rows {match}', [f'{r.HomeGoal:.0f}–{r.AwayGoal:.0f}', f'{r.XGHome:.1f}', f'{r.XGAway:.1f}', f'{r.HomeOnTargetShot:.0f}–{r.AwayOnTargetShot:.0f}'], [score, xh, xa, shots])

    lab = crowd_label(m)
    n = Counter(lab)
    zero = m.Attendance == 0
    a, b = int(((lab == 'c') & ~zero).sum()), int(((lab == 'l') & zero).sum())
    check('trận bình thường ghi 0 người', int(((lab == 'n') & zero).sum()), 0)
    say('viz-crowd', f'**{a + b} trận**: {a} trận đóng cửa mà ghi có người, {b} trận mở một phần',
        f'{n["c"]} trận đóng cửa, {n["l"]} trận mở một phần, {n["n"]:,} trận bình thường')
    span = (m.d >= '2020-01-01') & (m.d < '2021-09-01')
    check('chấm của viz-crowd', sorted([str(d)[:10], int(x), k] for d, x, k in zip(m.d[span], m.Attendance[span], lab[span])), sorted(figs['crowd']))
    for day, match, seen in rows(BY_ID['viz-crowd-rows']['data']['rows']):
        check(f'khán giả {match}', f'{find(m, day, match).Attendance:,.0f}', seen)
    order = m.reset_index(drop=True)
    repeat = (order.Attendance > 0) & (order.Attendance == order.Attendance.shift()) & (order.h != order.h.shift()) & (lab != 'l')
    say('', f'Cả file có {repeat.sum()} dòng lặp kiểu này')

    shots = (m.HomeShot + m.AwayShot).groupby(m.season).mean()
    target = (m.HomeOnTargetShot + m.AwayOnTargetShot).groupby(m.season).mean()
    check('sút mỗi trận', [[f'{x:.2f}', f'{y:.2f}'] for x, y in zip(shots, target)], [r[1:] for r in rows(BY_TITLE['Shots per match, both teams']['rows'])])
    say('', f'trúng đích rơi từ {target["2012-13"]:.2f} xuống {target["2013-14"]:.2f}')
    say('quick-review', f'từ {target["2012-13"]:.2f} rơi xuống {target["2013-14"]:.2f} mỗi trận')
    check('rơi hơn một phần ba', 1 / 3 < 1 - target['2013-14'] / target['2012-13'] < .4, True)

    for day, match, name in rows(BY_ID['viz-stadium']['data']['rows']):
        check(f'sân {match}', find(m, day, match).HomeStadium, name)

    def table(s):
        q, p = m[m.season == s], Counter()
        for r in q.itertuples():
            p[r.HomeTeam] += {'H': 3, 'D': 1, 'A': 0}[r.Result]
            p[r.AwayTeam] += {'A': 3, 'D': 1, 'H': 0}[r.Result]
        return p
    now, before, q = table('2024-25'), table('2023-24'), m[m.season == '2024-25']
    home, away = q.groupby('HomeTeam').SeasonPointsHome.first(), q.groupby('AwayTeam').SeasonPointsAway.first()
    for team, h, a, own, prev in rows(BY_ID['viz-points']['data']['rows']):
        check(f'điểm {team}', [int(home[team]), int(away[team]), now[team], before[team]], [int(v) for v in (h, a, own, prev)])
    check('cột đội nhà sai mọi trận', int((q.SeasonPointsHome != q.HomeTeam.map(now)).sum()), 380)
    check('cột đội khách sai', int((q.SeasonPointsAway != q.AwayTeam.map(now)).sum()), 0)
    say('viz-points', f'{sum(home[t] == before.get(t) for t in now)} đội trùng y hệt mùa trước')
    prev = m[m.season == '2023-24'].groupby('HomeTeam').SeasonPointsHome.first()
    check('Everton 2023-24 bị trừ điểm: bảng thật thấp hơn số tự cộng', prev['Everton'] < before['Everton'], True)
    seen = Counter()
    for (day, match, rnd, wd), fix in zip(rows(BY_ID['viz-round']['data']['rows']), BY_ID['viz-round']['data']['rows']):
        r = find(m, day, match)
        seen['n'] += 1
        check(f'vòng {match}', [f'{r.Round:.0f}', r.WeekDay, str(seen['n']), r.d.strftime('%a')], [rnd, wd, fix[2]['fix'], fix[3]['fix']])


def strange_matches(m):
    m['up'] = -np.log2(np.select([m.Result == 'H', m.Result == 'D'], [1 / m.oh, 1 / m.od], 1 / m.oa) / (1 / m.oh + 1 / m.od + 1 / m.oa))
    axes = {'goals': m.HomeGoal + m.AwayGoal, 'target': m.HomeOnTargetShot + m.AwayOnTargetShot,
            'cards': m.HomeYellow + m.AwayYellow + 2 * (m.HomeRed + m.AwayRed), 'fouls': m.HomeFoul + m.AwayFoul, 'shock': m.up}
    z = pd.DataFrame({k: (v - v.groupby(m.season).transform('mean')) / v.groupby(m.season).transform('std') for k, v in axes.items()})
    lamps = (z.abs() >= 2).sum(axis=1)
    n = int((lamps >= 2).sum())
    say('strange-matches', f'{n} strange matches', f'{n} trận, {100 * n / len(m):.2f}% của 26 mùa')
    say('results', f'{n} trận')
    top = (z ** 2).mean(axis=1).sort_values(ascending=False).index[:6]
    say('calc-z', f'**{math.sqrt((z.loc[top[0]] ** 2).mean()):.2f}**, cao nhất trong {len(m):,} trận')
    for i, f in zip(top, figs['lamps']):
        r = m.loc[i]
        check(f'trận lạ {f["t"]}', [f'{r.HomeTeam} – {r.AwayTeam}', r.season, f'{r.HomeGoal:.0f}–{r.AwayGoal:.0f}', list(z.loc[i].round(2))], [f['t'], f['s'], f['score'], f['z']])
    # Bảng tính tay z của Arsenal – Leeds, và z sốc của Aston Villa – Liverpool.
    def parts(i):
        same = m.season == m.season[i]
        return [(v[i], v[same].mean(), v[same].std(), z.loc[i, k]) for k, v in axes.items()]
    table = rows(BY_ID['z-worked']['rows'])
    for (x, mean, sd, zz), row in zip(parts(m[m.id == '2001-02_arsenal_leeds'].index[0]), table):
        check(f'z tính tay: {row[0]}', all(abs(number(s) - v) <= .0051 for s, v in zip(row[1:], (x, mean, sd, zz))), True)
    x, mean, sd, zz = parts(m[m.id == '2020-21_aston_villa_liverpool'].index[0])[4]
    odds = [m[k][m.id == '2020-21_aston_villa_liverpool'].iloc[0] for k in ('oh', 'od', 'oa')]
    one = [1 / o for o in odds]
    say('shock-worked', *(f'1 ÷ {o} = {p:.4f}' for o, p in zip(odds, one)), ' + '.join(f'{p:.4f}' for p in one) + f' = {sum(one):.4f}',
        f'{one[0]:.4f} ÷ {sum(one):.4f} = {one[0] / sum(one):.4f}', f'−log₂({one[0] / sum(one):.4f}) = **{x:.2f}**')
    say('calc-shock', f'({x:.2f} − {mean:.2f}) ÷ {sd:.2f} = **{zz:.2f}**')
    ups = m.up[m.season == '2020-21']
    say('calc-shock', f'{ups.sum():.2f} ÷ {len(ups)} = {ups.mean():.2f}')
    for i, name in (('2020-21_west_brom_man_city', 'Man City thắng West Brom'), ('2020-21_newcastle_leeds', 'Leeds thắng Newcastle')):
        u = m.up[m.id == i].iloc[0]
        say('calc-shock', f'{name} ({100 * 2 ** -u:.2f}%) được {u:.2f}')
    r = m[m.id == '2012-13_southampton_qpr'].index[0]
    row = next(n for n in walk(BY_ID['three-layers']) if 'z shock' in n.get('head', []))['rows'][0]
    check('z của Southampton – QPR', [*z.loc[r].round(2), lamps[r]], [number(v) for v in row[1:]])
    v = m[m.id == '2020-21_aston_villa_liverpool'].iloc[0]
    inv = np.array([1 / v.oh, 1 / v.od, 1 / v.oa])
    say('calc-shock', *(f'{100 * x:.2f}%' for x in inv / inv.sum()))


def referees(m):
    d = pd.DataFrame({'ref': m.Referee.str.replace('.', '', regex=False).str.split().str.join(' '), 'y': m.HomeYellow + m.AwayYellow, 'r': m.HomeRed + m.AwayRed, 'season': m.season})
    d['own'] = d.y - d.groupby('season').y.transform('mean')

    def anom(q):
        g = q.groupby('ref')
        a = g.agg(n=('y', 'size'), y=('y', 'mean'), r=('r', 'mean'), own=('own', 'mean'))
        e, sd = a[a.n >= 20], g[['y', 'r', 'own']].std()
        total, c = e.n.sum(), math.sqrt(2 * math.log((a.n >= 20).sum() / .025))
        width = c * np.sqrt((total - e.n) / (total * e.n))
        side = {}
        for k in ('y', 'r', 'own'):
            mid, w = (e[k] * e.n).sum() / total, width * sd.loc[e.index, k].mean()
            side[k] = (mid, mid - w, mid + w, (e[k] > mid + w).astype(int) - (e[k] < mid - w).astype(int))
        flag = side['y'][3].where(side['y'][3] != 0, side['r'][3].clip(lower=0))
        pts = [[int(e.n[i]), round(e.y[i], 3), round(side['y'][1][i], 3), round(side['y'][2][i], 3), int(flag[i])] for i in e.index]
        few = [[int(x), round(y, 3)] for x, y in zip(a.n[a.n < 20], a.y[a.n < 20])]
        return side['y'][0], pts, few, side['own'][3], e
    for scope, q in (('all', d), ('now', d[d.season >= '2021-22'])):
        mean, pts, few, own, e = anom(q)
        f = figs['ref'][scope]
        check(f'ANOM {scope}: mức chung', round(mean, 3), f['mean'])
        check(f'ANOM {scope}: đủ mẫu', sorted(pts), sorted(p for p in f['p'] if p[4] != 9))
        check(f'ANOM {scope}: ít trận', sorted(few), sorted(p[:2] for p in f['p'] if p[4] == 9))
        c = Counter(p[4] for p in pts)
        say('viz-anom', f'{len(pts)} người đủ mẫu, {c[1]} nghiêm hơn' + (' (một người vì thẻ đỏ)' if scope == 'all' else '') + f', {c[-1]} nhẹ hơn, {c[0]} bình thường')
        if scope == 'all':
            soft = c[-1]
            say('viz-anom', f'vì bắt {e.n.max()} trận')
            check('B (nhiều trận nhất) vẫn nghiêm khi so trong cùng mùa', int(own[e.n.idxmax()]), 1)
            a = [i for i in e.index if e.y[i] == max(p[1] for p in pts) or abs(e.y[i] - max(p[1] for p in pts)) < 1e-3][0]
            check('A hết vượt biên khi so trong cùng mùa', int(own[a]), 0)
            check('A: hơn nửa độ lệch là do thời', e.own[a] < (e.y[a] - mean) / 2, True)
            say('strict-referees', f'số người nhẹ hơn giảm từ {soft} xuống {(own == -1).sum()}')
    rate, old = {}, None
    for name, lo, hi in (('2000-01 đến 2004-05', '2000-01', '2004-05'), ('2021-22 đến 2025-26', '2021-22', '2025-26')):
        q = m[m.season.between(lo, hi)]
        fouls, yellow = q.HomeFoul + q.AwayFoul, q.HomeYellow + q.AwayYellow
        rate[name] = yellow.sum() / fouls.sum()
        row = next(r for n in walk(BY_ID['strict-referees']) if n.get('head', [''])[0] == 'Era' for r in rows(n['rows']) if r[0] == name)
        check(f'lỗi, thẻ {name}', [f'{fouls.mean():.2f}', f'{yellow.mean():.2f}', f'{rate[name]:.3f}'], [x.strip('*') for x in row[1:]])
    old, new = rate.values()
    say('strict-referees', f'hơn {100 * (new / old - 1):.0f}%')
    say('results', f'{old:.3f} → {new:.3f} thẻ vàng mỗi lỗi')


def cusum(gd):
    """Hai xô, mức chuẩn 0, rò 0.5, ngưỡng 5: mảng 1 (báo lên), −1 (báo xuống), 0."""
    p = q = 0.0
    out = []
    for g in gd:
        p, q = max(0.0, p + g - .5), max(0.0, q - g - .5)
        out.append(1 if p >= 5 else -1 if q >= 5 else 0)
        p, q = (0.0 if p >= 5 else p), (0.0 if q >= 5 else q)
    return out


def team_matches(m):
    pts = {'H': 3, 'D': 1, 'A': 0}
    side = lambda me, op, gd, won, red, home, boss: pd.DataFrame({
        'id': m.id, 'team': m[me], 'opp': m[op], 'season': m.season, 'd': m.d, 't': m.t, 'gd': gd, 'pts': m.Result.map(won), 'red': red, 'home': home, 'boss': m[boss]})
    t = pd.concat([side('h', 'a', m.HomeGoal - m.AwayGoal, pts, m.HomeRed, 1, 'HomeManager'),
                   side('a', 'h', m.AwayGoal - m.HomeGoal, {'H': 0, 'D': 1, 'A': 3}, m.AwayRed, 0, 'AwayManager')])
    t = t.sort_values(['team', 'd', 't', 'id'], ignore_index=True)
    t['alarm'] = np.concatenate([cusum(g.values) for _, g in t.groupby('team').gd])
    return t


def form_breaks(t):
    n = int((t.alarm != 0).sum())
    say('form-breaks', f'Cả 26 mùa có {n:,} lần gãy')
    say('results', f'{n:,} lần gãy')
    names = {'Arsenal': 'arsenal', 'Man City': 'man_city', 'Liverpool': 'liverpool', 'Newcastle': 'newcastle'}
    for name, up, down in rows(BY_TITLE['Breaks up and down, 26 seasons']['rows']):
        q = t[t.team == names[name]]
        check(f'lên, xuống của {name}', [int((q.alarm == 1).sum()), int((q.alarm == -1).sum())], [up, down])
    q = t[(t.team == 'tottenham') & (t.season == '2019-20')].head(len(figs['cusum']))
    check('chuỗi của viz-bucket', [[str(r.d)[:10], r.opp, r.home, int(r.gd)] for r in q.itertuples()], figs['cusum'])
    check('Tottenham báo ngày 15/12', [str(d)[:10] for d in q.d[q.alarm != 0]], ['2019-12-15'])

    # Xáo thứ tự trận trong từng mùa: không còn "phong độ", chuông vẫn kêu ngần ấy.
    rng, fake = np.random.default_rng(0), []
    by_team = [[s.values for _, s in g.groupby('season').gd] for _, g in t.groupby('team')]
    for _ in range(10):
        fake.append(sum(np.count_nonzero(cusum(np.concatenate([rng.permutation(s) for s in g]))) for g in by_team))
    check(f'xáo thứ tự trận vẫn khoảng 1,500 lần (ra {min(fake)} đến {max(fake)})', 1450 <= np.mean(fake) <= 1600, True)

    big, g = t.gd >= 4, t.groupby('team').gd
    say('viz-funnel', f'trận kế hơn {g.shift(-1)[big].mean():.2f} bàn', f'cũng đã hơn {g.shift(1)[big].mean():.2f}',
        f'ít hơn {t.pts[t.red == 0].mean() - t.pts[t.red > 0].mean():.2f} điểm mỗi trận')
    out = Counter(d for _, d in figs['ideas'])
    left = np.cumsum([len(figs['ideas'])] + [-out[k] for k in (1, 2, 3, 4)])
    say('viz-funnel', f'{left[0]} ý; sau rây dữ liệu còn {left[1]}; sau rây tín hiệu còn {left[2]}; sau rây quyết định còn {left[3]}; sau rây công sức vẫn {left[4]}')


def home_advantage(m):
    win, lose = (m.Result == 'H').groupby(m.season).sum(), (m.Result == 'A').groupby(m.season).sum()
    check('chủ nhà thắng mỗi mùa', [f'{x:.1f}' for x in 100 * win / (win + lose)], [r[1] for r in rows(BY_TITLE['Home share of decided matches']['rows'])])
    lab = crowd_label(m)
    near = m.season.between('2018-19', '2021-22')
    pct = lambda q: 100 * (q.Result == 'H').sum() / (q.Result != 'D').sum()
    say('home-advantage', f'khách thắng {lose["2020-21"]}, chủ nhà thắng {win["2020-21"]}',
        f'bình thường {pct(m[lab == "n"]):.1f}% (riêng 2018-19 đến 2021-22: {pct(m[(lab == "n") & near]):.1f}%), đóng cửa {pct(m[lab == "c"]):.1f}%')
    restart = m[(lab == 'c') & (m.season == '2019-20')]
    say('home-advantage', f'{len(restart)} trận đóng cửa cuối mùa 2019-20: chủ nhà vẫn thắng {pct(restart):.1f}%')
    say('results', f'{pct(m[m.season <= "2017-18"]):.1f}% (2000–18) → {pct(m[m.season >= "2021-22"]):.1f}% (2021–26)')
    cards = next(n for n in walk(BY_ID['home-advantage']) if n.get('head', [''])[-1] == 'Away gets more')
    for row, q in zip(rows(cards['rows']), (m[lab == 'n'], m[(lab == 'n') & near], m[lab == 'c'])):
        h, a = q.HomeYellow.mean(), q.AwayYellow.mean()
        check(f'thẻ vàng: {row[0]}', [f'{h:.2f}', f'{a:.2f}', signed(a - h)], [x.strip('*') for x in row[1:]])

    up, down, hi, lo = math.log(.6 / .5), math.log(.4 / .5), math.log(.9 / .05), math.log(.1 / .95)
    decided, home_wins = int((m.Result != 'D').sum()), int((m.Result == 'H').sum())
    say('calc-sprt', signed(up, 3), signed(down, 3), f'{2 * up + down:.3f} = ln({math.exp(2 * up + down):.3f})', f'= {hi:.2f}.', f'= {signed(lo)}.',
        f'{decided:,} trận, chủ nhà thắng {home_wins:,} trận, tức {100 * home_wins / decided:.1f}%')
    say('viz-sprt', f'{signed(up, 3)}. Khách thắng: {signed(down, 3)}', f'{signed(hi)} là "có lợi thế"', f'{signed(lo)} là "không có"')
    verdict = defaultdict(list)
    hits = {}
    for s, g in m.sort_values(['d', 't', 'id']).groupby('season'):
        check(f'chuỗi kết quả {s}', ''.join(g.Result), figs['sprt'][s])
        v, end = 0.0, 'open'
        for i, (c, d) in enumerate(zip(g.Result, g.d), 1):
            v += {'H': up, 'A': down, 'D': 0}[c]
            if v >= hi or v <= lo:
                end, hits[s] = ('home' if v > 0 else 'none'), (i, d)
                break
        verdict[end].append(s)
    say('viz-sprt', f'{len(verdict["home"])} mùa chạm vạch có lợi thế; {", ".join(verdict["none"])} chạm vạch không có; {", ".join(verdict["open"])} không chạm vạch nào',
        f'chạm ở trận {hits["2020-21"][0]}, ngày {hits["2020-21"][1]:%d/%m/%Y}')
    say('home-advantage', f'mới sau {hits["2015-16"][0]} trận')


# ---------------------------------------------------------------- HLV: Wikipedia và file
CLUB = {'afc_bournemouth': 'bournemouth', 'birmingham_city': 'birmingham', 'blackburn_rovers': 'blackburn', 'bolton_wanderers': 'bolton', 'bradford_city': 'bradford',
        'brighton_hove_albion': 'brighton', 'brighton_and_hove_albion': 'brighton', 'cardiff_city': 'cardiff', 'charlton_athletic': 'charlton', 'coventry_city': 'coventry',
        'derby_county': 'derby', 'huddersfield_town': 'huddersfield', 'hull_city': 'hull', 'ipswich_town': 'ipswich', 'leeds_united': 'leeds', 'leicester_city': 'leicester',
        'luton_town': 'luton', 'manchester_city': 'man_city', 'manchester_united': 'man_united', 'newcastle_united': 'newcastle', 'norwich_city': 'norwich',
        'nottingham_forest': 'nottingham', 'queens_park_rangers': 'qpr', 'sheffield_united': 'sheffield', 'stoke_city': 'stoke', 'swansea_city': 'swansea',
        'tottenham_hotspur': 'tottenham', 'west_bromwich_albion': 'west_brom', 'west_ham_united': 'west_ham', 'wigan_athletic': 'wigan', 'wolverhampton_wanderers': 'wolves'}


def template(found):
    """Chữ mà một {{mẫu}} để lại: tên, ngày; cờ và chú thích thì bỏ."""
    name, *arg = [x.strip() for x in found.group(1).split('|')]
    if name.lower() == 'sortname':
        return ' '.join(arg[:2])
    return arg[-1] if arg and name.lower() in ('sort', 'nowrap', 'nobreak', 'dts') else ''


def plain(cell):
    """Chữ thấy được của một ô wikitext (đã gỡ mẫu)."""
    return re.sub(r'\s+', ' ', re.sub(r"<[^>]*>|'{2,}|\(.*?\)|&nbsp;", ' ', cell)).strip()


def wiki_table(text):
    """Bảng Managerial changes: mỗi dòng là dict tiêu đề → chữ, ô rowspan đã chép xuống."""
    part = text[re.search(r'^=+\s*Managerial changes\s*=+.*$', text, re.M).end():]
    part = part[:re.search(r'^==', part, re.M).start()]
    part = re.sub(r'<ref[^>]*/>|<ref.*?</ref>|<!--.*?-->', '', part, flags=re.S)
    table = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', part[part.index('{|'):])
    while re.search(r'\{\{[^{}]*\}\}', table):
        table = re.sub(r'\{\{([^{}]*)\}\}', template, table)
    table = table[:table.index('\n|}')]
    grid, hold = [], {}
    for chunk in re.split(r'^\|-.*$', table, flags=re.M):
        cells = []
        for line in chunk.split('\n')[(1 if chunk.startswith('{|') else 0):]:
            if line[:1] in '|!' and line[:2] not in ('|}', '|+') and line:
                cells += re.split(r'\|\||!!', line[1:])
            elif cells:
                cells[-1] += ' ' + line
        if not cells:
            continue
        row, col, left = [], 0, list(cells)
        while left or col in hold:
            if col in hold:
                text_, n = hold.pop(col)
            else:
                raw_ = left.pop(0)
                attr = re.match(r'\s*((?:[\w-]+\s*=\s*(?:"[^"|]*"?|[^\s|"]*)\s*|nowrap\s*)+)\|(?!\|)', raw_)
                span = re.search(r'rowspan\s*=\s*"?(\d+)', attr.group(1)) if attr else None
                text_, n = plain(raw_[attr.end():] if attr else raw_), int(span.group(1)) if span else 1
            if n > 1:
                hold[col] = (text_, n - 1)
            row.append(text_)
            col += 1
        grid.append(row)
    return [dict(zip([h.lower() for h in grid[0]], r)) for r in grid[1:]]


def manager_events(cache):
    path = cache / 'wiki.json'
    url = 'https://en.wikipedia.org/w/api.php?' + urllib.parse.urlencode({
        'action': 'query', 'format': 'json', 'formatversion': 2, 'prop': 'revisions', 'rvprop': 'ids|content', 'rvslots': 'main', 'revids': '|'.join(map(str, REVISIONS))})
    pages = json.loads(get(url, path).read_bytes())['query']['pages']
    text = {p['revisions'][0]['revid']: p['revisions'][0]['slots']['main']['content'] for p in pages}
    out = []
    for s, rev in zip(SEASONS, REVISIONS):
        for r in wiki_table(text[rev]):
            pick = lambda *words: next((v for k, v in r.items() if any(w in k for w in words)), '')
            club = slug(re.sub(r'\b(A\.?F\.?C\.?|F\.?C\.?)$', '', pick('team', 'club')))
            if not club:
                continue
            day = [pd.to_datetime(re.sub(r'(?<=\d)(st|nd|rd|th)\b', '', pick(k)), format='%d %B %Y') for k in ('vacancy', 'appointment')]
            out.append((s, len(out), CLUB.get(club, club), *day, slug(pick('outgoing')), slug(pick('incoming', 'replaced'))))
    return pd.DataFrame(out, columns='season row team vacancy appointed old new'.split())


def managers(t, cache):
    e = manager_events(cache)
    month = Counter(e.vacancy.dt.month)
    prev = t.groupby('team').boss.shift()
    swap = prev.notna() & (t.boss != prev)
    inside = swap & (t.groupby('team').season.shift() == t.season)
    zen = Counter(t.d[inside].dt.month)
    check('đổi HLV theo tháng', [[zen[k], month[k]] for k in range(1, 13)], [r[1:] for r in rows(BY_TITLE['Manager changes by month']['rows'])])
    say('managers-in-january' if 'blocks' in BY_ID['managers-in-january'] else 'hidden-errors', f'{inside.sum()} lần đổi giữa mùa', f'Wikipedia: {len(e)} lần')

    # Mỗi trận: lần đổi gần nhất trước trận, trong cùng một đợt liền mạch ở Premier League.
    at = {s: i for i, s in enumerate(SEASONS)}
    spell = {}
    for team, g in t.groupby('team'):
        for k, s in enumerate(sorted(g.season.unique())):
            spell[team, s] = at[s] - k
    e['spell'] = [spell[x, s] for x, s in zip(e.team, e.season)]
    e = e.sort_values(['vacancy', 'appointed', 'season', 'row'])
    groups = {k: list(g.itertuples()) for k, g in e.groupby(['team', 'spell'])}
    seg, who, since = [], [], []
    for r in t.itertuples():
        k = spell[r.team, r.season]
        g = groups.get((r.team, k))
        last = next((x for x in reversed(g or []) if x.vacancy < r.d), None)
        if last is None:
            seg.append(('start', k)), who.append(g[0].old if g else 'unknown'), since.append(pd.NaT)
        elif r.d >= last.appointed:
            seg.append(('in', last.row)), who.append(last.new), since.append(last.appointed)
        else:
            seg.append(('gap', last.row)), who.append('caretaker'), since.append(last.vacancy)
    say('who-was-in-charge' if 'blocks' in BY_ID['who-was-in-charge'] else 'fix-order', f'({who.count("unknown"):,} dòng)')
    changed, start = [], []
    for i, r in enumerate(t.itertuples()):
        first = i == 0 or t.team[i - 1] != r.team
        new = first or (seg[i] != seg[i - 1] and not (who[i] == who[i - 1] and who[i] not in ('unknown', 'caretaker')))
        changed.append(new and not first and at[r.season] - at[t.season[i - 1]] <= 1)
        start.append(since[i] if new else start[-1])
    t['changed'] = changed
    close = t.changed | ((t.d - pd.Series(start)).abs() <= 35 * DAY)
    alarm = t.alarm != 0
    say('quick-review', f'chỉ {(close & alarm).sum()} lần nằm gần lúc đổi HLV: {100 * close[alarm].mean():.1f}%, chọn bừa một trận cũng đã {100 * close.mean():.1f}%')
    say('form-breaks', f'chỉ {(close & alarm).sum()} lần nằm gần lúc đổi HLV: {100 * close[alarm].mean():.1f}%, mà chọn bừa một trận cũng đã {100 * close.mean():.1f}%')

    told = t.d.where(swap | prev.isna()).groupby(t.team).ffill()   # ngày đổi theo file
    old = alarm & (swap | ((t.d - told).abs() <= 35 * DAY))
    days = {k: g.values for k, g in e.groupby('team').vacancy}
    real = sum((abs(days.get(x, np.array([], 'M8[ns]')) - np.datetime64(d)) <= np.timedelta64(90, 'D')).any() for x, d in zip(t.team[old], told[old]))
    bars = rows(BY_TITLE['Form breaks tagged "near a manager change"']['rows'])
    check('nhãn "gần lúc đổi HLV" trước, sau khi sửa', [['Before', real, int(old.sum()) - real], ['After', int((close & alarm).sum()), 0]], bars)

    # Đúng cách chọn của notebook nhóm (eda.ipynb): sự kiện = trận mà 5 trận gần nhất trong mùa không quá 4 điểm, cách sự kiện trước ít nhất 10 trận;
    # xét khoảng cách trước, rồi mới bỏ sự kiện thiếu trận trước hoặc sau. Có thay: ngày trống ghế trong [trận cuối của chuỗi, trận thứ 5 sau đó].
    left = {k: x.vacancy.fillna(x.appointed).values for k, x in e.groupby(['team', 'season'])}
    runs = []
    for key, g in t.groupby(['team', 'season']):
        p, day, last = g.pts.values, g.d.values, -10
        for i in range(4, len(p)):
            if p[i - 4:i + 1].sum() > 4 or i < last + 10:
                continue
            last = i
            if i >= 9 and i + 10 < len(p):
                v = left.get(key, np.array([], 'M8[ns]'))
                runs.append((p[max(i - 14, 0):i - 4].mean(), p[i + 1:i + 11].mean(), float(((v >= day[i]) & (v <= day[i + 5])).any()), p[i - 4:i + 1].sum(), i))
    d = pd.DataFrame(runs, columns=['before', 'after', 'swap', 'bad', 'idx'])
    x = np.c_[np.ones(len(d)), d.swap, d.before, d.bad, d.idx]
    inv = np.linalg.inv(x.T @ x)
    beta = inv @ x.T @ d.after.values
    resid = d.after.values - x @ beta
    diff, se = beta[1], math.sqrt(resid @ resid / (len(d) - x.shape[1]) * inv[1, 1])
    g = d.groupby('swap')[['before', 'after']].agg(['size', 'mean'])
    want = rows(next(n for n in walk(BY_ID['form-breaks']) if 'Points before' in n.get('head', []))['rows'])
    for k, name, row in ((1.0, 'Có thay HLV', want[0]), (0.0, 'Giữ nguyên', want[1])):
        check(f'chuỗi tệ: {name}', [f'{name} ({g.loc[k, ("before", "size")]:.0f})', f'{g.loc[k, ("before", "mean")]:.3f}', f'{g.loc[k, ("after", "mean")]:.3f}'], row)
    span = f'từ {signed(diff - 1.96 * se, 3)} đến {diff + 1.96 * se:.3f}'
    say('form-breaks', f'{len(d)} chuỗi', f'chênh {signed(diff, 3)} điểm mỗi trận, khoảng tin cậy 95% {span}')
    say('quick-review', f'chênh {signed(diff, 3)} điểm mỗi trận', f'khoảng tin cậy {span}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--cache', type=Path)
    args = ap.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        cache = args.cache or Path(tmp)
        cache.mkdir(parents=True, exist_ok=True)
        try:
            raw, m = load(cache)
        except OFFLINE as e:
            print(f'BỎ QUA verify-epl-data-thinking: không tải được dữ liệu ({e})')
            return 0
        one_row_and_columns(raw, m)
        visible_errors(m)
        hidden_errors(raw, m)
        strange_matches(m)
        referees(m)
        t = team_matches(m)
        form_breaks(t)
        home_advantage(m)
        try:
            managers(t, cache)
        except OFFLINE as e:
            skipped.append(f'phần HLV (Wikipedia: {e}); chạy lại sau ít phút')
    for s in skipped:
        print('BỎ QUA', s)
    for e in errors:
        print('LỆCH', e)
    print(f'{passed} phép đối chiếu khớp, {len(errors)} lệch, {len(skipped)} phần bỏ qua')
    return 1 if errors else 0


if __name__ == '__main__':
    sys.exit(main())
