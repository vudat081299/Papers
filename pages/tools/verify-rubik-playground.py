#!/usr/bin/env python3
"""Kiểm trang Rubik Greedy Lab (pages/rubik-playground.html). Cần Node.js trong PATH.

1. Đối chiếu độc lập: dựng lại 18 phép xoay bằng mô hình viên góc / viên cạnh (hoán vị + hướng, bảng theo quy ước Singmaster, thứ tự mặt URFDLB),
   khác hẳn cách của trang (toạ độ 3D + pháp tuyến), rồi so từng ô; viết lại cách chấm điểm và cách chọn nước đi, rồi so cả đường đi.
2. Chạy verify-rubik-playground-logic.cjs. 3. Khi có biến BASE (tools/check.cjs đặt sẵn): chạy cả verify-rubik-playground-ui.cjs."""

import json
import os
import random
import subprocess
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
FACES = 'URFDLB'
errors, count = [], 0


def check(ok, message):
    global count
    count += 1
    if not ok:
        errors.append(message)


def spot(name):
    """'U9' → chỉ số ô."""
    return FACES.index(name[0]) * 9 + int(name[1]) - 1


CORNERS = [[spot(s) for s in t.split()] for t in
           ('U9 R1 F3', 'U7 F1 L3', 'U1 L1 B3', 'U3 B1 R3', 'D3 F9 R7', 'D1 L9 F7', 'D7 B9 L7', 'D9 R9 B7')]      # URF UFL ULB UBR DFR DLF DBL DRB
EDGES = [[spot(s) for s in t.split()] for t in
         ('U6 R2', 'U8 F2', 'U4 L2', 'U2 B2', 'D6 R8', 'D2 F8', 'D4 L8', 'D8 B8', 'F6 R4', 'F4 L6', 'B6 L4', 'B4 R6')]   # UR UF UL UB DR DF DL DB FR FL BL BR
# Phép xoay 90° theo chiều kim đồng hồ: viên nào tới chỗ i (cp, ep), xoay hướng bao nhiêu (co, eo).
QUARTER = {
    'U': ([3, 0, 1, 2, 4, 5, 6, 7], [0] * 8, [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], [0] * 12),
    'R': ([4, 1, 2, 0, 7, 5, 6, 3], [2, 0, 0, 1, 1, 0, 0, 2], [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], [0] * 12),
    'F': ([1, 5, 2, 3, 0, 4, 6, 7], [1, 2, 0, 0, 2, 1, 0, 0], [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0]),
    'D': ([0, 1, 2, 3, 5, 6, 7, 4], [0] * 8, [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], [0] * 12),
    'L': ([0, 2, 6, 3, 4, 1, 5, 7], [0, 1, 2, 0, 0, 2, 1, 0], [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], [0] * 12),
    'B': ([0, 1, 3, 7, 4, 5, 2, 6], [0, 0, 1, 2, 0, 0, 2, 1], [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1]),
}


def table(face):
    source = list(range(54))
    cp, co, ep, eo = QUARTER[face]
    for spots, perm, turn, k in ((CORNERS, cp, co, 3), (EDGES, ep, eo, 2)):
        for i, at in enumerate(spots):
            for n in range(k):
                source[at[(n + turn[i]) % k]] = spots[perm[i]][n]
    return source


def move(state, source):
    return [state[i] for i in source]


MOVES = {}
for face in FACES:
    q = table(face)
    half = move(q, q)
    MOVES[face], MOVES[face + "'"], MOVES[face + '2'] = q, move(half, q), half
ORDER = [f + t for f in FACES for t in ('', "'", '2')]


def score(state):
    """Cặp kề ngang hoặc dọc trong một mặt, không chạm ô tâm."""
    total = 0
    for f in range(6):
        g = state[f * 9:f * 9 + 9]
        for r in range(3):
            for c in range(3):
                for r2, c2 in ((r, c + 1), (r + 1, c)):
                    if r2 < 3 and c2 < 3 and (1, 1) not in ((r, c), (r2, c2)):
                        total += g[r * 3 + c] == g[r2 * 3 + c2]
    return total


def full_faces(state):
    """Số mặt có 8 ô ngoài cùng một số. Ô giữa bỏ ra ngoài."""
    return sum(len(set(state[f * 9:f * 9 + 4] + state[f * 9 + 5:f * 9 + 9])) == 1 for f in range(6))


def best_end(state, last, left):
    """(điểm cuối cao nhất, −số nước) khi còn `left` nước nữa; không xoay ngược nước ngay trước; full thì dừng."""
    if left == 0 or full_faces(state) == 6:
        return score(state), 0
    ends = (best_end(move(state, MOVES[m]), m, left - 1) for m in ORDER if m != undo(last))
    points, used = max(ends)
    return points, used - 1


def undo(m):
    return None if m is None else m if m.endswith('2') else m[0] if m.endswith("'") else m + "'"


def node(code, data=None):
    files = ''.join(f"require({json.dumps(str(HERE.parent / 'js' / ('rubik-playground-' + n + '.js')))});" for n in ('engine', 'scoring', 'decision', 'experiment'))
    out = subprocess.run(['node', '-e', files + 'const L=globalThis.RubikLab,E=L.engine,I=JSON.parse(require("fs").readFileSync(0));' + code], input=json.dumps(data), capture_output=True, text=True)
    if out.returncode:
        sys.exit(out.stderr)
    return json.loads(out.stdout)


# 1a. Bảng 18 phép xoay
js = node('console.log(JSON.stringify(Object.fromEntries(E.MOVES.map(m=>[m.name,Array.from(m.source)]))))')
check(list(js) == ORDER, 'thứ tự 18 hành động')
for name in ORDER:
    check(js.get(name) == MOVES[name], f'phép xoay {name} lệch với mô hình viên')

# 1b. Chuỗi ngẫu nhiên, điểm số
rnd = random.Random(20)
SOLVED = [i // 9 + 1 for i in range(54)]
seqs = [[rnd.choice(ORDER) for _ in range(rnd.randint(1, 40))] for _ in range(500)]
got = node('const s=L.scoring.create({});console.log(JSON.stringify(I.map(q=>{const x=E.applyAll(E.solved(),q);return [Array.from(x),s.total(x),E.fullFaces(x)]})))', seqs)
for q, (state, points, faces) in zip(seqs, got):
    mine = SOLVED
    for m in q:
        mine = move(mine, MOVES[m])
    check(state == mine, 'trạng thái sau ' + ' '.join(q))
    check(points == score(mine), 'điểm sau ' + ' '.join(q))
    check(faces == full_faces(mine), 'số mặt full sau ' + ' '.join(q))

# 1c. Đường đi của thuật toán, phá hoà theo thứ tự cố định. Nhìn trước 3 nước chậm ở bản Python thẳng này nên chỉ đi ít bước; chạy song song theo seed.
def trajectory(job):
    depth, steps, shuffle = job
    state, last, moves, scores = SOLVED, None, [], []
    for m in shuffle:
        state = move(state, MOVES[m])
    scores.append(score(state))
    while len(moves) < steps and full_faces(state) < 6:
        pick, top = None, None
        for m in ORDER:
            if m == undo(last):
                continue
            end = best_end(move(state, MOVES[m]), m, depth - 1)
            if top is None or end > top:
                pick, top = m, end
        state, last = move(state, MOVES[pick]), pick
        moves.append(pick)
        scores.append(score(state))
    return moves, scores


jobs = [(1, 100, 25, s) for s in range(20)] + [(2, 12, 25, s) for s in range(8)] + [(3, 3, 25, s) for s in range(4)] + [(3, 6, 4, s) for s in range(4)]
runs = node('''console.log(JSON.stringify(I.map(([depth,steps,n,seed])=>{const x=new L.Experiment({tie:"first",depth});x.shuffle(seed,n);for(let i=0;i<steps&&x.step();i++);
return {shuffle:x.last.moves,moves:x.entries.slice(1).map(e=>e.move),scores:x.entries.map(e=>e.score)}})))''', jobs)
with ProcessPoolExecutor() as pool:
    for job, run, mine in zip(jobs, runs, pool.map(trajectory, [(d, n, r['shuffle']) for (d, n, _, _), r in zip(jobs, runs)])):
        check((run['moves'], run['scores']) == mine, f'đường đi (nhìn trước, số bước, bước xáo, seed) = {job}')

print(f'đối chiếu độc lập: {count - len(errors)}/{count} mục khớp')
for e in errors[:20]:
    print('  ✗ ' + e)

# 2, 3. Bộ kiểm bằng Node
failed = bool(errors)
for script in ['logic'] + (['ui'] if os.environ.get('BASE') else []):
    print('---', script, flush=True)
    failed |= subprocess.run(['node', str(HERE / f'verify-rubik-playground-{script}.cjs')]).returncode != 0
sys.exit(1 if failed else 0)
