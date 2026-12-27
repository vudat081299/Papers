"""Hình của dashboard, cùng ngôn ngữ với masters-degree/big-data-storage-processing/football-data-platform.html: sân dọc, đối thủ tấn công lên trên, cánh trái ở bên trái;
xanh ngọc là dữ liệu, cam chỉ cho thứ cần hành động, vạch đứt là mức chung. Hàm nào cũng nhận bảng của data.py và trả về một figure."""
import plotly.graph_objects as go

M = 0.875  # một đơn vị dọc sân của StatsBomb, tính bằng mét
EDGE = {"BQ1": [0, 18, 30, 50, 62, 80], "BQ4": [0, 18, 36, 44, 80]}  # BQ4: mọi quả lật về cờ góc trái; ô thứ năm "ngoài vòng cấm" không vẽ
MID = {"BQ1": [9, 24, 40, 56, 71], "BQ4": [9, 27, 40, 55]}
LIGHT = dict(ink="#0b0f0c", ink3="#5a655f", data="#a4dfc2", strong="#10936a", hot="#f08066", hotline="#dd5535", soft="#fdece6", maybe="#f9cdbf", mute="#c3cec8", axis="#a3b0a9", grid="#e7eeea", card="#ffffff", yellow="#edbd5c",
             scale=["#ffffff", "#e0f4e9", "#a4dfc2", "#4dbd8c", "#10936a", "#0a5a44"])
DARK = dict(ink="#eef2ed", ink3="#8d9891", data="#22614a", strong="#50d9a8", hot="#ff9576", hotline="#f58464", soft="#3b241d", maybe="#7d4a3b", mute="#45534c", axis="#55655d", grid="#202a25", card="#1b2420", yellow="#edbd5c",
            scale=["#1b2420", "#153025", "#22614a", "#30a078", "#50d9a8", "#bcf7de"])


def pct(v):
    return f"{v * 100:.0f}%"


def base(c, h, x, y, **k):
    f = go.Figure()
    f.update_layout(height=h, margin=dict(l=4, r=4, t=30, b=4), paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)", showlegend=False, dragmode=False, hoverlabel=dict(font_size=14),
                    font=dict(color=c["ink"], size=14, family="Source Sans, Source Sans Pro, sans-serif"),
                    xaxis=dict(range=x, visible=False, fixedrange=True, automargin=True), yaxis=dict(range=y, visible=False, fixedrange=True, automargin=True), **k)
    return f


def pitch(f, c, lo=0):
    line = dict(color=c["axis"], width=1.25)
    f.add_shape(type="rect", x0=0, x1=80, y0=lo, y1=120, line=line, fillcolor=c["card"], layer="below")
    for x0, y0, x1, y1 in ((18, 102, 62, 120), (30, 114, 50, 120)):
        f.add_shape(type="rect", x0=x0, x1=x1, y0=y0, y1=y1, line=line)
    f.add_shape(type="rect", x0=36, x1=44, y0=120, y1=122, line=dict(color=c["ink3"], width=2.5))
    if lo < 60:
        f.add_shape(type="line", x0=0, x1=80, y0=60, y1=60, line=line)
        f.add_shape(type="circle", x0=30, x1=50, y0=50, y1=70, line=line)


def lanes(c, bq, d):
    """BQ1 và BQ4: các cột mũi tên trên nửa sân. Bấm một cột thì customdata là tên ô."""
    e, mid, on = EDGE[bq], MID[bq], d["level"] > 0
    r = d["rows"].head(len(mid))
    f = base(c, 400, [-1, 81], [50, 124.5], bargap=0)
    pitch(f, c, 60)
    top = min(list(d["rows"].part).index(d["top"]), len(mid) - 1)
    if on:
        f.add_shape(type="rect", x0=e[top], x1=e[top + 1], y0=60, y1=120, fillcolor=c["soft"], line_width=0, layer="below")
    for x in e[1:-1]:
        f.add_shape(type="line", x0=x, x1=x, y0=60, y1=120, line=dict(color=c["axis"], width=1, dash="dot"))
    k = 34 / max(.4, r.share.max(), r.league.max())
    col = [c["hot"] if on and i == top else c["data"] for i in range(len(mid))]
    f.add_trace(go.Bar(x=mid, y=(r.share * k - 3.8).clip(lower=0), base=60, width=[min(6, (b - a) * .55) for a, b in zip(e, e[1:])], marker=dict(color=col, line_width=0), customdata=list(r.part),
                       hovertemplate="%{customdata}<extra></extra>"))
    for i, v in enumerate(r.share):  # đầu mũi tên: đỉnh nằm đúng giá trị
        w, y = min(5.4, (e[i + 1] - e[i]) * .46), 60 + v * k
        f.add_shape(type="path", path=f"M{mid[i] - w},{max(60, y - 4)}L{mid[i]},{y}L{mid[i] + w},{max(60, y - 4)}Z", fillcolor=col[i], line_width=0)
    for i, v in enumerate(r.league):
        f.add_shape(type="line", x0=mid[i] - min(7, (e[i + 1] - e[i]) / 2 - 1), x1=mid[i] + min(7, (e[i + 1] - e[i]) / 2 - 1), y0=60 + v * k, y1=60 + v * k, line=dict(color=c["ink"], width=2, dash="4px,3px"))
    for i, p in enumerate(r.itertuples()):
        f.add_annotation(x=mid[i], y=56.4, text=f"<b>{pct(p.share)}</b>", showarrow=False, font=dict(size=18, color=c["hotline"] if on and i == top else c["ink"]))
        f.add_annotation(x=mid[i], y=52, text=f"giải {pct(p.league)}", showarrow=False, font=dict(size=12, color=c["ink3"]))
    if bq == "BQ4":
        f.update_yaxes(range=[50, 129])
        for x, t in zip(mid, ["ngắn", "cột gần", "trước gôn", "cột xa"]):
            f.add_annotation(x=x, y=126.5, text=t, showarrow=False, font=dict(size=12, color=c["ink3"]))
    # người của ta: giữ cân thì trải đều, có báo thì kéo về phía ấy
    even = [9, 24, 40, 56, 71] if bq == "BQ1" else [25, 33, 40, 48, 57]
    pull = [0, .22, .5][d["level"]]
    men = [12, 31, 40, 48, 57] if bq == "BQ4" and on and top == 0 else [y + (mid[top] - y) * pull for y in even]
    f.add_trace(go.Scatter(x=men, y=[107] * 5, mode="markers", marker=dict(size=13, color=c["strong"], line=dict(width=2, color=c["card"])), hoverinfo="skip"))
    return f


def press(c, d):
    """BQ2: mỗi cột một dải khoảng 9 m, tính từ khung thành đối thủ."""
    f = base(c, 330, [-.5, 7.5], [-.6, 3.4])
    f.add_shape(type="rect", x0=-.5, x1=1.5, y0=-.6, y1=3.4, fillcolor=c["soft"], line_width=0, layer="below")
    f.add_trace(go.Bar(x=d.zone, y=d.net, width=.62, marker=dict(color=[c["hot"] if z < 2 else c["maybe"] if z == 2 else c["mute"] for z in d.zone], line_width=0), error_y=dict(type="data", array=d.hi - d.net, arrayminus=d.net - d.lo, color=c["ink"], thickness=1.5, width=5),
                       hovertemplate="thêm %{y:.1f} cú sút<extra></extra>"))
    f.add_shape(type="line", x0=-.5, x1=7.5, y0=0, y1=0, line=dict(color=c["ink"], width=1.75))
    for x, t, w in ((.5, "<b>lợi rõ</b>", c["ink"]), (2, "chưa chắc", c["ink3"]), (4.5, "chưa thấy lợi", c["ink3"]), (7, "sát gôn ta", c["ink3"])):
        f.add_annotation(x=x, y=3.2, text=t, showarrow=False, font=dict(color=w, size=14))
    f.update_xaxes(visible=True, tickvals=[i - .5 for i in range(9)], ticktext=[f"{int(i * 10 * M + .5)}" + (" m" if i == 8 else "") for i in range(9)], showgrid=False, zeroline=False, range=[-.55, 7.75], title=dict(text="Bóng cách khung thành họ", font_size=13))
    f.update_yaxes(visible=True, tickvals=[0, 1, 2, 3], gridcolor=c["grid"], zeroline=False)
    return f


def hubs(c, h, on):
    """BQ5: ba thanh, thanh dài là mọi đợt có cú sút của đội."""
    n = [x["name"] for x in h]
    f = base(c, 25 + 55 * len(h), [0, 1.12], [len(h) - .4, -.6], bargap=.4)
    f.update_layout(barmode="overlay", margin=dict(l=4, r=4, t=4, b=24))
    f.add_trace(go.Bar(y=list(range(len(h))), x=[1] * len(h), orientation="h", marker_color=c["grid"], customdata=[x["id"] for x in h], hoverinfo="skip"))
    f.add_trace(go.Bar(y=list(range(len(h))), x=[x["share"] for x in h], orientation="h", marker_color=[c["hot"] if x["id"] == on else c["data"] for x in h], customdata=[x["id"] for x in h],
                       error_x=dict(type="data", array=[x["ci"] for x in h], color=c["ink"], thickness=2, width=0), hoverinfo="skip"))
    for i, x in enumerate(h):
        f.add_annotation(x=1.06, y=i, text=f"<b>{pct(x['share'])}</b>", showarrow=False, font_size=17)
    f.update_yaxes(visible=True, tickvals=list(range(len(h))), ticktext=[f"<b>{t}</b>" if h[i]["id"] == on else t for i, t in enumerate(n)], showgrid=False)
    f.update_xaxes(visible=True, tickvals=[0, .5, 1], ticktext=["0", "một nửa số đợt", "mọi đợt"], showgrid=False, zeroline=False, tickfont=dict(size=12, color=c["ink3"]))
    return f


def heat(c, g, top, box=None):
    """BQ5: số lần nhận bóng theo ô, phần sân từ 35 m sân nhà trở lên. Hai bản đồ dùng chung thang màu (top). box: khu nên chặn (x0, x1, y0, y1)."""
    f = base(c, 340, [-1, 81], [39, 123])
    f.update_yaxes(scaleanchor="x", scaleratio=1)
    z = [[0.0] * 8 for _ in range(12)]
    for r in g.itertuples():
        if r.x0 < 120 and r.y0 < 80:
            z[int(r.x0) // 10][int(r.y0) // 10] = float(r.n)
    f.add_trace(go.Heatmap(x=[5 + 10 * i for i in range(8)], y=[5 + 10 * i for i in range(4, 12)], z=z[4:], zmin=0, zmax=max(top, 1), xgap=2, ygap=2, showscale=False,
                           colorscale=[[i / 5, x] for i, x in enumerate(c["scale"])], hovertemplate="%{z:.0f} lần<extra></extra>"))
    pitch(f, c, 40)
    if box:
        f.add_shape(type="rect", x0=box[2], x1=box[3], y0=max(40, box[0]), y1=box[1], line=dict(color=c["hotline"], width=3.5))
    return f


def plays(c, d, sel=None, live=False):
    """Từng pha trên sân. d có x y end_x end_y hot; sel là vị trí của pha đang chọn. live: pha của ta (xám) vẽ quay ngược, tấn công xuống dưới."""
    f = base(c, 520, [-2, 82], [-1 if live else 38, 123])
    f.update_yaxes(scaleanchor="x", scaleratio=1)
    pitch(f, c, 0 if live else 40)
    for i, r in enumerate(d.itertuples()):
        on, flip = i == sel, live and r.ours
        p = [(80 - b, 120 - a) if flip else (b, a) for a, b in ((r.x, r.y), (r.end_x, r.end_y)) if a == a]
        col = c["hotline"] if r.hot else c["ink3"] if live else c["strong"]
        op = 1 if on else .3 if sel is not None else .55
        if len(p) == 2 and p[0] != p[1]:
            f.add_annotation(x=p[1][0], y=p[1][1], ax=p[0][0], ay=p[0][1], xref="x", yref="y", axref="x", ayref="y", text="", showarrow=True, arrowhead=2, arrowsize=1, arrowwidth=3.5 if on else 1.75, arrowcolor=col, opacity=op)
        if on or len(p) == 1:
            f.add_trace(go.Scatter(x=[p[0][0]], y=[p[0][1]], mode="markers", marker=dict(size=13 if on else 9, color=col, opacity=op), hoverinfo="skip"))
    return f


def tilt(c, d, now, us, them, goals=None):
    """BQ3: cột là 5 phút qua, đường là 15 phút qua; trên vạch giữa là đối thủ lấn sân. goals: bảng minute home (data.goals), chỉ vẽ bàn tới phút now."""
    d = d[d.minute <= now]
    f = base(c, 420, [.2, 91], [-52, 52], bargap=.15)
    f.update_layout(margin=dict(l=4, r=4, t=4, b=28))
    for a in (.5, 45.5):  # đầu mỗi hiệp: chưa đủ 15 phút
        f.add_shape(type="rect", x0=a, x1=a + 14, y0=-40, y1=36, fillcolor=c["grid"], line_width=0, layer="below")
        f.add_annotation(x=a + 7, y=-37, text="chưa đủ 15 phút", showarrow=False, font=dict(size=12, color=c["ink3"]))
    f.add_trace(go.Bar(x=d.minute, y=d.r5, marker_color=[c["hotline"] if s == 2 and v > 0 else c["yellow"] if s == 1 and v > 0 else c["mute"] for s, v in zip(d.signal, d.r5)], hovertemplate="phút %{x}<extra></extra>"))
    for p in (1, 2):
        h = d[d.period == p]
        f.add_trace(go.Scatter(x=h.minute, y=h.r15, mode="lines", line=dict(color=c["ink"], width=2.5), hoverinfo="skip"))
    f.add_shape(type="line", x0=.5, x1=90.5, y0=0, y1=0, line=dict(color=c["ink3"], width=1.5))
    for y, t, k in ((10, "cột chạm đây: vàng", c["yellow"]), (20, "đường chạm đây nữa: đỏ", c["hotline"])):
        f.add_shape(type="line", x0=.5, x1=90.5, y0=y, y1=y, line=dict(color=k, width=1.5, dash="5px,4px"))
        f.add_annotation(x=24, y=y + 2.6, xanchor="left", text=t, showarrow=False, font=dict(size=12, color=c["ink3"]))
    f.add_annotation(x=1, y=49, xanchor="left", text=f"<b>↑ {them} lấn sân</b>", showarrow=False)
    f.add_annotation(x=1, y=-49, xanchor="left", text=f"<b>↓ {us} lấn sân</b>", showarrow=False)
    n, at = [0, 0], -9
    for r in ([] if goals is None else goals[goals.minute <= now].itertuples()):
        n[1 - r.home] += 1
        col = c["ink3"] if r.home else c["ink"]
        up = 5 if r.minute - at < 4 else 0  # hai bàn sát nhau: nhãn sau nhích lên
        f.add_shape(type="line", x0=r.minute, x1=r.minute, y0=0, y1=36, line=dict(color=col, width=1.75, dash="2px,3px"))
        f.add_annotation(x=r.minute, y=40 + up, text=f"<b>{n[0]}–{n[1]}</b>", showarrow=False, font=dict(color=col))
        at = r.minute if not up else -9
    f.update_xaxes(visible=True, tickvals=[1, 15, 30, 45, 60, 75, 90], ticktext=[f"{m}'" for m in (1, 15, 30, 45, 60, 75, 90)], showgrid=False, zeroline=False)
    return f


def steps(c, d, names):
    d = d.sort_values("seconds")
    f = base(c, 40 + 34 * len(d), None, None)
    f.update_layout(margin=dict(l=4, r=60, t=4, b=4))
    f.add_trace(go.Bar(y=[names.get(s, s) for s in d.step], x=d.seconds, orientation="h", marker_color=c["data"], text=[f"{s:.0f} giây" for s in d.seconds], textposition="outside", cliponaxis=False, hoverinfo="skip"))
    f.update_yaxes(visible=True, range=None, autorange=True, showgrid=False)
    f.update_xaxes(range=None, autorange=True)
    return f


def lag(c, d):
    f = base(c, 240, None, None)
    f.add_trace(go.Scatter(x=d.ts, y=d.seconds, mode="lines", line=dict(color=c["strong"], width=2.5), hovertemplate="%{y:.0f} giây<extra></extra>"))
    f.add_hline(y=60, line=dict(color=c["hotline"], dash="dash"), annotation_text="trên đây là chậm")
    f.update_xaxes(visible=True, range=None, autorange=True, showgrid=False)
    f.update_yaxes(visible=True, range=None, autorange=True, gridcolor=c["grid"], rangemode="tozero", ticksuffix=" giây")
    return f
