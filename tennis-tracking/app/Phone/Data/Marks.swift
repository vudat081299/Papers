import Foundation
import TennisCore

/// A tap on Mark points back at the stroke just played.
enum Marks {
    static let reach = 10.0

    /// The last stroke before each mark. `marks` and `t` are on the Watch clock.
    static func strokes(_ marks: [Double], in strokes: [(id: String, t: Double)]) -> Set<String> {
        let sorted = strokes.sorted { $0.t < $1.t }
        return Set(marks.compactMap { mark in
            let next = sorted.partitioningIndex { $0.t > mark }
            guard next > 0, mark - sorted[next - 1].t <= reach else { return nil }
            return sorted[next - 1].id
        })
    }

    static func strokes(_ bundle: SessionBundle, rows: [ShotRow]) -> Set<String> {
        let kept = Set(rows.map(\.eventID))
        return strokes(bundle.manifest?.marks ?? [], in: bundle.events.filter { kept.contains($0.eventID) }.map { ($0.eventID, $0.tWatch) })
    }
}
