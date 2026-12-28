import Foundation
import TennisCore

/// Wrist speed of each kind with enough strokes, the chosen kind apart from the others.
struct SwingSpeeds: Sendable {
    struct Row: Identifiable, Sendable {
        let kind: StrokeKind
        let spread: SwingSpread
        let values: [Double]
        var id: String { kind.rawValue }
    }

    /// The chosen kind, or the first one with enough strokes; `nil` when no kind has enough.
    let shown: Row?
    let others: [Row]
    /// The kind closest to having enough.
    let most: (kind: StrokeKind, count: Int)?

    init(_ rows: [ShotRow], chosen: StrokeKind?) {
        let groups = Dictionary(grouping: rows, by: \.kind)
        let enough = StrokeKind.playable.compactMap { kind -> Row? in
            let strokes = groups[kind] ?? []
            return SessionSummary.swing(strokes).map { Row(kind: kind, spread: $0, values: strokes.map(\.swingDPS)) }
        }
        let shown = enough.first { $0.kind == chosen } ?? enough.first
        self.shown = shown
        others = enough.filter { $0.kind != shown?.kind }
        let counts = StrokeKind.playable.compactMap { kind in groups[kind].map { (kind: kind, count: $0.count) } }
        most = counts.max { $0.count < $1.count }
    }
}
