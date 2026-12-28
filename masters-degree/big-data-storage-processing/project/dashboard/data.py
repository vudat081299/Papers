"""Nơi dashboard lấy số. app.py và charts.py không biết số đến từ đâu.

DATA_SOURCE=cluster (mặc định)  Cassandra cho mọi màn hình, Trino chỉ cho bảng kiểm chất lượng, NameNode cho màn sức khoẻ. Không cần Kafka: luồng đã ghi số tin hỏng vào stream_progress
DATA_SOURCE=csv                 đọc results/ của đồ án, không cần cụm. RESULTS_DIR đổi chỗ đọc (mặc định ../results)

Hai nguồn trả về cùng một dạng:
  fixtures()                         1.517 trận bốn giải 2015/16 (fixtures.csv, do eda/17_figures.py ghi)
  openings()                         [(match_id, opp_id)] những trận đã có đáp án trước trận
  prematch(mid, opp)                 {"BQ1", "BQ4": {rows: part n share league played, top, level, total, matches, played}, "BQ5": [người]}
  press()                            BQ2: bảng scope, zone, net, lo, hi (trên 100 đường chuyền bị ép)
  plays(mid, opp, bq, part|người)    từng pha TRƯỚC ngày đấu: match_id date opponent period clock player event_type x y end_x end_y result
  grid(mid, opp, người)              (lưới số lần nhận bóng, lưới người cùng vị trí hoặc None): bảng x0 y0 n
  live()                             [{match_id, replay_id, label}] trận xem được theo phút
  minutes(phiên)                     phút 1..90 đã xong: minute r5 r15 signal, dương là ĐỐI THỦ của đội nhà lấn sân
  goals(phiên)                       bàn thắng: minute home; trận đã đá lấy ở goals.csv (eda/18_goals.py ghi), trận đang phát lấy ở match_totals.goal_minutes do luồng ghi
  score(phiên, phút)                 (nhà, khách) TỚI phút ấy; trận đang phát: tỷ số hiện tại
  live_plays(phiên, phút)
  health()                           [{title, ok, value, note}], bảng luật, bảng bước, độ trễ theo thời gian

Quy ước của bản nạp Cassandra mà file này dựa vào (schema.cql; đổi thì sửa ở đây):
  pre_match_answer   BQ1, BQ4: một dòng mỗi ô, part là tên ô như trong results/eda. BQ5: ba dòng part = '<player_id>', label = tên người, share, se, n = số đợt;
                     khu nhận bóng của người ấy: part = '<player_id>:<khu>', is_answer = nên chặn khu ấy
                     label của BQ1, BQ4 nằm ở dòng rank 1: ba mức, hoặc 'Chưa đủ dữ liệu' (z rỗng, dưới 20 quả phạt góc) thì coi như không lệch
  bq_evidence        BQ5: part = '<player_id>:tham gia…' hoặc '<player_id>:nhận bóng: <khu>', chỉ lấy late = true. BQ3: part = 'phút <n>', n từ 1 tới 90
  player_grid_ref    một dòng mỗi (trận, đầu mối): cells là 96 tỉ trọng của người cùng vị trí ở đội khác, ô [gx*8 + gy]
  bq3_minute*.minute phút bắt đầu trong hiệp, 4..44; màn hình hiện minute + 1 (+45 ở hiệp hai)
"""
import datetime as dt
import json
import os
import urllib.request
from functools import cached_property

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
LANES = ["cánh trái", "giữa cánh trái và trung lộ", "trung lộ", "giữa cánh phải và trung lộ", "cánh phải"]
CORNERS = ["ngắn", "cột gần", "trước khung thành", "cột xa", "ngoài vòng cấm"]
PARTS = {"BQ1": LANES, "BQ4": CORNERS}
LEVELS = ["Giữ cân, đừng dồn", "Nghiêng nhẹ", "Dồn người"]
NARROW = {"nách trái": LANES[1], "nách phải": LANES[3]}
BAND = {"x<60": "phần sân nhà", "60-80": "ngay trên vạch giữa sân", "x>=80": "35 m cuối"}
COLS = ["match_id", "date", "opponent", "period", "clock", "player", "event_type", "x", "y", "end_x", "end_y", "result"]
SIGNAL = {"": 0, "vang": 1, "vàng": 1, "do": 2, "đỏ": 2}


def level(z):
    return 2 if z >= 3 else 1 if z >= 2 else 0


def result(note):
    """0 không sút, 1 có sút, 2 thành bàn."""
    return 2 if "thành bàn" in (note or "") else 0 if (note or "không").startswith("không") else 1


def zone_words(zone):
    band, lane = zone.split(", ")
    return f"{NARROW.get(lane, lane)}, {BAND[band]}"


def zone_of(zone, share, base):
    band, lane = zone.split(", ")
    x, i = {"x<60": (0, 60), "60-80": (60, 80), "x>=80": (80, 120)}[band], LANES.index(NARROW.get(lane, lane))
    return {"text": zone_words(zone), "share": share, "base": base, "box": (*x, *[(0, 18), (18, 30), (30, 50), (50, 62), (62, 80)][i])}


def absolute(period, minute):
    return minute + (45 if period == 2 else 0)


class Base:
    @cached_property
    def _fx(self):
        return pd.read_csv(f"{HERE}/fixtures.csv")

    def fixtures(self):
        return self._fx

    def fixture(self, mid):
        r = self._fx[self._fx.match_id == mid]
        return None if r.empty else r.iloc[0]

    @cached_property
    def _goals(self):
        return pd.read_csv(f"{HERE}/goals.csv")

    def goals(self, s):
        return self._goals[self._goals.match_id == s["match_id"]][["minute", "home"]].reset_index(drop=True)

    def score(self, s, minute):
        g = self.goals(s)
        g = g[g.minute <= minute]
        return int(g.home.sum()), int((1 - g.home).sum())


class Csv(Base):
    name = "csv"
    note = "Đang đọc file kết quả đã lưu, không nối cụm"

    def __init__(self, root):
        self.root = root

    def _csv(self, name, **k):
        return pd.read_csv(f"{self.root}/{name}.csv", keep_default_na=False, na_values=[""], **k)

    @cached_property
    def _shares(self):
        return self._csv("eda/viz_shares")

    @cached_property
    def _plays(self):
        d = self._csv("eda/viz_evidence").rename(columns={"match_date": "date"})
        d["result"] = d.note.map(result)
        return d

    @cached_property
    def _hubs(self):
        return self._csv("eda/bq5_city_fixtures")

    @cached_property
    def _short(self):
        return self._csv("eda/viz_names").set_index("player").short.to_dict()

    def _opp(self, mid):
        f = self.fixture(mid)
        return f.away_id if f.home == "Manchester City" else f.home_id

    def openings(self):
        return [(int(m), int(self._opp(m))) for m in self._shares.drop_duplicates("match_id").match_id]

    def prematch(self, mid, opp):
        out = {}
        for bq, parts in PARTS.items():
            d = self._shares[(self._shares.match_id == mid) & (self._shares.bq == bq)].set_index("part").loc[parts].reset_index()
            t = d[d.top_part].iloc[0]
            out[bq] = {"rows": d.rename(columns={"league_share": "league", "in_match": "played"})[["part", "n", "share", "league", "played"]], "top": t.part,
                       "level": LEVELS.index(t.level), "total": int(t.total), "matches": int(t.matches), "played": int(t.total_in_match)}
        z = self._csv("eda/viz_zones")
        hubs = []
        for h in self._hubs[self._hubs.as_of_match == mid].sort_values("share_of_team_attacks", ascending=False).itertuples():
            r = z[(z.as_of_match == mid) & (z.player == h.player)].iloc[0]
            hubs.append({"id": int(h.player_id), "name": self._short[h.player], "share": h.share_of_team_attacks, "ci": h.share_ci, "attacks": int(h.attacks), "matches": int(h.matches),
                         "zone": zone_of(r.zone, r.share, r.position_share) if r.answer else None})
        return {**out, "BQ5": hubs}

    def press(self):
        d = self._csv("eda/bq2_zone")
        d = d[d.data.isin(["big4_2015_16", "other_matches"])].copy()
        d["scope"] = d.data.map({"big4_2015_16": "bon_giai", "other_matches": "giai_khac"})
        return d.rename(columns={"net_lo": "lo", "net_hi": "hi"})[["scope", "zone", "net", "lo", "hi"]]

    def _long(self, pid):
        return self._hubs[self._hubs.player_id == pid].player.iloc[0]

    def plays(self, mid, opp, bq, part):
        d = self._plays[(self._plays.as_of_match == mid) & (self._plays.bq == bq)]
        d = d[(d.player == self._long(part)) & d.part.str.startswith("tham gia")] if bq == "BQ5" else d[d.part == part]
        d = d[COLS].copy()
        d["player"] = d.player.map(self._short).fillna(d.player)
        return d

    def grid(self, mid, opp, pid):
        g = self._csv("eda/viz_grid")
        g = g[(g.as_of_match == mid) & (g.player == self._long(pid))]
        return g[["x0", "y0", "n"]], g.assign(n=g.base_share * g.n.sum())[["x0", "y0", "n"]]

    def live(self):
        return [{"match_id": 3754290, "replay_id": None, "label": "Manchester City gặp Leicester City, 06/02/2016 (đã đá)"}]

    def minutes(self, s):
        d = self._csv("eda/bq3_focus_timeline")
        d = d[d.team == "Manchester City"].rename(columns={"minute_end": "minute", "excess_5min": "r5", "excess_15min": "r15"})
        d["signal"] = d.signal.fillna("").map(SIGNAL)
        return d[["period", "minute", "r5", "r15", "signal"]].reset_index(drop=True)

    def live_plays(self, s, minute):
        d = self._csv("eda/evidence_events")
        d = d[(d.bq == "BQ3") & (d.as_of_match == s["match_id"])]
        if d.empty or minute != 81:
            return None
        d = d.assign(ours=d.team == "Manchester City", player=d.player.map(self._short).fillna(d.player))
        return d[["clock", "player", "ours", "x", "y", "end_x", "end_y"]]

    def health(self):
        rules = self._csv("pipeline/dq_rules")
        rules = rules[rules.run_id == rules.run_id.iloc[-1]]
        steps, comp, check = self._csv("pipeline/steps"), self._csv("pipeline/compare_eda"), self._csv("pipeline/check_batch")
        q = steps[(steps.step == "bronze_three_sixty") & steps.rejected.notna()].iloc[-1]
        rep = check[check.check.str.contains("thiếu bản sao")].iloc[-1]
        tr = steps[steps.step == "silver_tracking"].iloc[-1]
        live = "Chỉ có khi nối cụm đang phát trận"
        miss = check[check.status != "ĐẠT"]
        cards = [quality_card(rules), {"title": "Số khớp bản tính riêng", "ok": bool((comp.diff_bad == 0).all() and (comp.diff_total == 0).all()), "value": f"{int(((comp.diff_bad == 0) & (comp.diff_total == 0)).sum())} trên {len(comp)}",
                 "note": "Mỗi phép kiểm tính hai lần, bằng hai công cụ khác nhau"},
                 {"title": "File hỏng đã cách ly", "ok": True, "value": f"{int(q.rejected)} trên {int(q.files_in)}", "note": "File 360 hỏng ngay từ nguồn; không trộn vào số"},
                 {"title": "Khối dữ liệu thiếu bản sao", "ok": str(rep.observed) == "0", "value": str(rep.observed), "note": "Mỗi khối phải có đủ ba bản ở ba máy"},
                 {"title": "Độ trễ", "ok": None, "value": "–", "note": live}, {"title": "Tin hỏng, tin đến quá trễ", "ok": None, "value": "–", "note": live},
                 {"title": "Tải thử dữ liệu vị trí", "ok": True, "value": f"{int(tr.rows_out) / 1e6:.1f} triệu dòng", "note": f"Xử lý xong trong {tr.seconds:.0f} giây"}]
        if len(miss):
            cards.insert(1, {"title": "Kiểm tra cụm", "ok": False, "value": f"{len(miss)} mục chưa đạt", "note": "; ".join(miss.check)})
        steps = steps[(steps.label == "full") & steps.seconds.notna() & steps.step.str.match("bronze|silver")]
        return {"cards": cards, "rules": rules, "steps": steps[["step", "seconds", "rows_out"]], "lag": None}


def quality_card(rules):
    bad = rules[rules.status != "ĐẠT"]
    stop = bad[bad.severity == "chặn"]
    return {"title": "Luật chất lượng", "ok": bool(stop.empty), "value": f"{len(rules) - len(bad)} trên {len(rules)} đạt",
            "note": "Không luật nào chặn việc công bố" if stop.empty else "Đang chặn công bố: " + "; ".join(stop.rule)}


class Cluster(Base):
    name = "cluster"
    note = "Đang đọc cụm Cassandra"

    def __init__(self):
        from cassandra import ConsistencyLevel
        from cassandra.cluster import EXEC_PROFILE_DEFAULT, Cluster as C, ExecutionProfile
        from cassandra.policies import DCAwareRoundRobinPolicy, TokenAwarePolicy
        from cassandra.query import dict_factory
        p = ExecutionProfile(TokenAwarePolicy(DCAwareRoundRobinPolicy("dc1")), consistency_level=ConsistencyLevel.LOCAL_QUORUM, request_timeout=20, row_factory=dict_factory)
        hosts = os.environ.get("CASSANDRA_HOSTS", "cassandra1,cassandra2,cassandra3").split(",")
        self.k = C(hosts, execution_profiles={EXEC_PROFILE_DEFAULT: p}).connect("football")
        self._st = {}

    def q(self, cql, *a):
        if cql not in self._st:
            self._st[cql] = self.k.prepare(cql)
        return pd.DataFrame(list(self.k.execute(self._st[cql], a)))

    @property
    def rid(self):
        """Đọc một lần mỗi lần mở màn hình (app.py gọi new_page), để mọi số trên màn hình cùng một bản."""
        if not getattr(self, "_rid", None):
            d = self.q("SELECT run_id FROM current_run WHERE kind='gold'")
            if d.empty:
                raise LookupError("Chưa công bố bản Gold nào: bảng current_run trống.")
            self._rid = d.run_id.iloc[0]
        return self._rid

    def new_page(self):
        self._rid = None

    def openings(self):
        d = self.q("SELECT DISTINCT run_id, match_id, opponent_id FROM pre_match_answer")
        return [] if d.empty else [(int(r.match_id), int(r.opponent_id)) for r in d[d.run_id == self.rid].itertuples()]

    def prematch(self, mid, opp):
        d = self.q("SELECT bq, rank, part, player_id, label, share, league_share, excess, se, z, n, is_answer FROM pre_match_answer WHERE run_id=? AND match_id=? AND opponent_id=?", self.rid, mid, opp)
        out = {}
        day = self.fixture(mid).date
        for bq, parts in PARTS.items():
            r = d[d.bq == bq].assign(part=lambda x: x.part.replace(NARROW)).set_index("part").reindex(parts).reset_index()
            r[["n", "share", "league_share"]] = r[["n", "share", "league_share"]].fillna(0)
            t = r.loc[r.excess.astype(float).idxmax()]
            total = int(r.n.sum())
            fx = self._fx
            out[bq] = {"rows": r.rename(columns={"league_share": "league"})[["part", "n", "share", "league"]].assign(played=None), "top": t.part, "level": level(t.z), "total": total,
                       "matches": int(((fx.date < day) & ((fx.home_id == opp) | (fx.away_id == opp))).sum()), "played": None}
        five = d[d.bq == "BQ5"]
        hubs = []
        for h in five[~five.part.str.contains(":")].sort_values("share", ascending=False).itertuples():  # chọn ba người theo số đợt mỗi 90 phút; vẽ theo thanh dài
            z = five[five.part.str.startswith(f"{h.part}:") & five.is_answer]
            hubs.append({"id": int(h.player_id), "name": h.label, "share": h.share, "ci": 1.96 * (h.se or 0), "attacks": int(h.n), "matches": None,
                         "zone": zone_of(z.part.iloc[0].split(":", 1)[1].strip(), z.share.iloc[0], z.league_share.iloc[0]) if len(z) else None})
        return {**out, "BQ5": hubs}

    def press(self):
        d = self.q("SELECT scope, zone, net, ci_lo, ci_hi FROM bq2_zone WHERE run_id=?", self.rid)
        return d[d.zone < 10].rename(columns={"ci_lo": "lo", "ci_hi": "hi"})

    def plays(self, mid, opp, bq, part):
        day = dt.date.fromisoformat(self.fixture(mid).date)
        cols = "match_id, match_date, opponent, period, clock, player, event_type, x, y, end_x, end_y, note, late"
        if bq == "BQ5":
            d = self.q(f"SELECT {cols} FROM bq_evidence WHERE run_id=? AND bq=? AND team_id=? AND part>=? AND part<?", self.rid, bq, opp, f"{part}:tham gia", f"{part}:tham gib")
            d = d if d.empty else d[d.late.fillna(False).astype(bool)]
        else:
            back = {v: k for k, v in NARROW.items()}
            d = self.q(f"SELECT {cols} FROM bq_evidence WHERE run_id=? AND bq=? AND team_id=? AND part=? AND match_date<?", self.rid, bq, opp, back.get(part, part), day)
        if d.empty:
            return pd.DataFrame(columns=COLS)
        d["date"] = d.match_date.astype(str)
        d["result"] = d.note.map(result)
        return d[d.date < day.isoformat()][COLS]

    def grid(self, mid, opp, pid):
        d = self.q("SELECT gx, gy, n FROM player_grid WHERE run_id=? AND team_id=? AND player_id=? AND match_date<?", self.rid, opp, pid, dt.date.fromisoformat(self.fixture(mid).date))
        if d.empty:
            return pd.DataFrame(columns=["x0", "y0", "n"]), None
        d = d.groupby(["gx", "gy"], as_index=False).n.sum()
        r = self.q("SELECT cells FROM player_grid_ref WHERE run_id=? AND match_id=? AND opponent_id=? AND player_id=?", self.rid, mid, opp, pid)
        # tỉ trọng của người cùng vị trí, quy về cùng số lần nhận để hai bản đồ chung thang màu
        ref = None if r.empty else pd.DataFrame([(i // 8 * 10, i % 8 * 10, v * int(d.n.sum())) for i, v in enumerate(r.cells.iloc[0])], columns=["x0", "y0", "n"])
        return pd.DataFrame({"x0": d.gx * 10, "y0": d.gy * 10, "n": d.n}), ref

    def live(self):
        """Mỗi trận chỉ lấy từ một view: có ở bảng lô thì bỏ bảng luồng (docs/architecture.md mục 2.1)."""
        out = []
        try:
            for r in self.q("SELECT DISTINCT run_id, match_id FROM bq3_minute_batch").itertuples():
                if r.run_id == self.rid:
                    out.append({"match_id": int(r.match_id), "replay_id": None, "label": self._title(r.match_id) + " (đã đá)"})
        except LookupError:  # luồng chạy được trước khi có Gold
            pass
        now = [{"match_id": int(r.match_id), "replay_id": r.replay_id, "label": self._title(r.match_id) + f" (đang phát, {r.replay_id})"}
               for r in self.q("SELECT DISTINCT replay_id, match_id FROM bq3_minute").itertuples() if r.match_id not in {x["match_id"] for x in out}]
        return sorted(now, key=lambda x: x["replay_id"], reverse=True) + sorted(out, key=lambda x: (x["match_id"] != 3754290, x["label"]))  # trận tâm điểm lên đầu

    def _title(self, mid):
        f = self.fixture(mid)
        return f"Trận {mid}" if f is None else f"{f.home} gặp {f.away}, {f.date[8:]}/{f.date[5:7]}/{f.date[:4]}"

    def minutes(self, s):
        if s["replay_id"]:
            d = self.q("SELECT period, minute, r5, r15, signal, signal_side, window_end FROM bq3_minute WHERE replay_id=? AND match_id=?", s["replay_id"], s["match_id"])
            t = self._totals(s)
            if len(t):  # phút đang đá dở chưa tính
                d = d[d.window_end <= t.last_event_time.max()]
        else:
            d = self.q("SELECT period, minute, r5, r15, signal, signal_side FROM bq3_minute_batch WHERE run_id=? AND match_id=?", self.rid, s["match_id"])
        d["signal"] = d.signal.fillna("").map(SIGNAL)
        d["minute"] = [absolute(p, m + 1) for p, m in zip(d.period, d.minute)]
        return d[["period", "minute", "r5", "r15", "signal"]].sort_values("minute").reset_index(drop=True)

    def _totals(self, s):
        return self.q("SELECT team_id, goals, goal_minutes, shots, xg, last_event_time FROM match_totals WHERE replay_id=? AND match_id=?", s["replay_id"], s["match_id"])

    def goals(self, s):
        if not s["replay_id"]:
            return super().goals(s)
        home = self.fixture(s["match_id"]).home_id
        g = [(m, int(r.team_id == home)) for r in self._totals(s).itertuples() for m in r.goal_minutes or ()]
        return pd.DataFrame(sorted(g), columns=["minute", "home"])

    def score(self, s, minute):
        if not s["replay_id"]:
            return super().score(s, minute)
        f, g = self.fixture(s["match_id"]), self._totals(s)
        g = {} if g.empty else g.set_index("team_id").goals.to_dict()
        return int(g.get(f.home_id, 0)), int(g.get(f.away_id, 0))

    def live_plays(self, s, minute):
        per, end = (2, minute - 45) if minute > 45 else (1, minute)
        f = self.fixture(s["match_id"])
        if s["replay_id"]:
            d = self.q("SELECT minute, event_index, team_id, player, x, y, end_x, end_y FROM live_evidence WHERE replay_id=? AND match_id=? AND period=? AND minute>=? AND minute<?",
                       s["replay_id"], s["match_id"], per, max(0, end - 15), end)
            if len(d):
                d["clock"] = [f"{absolute(per, m)}:00" for m in d.minute]
        else:  # trận đã đá: bằng chứng BQ3 của lô, đọc đúng 15 phút × 2 đội
            day = dt.date.fromisoformat(f.date)
            parts = [f"phút {m}" for m in range(minute - min(end, 15) + 1, minute + 1)]
            d = pd.concat([self.q("SELECT team_id, period, event_index, clock, player, x, y, end_x, end_y FROM bq_evidence WHERE run_id=? AND bq='BQ3' AND team_id=? AND part=? AND match_date=? AND match_id=?",
                                  self.rid, int(o), p, day, s["match_id"]) for o in (f.home_id, f.away_id) for p in parts])
            d = d.sort_values(["period", "event_index"]) if len(d) else d
        if d.empty:
            return None
        d["ours"] = d.team_id == f.home_id
        return d[["clock", "player", "ours", "x", "y", "end_x", "end_y"]]

    def health(self):
        cards, lag = [], None

        def card(title, f):
            try:
                cards.append({"title": title, **f()})
            except Exception as e:  # một dịch vụ tắt không được làm hỏng cả màn hình
                cards.append({"title": title, "ok": None, "value": "không đọc được", "note": type(e).__name__})

        def batches(query):
            today = dt.datetime.now(dt.timezone.utc).date()
            return pd.concat([self.q("SELECT ts, trigger_ms, late_dropped, dup_dropped, output_rows FROM stream_progress WHERE query=? AND day=? LIMIT 300", query, today - dt.timedelta(days=i)) for i in (0, 1)])

        def speed():
            nonlocal lag
            d = batches("bq3_minute")
            if d.empty:
                return {"ok": None, "value": "–", "note": "Hai ngày nay chưa phát trận nào"}
            lag = d.sort_values("ts").assign(seconds=lambda x: x.trigger_ms / 1000)
            t = lag.iloc[-1]
            return {"ok": bool(t.seconds <= 60), "value": f"{t.seconds:.0f} giây", "note": "Từ lúc nhận tin tới lúc ghi xong, ở lượt gần nhất. Trên một phút là chậm"}

        def late():
            n = int(lag.late_dropped.sum())
            return {"ok": n == 0, "value": f"{n:,}", "note": f"Tin trùng đã bỏ: {int(lag.dup_dropped.sum()):,}"}

        def bad():
            d = batches("dlq")
            if d.empty or d.output_rows.isna().all():
                return {"ok": None, "value": "–", "note": "Hai ngày nay chưa phát trận nào"}
            return {"ok": True, "value": f"{int(d.output_rows.sum()):,}", "note": "Đã để riêng ở Kafka, không vào số nào"}

        def copies():
            u = os.environ.get("NAMENODE_HTTP", "http://namenode:9870") + "/jmx?qry=Hadoop:service=NameNode,name=FSNamesystem"
            b = json.load(urllib.request.urlopen(u, timeout=4))["beans"][0]
            n = b["UnderReplicatedBlocks"] + b["MissingBlocks"]
            return {"ok": n == 0, "value": f"{n:,}", "note": "Mỗi khối phải có đủ ba bản ở ba máy"}

        def tracking():
            r = self.q("SELECT DISTINCT replay_id, match_id FROM player_load")
            return {"ok": None if r.empty else True, "value": "chưa chạy" if r.empty else f"{len(r)} trận", "note": "Vị trí 22 cầu thủ, 10 lần mỗi giây"}

        rules = pd.DataFrame()

        def quality():
            nonlocal rules
            from trino.dbapi import connect
            c = connect(host=os.environ.get("TRINO_HOST", "trino"), port=8080, user="dashboard", request_timeout=10, max_attempts=1).cursor()
            c.execute("SELECT * FROM lake.gold.dq_result")
            rows = c.fetchall()
            rules = pd.DataFrame(rows, columns=[x[0] for x in c.description]).rename(columns={"description": "check"})
            return quality_card(rules)

        for t, f in (("Độ trễ", speed), ("Tin đến quá trễ, phải bỏ", late), ("Tin hỏng", bad), ("Khối dữ liệu thiếu bản sao", copies), ("Luật chất lượng", quality), ("Tải thử dữ liệu vị trí", tracking)):
            card(t, f)
        return {"cards": cards, "rules": rules, "steps": None, "lag": lag}


def source():
    if os.environ.get("DATA_SOURCE", "cluster") == "csv":
        return Csv(os.environ.get("RESULTS_DIR", os.path.join(HERE, "..", "results")))
    return Cluster()
