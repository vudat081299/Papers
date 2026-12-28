"""So bq3_minute và phút của từng bàn thắng, một phiên phát trận 3754290, với kết quả EDA và diễn biến thật (0–3 rồi 1–3). python3 check_bq3.py r1 < bq3_focus_timeline.csv

File có 180 dòng (90 phút × hai đội); 164 dòng chấm được, 16 dòng là phút 1–4 mỗi hiệp, chưa đủ cửa sổ 5 phút.
"""
import csv
import sys

from sink import connect

GOALS = {36: [87], 22: [3, 48, 60]}  # dashboard/goals.csv: đội 36 Manchester City, 22 Leicester City
rid = sys.argv[1]
c, s = connect()
got = {(r.period, r.minute): r for r in s.execute("select * from bq3_minute where replay_id=%s and match_id=3754290", (rid,))}
n = total = bad = 0
signals = []
for r in csv.DictReader(sys.stdin):
    total += 1
    p = int(r["period"])
    m = int(r["minute_end"]) - 1 - 45 * (p - 1)
    if m < 4:
        continue
    n += 1
    sign, side = (1, "home") if r["team"] == "Manchester City" else (-1, "away")
    x = got.get((p, m))
    ok = x is not None and abs(sign * x.r5 - float(r["excess_5min"])) < .011 and (m < 14 or abs(sign * x.r15 - float(r["excess_15min"])) < .011)
    sig = {"do": "đỏ", "vang": "vàng"}.get(x.signal, "") if x and x.signal_side in (side, "") else ""
    ok = ok and sig == r["signal"]
    bad += not ok
    if sig:
        signals.append(f"{side} phút {r['minute_end']} {sig}")
goals = {r.team_id: r.goal_minutes for r in s.execute("select team_id, goal_minutes from match_totals where replay_id=%s and match_id=3754290", (rid,))}
right = goals == GOALS
c.shutdown()
print("Phút bàn thắng:", goals, "khớp" if right else f"TRƯỢT, phải là {GOALS}")
print(f"BQ3 {rid}: file {total} dòng, chấm được {n}, khớp {n - bad}, lệch {bad}; {'; '.join(signals)}")
sys.exit(1 if bad or not n or not right else 0)
