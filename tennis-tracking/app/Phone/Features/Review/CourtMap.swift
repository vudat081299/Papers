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

    /// Metres from the left doubles line.
    static let across: ClosedRange<Double> = -2...13
    private static let margin = 0.4
    /// A finger is wider than a square metre of the drawing.
    private static let reach = 1.6

    let isDensity: Bool
    /// From the net back, left to right.
    let spots: [Spot]
    let withoutPlace: [StrokeItem]
    /// Metres shown behind the baseline.
    let behind: Double

    init(_ items: [StrokeItem]) {
        let placed = items.filter { $0.place != nil }
        withoutPlace = items.filter { $0.place == nil }
        let farthest: Double = placed.compactMap { $0.place?.x }.min() ?? 0
        let behind: Double = farthest < -5 ? 6 : 5
        self.behind = behind
        isDensity = placed.count >= TennisConfig.positionMinStrokes
        let found = isDensity ? Self.squares(placed, behind: behind) : Self.single(placed, behind: behind)
        spots = found.sorted { ($1.centre.x, $0.centre.y) < ($0.centre.x, $1.centre.y) }
    }

    private static func single(_ placed: [StrokeItem], behind: Double) -> [Spot] {
        placed.compactMap { item in item.place.map { Spot(id: item.id, centre: inside($0, behind), strokes: [item]) } }
    }

    private static func squares(_ placed: [StrokeItem], behind: Double) -> [Spot] {
        let groups = Dictionary(grouping: placed) { HeatMap.Cell(containing: inside($0.place!, behind)) }
        return groups.map { cell, strokes in Spot(id: "\(cell.x)/\(cell.y)", centre: cell.centre, strokes: strokes) }
    }

    /// A player outside the drawing is pinned to its edge, never dropped.
    private static func inside(_ place: Point2, _ behind: Double) -> Point2 {
        let x: Double = min(max(place.x, margin - behind), Court.length / 2 - margin)
        let y: Double = min(max(place.y, across.lowerBound + margin), across.upperBound - margin)
        return Point2(x: x, y: y)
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
