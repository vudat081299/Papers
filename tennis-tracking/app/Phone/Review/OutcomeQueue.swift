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

/// Which strokes to record next, so that few taps go a long way.
enum OutcomeQueue {
    /// Forehands without a result. The ones the miss analysis can use come first, each group in time order.
    static func forehands(_ rows: [ShotRow]) -> [String] {
        let open = rows.filter { $0.kind == .forehand && $0.outcome == nil }.sorted { $0.minute < $1.minute }
        return (open.filter(countsForMisses) + open.filter { !countsForMisses($0) }).map(\.eventID)
    }

    static func open(_ rows: [ShotRow], among ids: Set<String>) -> [String] {
        rows.filter { ids.contains($0.eventID) && $0.outcome == nil }.sorted { $0.minute < $1.minute }.map(\.eventID)
    }

    /// Known place, and clearly running or clearly standing.
    static func countsForMisses(_ row: ShotRow) -> Bool {
        guard row.kind == .forehand, row.depthM != nil, let speed = row.runMPS else { return false }
        return TrackSmoother.movement(speed) != .between
    }

    /// Usable forehands still missing before the app can say anything, or say anything new.
    static func needed(_ report: MissReport) -> Int {
        let groups = report.verdict == .notEnough
            ? max(0, TennisConfig.missMinGroup - report.runningCount) + max(0, TennisConfig.missMinGroup - report.standingCount) : 0
        return max(groups, (report.nextLook ?? 0) - report.available)
    }
}

/// Several names the player had to turn from forehand to backhand, or back, point at a wrong racket hand.
enum HandCheck {
    static let suspicious = 3

    static func looksSwapped(_ items: [StrokeItem]) -> Bool {
        let swaps: [StrokeKind: StrokeKind] = [.forehand: .backhand, .backhand: .forehand, .forehandVolley: .backhandVolley, .backhandVolley: .forehandVolley]
        let corrected = items.filter { $0.isCorrected && $0.modelKind != nil && $0.modelKind != .unknown && $0.modelKind != $0.kind }
        let swapped = corrected.filter { swaps[$0.modelKind ?? .none] == $0.kind }.count
        return swapped >= suspicious && 2 * swapped > corrected.count
    }
}
