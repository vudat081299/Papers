import SwiftUI
import TennisCore

/// Where the player stood at each stroke. Every mark, and every square of a long session, opens its strokes.
@MainActor
struct CourtMapView: View {
    let model: ReviewModel
    @State private var chosen: StrokeKind?
    @State private var opened: CourtMap.Spot?

    private var kinds: [StrokeKind] { SessionSummary.kinds(model.rows) }
    /// A correction can empty the chosen kind.
    private var kind: StrokeKind? { chosen.flatMap { kinds.contains($0) ? $0 : nil } }

    var body: some View {
        let map = CourtMap(model.items.filter { kind == nil || $0.kind == kind })
        CardFrame("Chỗ đứng") {
            if map.spots.isEmpty { CardPart { nothing } } else {
                FigurePart { court(map) }
                CardPart {
                    caption(map)
                    if !map.withoutPlace.isEmpty { missing(map.withoutPlace) }
                }
            }
        } trailing: {
            if !map.spots.isEmpty || kind != nil { kindMenu }
        }
        .navigationDestination(item: $opened, destination: strokes)
    }

    private var kindMenu: some View {
        Menu {
            Picker("Loại cú trên bản đồ", selection: $chosen) {
                Text("Mọi loại").tag(StrokeKind?.none)
                ForEach(kinds, id: \.self) { Label($0.title, systemImage: $0.symbol).tag(StrokeKind?.some($0)) }
            }
        } label: {
            HStack(spacing: Space.xs) {
                Text(kind?.title ?? "Mọi loại")
                Image(systemName: "chevron.down").font(.caption.weight(.bold)).accessibilityHidden(true)
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Palette.accent)
            .frame(minHeight: Touch.small)
            .contentShape(Rectangle())
        }
        .accessibilityLabel("Loại cú trên bản đồ: \(kind?.title ?? "Mọi loại")")
        .tightTouch()
    }

    private var nothing: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Label("Chưa có chỗ đứng nào", systemImage: "mappin.slash").font(.subheadline.weight(.semibold))
            Text("Cần đánh dấu vạch sân và phân tích xong video.").font(.subheadline).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .combine)
    }

    private func court(_ map: CourtMap) -> some View {
        StrokeCourt(map: map, selected: opened)
            .accessibilityElement()
            .accessibilityLabel("Mặt sân. \(map.summary)")
            .overlay { touch(map) }
            // Beside the court there is room to scroll; a taller one would fill the screen.
            .frame(maxHeight: 340)
    }

    /// Marks are smaller than a fingertip: a tap goes to the nearest one, VoiceOver to each.
    private func touch(_ map: CourtMap) -> some View {
        GeometryReader { proxy in
            ZStack {
                ForEach(map.spots) { spot in
                    Color.clear
                        .frame(width: Touch.small / 2, height: Touch.small / 2)
                        .accessibilityElement()
                        .accessibilityLabel(CourtMap.label(spot))
                        .accessibilityAddTraits(.isButton)
                        .accessibilityAction { opened = spot }
                        .position(map.frame.place(spot.centre, in: proxy.size))
                }
            }
            .contentShape(Rectangle())
            .onTapGesture { location in opened = map.nearest(to: map.frame.point(at: location, in: proxy.size)) }
        }
    }

    private func caption(_ map: CourtMap) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(map.zones).font(.subheadline.weight(.semibold))
            if !map.isDensity { KindKey(counts: Dictionary(grouping: map.strokes, by: \.kind).mapValues(\.count)) }
            SideBySide {
                if map.isDensity { DensityLegend(largest: map.largest) } else {
                    Text("Mỗi hình một cú").font(.footnote).foregroundStyle(Palette.faint)
                }
            } trailing: {
                MoreText(Self.reading, title: "Cách đọc")
            }
            if model.bundle?.sync?.status == .unverified {
                Label("Buổi này chưa kiểm được giờ giữa Watch và video.", systemImage: Severity.warning.symbol)
                    .font(.footnote).foregroundStyle(Palette.warning)
            }
        }
    }

    private static let reading = [
        "Lưới ở phía trên. Khi bạn đổi sân, chỗ đứng được xoay về cùng một nửa.",
        "Dưới \(TennisConfig.positionMinStrokes) cú, mỗi hình là một cú. Chạm vào hình để xem cú ấy.",
        "Từ \(TennisConfig.positionMinStrokes) cú, app đếm số cú trong từng ô 1 m: màu càng đậm thì càng nhiều cú. Chạm vào ô để xem các cú ở đó.",
        "Không cú nào gần lưới thì app vẽ gần hơn, chỉ phần cuối sân.",
        "Đứng xa hơn khung hình thì được vẽ sát mép.",
    ]

    private func missing(_ items: [StrokeItem]) -> some View {
        NavigationLink {
            StrokeListView(title: "Không có vị trí", model: model, filter: StrokeFilter(ids: Set(items.map(\.id))))
        } label: {
            RowLabel("\(items.count) cú không có vị trí", symbol: "eye.slash")
        }
        .buttonStyle(.plain)
    }

    @ViewBuilder private func strokes(at spot: CourtMap.Spot) -> some View {
        if spot.strokes.count == 1 {
            StrokeDetailView(model: model, ids: model.items.filter { $0.place != nil && (kind == nil || $0.kind == kind) }.map(\.id), start: spot.strokes[0].id)
        } else {
            StrokeListView(title: "Các cú ở ô này", model: model, filter: StrokeFilter(ids: Set(spot.strokes.map(\.id))))
        }
    }
}

@MainActor
private struct DensityLegend: View {
    let largest: Int

    var body: some View {
        HStack(spacing: 6) {
            Text("Ít")
            LinearGradient(colors: Palette.densities, startPoint: .leading, endPoint: .trailing)
                .frame(width: 56, height: 10)
                .clipShape(Capsule())
            Text("Nhiều nhất \(largest) cú một ô")
        }
        .font(.footnote)
        .foregroundStyle(Palette.faint)
        .accessibilityElement(children: .combine)
    }
}
