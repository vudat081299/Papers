"""Bàn thắng theo phút của 1.517 trận ở dashboard/fixtures.csv: màn "Trong trận" tính tỷ số tới phút đang xem và đánh dấu bàn trên hình.

python3 -I 18_goals.py --data <open-data/data>      ghi ../dashboard/goals.csv: match_id, minute, home (1 đội nhà, 0 đội khách)

Chỉ cần thư viện chuẩn. Bàn: Shot có outcome Goal, hoặc Own Goal For; bỏ loạt luân lưu. Phút đếm như BQ3: phút thứ n là [n−1, n);
bàn ở phút bù giờ dồn vào phút 45 và 90. Tự kiểm: tổng bàn của mọi trận bằng tỷ số.
"""
import argparse
import csv
import json
import os

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dashboard")


def goals(data, f):
    out = []
    with open(f"{data}/events/{f['match_id']}.json", encoding="utf-8") as h:
        for e in json.load(h):
            t = e["type"]["name"]
            if e["period"] <= 2 and (t == "Own Goal For" or t == "Shot" and e["shot"]["outcome"]["name"] == "Goal"):
                hh, mm, _ = e["timestamp"].split(":")
                out.append((int(f["match_id"]), min(int(hh) * 60 + int(mm) + 1, 45) + (45 if e["period"] == 2 else 0), int(e["team"]["id"] == int(f["home_id"]))))
    assert sum(g[2] for g in out) == int(f["home_score"]) and sum(1 - g[2] for g in out) == int(f["away_score"]), (f["match_id"], out)
    return sorted(out, key=lambda g: g[1])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--data", required=True)
    a = ap.parse_args()
    with open(f"{HERE}/fixtures.csv", encoding="utf-8", newline="") as h:
        rows = [g for f in csv.DictReader(h) for g in goals(a.data, f)]
    with open(f"{HERE}/goals.csv", "w", encoding="utf-8", newline="") as h:
        w = csv.writer(h, lineterminator="\n")
        w.writerow(["match_id", "minute", "home"])
        w.writerows(rows)
    print(len(rows), "bàn, tổng khớp tỷ số mọi trận")


if __name__ == "__main__":
    main()
