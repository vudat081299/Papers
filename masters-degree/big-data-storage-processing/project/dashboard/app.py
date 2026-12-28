"""Match Lab: dashboard cho ban huấn luyện, ba màn hình. Trước trận (BQ1, 2, 4, 5), trong trận (BQ3), sức khoẻ hệ thống.

  streamlit run app.py                       đọc cụm (Cassandra, Trino); đây là cách container chạy
  DATA_SOURCE=csv streamlit run app.py       đọc ../results, không cần cụm

data.py lấy số, charts.py vẽ, file này xếp chỗ và viết lời. Bấm một cột, một tên hoặc nút "Xem … pha" để ra trận và từng pha.
"""
import pandas as pd
import streamlit as st

import charts as ch
import data as dt

st.set_page_config(page_title="Match Lab", page_icon="⚽", layout="wide")
C = ch.DARK if st.context.theme.type == "dark" else ch.LIGHT
PLOT = {"displayModeBar": False, "scrollZoom": False}
CREDIT = "Dữ liệu: StatsBomb Open Data. Mọi số trước trận chỉ dùng các trận đã đá trước ngày đấu."
# số lần đúng trên 10 lần báo, theo mức: results/eda/bq_levels.csv, cột hit và hit_control, cả mùa
TRUST = {"BQ1": ["", "Báo mức này thì gần 6 trên 10 lần đúng, nên chỉ nghiêng.", "Báo mức này thì khoảng 6 trên 10 lần đúng; đem cùng lời khuyên cho đội khác thì 5."],
         "BQ4": ["", "Báo mức này thì hơn 5 trên 10 lần đúng; đem cùng lời khuyên cho đội khác thì 4.", "Báo mức này thì gần 6 trên 10 lần đúng; đem cùng lời khuyên cho đội khác thì 4."]}


@st.cache_resource
def source():
    return dt.source()


def day(s):
    return f"{s[8:10]}/{s[5:7]}/{s[:4]}"


def part_name(bq, part):
    return "phạt góc ngắn" if part == "ngắn" else part


def plot(fig, key, on_pick=None):
    """Vẽ hình. on_pick(customdata): gọi một lần khi người xem bấm vào hình; đổi khoá để lần bấm sau vẫn nhận."""
    n = st.session_state.setdefault("nonce", {}).get(key, 0)
    full = f"{key}-{n}"

    def picked():
        p = st.session_state[full].selection.points
        if p and p[0].get("customdata") is not None:
            st.session_state.nonce[key] = n + 1
            v = p[0]["customdata"]
            on_pick(v[0] if isinstance(v, (list, tuple)) else v)

    st.plotly_chart(fig, width="stretch", key=full, config=PLOT, theme=None, **({"on_select": picked, "selection_mode": "points"} if on_pick else {}))


def ask(**k):
    st.session_state.drill = k


@st.dialog("Từng pha", width="large")
def drill(mid, opp, bq, part, title):
    """Trận → từng pha → chỗ trên sân."""
    d = S.plays(mid, opp, bq, part)
    if d.empty:
        st.write("Không có pha nào trước ngày này.")
        return
    d = d.sort_values(["date", "period", "clock"], key=lambda s: s.str.zfill(6) if s.name == "clock" else s).reset_index(drop=True)
    st.subheader(title, anchor=False)
    st.write(f"{len(d)} pha trong {d.match_id.nunique()} trận, đều trước ngày {day(S.fixture(mid).date)}. " + ("Màu cam: đợt thành bàn." if bq == "BQ5" else "Màu cam: có cú sút trong 15 giây sau đó."))
    m = d.groupby(["match_id", "date", "opponent"], as_index=False).size().sort_values(["size", "date"], ascending=False).reset_index(drop=True)
    i = st.selectbox("Trận, nhiều pha nhất ở trên", range(len(m)), format_func=lambda i: f"{m.opponent[i]}, {day(m.date[i])}: {m['size'][i]} pha")
    g = d[d.match_id == m.match_id[i]].reset_index(drop=True)
    if bq == "BQ4":  # mọi quả lật về cờ góc trái
        side = g.y > 40
        g.loc[side, "y"], g.loc[side, "end_y"] = 80 - g.y[side], 80 - g.end_y[side]
    g["hot"] = g.result >= (2 if bq == "BQ5" else 1)
    left, right = st.columns([5, 6])
    with left:
        kind = {"Pass": "chuyền", "Carry": "dẫn bóng", "Dribble": "rê qua người", "Shot": "sút", "Ball Receipt*": "nhận bóng"}
        t = pd.DataFrame({"Phút": g.clock, "Cầu thủ": g.player, "Pha": g.event_type.map(kind).fillna(g.event_type), "Sau đó": g.result.map(["không sút", "có sút", "thành bàn"].__getitem__)})
        st.caption("Bấm một dòng để tìm pha ấy trên sân")
        pick = st.dataframe(t, hide_index=True, width="stretch", height=430, on_select="rerun", selection_mode="single-row", key=f"rows-{bq}-{part}-{i}").selection.rows
    with right:
        st.plotly_chart(ch.plays(C, g, pick[0] if pick else None), width="stretch", config=PLOT, theme=None, key="plays")


def card(where, question, answer, note, hot):
    with where.container(border=True, height="stretch"):
        st.caption(question)
        st.markdown(f"#### " + (f":orange[:material/priority_high: {answer}]" if hot else f":green[:material/check_circle: {answer}]"))
        st.write(note)


def before():
    open_ = S.openings()
    if not open_:
        st.info("Chưa có đáp án trước trận nào trong kho. Chạy bước tính và công bố ở phần lô trước.")
        return
    fx = {m: S.fixture(m) for m, _ in open_}
    team = lambda o: next(f.home if f.home_id == o else f.away for f in fx.values() if o in (f.home_id, f.away_id))
    other = lambda m, o: fx[m].away if fx[m].home_id == o else fx[m].home
    open_ = sorted(open_, key=lambda x: (fx[x[0]].date, x[0]))
    if len({other(m, o) for m, o in open_}) > 1:  # cụm có mọi đội: chọn đội của ta trước
        ours = sorted({other(m, o) for m, o in open_})
        us = st.selectbox("Đội của ta", ours, index=ours.index("Manchester City") if "Manchester City" in ours else 0)
        open_ = [x for x in open_ if other(*x) == us]
    us = other(*open_[0])
    a, b = st.columns([3, 2], vertical_alignment="bottom")
    i = b.selectbox("Đối thủ", range(len(open_)), format_func=lambda i: f"{team(open_[i][1])}, {day(fx[open_[i][0]].date)}", key="opp")
    mid, opp = open_[i]
    name = team(opp)
    a.title(f"{us} gặp {name}", anchor=False)
    d = S.prematch(mid, opp)
    L, K, H = d["BQ1"], d["BQ4"], d["BQ5"]
    row = lambda x: x["rows"][x["rows"].part == x["top"]].iloc[0]

    def decision(x, bq, unit, calm):
        r = row(x)
        n = f"{ch.pct(r.share)} số {unit}, mức chung của giải {ch.pct(r.league)}."
        return (f"{'Dồn người' if x['level'] == 2 else 'Nghiêng nhẹ'}: {part_name(bq, x['top'])}", n, True) if x["level"] else ("Giữ cân, đừng dồn", calm, False)

    cols = st.columns(4)
    card(cols[0], "Dồn người bít làn nào?", *decision(L, "BQ1", "lượt", f"Đã xem {L['total']} lượt vào vòng cấm: không làn nào lệch đủ để đổi đội hình."))
    card(cols[1], "Ép từ đâu?", "18 m gần khung thành họ", "Luật chung cho mọi đối thủ, không riêng đội này.", False)
    card(cols[2], "Đặt thêm người ở đâu khi chống phạt góc?", *decision(K, "BQ4", "quả", f"Đã xem {K['total']} quả: không vùng nào lệch đủ để đổi cách kèm."))
    zone = [h for h in H if h["zone"]]
    card(cols[3], "Để mắt tới ai?", ", ".join(h["name"] for h in H) or "Chưa đủ dữ liệu", "Có khu nên chặn: " + ", ".join(h["name"] for h in zone) + "." if zone else "Không ai có khu riêng để chặn: kèm người, đừng canh khu." if H else "Chưa ai đủ 5 trận và 450 phút.", bool(zone))

    st.divider()
    left, right = st.columns(2, gap="large")
    for box, bq, x, unit, q in ((left, "BQ1", L, "lượt", "Họ vào vòng cấm qua làn nào?"), (right, "BQ4", K, "quả", "Họ đưa phạt góc vào đâu?")):
        with box:
            r = row(x)
            st.subheader(q, anchor=False)
            go = lambda part, bq=bq: ask(mid=mid, opp=opp, bq=bq, part=part, title=f"{name}: {part_name(bq, part)}")
            plot(ch.lanes(C, bq, x), f"{bq}-{mid}-{opp}", go)
            say = TRUST[bq][x["level"]] or f"Lệch nhiều nhất là {part_name(bq, x['top'])}, nhưng chưa hơn hẳn mức chung."
            if bq == "BQ4":
                say += " Phạt góc ngắn ít nguy hiểm nhất: chỉ cử một người ra." if x["level"] and x["top"] == "ngắn" else ""
            st.write(say)
            st.button(f"Xem {int(r.n)} {unit}: {part_name(bq, x['top'])}", key=f"b-{bq}", on_click=go, args=(x["top"],))
            if x["played"]:
                with st.expander("Trận ấy diễn ra thế nào?"):
                    st.write(f"{int(r.played)} trên {x['played']} {unit} đi qua {part_name(bq, x['top'])}.")
    st.caption("Đối thủ tấn công từ dưới lên. Mũi tên: phần của ô ấy. Vạch đứt: mức chung của giải. Chấm xanh: gợi ý xếp người của ta. Bấm một mũi tên để xem từng pha.")

    if H:  # đầu mùa có đội chưa ai đủ 5 trận và 450 phút
        st.divider()
        left, right = st.columns(2, gap="large")
        with left:
            st.subheader("Ai có mặt trong các đợt tấn công của họ?", anchor=False)
            ids = [h["id"] for h in H]
            if st.session_state.get("who") not in ids:
                st.session_state.who = ids[0]
            who = st.segmented_control("Xem bản đồ của", ids, format_func=lambda i: next(h["name"] for h in H if h["id"] == i), key="who") or ids[0]
            h = next(x for x in H if x["id"] == who)
            st.plotly_chart(ch.hubs(C, H, who), width="stretch", config=PLOT, theme=None, key="hubs")
            st.write(f"**Chặn {h['zone']['text']}:** {h['name']} nhận {ch.pct(h['zone']['share'])} số bóng ở đó, người cùng vị trí {ch.pct(h['zone']['base'])}." if h["zone"]
                     else f"**Không có khu nào để chặn riêng:** {h['name']} nhận bóng ở nơi người cùng vị trí hay nhận.")
            st.button(f"Xem {h['attacks']} đợt có {h['name']}", key="b-BQ5", on_click=lambda: ask(mid=mid, opp=opp, bq="BQ5", part=who, title=f"{name}: {h['name']}"))
            st.caption("Thanh đầy là mọi đợt có cú sút của họ. Vạch mảnh là khoảng mà con số thật có thể nằm trong đó." + (" Khung cam: khu nên chặn." if h["zone"] else ""))
        with right:
            g, ref = S.grid(mid, opp, who)
            top = max([g.n[g.x0 >= 40].max() if len(g) else 1] + ([ref.n.max()] if ref is not None else []))
            maps = st.columns(2 if ref is not None else 1)
            with maps[0]:
                st.markdown(f"**{h['name']}** nhận bóng ở đâu")
                st.plotly_chart(ch.heat(C, g, top, h["zone"] and h["zone"]["box"]), width="stretch", config=PLOT, theme=None, key="heat")
            if ref is not None:
                with maps[1]:
                    st.markdown("Người cùng vị trí ở đội khác")
                    st.plotly_chart(ch.heat(C, ref, top), width="stretch", config=PLOT, theme=None, key="heat2")

    st.divider()
    left, right = st.columns([3, 2], gap="large")
    p = S.press()
    with left:
        st.subheader("Càng gần khung thành họ, ép càng lợi", anchor=False)
        st.caption("Số cú sút được thêm trên 100 lần ép. 0: ép cũng như không ép")
        plot(ch.press(C, p[p.scope == "bon_giai"].sort_values("zone")), "press")
    with right:
        st.write("Đẩy đội hình lên ép khi bóng còn trong 18 m trước khung thành họ. Ra xa hơn 26 m thì chưa kết luận được: hai tập trận cho kết quả trái nhau.")
        st.write("Đây là luật chung rút từ 1,517 trận. Không đủ số để nói riêng cho một đối thủ, và chưa tính cái giá về thể lực.")
    st.caption(CREDIT)


def during():
    live = S.live()
    if not live:
        st.info("Chưa có trận nào theo phút. Phát một trận qua Kafka, hoặc chạy phần lô BQ3.")
        return
    s = live[0] if len(live) == 1 else st.selectbox("Trận", live, format_func=lambda x: x["label"])
    f = S.fixture(s["match_id"])

    @st.fragment(run_every=10 if s["replay_id"] else None)
    def watch():
        d = S.minutes(s)
        if d.empty:
            st.info("Trận mới bắt đầu: cần đủ 5 phút mới có dòng đầu tiên.")
            return
        last = int(d.minute.max())
        top = st.container()
        now = last if s["replay_id"] else st.slider("Xem tới phút", 5, last, 81 if last >= 81 else last)
        r = d[d.minute <= now].iloc[-1]
        n, g = S.score(s, now), S.goals(s)
        with top:
            st.title(f"{f.home} {n[0]}–{n[1]} {f.away}", anchor=False)
            them, sig = (f.away, int(r.signal)) if (r.r5 or 0) > 0 else (f.home, int(r.signal))
            if sig == 2:
                st.error(f"**Phút {now}, đỏ: {them} đã lấn sân thành thế trận.** Cả 5 phút lẫn 15 phút qua đều lệch hẳn. Cứ 10 phút đỏ thì 7 tới 8 lần, mười phút sau vẫn còn lệch: nên can thiệp.", icon=":material/warning:")
            elif sig == 1:
                st.warning(f"**Phút {now}, vàng: {them} đang lấn sân.** Mới lệch trong 5 phút qua, 15 phút qua thì chưa. Theo dõi, chưa đổi gì.", icon=":material/visibility:")
            elif pd.isna(r.r15):
                st.info(f"**Phút {now}: chưa đủ 15 phút để kết luận.** Đầu mỗi hiệp công cụ chưa nói được gì, kể cả khi có bàn thua.", icon=":material/hourglass_empty:")
            else:
                st.success(f"**Phút {now}: giữ nguyên.** Không bên nào lấn sân hơn hẳn mức thường của hai đội này.", icon=":material/check_circle:")
            st.plotly_chart(ch.tilt(C, d, now, f.home, f.away, g), width="stretch", config=PLOT, theme=None, key="tilt")
            st.caption("Cột: 5 phút qua. Đường liền: 15 phút qua. Cao hay thấp là số đường chuyền ở 35 m cuối sân, so với mức thường của chính hai đội này."
                       + (" Vạch chấm: bàn thắng, tỷ số nhà–khách; đậm là bàn của " + f.away + "." if len(g) else ""))
        e = S.live_plays(s, now)
        if e is None:
            st.caption("Bản lưu chỉ giữ từng đường chuyền của lúc báo đỏ: kéo tới phút 81." if S.name == "csv" else "Trận đã đá không giữ từng đường chuyền theo phút.")
        else:
            with st.expander(f"Xem {len(e)} đường chuyền ở 35 m cuối sân, 15 phút tới phút {now}"):
                e = e.reset_index(drop=True).assign(hot=lambda x: ~x.ours)
                x, y = st.columns([5, 6])
                with x:
                    pick = st.dataframe(pd.DataFrame({"Phút": e.clock, "Cầu thủ": e.player, "Đội": e.ours.map({True: f.home, False: f.away})}), hide_index=True, width="stretch", height=480, on_select="rerun", selection_mode="single-row", key=f"live-{now}").selection.rows
                with y:
                    st.plotly_chart(ch.plays(C, e, pick[0] if pick else None, live=True), width="stretch", config=PLOT, theme=None, key="live-plays")
                st.caption(f"Cam: {f.away}, tấn công lên trên. Xám: {f.home}, tấn công xuống dưới.")

    watch()
    st.write("Công cụ báo thế trận, không báo bàn thua: cứ 10 phút đỏ thì 8 lần không có bàn thua trong mười phút sau. Nó không thấy đá phạt, phạt góc và phản công.")
    st.caption(CREDIT)


STEP = {"bronze_events": "Gộp sự kiện", "bronze_three_sixty": "Gộp dữ liệu 360", "bronze_tracking": "Gộp dữ liệu vị trí", "bronze_tracking_meta": "Gộp tên cầu thủ của dữ liệu vị trí", "bronze_matches": "Gộp danh sách trận",
        "bronze_lineups": "Gộp đội hình", "silver_events": "Làm sạch sự kiện", "silver_freeze_frame": "Làm sạch dữ liệu 360", "silver_tracking": "Làm sạch dữ liệu vị trí", "silver_matches": "Làm sạch danh sách trận",
        "silver_players": "Làm sạch đội hình", "silver_starters": "Tách đội hình chính"}


def health():
    h = S.health()
    bad = [c for c in h["cards"] if c["ok"] is False]
    unknown = [c for c in h["cards"] if c["ok"] is None]
    st.title(("Mọi thứ đo được đều ổn" if unknown else "Hệ thống ổn, số dùng được") if not bad else f"Có {len(bad)} chỗ cần xem", anchor=False)
    if unknown:
        st.write(f"Chưa có số cho {len(unknown)} mục: " + ", ".join(c["title"].lower() for c in unknown) + ".")
    for k in range(0, len(h["cards"]), 4):
        for box, c in zip(st.columns(4), h["cards"][k:k + 4]):
            with box.container(border=True, height="stretch"):
                st.caption(c["title"])
                st.markdown("#### " + (":gray[:material/remove:] " if c["ok"] is None else ":green[:material/check_circle:] " if c["ok"] else ":orange[:material/priority_high:] ") + c["value"])
                st.write(c["note"])
    if h["lag"] is not None:
        st.subheader("Độ trễ của phần luồng", anchor=False)
        st.plotly_chart(ch.lag(C, h["lag"]), width="stretch", config=PLOT, theme=None)
    if h["steps"] is not None and len(h["steps"]):
        st.subheader("Mỗi bước của phần lô mất bao lâu", anchor=False)
        st.plotly_chart(ch.steps(C, h["steps"], STEP), width="stretch", config=PLOT, theme=None)
    if len(h["rules"]):
        st.subheader("Từng luật chất lượng", anchor=False)
        r = h["rules"]
        st.dataframe(pd.DataFrame({"": r.status.map({"ĐẠT": "✓", "TRƯỢT": "✗"}).fillna("–"), "Luật": r.rule, "Kiểm gì": r.check, "Thấy": r.observed.astype(str), "Trượt thì": r.severity.map({"chặn": "không công bố", "báo": "ghi nhận"})}), hide_index=True, width="stretch", height="content", column_config={"": st.column_config.Column(width=40), "Luật": st.column_config.Column(width=60)})
    st.caption(CREDIT)


try:
    S = source()
    if hasattr(S, "new_page"):
        S.new_page()
    page = st.navigation([st.Page(before, title="Trước trận", icon=":material/strategy:", url_path="truoc-tran", default=True), st.Page(during, title="Trong trận", icon=":material/sports_soccer:", url_path="trong-tran"),
                          st.Page(health, title="Sức khoẻ hệ thống", icon=":material/monitor_heart:", url_path="suc-khoe")], position="top")
    page.run()
    if S.name == "csv":
        st.caption(S.note + ".")
    if q := st.session_state.pop("drill", None):
        drill(**q)
except Exception as e:
    if type(e).__module__.startswith("streamlit"):  # lệnh dừng, chạy lại của Streamlit
        raise
    st.error(f"Không đọc được dữ liệu ({type(e).__name__}). Kiểm Cassandra và bản Gold đã công bố chưa, rồi tải lại trang.")
    st.exception(e)
