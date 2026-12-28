import SwiftUI
import TennisCore

/// Where the player stood at each stroke, on one half of the court. Every square opens its strokes.
@MainActor
struct CourtMapView: View {
    let model: ReviewModel
    let items: [StrokeItem]
    @State private var selected: HeatMap.Cell?

    var body: some View {
        let map = HeatMap(items)
        let located = items.count - map.withoutPlace
        VStack(alignment: .leading, spacing: 10) {
            if map.counts.isEmpty {
                ContentUnavailableView("Chưa có vị trí nào", systemImage: "mappin.slash",
                                       description: Text("Cần đánh dấu vạch sân và phân tích xong video."))
            } else if located < TennisConfig.positionMinStrokes {
                Text("Chưa rõ: mới có \(located) cú thấy được chỗ đứng, cần \(TennisConfig.positionMinStrokes) cú.")
                    .font(.subheadline).foregroundStyle(.secondary)
            } else {
                court(map)
                Text("Tính trên \(located) cú." + (isUnverified ? " Buổi này chưa kiểm được giờ giữa Watch và video." : "")).font(.subheadline)
                HStack(spacing: 6) {
                    Text("Ít")
                    LinearGradient(colors: [.accentColor.opacity(0.15), .accentColor], startPoint: .leading, endPoint: .trailing)
                        .frame(width: 80, height: 10).clipShape(Capsule())
                    Text("Nhiều, tối đa \(map.largest) cú một ô")
                }
                .font(.footnote).foregroundStyle(.secondary)
                .accessibilityElement(children: .combine)
                Text("Lưới ở phía trên. Hai đầu sân được gộp về một nửa. Chạm vào ô để xem các cú.").font(.footnote).foregroundStyle(.secondary)
            }
            if map.withoutPlace > 0 {
                NavigationLink {
                    StrokeListView(title: "Không có vị trí", model: model, filter: ids(items.filter { $0.place == nil }))
                } label: {
                    Label("\(map.withoutPlace) cú không có vị trí", systemImage: "eye.slash").frame(minHeight: Theme.minTouch)
                }
            }
        }
        .navigationDestination(item: $selected) { cell in
            StrokeListView(title: "Các cú ở ô này", model: model, filter: ids(items.filter { $0.place.map(HeatMap.Cell.init(containing:)) == cell }))
        }
    }

    private var isUnverified: Bool { model.bundle?.sync?.status == .unverified }

    private func ids(_ items: [StrokeItem]) -> StrokeFilter { StrokeFilter(ids: Set(items.map(\.id))) }

    private func court(_ map: HeatMap) -> some View {
        let (rows, columns) = (HeatMap.xRange, HeatMap.yRange)
        return GeometryReader { proxy in
            let unit = proxy.size.width / CGFloat(columns.count)
            ZStack(alignment: .topLeading) {
                Canvas { context, _ in
                    func place(_ p: Point2) -> CGPoint {
                        CGPoint(x: (p.y - Double(columns.lowerBound)) * unit, y: (Double(rows.upperBound) - p.x) * unit)
                    }
                    for (cell, count) in map.counts where rows.contains(cell.x) && columns.contains(cell.y) {
                        let corner = place(Point2(x: Double(cell.x + 1), y: Double(cell.y)))
                        let share = Double(count) / Double(max(1, map.largest))
                        context.fill(Path(CGRect(x: corner.x + 0.5, y: corner.y + 0.5, width: unit - 1, height: unit - 1)),
                                     with: .color(.accentColor.opacity(0.15 + 0.85 * share)))
                    }
                    var lines = Path()
                    for (a, b) in Court.lines where min(a.x, b.x) < Court.length / 2 + 0.01 {
                        lines.move(to: place(Point2(x: min(a.x, Court.length / 2), y: a.y)))
                        lines.addLine(to: place(Point2(x: min(b.x, Court.length / 2), y: b.y)))
                    }
                    context.stroke(lines, with: .color(.secondary), lineWidth: 1.5)
                }
                ForEach(map.counts.sorted { $0.key.x != $1.key.x ? $0.key.x > $1.key.x : $0.key.y < $1.key.y }, id: \.key) { cell, count in
                    if rows.contains(cell.x), columns.contains(cell.y) {
                        // The square is smaller than a fingertip; the gesture below picks the nearest one.
                        Color.clear
                            .frame(width: unit, height: unit)
                            .offset(x: CGFloat(cell.y - columns.lowerBound) * unit, y: CGFloat(rows.upperBound - 1 - cell.x) * unit)
                            .accessibilityElement()
                            .accessibilityLabel("\(count) cú, \(Format.depth(-Double(cell.x) - 0.5)), cách biên trái \(cell.y) mét")
                            .accessibilityAddTraits(.isButton)
                            .accessibilityAction { selected = cell }
                    }
                }
            }
            .contentShape(Rectangle())
            .onTapGesture { location in
                let x = Double(rows.upperBound) - location.y / unit - 0.5
                let y = Double(columns.lowerBound) + location.x / unit - 0.5
                func gap(_ cell: HeatMap.Cell) -> Double { hypot(Double(cell.x) - x, Double(cell.y) - y) }
                if let nearest = map.counts.keys.min(by: { gap($0) < gap($1) }), gap(nearest) < 1.6 { selected = nearest }
            }
        }
        .aspectRatio(CGFloat(columns.count) / CGFloat(rows.count), contentMode: .fit)
        .frame(maxWidth: 420)
        .frame(maxWidth: .infinity)
    }
}

extension HeatMap.Cell: Identifiable {
    var id: String { "\(x)/\(y)" }
}
