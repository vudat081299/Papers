import Foundation
import TennisCore

/// Where strokes were hit, on one half of the court. A few strokes are shown one by one: that is what was seen, not a habit.
/// From `TennisConfig.positionMinStrokes` on they are counted per square metre.
struct CourtMap: Equatable, Sendable {
    /// One thing to see and to touch: a stroke, or a square metre with its strokes.
    struct Spot: Identifiable, Hashable, Sendable {
        let id: String
        /// Inside the drawing, even when the player stood outside it.
        let centre: Point2
        let strokes: [StrokeItem]

        func hash(into hasher: inout Hasher) { hasher.combine(id) }
    }

    /// How much of the court the drawing needs. A session played from the baseline gets a close look at the ground around it, one with strokes at the net the whole half.
    struct Window: Equatable, Sendable {
        /// Metres shown behind the baseline, in front of it, and beside each doubles line.
        let behind: Double
        let ahead: Double
        let beside: Double
        let showsNet: Bool

        static let serviceLine = 5.485

        init(_ places: [Point2]) {
            let deepest: Double = places.map(\.x).min() ?? 0
            let nearest: Double = places.map(\.x).max() ?? 0
            let isInside = places.allSatisfy { (0...Court.width).contains($0.y) }
            showsNet = places.isEmpty || nearest >= Self.serviceLine
            behind = min(6, max(3, 1 - deepest))
            // Up to the service line at most: a line cut off at the edge would say nothing.
            ahead = showsNet ? Court.length / 2 + 1 : min(Self.serviceLine - 0.1, max(2.5, nearest + 1))
            beside = isInside ? 0.7 : 2
        }

        /// A player outside the drawing is pinned to its edge, never dropped.
        func inside(_ place: Point2) -> Point2 {
            let margin = 0.4
            let x: Double = min(max(place.x, margin - behind), min(ahead, Court.length / 2) - margin)
            let y: Double = min(max(place.y, margin - beside), Court.width + beside - margin)
            return Point2(x: x, y: y)
        }
    }

    /// A finger is wider than a square metre of the drawing.
    private static let reach = 1.6

    let isDensity: Bool
    /// From the net back, left to right.
    let spots: [Spot]
    let withoutPlace: [StrokeItem]
    let window: Window

    init(_ items: [StrokeItem]) {
        let placed = items.filter { $0.place != nil }
        withoutPlace = items.filter { $0.place == nil }
        let window = Window(placed.compactMap(\.place))
        self.window = window
        isDensity = placed.count >= TennisConfig.positionMinStrokes
        let found = isDensity ? Self.squares(placed, in: window) : Self.single(placed, in: window)
        spots = found.sorted { ($1.centre.x, $0.centre.y) < ($0.centre.x, $1.centre.y) }
    }

    private static func single(_ placed: [StrokeItem], in window: Window) -> [Spot] {
        placed.compactMap { item in item.place.map { Spot(id: item.id, centre: window.inside($0), strokes: [item]) } }
    }

    private static func squares(_ placed: [StrokeItem], in window: Window) -> [Spot] {
        let groups = Dictionary(grouping: placed) { HeatMap.Cell(containing: window.inside($0.place!)) }
        return groups.map { cell, strokes in Spot(id: "\(cell.x)/\(cell.y)", centre: cell.centre, strokes: strokes) }
    }

    var strokes: [StrokeItem] { spots.flatMap(\.strokes) }
    var largest: Int { spots.map(\.strokes.count).max() ?? 0 }

    func nearest(to point: Point2) -> Spot? {
        spots.min { $0.centre.distance(to: point) < $1.centre.distance(to: point) }
            .flatMap { $0.centre.distance(to: point) < Self.reach ? $0 : nil }
    }

    // MARK: Words

    var zones: String {
        let shown = strokes
        let back = shown.filter { $0.zone == .baseline || $0.zone == .deep }.count
        let net = shown.filter { $0.zone == .net }.count
        let parts = [(back, "sau vạch cuối"), (net, "gần lưới")].filter { $0.0 > 0 }.map { "\($0.0) cú \($0.1)" }
        return parts.isEmpty ? "Tất cả ở trong sân" : parts.joined(separator: ", ")
    }

    var summary: String { "\(strokes.count) cú, \(zones)" }

    static func label(_ spot: Spot) -> String {
        let places = spot.strokes.compactMap(\.place)
        guard let first = spot.strokes.first, !places.isEmpty else { return "" }
        let count = Double(places.count)
        let depth: Double = -places.reduce(0) { $0 + $1.x } / count
        let side: Double = places.reduce(0) { $0 + $1.y } / count
        let what = spot.strokes.count == 1 ? first.kind.title : "\(spot.strokes.count) cú"
        return "\(what), \(Format.depth(depth)), \(sideways(side))"
    }

    private static func sideways(_ y: Double) -> String {
        if y < 0 { return "ngoài biên trái \(Format.metres(-y))" }
        if y > Court.width { return "ngoài biên phải \(Format.metres(y - Court.width))" }
        return "cách biên trái \(Format.metres(y))"
    }
}
