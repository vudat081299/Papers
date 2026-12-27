#!/usr/bin/env python3
"""Tải StatsBomb Open Data và SkillCorner Open Data ở commit đã ghim. Chỉ dùng thư viện chuẩn.

    python3 -I infra/download.py                    tải đủ, hoặc tải tiếp phần còn thiếu
    python3 -I infra/download.py --sample 50        bản nhỏ: 50 trận, 2 trận tracking (dùng thư mục riêng)
    python3 -I infra/download.py --focus            chỉ Premier League 2015/16, 380 trận
    python3 -I infra/download.py --verify           không tải, chỉ tính lại manifest

Thư mục đích đọc từ STATSBOMB_DIR, SKILLCORNER_DIR (biến môi trường hoặc infra/.env).
File JSON hỏng ngay từ nguồn vẫn được giữ nguyên byte và ghi vào manifest: đó là ca thật cho khu cách ly.

Nguồn: StatsBomb Open Data (phải ghi nguồn StatsBomb khi công bố); SkillCorner Open Data (giấy phép MIT).
"""
import argparse
import concurrent.futures as cf
import hashlib
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
SB_SHA = "4b73468fc5b0f1950f9f66fada70ad3a4f9327cb"
SK_SHA = "4340d274572876239c154c90bc507a9b3250a656"
SB = f"https://raw.githubusercontent.com/statsbomb/open-data/{SB_SHA}/data"
SK = f"https://raw.githubusercontent.com/SkillCorner/opendata/{SK_SHA}/data"
SK_LFS = f"https://media.githubusercontent.com/media/SkillCorner/opendata/{SK_SHA}/data"
FOCUS = (2, 27)  # Premier League 2015/16
# bản nhỏ luôn có: trận tâm điểm, file 360 hỏng, một trận 360 không khớp events
ALWAYS = [3754290, 3845506, 3837706]


def env(name):
    if os.environ.get(name):
        return os.environ[name]
    f = os.path.join(HERE, ".env")
    if os.path.exists(f):
        for line in open(f, encoding="utf-8"):
            k, _, v = line.strip().partition("=")
            if k == name and v:
                return v
    sys.exit(f"thiếu {name}: đặt biến môi trường hoặc chép infra/.env.example thành infra/.env")


def fetch(url, timeout=120):
    with urllib.request.urlopen(url, timeout=timeout) as r:
        return r.read()  # thiếu byte thì ném IncompleteRead


def is_json(b):
    try:
        json.loads(b)
        return True
    except ValueError:
        return False


def save(path, b):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".part", "wb") as f:
        f.write(b)
    os.replace(path + ".part", path)


def get_json(url, path, stat):
    """Bỏ qua file đã có. JSON hỏng: tải lại, nếu hai lần giống hệt nhau thì lỗi ở nguồn, giữ nguyên."""
    if os.path.exists(path) and os.path.getsize(path):
        stat["skipped"] += 1
        return
    err, last = None, None
    for k in range(5):
        try:
            b = fetch(url)
            if is_json(b) or b == last:
                save(path, b)
                stat["downloaded"] += 1
                return
            last, err = b, "JSON hỏng"
        except (OSError, urllib.error.URLError, EOFError) as e:
            err = str(e)[:100]
        except Exception as e:  # IncompleteRead
            err = f"{type(e).__name__}"[:100]
        time.sleep(1 + 2 * k)
    stat["errors"].append({"url": url, "error": err})


def get_lfs(rel, path, stat):
    """Tracking nằm ở Git LFS: file con trỏ ở raw… cho sha256, nội dung ở media…"""
    for k in range(5):
        try:
            ptr = fetch(f"{SK}/{rel}").decode()
            want = re.search(r"oid sha256:([0-9a-f]{64})", ptr).group(1)
            if os.path.exists(path) and sha_file(path) == want:
                stat["skipped"] += 1
                stat["lfs_ok"] += 1
                return
            h = hashlib.sha256()
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with urllib.request.urlopen(f"{SK_LFS}/{rel}", timeout=300) as r, open(path + ".part", "wb") as f:
                while b := r.read(1 << 20):
                    h.update(b)
                    f.write(b)
            if h.hexdigest() != want:
                raise OSError("sha256 khác con trỏ LFS")
            os.replace(path + ".part", path)
            stat["downloaded"] += 1
            stat["lfs_ok"] += 1
            return
        except Exception as e:
            err = f"{type(e).__name__}: {e}"[:100]
        time.sleep(1 + 2 * k)
    stat["errors"].append({"url": rel, "error": err})


def sha_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        while b := f.read(1 << 20):
            h.update(b)
    return h.hexdigest()


def describe(a):
    """Một dòng mỗi file: đường dẫn, số byte, sha256, đọc được JSON không."""
    root, rel = a
    p = os.path.join(root, rel)
    size, sha = os.path.getsize(p), sha_file(p)
    bad = None
    if rel.endswith(".json"):
        with open(p, "rb") as f:
            b = f.read()
        try:
            json.loads(b)
        except ValueError as e:
            bad = f"{type(e).__name__}: {e}"
    return rel, size, sha, bad


def manifest(groups):
    """SHA-256 gộp của một nhóm = sha256 của các dòng '<sha256>  <đường dẫn>' đã xếp theo đường dẫn."""
    out = {}
    with cf.ProcessPoolExecutor(3) as ex:
        for name, (root, rels) in groups.items():
            rows = sorted(ex.map(describe, [(root, r) for r in rels if os.path.exists(os.path.join(root, r))], chunksize=16))
            h = hashlib.sha256("".join(f"{s}  {r}\n" for r, _, s, _ in rows).encode()).hexdigest()
            out[name] = {"files": len(rows), "expected": len(rels), "bytes": sum(r[1] for r in rows), "sha256": h,
                         "bad_json": [{"file": r, "bytes": n, "sha256": s, "error": e} for r, n, s, e in rows if e]}
            print(f"  {name:12} {len(rows):5}/{len(rels):<5} file  {out[name]['bytes']/1e6:9.1f} MB  hỏng {len(out[name]['bad_json'])}  {h[:16]}")
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--sample", type=int, metavar="N", help="chỉ N trận StatsBomb và 2 trận tracking")
    ap.add_argument("--focus", action="store_true", help="chỉ Premier League 2015/16, không tracking")
    ap.add_argument("--verify", action="store_true", help="không tải, chỉ tính manifest")
    ap.add_argument("--statsbomb", default=None)
    ap.add_argument("--skillcorner", default=None)
    ap.add_argument("--manifest", default=None, help="nơi ghi manifest")
    a = ap.parse_args()
    sb, sk = a.statsbomb or env("STATSBOMB_DIR"), a.skillcorner or env("SKILLCORNER_DIR")
    partial = bool(a.sample or a.focus)
    scope_file = os.path.join(sb, "_scope.json")
    if partial and os.path.isdir(f"{sb}/events") and not os.path.exists(scope_file):
        sys.exit(f"{sb} đang có dữ liệu không phải bản nhỏ. Chọn thư mục khác cho bản nhỏ.")
    if not partial and os.path.exists(scope_file):
        sys.exit(f"{sb} là thư mục bản nhỏ (có _scope.json). Chọn thư mục khác cho bản đủ.")
    stat = {"downloaded": 0, "skipped": 0, "lfs_ok": 0, "errors": []}
    t0 = time.time()

    def many(jobs, n):
        if not a.verify:
            with cf.ThreadPoolExecutor(n) as ex:
                list(ex.map(lambda j: j[0](*j[1:], stat), jobs))

    # 1. danh mục giải, danh sách trận
    many([(get_json, f"{SB}/competitions.json", f"{sb}/competitions.json")], 1)
    comps = json.load(open(f"{sb}/competitions.json", encoding="utf-8"))
    mrel = sorted({f"matches/{c['competition_id']}/{c['season_id']}.json" for c in comps})
    many([(get_json, f"{SB}/{r}", f"{sb}/{r}") for r in mrel], 24)
    ms = {m["match_id"]: m for r in mrel for m in json.load(open(f"{sb}/{r}", encoding="utf-8"))}
    has360 = {i for i, m in ms.items() if m.get("match_status_360") == "available"}

    # 2. chọn trận
    ids = sorted(ms)
    if partial:
        pl = [i for i in ids if (ms[i]["competition"]["competition_id"], ms[i]["season"]["season_id"]) == FOCUS]
        if a.focus:
            ids = pl
        else:
            k360 = max(1, a.sample // 5)
            pick = ALWAYS + sorted(has360 - set(ALWAYS))[:max(0, k360 - 2)]
            ids = sorted((pick + [i for i in pl if i not in pick])[:a.sample])
        os.makedirs(sb, exist_ok=True)
        json.dump(ids, open(scope_file, "w"))  # Bronze đọc file này để biết phạm vi

    # 3. events, lineups, three-sixty
    kinds = {"events": [f"events/{i}.json" for i in ids], "lineups": [f"lineups/{i}.json" for i in ids],
             "three_sixty": [f"three-sixty/{i}.json" for i in ids if i in has360]}
    many([(get_json, f"{SB}/{r}", f"{sb}/{r}") for v in kinds.values() for r in v], 24)

    # 4. SkillCorner
    many([(get_json, f"{SK}/matches.json", f"{sk}/matches.json")], 1)
    sids = [] if a.focus else [m["id"] for m in json.load(open(f"{sk}/matches.json", encoding="utf-8"))]
    sids = sorted(sids)[:2] if a.sample else sorted(sids)
    meta = [f"matches/{i}/{i}_match.json" for i in sids]
    track = [f"matches/{i}/{i}_tracking_extrapolated.jsonl" for i in sids]
    many([(get_json, f"{SK}/{r}", f"{sk}/{r}") for r in meta], 4)
    many([(get_lfs, r, f"{sk}/{r}") for r in track], 4)

    # 5. manifest
    print(f"tải mới {stat['downloaded']}, đã có {stat['skipped']}, tracking khớp sha256 LFS {stat['lfs_ok']}, lỗi {len(stat['errors'])}, {time.time()-t0:.0f} giây")
    for e in stat["errors"][:20]:
        print("  LỖI", e)
    t1 = time.time()
    g = manifest({"matches": (sb, ["competitions.json"] + mrel), **{k: (sb, v) for k, v in kinds.items()},
                  "tracking_meta": (sk, ["matches.json"] + meta), "tracking": (sk, track)})
    out = {"scope": f"sample {a.sample}" if a.sample else "focus" if a.focus else "full",
           "statsbomb_commit": SB_SHA, "skillcorner_commit": SK_SHA, "groups": g}
    mf = a.manifest or (os.path.join(sb, "_manifest.json") if partial else os.path.join(HERE, "data-manifest.json"))
    with open(mf, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
    print(f"manifest: {os.path.basename(mf)} ({time.time()-t1:.0f} giây)")
    print("Ghi công: dữ liệu sự kiện của StatsBomb; dữ liệu tracking của SkillCorner (MIT).")
    missing = sum(v["expected"] - v["files"] for v in g.values())
    if missing or stat["errors"]:
        sys.exit(f"còn thiếu {missing} file, chạy lại lệnh này để tải tiếp")


if __name__ == "__main__":
    main()
