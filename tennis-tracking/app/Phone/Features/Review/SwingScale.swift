import Foundation
import TennisCore

/// Wrist speed of each kind with enough strokes, all on one scale.
struct SwingScale: Sendable {
    struct Row: Identifiable, Sendable {
        let kind: StrokeKind
        let spread: SwingSpread
        var id: String { kind.rawValue }
    }

    let rows: [Row]
    /// Some kind is left out for want of strokes.
    let isPartial: Bool
    /// The kind closest to having enough, when none has.
    let most: (kind: StrokeKind, count: Int)?
    private(set) var low = 0.0
    private(set) var high = 1.0

    init(_ rows: [ShotRow]) {
        let groups = Dictionary(grouping: rows.filter { $0.kind != .unknown }, by: \.kind)
        let kinds = StrokeKind.playable.filter { groups[$0] != nil }
        self.rows = kinds.compactMap { kind in SessionSummary.swing(groups[kind] ?? []).map { Row(kind: kind, spread: $0) } }
        isPartial = self.rows.count < kinds.count
        most = kinds.map { (kind: $0, count: groups[$0]?.count ?? 0) }.max { $0.count < $1.count }
        guard let smallest = self.rows.map(\.spread.q1).min(), let largest = self.rows.map(\.spread.q3).max() else { return }
        // Round numbers at both ends, with room so that no bar touches them.
        low = ((smallest - 50) / 100).rounded(.down) * 100
        high = ((largest + 50) / 100).rounded(.up) * 100
    }

    func position(_ value: Double) -> Double { (value - low) / (high - low) }
}
