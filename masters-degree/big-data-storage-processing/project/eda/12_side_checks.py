"""Các phép kiểm phụ được trích số trong docs/eda.md và docs/bq.md mà script chính không ghi ra.

python3 -I 12_side_checks.py --pq <thư mục parquet> --data <open-data/data> --out <project/results/eda>

Ra: side_checks.csv (mục, tên, giá trị, mẫu).
"""
import argparse
import os

import duckdb
import numpy as np
import orjson
import polars as pl

LIVE = "coalesce(subtype,'') NOT IN ('Corner','Free Kick','Throw-in','Goal Kick','Kick Off')"
MN = "((period-1)*45+least(ts_ms//60000,44))::int"
R = []


def add(sec, name, value, n=None):
    R.append((sec, name, None if value is None else float(value), n))


def eda_checks(c):
    for sec, name, sql in (
        ("eda 1.2", "nhiều trận nhất cùng giờ bóng lăn, bốn giải", "SELECT max(k), sum(k) FROM (SELECT count(*) k FROM m WHERE season_id=27 AND comp_id IN (2,7,11,12) GROUP BY date, kick_off)"),
        ("eda 1.2", "sự kiện của bốn giải; mẫu = số trận", "SELECT count(*), count(DISTINCT match_id) FROM e JOIN m USING(match_id) WHERE season_id=27 AND comp_id IN (2,7,11,12)"),
        ("eda 2.5", "Own Goal For; mẫu = Own Goal Against", "SELECT count(*) FILTER (type='Own Goal For'), count(*) FILTER (type='Own Goal Against') FROM e"),
        ("eda 2.8", "giải-mùa từ 5 trận có một đội đá mọi trận", """SELECT count(*) FILTER (k=n AND n>=5), count(*) FROM (SELECT comp_id, season_id, max(c) k, any_value(n) n FROM
              (SELECT comp_id, season_id, t, count(*) c FROM (SELECT comp_id, season_id, unnest([home, away]) t FROM m) GROUP BY ALL) JOIN (SELECT comp_id, season_id, count(*) n FROM m GROUP BY ALL) USING(comp_id, season_id) GROUP BY ALL)"""),
        ("eda 2.8", "số sự kiện của đội nhiều nhất / đội thứ hai", "SELECT k/lead(k) OVER (ORDER BY k DESC), k FROM (SELECT count(*) k FROM e WHERE team IS NOT NULL GROUP BY team) ORDER BY k DESC LIMIT 1"),
        ("eda 2.2", "chỗ hở của index", "SELECT count(*) FILTER (idx<>p+1), count(*) FROM (SELECT idx, lag(idx) OVER (PARTITION BY match_id ORDER BY idx) p FROM e) WHERE p IS NOT NULL"),
        ("eda 2.4", "toạ độ vượt biên nhiều nhất", "SELECT max(greatest(x-120,y-80,end_x-120,end_y-80,-x,-y,-end_x,-end_y)), count(*) FROM e"),
        ("eda 2.5", "chuyền thành công có điểm nhận trùng end_location (tỉ lệ)", "SELECT avg((abs(r.x-p.end_x)<.2 AND abs(r.y-p.end_y)<.2)::int), count(*) FROM (SELECT match_id, end_x, end_y, unnest(related) k FROM e WHERE type='Pass' AND outcome IS NULL AND match_id%10=0) p JOIN e r ON r.eid=p.k AND r.type='Ball Receipt*'"),
        ("eda 2.5", "Ball Receipt* Incomplete", "SELECT count(*) FILTER (outcome='Incomplete'), count(*) FROM e WHERE type='Ball Receipt*'"),
        ("eda 2.8", "giải-mùa có không quá 5 trận", "SELECT count(*) FILTER (k<=5), count(*) FROM (SELECT count(*) k FROM m GROUP BY comp_id, season_id)"),
        ("eda 3.3", "số người trung bình mỗi khung 360", "SELECT avg(n_pos), count(*) FROM f"),
        ("eda 3.3", "visible_area / diện tích sân", "SELECT avg(vis_area)/9600, count(*) FROM f"),
        ("bq1", "sút bóng sống không qua box entry: tỉ lệ ngoài vòng cấm", f"""WITH n AS (SELECT match_id, team, period, idx, ts_ms FROM s WHERE team=poss_team AND ((type='Pass' AND outcome IS NULL AND {LIVE}) OR type='Carry')
              AND end_x>=102 AND end_y BETWEEN 18 AND 62 AND NOT (x>=102 AND y BETWEEN 18 AND 62)) SELECT avg((x<102 OR y<18 OR y>62)::int), count(*) FROM s h WHERE type='Shot' AND subtype='Open Play'
              AND NOT EXISTS (SELECT 1 FROM n WHERE n.match_id=h.match_id AND n.team=h.team AND n.period=h.period AND n.idx<h.idx AND h.ts_ms-n.ts_ms<=15000)"""),
    ):
        v, n = c.sql(sql).fetchall()[0]
        add(sec, name, v, n)
    c.sql("CREATE TEMP TABLE o AS SELECT match_id, period, idx, type, ts_ms, possession, max(ts_ms) OVER (PARTITION BY match_id, period ORDER BY idx ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) p, "
          "lag(possession) OVER (PARTITION BY match_id ORDER BY idx) pp, row_number() OVER (PARTITION BY match_id, period ORDER BY idx DESC) rn FROM e")
    for t, big, k, mt, rn, lo, hi in c.sql("SELECT type, p-ts_ms>10000, count(*), count(DISTINCT match_id), max(rn), min(p-ts_ms)/1000, max(p-ts_ms)/1000 FROM o WHERE p>ts_ms GROUP BY 1,2 ORDER BY 1").fetchall():
        tag = f"timestamp lùi, {t}, {'trên' if big else 'dưới'} 10 giây"
        for nm, v in (("số dòng", k), ("số trận", mt), ("xa cuối hiệp nhất (dòng)", rn), ("lùi ít nhất (giây)", lo), ("lùi nhiều nhất (giây)", hi)):
            add("eda 2.1", f"{tag}: {nm}", v, k)
    for t, k in c.sql("SELECT type, count(*) FROM o WHERE possession<pp GROUP BY 1").fetchall():
        add("eda 2.2", f"possession lùi, {t}", k)
    for p, v, k in c.sql("SELECT period, avg(x), count(*) FROM e WHERE type='Shot' AND period<=2 GROUP BY 1 ORDER BY 1").fetchall():
        add("eda 2.3", f"x trung bình của Shot, hiệp {p}", v, k)
    for p, v, k in c.sql("SELECT position, avg(y), count(*) FROM s WHERE type='Pass' AND position IN ('Left Back','Right Back') GROUP BY 1 ORDER BY 1").fetchall():
        add("eda 2.3", f"y trung bình của Pass, {p}, bốn giải", v, k)
    for t, a, b, k in c.sql("""SELECT e.type, avg((abs(120-p.x-e.x)<12 AND abs(80-p.y-e.y)<12)::int), avg((abs(p.x-e.x)<12 AND abs(p.y-e.y)<12)::int), count(*) k FROM
            (SELECT x, y, unnest(related) r FROM e WHERE type='Pressure' AND match_id%10=0) p JOIN e ON e.eid=p.r GROUP BY 1 ORDER BY 4 DESC LIMIT 8""").fetchall():
        add("eda 2.3", f"Pressure khớp {t} khi lật toạ độ", a, k)
        add("eda 2.3", f"Pressure khớp {t} khi giữ nguyên", b, k)
    for a, b, v, k in c.sql("SELECT comp, season, sum((outcome='Goal')::int)/sum(xg), count(DISTINCT match_id) k FROM e JOIN m USING(match_id) WHERE type='Shot' AND period<5 AND subtype<>'Penalty' GROUP BY 1,2 HAVING count(DISTINCT match_id)>=60 ORDER BY 3").fetchall():
        add("eda 2.10", f"bàn / xG, {a} {b}", v, k)
    v, k = c.sql("SELECT avg(xg), count(*) FROM e WHERE type='Shot' AND subtype='Penalty' AND period<5").fetchall()[0]
    add("eda 2.10", "xG trung bình của phạt đền", v, k)
    for t, v, k in c.sql("SELECT e.type, avg((abs(ax-x)>1 OR abs(ay-y)>1)::int), count(*) FROM f JOIN e USING(eid) WHERE type IN ('Pass','Carry','Pressure') GROUP BY 1 ORDER BY 1").fetchall():
        add("eda 3.3", f"actor lệch vị trí sự kiện, {t}", v, k)


def tracking_checks(c, pq):
    v = c.sql(f"SELECT min(k), max(k), count(*) FROM (SELECT count(*) k FROM read_parquet('{pq}/tracking/*.parquet') GROUP BY match_id, frame)").fetchall()[0]
    add("eda 4", "số người ít nhất trong khung có người", v[0], v[2])
    add("eda 4", "số người nhiều nhất trong khung có người", v[1], v[2])
    v = c.sql(f"""SELECT count(*) FILTER (d>5), count(*) FROM (SELECT frame-lag(frame,5) OVER w g, sqrt((x-lag(x,5) OVER w)**2+(y-lag(y,5) OVER w)**2) d
        FROM read_parquet('{pq}/tracking/*.parquet') WINDOW w AS (PARTITION BY match_id, period, player ORDER BY frame)) WHERE g=5""").fetchall()[0]
    add("eda 4", "số dòng trên 10 m/s khi đo qua 0,5 giây", *v)
    v = c.sql(f"SELECT max(sqrt(dx*dx+dy*dy)*10), count(*), sum(d::int) FROM (SELECT detected d, frame-lag(frame) OVER w g, x-lag(x) OVER w dx, y-lag(y) OVER w dy FROM read_parquet('{pq}/tracking/*.parquet') WINDOW w AS (PARTITION BY match_id, period, player ORDER BY frame)) WHERE g=1").fetchall()[0]
    add("eda 4", "tốc độ lớn nhất đo qua một khung 0,1 giây (m/s)", v[0], v[1])
    v = c.sql(f"SELECT avg((NOT detected)::int), count(*) FROM read_parquet('{pq}/tracking/*.parquet')").fetchall()[0]
    add("eda 4", "tỉ lệ vị trí ngoại suy", *v)


def key_pass_stability(c):
    """eda mục 5: độ lệch 5 làn của đường kiến tạo sút, nửa đầu với nửa sau mùa."""
    d = c.sql(f"""WITH r AS (SELECT match_id, team, comp_id, row_number() OVER (PARTITION BY team ORDER BY date) k FROM (SELECT DISTINCT match_id, team, comp_id, date FROM s WHERE team IS NOT NULL))
        SELECT r.team, any_value(r.comp_id) comp, (r.k>19)::int half, CASE WHEN p.y<18 THEN 0 WHEN p.y<30 THEN 1 WHEN p.y<=50 THEN 2 WHEN p.y<=62 THEN 3 ELSE 4 END lane, count(*) n
        FROM s h JOIN s p ON p.eid=h.key_pass AND p.type='Pass' AND {LIVE.replace('subtype', 'p.subtype')} JOIN r ON r.match_id=h.match_id AND r.team=h.team
        WHERE h.type='Shot' AND h.subtype<>'Penalty' GROUP BY r.team, half, lane""").pl()
    teams = {t: i for i, t in enumerate(sorted(d["team"].unique()))}
    X, comp = np.zeros((len(teams), 2, 5)), np.zeros(len(teams))
    for t, k, h, l, n in d.rows():
        X[teams[t], h, l], comp[teams[t]] = n, k
    E = [X[:, h] / X[:, h].sum(1, keepdims=True) - np.stack([X[comp == k, h].sum(0) / X[comp == k, h].sum() for k in comp]) for h in (0, 1)]
    add("eda 5", "độ lệch làn của đường kiến tạo sút, r nửa mùa", np.corrcoef(E[0].ravel(), E[1].ravel())[0, 1], int(X.sum()))


def bq3_checks(c):
    """R2 khi bỏ cửa sổ 5 phút, và thử đưa tỷ số vào mức thường (ngưỡng p90 tính lại theo ngày)."""
    d = c.sql("""SELECT match_id, date, home, away, period-1 p, least(ts_ms//60000,64)::int k, (team=away)::int s, sum((type='Pass' AND x>=80)::int)::DOUBLE f,
        sum(((type='Shot' AND outcome='Goal') OR type='Own Goal For')::int)::DOUBLE g FROM s WHERE team IS NOT NULL GROUP BY ALL""").pl()
    ms = d.select("match_id", "date", "home", "away").unique().sort("date", "match_id")
    n, mi = len(ms), {m: i for i, m in enumerate(ms["match_id"])}
    date, team = ms["date"].to_numpy(), ms.select("home", "away").to_numpy()
    A = np.zeros((n, 2, 2, 65, 2))
    A[[mi[m] for m in d["match_id"]], d["s"], d["p"], d["k"]] = d.select("f", "g").to_numpy()
    D, G = (A[:, ::-1, ..., j] - A[..., j] for j in (0, 1))
    rate, prior = D[..., :45].sum((2, 3)) / 90, np.full((n, 2), np.nan)
    for t in np.unique(team):
        ix = sorted((date[i], i, s) for i, s in zip(*np.where(team == t)))
        for j, (_, i, s) in enumerate(ix):
            if j >= 5:
                prior[i, s] = np.mean([rate[x, y] for _, x, y in ix[:j]])
    e = (prior - prior[:, ::-1])[:, :, None, None] / 2
    cum = np.concatenate([np.zeros((n, 2, 2, 1)), D.cumsum(3)], 3)
    gcum = np.concatenate([np.zeros((n, 2, 2, 1)), G.cumsum(3)], 3)
    gcum[:, :, 1] += gcum[:, :, 0, -1:]
    m = np.arange(14, 35)  # phút có đủ 15 phút trước và 10 phút sau
    fut, b5, b15 = cum[..., m + 11] - cum[..., m + 1], cum[..., m + 1] - cum[..., m - 4], cum[..., m + 1] - cum[..., m - 14]
    whole = cum[..., m + 1] + np.stack([np.zeros((n, 2)), cum[:, :, 0, 65]], 2)[..., None]
    mins = (m + 1) + 45 * np.arange(2)[:, None]
    ok = np.broadcast_to(~np.isnan(e), fut.shape)
    cols = [np.broadcast_to(e, fut.shape), whole / mins, b15, gcum[..., m + 1], np.ones(fut.shape), b5]
    X, y = np.stack([v[ok] for v in cols], 1), fut[ok]
    for nm, M in (("có cửa sổ 5 phút", X), ("không có cửa sổ 5 phút", X[:, :5])):
        b = np.linalg.lstsq(M, y, rcond=None)[0]
        add("bq3", f"R2 dự báo độ lấn sân 10 phút sau, {nm}", 1 - ((y - M @ b) ** 2).sum() / ((y - y.mean()) ** 2).sum(), len(y))

    state = np.sign(gcum[..., :45])  # tỷ số đầu phút, nhìn từ ta: 1 = đối thủ dẫn
    off = np.full((n, 3), np.nan)
    days = np.unique(date)
    for day in days:
        pr, now = date < day, date == day
        if pr.sum() >= 40:
            off[now] = [D[pr][..., :45][state[pr] == v].mean() for v in (-1, 0, 1)]
    shift = sum((state[..., m] == v) * off[:, q][:, None, None, None] for q, v in enumerate((-1, 0, 1)))
    for nm, E in (("không có tỷ số", np.broadcast_to(e, fut.shape)), ("có tỷ số", e + shift)):
        r5, r15, thr = b5 - 5 * E, b15 - 15 * E, np.full((n, 2), np.nan)
        for day in days:
            pr = date < day
            v = r5[pr][~np.isnan(r5[pr])]
            if len(v) > 5000:
                thr[date == day] = np.quantile(v, .9), np.quantile(r15[pr][~np.isnan(r15[pr])], .9)
        red = (r5 > thr[:, 0][:, None, None, None]) & (r15 > thr[:, 1][:, None, None, None])
        add("bq3", f"đỏ, ngưỡng theo ngày, {nm}: còn lệch 10 phút sau", ((fut - 10 * E) > 0)[red].mean(), int(red.sum()))
        if nm == "không có tỷ số":
            add("bq3", "ngưỡng 5 phút ở ngày cuối mùa", thr[-1, 0])
            add("bq3", "ngưỡng 15 phút ở ngày cuối mùa", thr[-1, 1])


def bq4_checks(c, pq):
    """Các chỉ số khác đã thử cho BQ4 (khối 15 phút, 60-75 báo 75-90), và câu thẻ vàng."""
    st = c.sql(f"""WITH o AS (SELECT match_id, player, min({MN}) off FROM s WHERE type='Substitution' OR card IN ('Red Card','Second Yellow') GROUP BY ALL)
        SELECT t.match_id, t.team, t.player, coalesce(o.off,90)::int off, d.date FROM read_parquet('{pq}/starters.parquet') t JOIN (SELECT DISTINCT match_id, date FROM s) d USING(match_id)
        LEFT JOIN o USING(match_id, player) WHERE position<>'Goalkeeper' ORDER BY date, match_id, team, player""").pl()
    row = {k: i for i, k in enumerate(zip(st["match_id"], st["player"]))}
    n, off, player = len(st), st["off"].to_numpy(), st["player"].to_numpy()
    on = off[:, None] >= (np.arange(6) + 1) * 15
    act = "type IN ('Pass','Pressure','Duel','Ball Recovery','Interception','Dribble','Shot','Clearance','Block','Miscontrol','Dispossessed','Foul Won','Foul Committed')"
    dfn = "type IN ('Pressure','Duel','Ball Recovery','Interception','Block','Clearance')"

    def blocks(cond, by):
        out = {}
        for m, k, b, v in c.sql(f"SELECT match_id, {by}, {MN}//15, count(*) FROM s WHERE {cond} AND {by} IS NOT NULL GROUP BY ALL").pl().rows():
            out.setdefault((m, k), np.zeros(6))[b] = v
        return out

    def mat(cond, by):
        t, keys = blocks(cond, by), zip(st["match_id"], st["player"] if by == "player" else st["team"])
        return np.stack([t.get(k, np.zeros(6)) for k in keys])

    for nm, num, den, by in (("mọi hành động", act, act, "team"), ("phòng ngự", dfn, dfn, "team"), ("Pressure", "type='Pressure'", "type='Pressure'", "team"),
                             ("tỉ lệ chuyền đúng", "type='Pass' AND outcome IS NULL", "type='Pass'", "player")):
        o, t, acc, base = mat(num, "player"), mat(den, by), {}, np.full(n, np.nan)
        for i in range(n):
            h = acc.setdefault(player[i], [0, 0, 0])
            if h[2] >= 5 and h[1]:
                base[i] = h[0] / h[1]
            h[0] += (o[i] * on[i]).sum()
            h[1] += (t[i] * on[i]).sum()
            h[2] += 1
        e = base[:, None] * t
        z = (o - e) / np.sqrt(np.maximum(e, .1))
        ok = ~np.isnan(base) & on[:, 5]
        add("bq4", f"{nm}: r khối 60-75 với 75-90", np.corrcoef(z[ok, 4], z[ok, 5])[0, 1], int(ok.sum()))

    # BQ4 hiện tại chấm bằng cùng thước với ứng viên mới: 15 phút sau còn dưới mức thường
    X = {k: np.zeros(90) for k in row}
    T = {}
    for m, t, p, k, v in c.sql(f"SELECT match_id, team, player, {MN}, count(*) FROM s WHERE type='Pass' GROUP BY ALL").pl().rows():
        T.setdefault((m, t), np.zeros(90))[k] += v
        if (m, p) in X:
            X[m, p][k] += v
    x, tm = np.stack([X[k] for k in row]), np.stack([T[k] for k in zip(st["match_id"], st["team"])])
    base, acc = np.full(n, np.nan), {}
    for i in range(n):
        h = acc.setdefault(player[i], [0, 0, 0])
        if h[2] >= 5:
            base[i] = h[0] / h[1]
        h[0], h[1], h[2] = h[0] + x[i, :off[i]].sum(), h[1] + tm[i, :off[i]].sum(), h[2] + 1
    e, o = base * tm[:, 30:60].sum(1), x[:, 30:60].sum(1)
    ok = ~np.isnan(base) & (e >= 5) & (off >= 75)
    al, low = ok & (o - e <= -1.5 * np.sqrt(e)), x[:, 60:75].sum(1) < base * tm[:, 60:75].sum(1)
    add("bq4", "BQ4 cũ, mốc 60: còn dưới mức thường 15 phút sau, bị báo", low[al].mean(), int(al.sum()))
    add("bq4", "BQ4 cũ, mốc 60: còn dưới mức thường 15 phút sau, không báo", low[ok & ~al].mean(), int((ok & ~al).sum()))

    q = c.sql("""WITH e AS (SELECT *, (period-1)*45+least(ts_ms//60000,45) mn FROM s), y AS (SELECT match_id, player, min(mn) ym, min(idx) yi FROM e WHERE card='Yellow Card' GROUP BY ALL),
        o AS (SELECT match_id, player, min(mn) om, min(mn) FILTER (card='Second Yellow') sm FROM e WHERE type='Substitution' OR card IN ('Second Yellow','Red Card') GROUP BY ALL),
        g AS (SELECT y.match_id, y.player, any_value(sm) sm, count(e.idx) FILTER (e.type='Foul Committed' AND e.mn<60 AND e.idx>yi) f FROM y JOIN e USING(match_id, player) LEFT JOIN o USING(match_id, player)
              WHERE ym<60 AND (om IS NULL OR om>=60) GROUP BY ALL)
        SELECT avg((sm IS NOT NULL)::int), count(*), avg((sm IS NOT NULL)::int) FILTER (f>=2), count(*) FILTER (f>=2) FROM g""").fetchall()[0]
    add("bq4", "có thẻ vàng trước phút 60: tỉ lệ nhận thẻ vàng thứ hai", q[0], q[1])
    add("bq4", "như trên, đã phạm từ 2 lỗi sau thẻ vàng", q[2], q[3])


def focus_checks(c, data, match):
    b4 = c.sql("SELECT match_id FROM m WHERE season_id=27 AND comp_id IN (2,7,11,12)").fetchall()
    add("eda 1.2", "dung lượng events của bốn giải (GB, 10^9 byte)", sum(os.path.getsize(f"{data}/events/{x}.json") for x, in b4) / 1e9, len(b4))
    for t, x, f in c.sql(f"SELECT team, sum(xg), count(*) FILTER (type='Pass' AND x>=80) FROM s WHERE match_id={match} AND team IS NOT NULL GROUP BY 1 ORDER BY 1").fetchall():
        add("trận tâm điểm", f"xG, đội {t}", x)
        add("trận tâm điểm", f"Pass ở x>=80, đội {t}", f)
    for mn, t, pp in c.sql(f"SELECT minute, team, play_pattern FROM s WHERE match_id={match} AND type='Shot' AND outcome='Goal' ORDER BY idx").fetchall():
        add("trận tâm điểm", f"bàn, đội {t}, {pp}: phút", mn + 1)
    # BQ2 tính lại bằng vòng lặp thuần trên JSON gốc, không qua Parquet hay window
    with open(f"{data}/events/{match}.json", "rb") as fh:
        E = [e for e in orjson.loads(fh.read()) if e["period"] < 3]
    for e in E:
        h, m, s = e["timestamp"].split(":")
        e["t"], e["n"], e["o"] = (int(h) * 60 + int(m)) * 60000 + round(float(s) * 1000), e["type"]["name"], e["team"]["id"]
    out = {}
    for e in E:
        if e["n"] != "Pass" or e["o"] != e["possession_team"]["id"] or e["location"][0] >= 80 or e["pass"].get("type", {}).get("name") in ("Corner", "Free Kick", "Throw-in", "Goal Kick", "Kick Off"):
            continue
        near = [q for q in E if q["period"] == e["period"]]
        pr = any(q["n"] == "Pressure" and q["o"] != e["o"] and e["t"] - 5000 <= q["t"] <= e["t"] for q in near)
        sh = [q["o"] for q in near if q["n"] == "Shot" and q["shot"]["type"]["name"] != "Penalty" and e["t"] < q["t"] <= e["t"] + 30000]
        r = out.setdefault((e["o"], int(pr), e["location"][0] < 40), [0, 0, 0])
        r[0], r[1], r[2] = r[0] + 1, r[1] + any(o != e["o"] for o in sh), r[2] + any(o == e["o"] for o in sh)
    for (o, pr, own), v in sorted(out.items()):
        for nm, x in zip(("đường chuyền", "bên ép có sút", "bên chuyền có sút"), v):
            add("bq2 tính tay", f"đội chuyền {o}, bị ép {pr}, x<40 {int(own)}: {nm}", x)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--match", type=int, default=3754290)
    a = ap.parse_args()
    c = duckdb.connect()
    c.sql("SET threads=3; SET memory_limit='5GB'")
    c.sql(f"CREATE VIEW e AS SELECT * FROM read_parquet('{a.pq}/events/*.parquet')")
    c.sql(f"CREATE VIEW f AS SELECT * FROM read_parquet('{a.pq}/frames360/*.parquet')")
    c.sql(f"CREATE VIEW m AS SELECT * FROM '{a.pq}/matches.parquet'")
    c.sql(f"CREATE TABLE s AS SELECT * FROM '{a.pq}/silver.parquet' WHERE big4 AND period<=2")
    eda_checks(c)
    tracking_checks(c, a.pq)
    key_pass_stability(c)
    bq3_checks(c)
    bq4_checks(c, a.pq)
    focus_checks(c, a.data, a.match)
    r = pl.DataFrame(R, orient="row", schema=["section", "check", "value", "n"], infer_schema_length=None)
    r.write_csv(f"{a.out}/side_checks.csv", float_precision=4)
    for x in r.rows():
        print(*x, sep=" | ")


if __name__ == "__main__":
    main()
