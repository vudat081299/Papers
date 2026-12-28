import Foundation
import TennisCore

extension Marks {
    static func strokes(_ bundle: SessionBundle, rows: [ShotRow]) -> Set<String> {
        let kept = Set(rows.map(\.eventID))
        return strokes(bundle.manifest?.marks ?? [], in: bundle.events.filter { kept.contains($0.eventID) }.map { ($0.eventID, $0.tWatch) })
    }
}
