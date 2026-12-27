"""Chọn trận tâm điểm bằng luật định trước, không nhìn kết quả các BQ.

Luật: Premier League 2015/16, sau vòng 19, hai đội đang đứng nhất và nhì bảng trước ngày thi đấu.

python3 -I 10_focus_match.py --pq <thư mục parquet> --out <project/results/eda>
"""
import argparse
from collections import defaultdict
from itertools import groupby

import polars as pl


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pq", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    m = pl.read_parquet(f"{a.pq}/matches.parquet").filter((pl.col("comp_id") == 2) & (pl.col("season_id") == 27)).sort("date", "match_id")
    tab, out = defaultdict(lambda: [0, 0, 0]), []  # điểm, hiệu số, bàn thắng
    for _, g in groupby(m.to_dicts(), key=lambda r: r["date"]):
        g = list(g)
        rank = {t: i + 1 for i, t in enumerate(sorted(tab, key=lambda t: tab[t], reverse=True))}
        for r in g:
            h, w = rank.get(r["home"]), rank.get(r["away"])
            if r["week"] > 19 and h and w and h <= 3 and w <= 3:
                out.append((r["match_id"], r["date"], r["week"], r["home_name"], h, tab[r["home"]][0], r["away_name"], w, tab[r["away"]][0],
                            f'{r["home_score"]}-{r["away_score"]}', {h, w} == {1, 2}))
        for r in g:
            for t, f, k in ((r["home"], r["home_score"], r["away_score"]), (r["away"], r["away_score"], r["home_score"])):
                tab[t][0] += 3 if f > k else int(f == k)
                tab[t][1] += f - k
                tab[t][2] += f
    df = pl.DataFrame(out, orient="row", schema=["match_id", "date", "week", "home", "home_rank", "home_points", "away", "away_rank", "away_points", "score", "chosen"])
    df.write_csv(f"{a.out}/focus_match.csv")
    print(df)


if __name__ == "__main__":
    main()
