"""Số cho hình của trang web và cho dashboard ở chế độ CSV: đủ 14 đối thủ còn lại của City, không chỉ hai trận ví dụ.

python3 -I 17_figures.py --pq <thư mục parquet> --data <open-data/data> --out <project/results/eda> [--mem 1500MB]

Không định nghĩa gì mới: gọi lại hàm của 14_players.py và 15_evidence.py, chỉ đổi danh sách trận. Chạy sau cùng.
Mỗi đối thủ chỉ dùng dữ liệu trước ngày đấu. Tự đối chiếu với bq_opponents.csv, bq_examples.csv, bq5_pre_match_zones.csv.
Ra: viz_shares.csv    BQ1, BQ4: đủ năm ô của từng đối thủ, mức chung, ba mức quyết định
    viz_evidence.csv  pha góp vào BQ1, BQ4, BQ5 của từng đối thủ (bản gọn của evidence_events.csv)
    viz_grid.csv      BQ5: lưới 12 x 8 của ba đầu mối, và của người cùng vị trí ở đội khác
    viz_zones.csv     BQ5: khu nhận bóng lệch nhất của ba đầu mối
    viz_names.csv     tên gọi thường dùng của cầu thủ, theo lineups
    viz_mess.json     vài dòng thật cho các lỗi dữ liệu
    ../dashboard/fixtures.csv   tên đội, ngày, tỷ số của 1.517 trận: dashboard tra tên mà không cần Trino
"""
import argparse
import importlib.util
import json
import os
import shutil
import sys
import tempfile

import duckdb
import numpy as np
import polars as pl

sys.dont_write_bytecode = True
US, FOCUS = 36, 3754290
LANES = {"cánh trái": "cánh trái", "nách trái": "giữa cánh trái và trung lộ", "trung lộ": "trung lộ", "nách phải": "giữa cánh phải và trung lộ", "cánh phải": "cánh phải"}
CORNERS = ["ngắn", "cột gần", "trước khung thành", "cột xa", "ngoài vòng cấm"]
ZONES = [f"{b}, {l}" for b in ("x<60", "60-80", "x>=80") for l in LANES]
LEVEL = lambda z: "Dồn người" if z >= 3 else "Nghiêng nhẹ" if z >= 2 else "Giữ cân, đừng dồn"


def script(name):
    spec = importlib.util.spec_from_file_location("m" + name[:2], os.path.join(os.path.dirname(os.path.abspath(__file__)), name))
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


class Small:
    """Kết nối DuckDB bị ép trần RAM: các script gốc tự đặt 5GB."""
    def __init__(self, mem, tmp):
        self.c, self.mem = duckdb.connect(), mem
        self.c.sql(f"SET temp_directory='{tmp}'")

    def sql(self, q, **k):
        return self.c.sql(q.replace("memory_limit='5GB'", f"memory_limit='{self.mem}'").replace("threads=3", "threads=2"), **k)


def shares(c, fx, tname):
    """Đủ năm ô của BQ1, BQ4; công thức z ở bq.md, mục BQ1."""
    tm = c.sql("SELECT DISTINCT match_id, date, comp_id, unnest([home, away]) team FROM s").pl().sort("date", "match_id", "team")
    rows = []
    for bq, parts in (("BQ1", list(LANES)), ("BQ4", CORNERS)):
        n = c.sql(f"SELECT match_id, team, part, count(*) n FROM ev WHERE bq='{bq}' GROUP BY ALL").pl()
        Z = np.stack([tm.join(n.filter(pl.col("part") == p), on=["match_id", "team"], how="left", maintain_order="left")["n"].fill_null(0).to_numpy() for p in parts], 1).astype(float)
        mid, date, comp, team = (tm[k].to_numpy() for k in ("match_id", "date", "comp_id", "team"))
        for m, day, o, cp in fx:
            past, lg = (team == o) & (date < day), (comp == cp) & (date < day) & (team != o)
            T, k = Z[past].sum(1), past.sum()
            S, L = Z[past].sum(0) / T.sum(), Z[lg].sum(0) / Z[lg].sum()
            se = np.sqrt(k / (k - 1) * ((Z[past] - S * T[:, None]) ** 2).sum(0)) / T.sum()
            z = np.divide(S - L, se, out=np.zeros(5), where=se > 0)
            q, act = int((S - L).argmax()), Z[(mid == m) & (team == o)][0]
            rows += [(m, day, tname[o], bq, LANES.get(p, p), int(Z[past, j].sum()), int(T.sum()), int(k), S[j], L[j], z[j], j == q, LEVEL(z[q]), int(act[j]), int(act.sum())) for j, p in enumerate(parts)]
    return pl.DataFrame(rows, orient="row", schema=["match_id", "date", "opponent", "bq", "part", "n", "total", "matches", "share", "league_share", "z", "top_part", "level", "in_match", "total_in_match"])


def zones(d, fx, hubs, tname):
    """Như zone_answer của 14_players.py: người ấy so với người cùng vị trí ở các đội khác, trước ngày đấu."""
    team, player, comp, date, grp = (d[k].to_numpy() for k in ("team", "player", "comp_id", "date", "g"))
    Z = d.select([f"z{k}" for k in range(15)]).to_numpy()
    gid = {g: i for i, g in enumerate(sorted(set(grp)))}
    gi, rows = np.array([gid[g] for g in grp]), []
    for m, day, o, cp in fx:
        lg = np.where((comp == cp) & (date < day) & (team != o))[0]
        G = np.zeros((len(gid), 15))
        np.add.at(G, gi[lg], Z[lg])
        for p, name in hubs.filter(pl.col("as_of_match") == m).select("player_id", "player").rows():
            r = np.where((team == o) & (player == p) & (date < day))[0]
            r = r[Z[r].sum(1) > 0]
            w = np.bincount(gi[r], Z[r].sum(1), len(gid))
            w[G.sum(1) == 0] = 0
            L = (w[:, None] * G / np.maximum(G.sum(1, keepdims=True), 1)).sum(0) / w.sum()
            T = Z[r].sum(1)
            S = Z[r].sum(0) / T.sum()
            se = np.sqrt(((Z[r] - S * T[:, None]) ** 2).sum(0) * len(r) / (len(r) - 1)) / T.sum()
            z = np.divide(S - L, se, out=np.zeros(15), where=se > 0)
            q = int((S - L).argmax())
            rows.append((m, tname[o], name, int(T.sum()), len(r), ZONES[q], S[q], L[q], z[q], bool(len(r) >= 5 and T.sum() >= 20 and z[q] >= 2)))
    return pl.DataFrame(rows, orient="row", schema=["as_of_match", "team", "player", "receipts", "matches", "zone", "share", "position_share", "z", "answer"])


def mess(c, data, q):
    """Vài dòng thật cho từng lỗi. Tên trọng tài không bao giờ được đọc ra đây."""
    names = "(SELECT player, any_value(player_name) n FROM lineups GROUP BY 1)"
    rows = lambda m, a, b: [dict(zip(("index", "period", "ts_ms", "type", "player"), r)) for r in c.sql(
        f"SELECT s.idx, s.period, s.ts_ms, s.type, n.n FROM raw s LEFT JOIN {names} n ON n.player=s.player WHERE match_id={m} AND idx BETWEEN {a} AND {b} ORDER BY idx").fetchall()]
    bad, src = q["Q01"][2], {r["idx"]: r["ts_ms"] for r in q["Q01"]}  # silver.parquet đã sửa timestamp: lấy lại giá trị ở file gốc
    jump = [dict(r, ts_ms=src.get(r["index"], r["ts_ms"])) for r in rows(bad["match_id"], bad["idx"] - 3, bad["idx"] + 1)]
    # đoạn đầu tiên của trận tâm điểm có chuyền, nhận, dẫn bóng trùng mili giây
    i = c.sql(f"""SELECT min(idx) FROM (SELECT idx, type, ts_ms, lead(type) OVER w t1, lead(ts_ms) OVER w s1, lead(type,2) OVER w t2, lead(ts_ms,2) OVER w s2 FROM raw WHERE match_id={FOCUS} AND period=1 WINDOW w AS (ORDER BY idx))
        WHERE type='Pass' AND t1='Ball Receipt*' AND t2='Carry' AND ts_ms<>s1 AND s1=s2""").fetchall()[0][0]
    own = []
    for r in q["Q09"]:
        h, a = c.sql(f"SELECT home_name, away_name FROM matches WHERE match_id={r['match_id']}").fetchall()[0]
        own.append({"match_id": r["match_id"], "home": h, "away": a, "score": [r["hs"], r["aws"]], "shots": [r["hg"], r["ag"]], "own_goals": [r["ho"], r["ao"]]})
    b = open(f"{data}/three-sixty/{q['Q26'][0]['match_id']}.json", "rb").read()
    n0 = b.index(b"\0")
    n1 = n0 + len(b[n0:]) - len(b[n0:].lstrip(b"\0"))
    text = lambda x: x.decode("utf-8").split("\n")
    return {"jump": jump, "jump_match": bad["match_id"], "ties": rows(FOCUS, i, i + 5), "own_goals": own,
            "broken": {"match_id": q["Q26"][0]["match_id"], "bytes": len(b), "line": b[:n0].count(b"\n") + 1, "nul_bytes": n1 - n0, "before": text(b[:n0])[-7:], "after": text(b[n1:n1 + 400])[:6]}}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--data", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--mem", default="1500MB")
    a = ap.parse_args()
    ev15, pl14 = script("15_evidence.py"), script("14_players.py")
    tmp = tempfile.mkdtemp(prefix="fig17-")
    hubs = pl.read_csv(f"{a.out}/bq5_city_fixtures.csv")
    try:
        # 15_evidence.py đọc hai file này trong --out: đưa bản đủ 14 trận vào thư mục tạm
        hubs.write_csv(f"{tmp}/bq5_pre_match.csv")
        shutil.copy(f"{a.out}/bq3_examples.csv", tmp)
        c = Small(a.mem, tmp)
        ev15.build(c, a.pq)
        tname = dict(c.sql(f"SELECT DISTINCT home, home_name FROM '{a.pq}/matches.parquet' WHERE season_id=27").fetchall())
        fx = c.sql(f"SELECT DISTINCT match_id, date, CASE WHEN home={US} THEN away ELSE home END, comp_id FROM s WHERE {US} IN (home, away) AND date>=(SELECT any_value(date) FROM s WHERE match_id={FOCUS}) ORDER BY date").fetchall()
        sh = shares(c, fx, tname)
        b = argparse.Namespace(pq=a.pq, data=a.data, out=tmp)
        E, G = [], []
        for m, day, o, _ in fx:
            e, _, g = ev15.one_case(c, b, m, o, tname)
            E.append(e.filter(pl.col("bq").is_in(["BQ1", "BQ4", "BQ5"])))
            G.append(g.filter(pl.col("bq") == "BQ5"))
        e, g = pl.concat(E), pl.concat(G)
        for n, f in (("raw", "silver"), ("lineups", "lineups"), ("matches", "matches")):
            c.sql(f"CREATE VIEW {n} AS SELECT * FROM '{a.pq}/{f}.parquet'")
        c.sql(f"""COPY (SELECT match_id, date, comp, home home_id, home_name home, away away_id, away_name away, home_score, away_score FROM matches WHERE match_id IN (SELECT match_id FROM s) ORDER BY date, match_id)
            TO '{os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dashboard", "fixtures.csv")}' (HEADER)""")
        ms = mess(c, a.data, json.load(open(f"{a.out}/quality_evidence.json")))
        c.c.close()
        c = Small(a.mem, tmp)
        zn = zones(pl14.build(c, a.pq), fx, hubs, tname)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    # đối chiếu với các file đã chốt
    op = pl.read_csv(f"{a.out}/bq_opponents.csv")
    for bq, k in (("BQ1", "bq1"), ("BQ4", "bq4")):
        x = sh.filter((pl.col("bq") == bq) & pl.col("top_part")).join(op, on="match_id", how="full")
        assert len(x) == len(op) == 14
        assert (x["part"] == x[f"{k}_part"]).all() and (x["level"] == x[f"{k}_level"]).all() and (x["in_match"] == x[f"{k}_in_match"]).all() and (x["total_in_match"] == x[f"{k}_total_in_match"]).all()
        assert ((x["share"] - x[f"{k}_share"]).abs() < 6e-4).all() and ((x["league_share"] - x[f"{k}_league"]).abs() < 6e-4).all() and ((x["z"] - x[f"{k}_z"]).abs() < 6e-4).all()
    x = zn.join(pl.read_csv(f"{a.out}/bq5_pre_match_zones.csv"), on=["as_of_match", "player", "zone"], suffix="_ref")
    assert len(x) == 6 and ((x["share"] - x["share_ref"]).abs() < 6e-5).all() and ((x["z"] - x["z_ref"]).abs() < 6e-4).all() and (x["answer"] == x["answer_ref"]).all()
    old = pl.read_csv(f"{a.out}/evidence_events.csv").filter(pl.col("bq").is_in(["BQ1", "BQ4", "BQ5"]))
    assert len(e.filter(pl.col("as_of_match").is_in(old["as_of_match"].unique().implode()))) == len(old)
    n = e.filter(pl.col("bq") != "BQ5").group_by("as_of_match", "bq").len().join(sh.group_by("match_id", "bq").agg(pl.col("total").first()), left_on=["as_of_match", "bq"], right_on=["match_id", "bq"])
    assert len(n) == 28 and (n["len"] == n["total"]).all()

    part = pl.col("part").replace({k: v for k, v in LANES.items()})
    e = e.with_columns(part).select("as_of_match", "bq", "match_id", "match_date", "opponent", "period", "clock", "event_type", "player", "x", "y", "end_x", "end_y", "part", "note")
    sh.write_csv(f"{a.out}/viz_shares.csv", float_precision=4)
    e.write_csv(f"{a.out}/viz_evidence.csv")
    g.filter(pl.col("n") + pl.col("base_share") > 0).write_csv(f"{a.out}/viz_grid.csv", float_precision=4)
    zn.write_csv(f"{a.out}/viz_zones.csv", float_precision=4)
    nick = {}
    for m in [ms["jump_match"], *e["match_id"].unique().to_list()]:
        for t in json.load(open(f"{a.data}/lineups/{m}.json")):
            nick.update({p["player_name"]: p["player_nickname"] or p["player_name"] for p in t["lineup"]})
    who = sorted(set(e["player"].drop_nulls()) | {r["player"] for k in ("jump", "ties") for r in ms[k] if r["player"]})
    pl.DataFrame({"player": who, "short": [nick.get(p, p) for p in who]}).write_csv(f"{a.out}/viz_names.csv")
    json.dump(ms, open(f"{a.out}/viz_mess.json", "w"), ensure_ascii=False, indent=1)
    print("khớp bq_opponents, bq5_pre_match_zones, evidence_events;", len(e), "pha")


if __name__ == "__main__":
    main()
