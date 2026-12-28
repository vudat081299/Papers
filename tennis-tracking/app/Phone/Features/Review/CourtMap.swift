import Foundation
import TennisCore

/// Which strokes the court shows.
struct CourtChoice: Equatable, Sendable {
    enum Result: CaseIterable, Sendable {
        case all, made, missed

        var title: String {
            switch self {
            case .all: return "Tất cả"
            case .made: return "Vào"
            case .missed: return "Hỏng"
            }
        }
    }

    /// `nil`: every kind.
    var kind: StrokeKind?
    var result = Result.all

    /// The forehands: they are what the app gives answers about.
    init(for items: [StrokeItem]) { kind = items.contains { $0.kind == .forehand } ? .forehand : nil }

    func ofKind(_ items: [StrokeItem]) -> [StrokeItem] { items.filter { kind == nil || $0.kind == kind } }

    func apply(_ items: [StrokeItem]) -> [StrokeItem] {
        ofKind(items).filter { item in
            switch result {
            case .all: return true
            case .made: return item.outcome == .in
            case .missed: return item.outcome?.isMiss == true
            }
        }
    }
}

/// Where strokes were hit, on one half of the court.
struct CourtMap: Equatable, Sendable {
    struct Spot: Identifiable, Equatable, Sendable {
        /// Inside the drawing, even when the player stood outside it.
        let centre: Point2
        let stroke: StrokeItem
        var id: String { stroke.id }
    }

    /// How much of the court the drawing needs: the ground around the baseline, or the whole half once somebody went to the net.
    struct Window: Equatable, Sendable {
        /// Metres shown behind the baseline, in front of it, and beside each doubles line.
        let behind: Double
        let ahead: Double
        let beside: Double

        /// Past the service line, so that it is seen.
        static let closeView = 7.0
        private static let margin = 0.4

        init(_ places: [Point2]) {
            let deepest: Double = places.map(\.x).min() ?? 0
            let nearest: Double = places.map(\.x).max() ?? 0
            let isInside = places.allSatisfy { (0...Court.width).contains($0.y) }
            behind = min(6, max(3.8, 1 - deepest))
            ahead = nearest <= Self.closeView - Self.margin ? Self.closeView : Court.length / 2 + 0.6
            beside = isInside ? 0.9 : 2
        }

        /// A player outside the drawing is pinned to its edge, never dropped.
        func inside(_ place: Point2) -> Point2 {
            let x: Double = min(max(place.x, Self.margin - behind), min(ahead, Court.length / 2) - Self.margin)
            let y: Double = min(max(place.y, Self.margin - beside), Court.width + beside - Self.margin)
            return Point2(x: x, y: y)
        }
    }

    /// A finger is wider than the mark of a stroke.
    private static let reach = 1.6

    /// In the order they were played.
    let spots: [Spot]
    let withoutPlace: [StrokeItem]
    /// Of every stroke, so that the court stays where it is when others are chosen.
    let window: Window

    init(_ items: [StrokeItem], showing choice: CourtChoice) {
        let window = Window(items.compactMap(\.place))
        let shown = choice.apply(items)
        self.window = window
        spots = shown.compactMap { item in item.place.map { Spot(centre: window.inside($0), stroke: item) } }
        withoutPlace = shown.filter { $0.place == nil }
    }

    func nearest(to point: Point2) -> Spot? {
        spots.min { $0.centre.distance(to: point) < $1.centre.distance(to: point) }
            .flatMap { $0.centre.distance(to: point) < Self.reach ? $0 : nil }
    }

    /// The stroke before or after the one with this id; the first one when there is none. Stops at both ends.
    func neighbour(of id: String?, by step: Int) -> Spot? {
        guard let index = spots.firstIndex(where: { $0.id == id }) else { return spots.first }
        return spots[min(spots.count - 1, max(0, index + step))]
    }
}

/// The strokes in square metres. `nil` with fewer than `TennisConfig.positionMinStrokes`: a few strokes are what was seen, not a habit.
struct StandingSquares: Equatable, Sendable {
    let counts: [HeatMap.Cell: Int]
    /// In words, for the remark and VoiceOver.
    let zones: String

    init?(_ items: [StrokeItem]) {
        let places = items.compactMap(\.place)
        guard places.count >= TennisConfig.positionMinStrokes else { return nil }
        let window = CourtMap.Window(places)
        counts = Dictionary(places.map { (HeatMap.Cell(containing: window.inside($0)), 1) }, uniquingKeysWith: +)
        let back = items.filter { $0.zone == .baseline || $0.zone == .deep }.count
        let net = items.filter { $0.zone == .net }.count
        let parts = [(back, "sau vạch cuối"), (net, "gần lưới")].filter { $0.0 > 0 }.map { "\($0.0) cú \($0.1)" }
        zones = parts.isEmpty ? "Tất cả ở trong sân" : parts.joined(separator: ", ")
    }
}

extension StrokeKind {
    /// Kinds that occur, always in the same order.
    static func occurring(in items: [StrokeItem]) -> [StrokeKind] {
        let found = Set(items.map(\.kind))
        return (playable + [.unknown]).filter(found.contains)
    }
}

extension StrokeItem {
    /// For VoiceOver on the court: the kind, when, what became of it and where the player stood.
    var courtLabel: String {
        let words = [kind.title, "phút \(Format.clock(minute * 60))", outcome.map { $0.title.lowercased() } ?? "chưa chấm"]
        guard let place, let depth else { return words.joined(separator: ", ") }
        return (words + [Format.depth(depth).lowercased(), Self.sideways(place.y)]).joined(separator: ", ")
    }

    private static func sideways(_ y: Double) -> String {
        if y < 0 { return "ngoài biên trái \(Format.metres(-y))" }
        if y > Court.width { return "ngoài biên phải \(Format.metres(y - Court.width))" }
        return "cách biên trái \(Format.metres(y))"
    }
}
