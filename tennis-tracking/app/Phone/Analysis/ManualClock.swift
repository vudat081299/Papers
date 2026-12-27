import Foundation
import TennisCore

/// The clock match made by the player: one stroke found on the video, and a second one far away to check it.
enum ManualClock {
    struct Pick: Equatable, Sendable {
        var tWatch: Double
        var tVideo: Double
    }

    /// Closer together, two strokes say little about the rest of the session.
    static let minimumSpan = 60.0

    /// The rate stays 1: a hand on a slider is too coarse to measure drift. Two strokes that disagree prove nothing,
    /// so the match stays unverified and keeps the difference.
    static func record(_ first: Pick, check: Pick? = nil) -> SyncRecord {
        var record = SyncRecord(a: 1, b: first.tVideo - first.tWatch, status: .unverified,
                                anchors: [SyncAnchor(tWatch: first.tWatch, tVideo: first.tVideo, use: .fit)])
        guard let check else { return record }
        let error = abs(record.toVideo(check.tWatch) - check.tVideo)
        record.anchors.append(SyncAnchor(tWatch: check.tWatch, tVideo: check.tVideo, use: .check))
        record.holdoutErrorS = error
        if error <= TennisConfig.syncMaxHoldout, abs(check.tWatch - first.tWatch) >= minimumSpan { record.status = .ok }
        return record
    }

    /// Strokes that are easy to recognise: a pause before them, then the hardest swings. In time order.
    static func suggestions(_ strokes: [(id: String, t: Double, dps: Double)], count: Int = 8) -> [String] {
        let sorted = strokes.sorted { $0.t < $1.t }
        let clear = sorted.indices.filter { index in
            (index == 0 || sorted[index].t - sorted[index - 1].t >= 6) && (index + 1 == sorted.count || sorted[index + 1].t - sorted[index].t >= 2)
        }
        let pool = (clear.count >= 3 ? clear : Array(sorted.indices)).map { sorted[$0] }
        // Each part of the session offers one, so that a far stroke to check with is always among them.
        let span = max(1, (pool.last?.t ?? 0) - (pool.first?.t ?? 0))
        let parts = Dictionary(grouping: pool) { min(count - 1, Int(($0.t - pool[0].t) / span * Double(count))) }
        return parts.values.compactMap { part in part.max { $0.dps < $1.dps } }.sorted { $0.t < $1.t }.map(\.id)
    }

    /// Strokes added by hand were found on the video, so they keep their place there and move on the Watch clock. One that
    /// lands on a stroke the app had found becomes the label of that stroke. `orphans`: found by the app once, from the motion.
    static func moveAdded(labels: [StrokeLabel], outcomes: [OutcomeRecord], strokes: [StrokeEvent], orphans: Set<String> = [],
                          from old: SyncRecord, to new: SyncRecord)
        -> (labels: [StrokeLabel], outcomes: [OutcomeRecord]) {
        let found = orphans.union(strokes.map(\.eventID))
        var taken = Set(labels.map(\.eventID))
        var target: [String: (id: String, t: Double)] = [:]
        for label in labels where !found.contains(label.eventID) && !label.deleted {
            let t = new.toWatch(old.toVideo(label.tWatch))
            let near = strokes.filter { !taken.contains($0.eventID) && abs($0.tWatch - t) < TennisConfig.eventMatchSeconds }
                .min { abs($0.tWatch - t) < abs($1.tWatch - t) }
            if let near { taken.insert(near.eventID) }
            target[label.eventID] = near.map { ($0.eventID, $0.tWatch) } ?? (label.eventID, t)
        }
        let movedLabels = labels.map { label -> StrokeLabel in
            guard let place = target[label.eventID] else { return label }
            var label = label
            (label.eventID, label.tWatch) = place
            return label
        }
        // A result the player gave to the found stroke itself wins over the one that moves onto it.
        let own = Set(outcomes.map(\.eventID))
        let movedOutcomes = outcomes.compactMap { outcome -> OutcomeRecord? in
            guard let place = target[outcome.eventID] else { return outcome }
            guard place.id == outcome.eventID || !own.contains(place.id) else { return nil }
            var outcome = outcome
            (outcome.eventID, outcome.tWatch) = place
            return outcome
        }
        return (movedLabels, movedOutcomes)
    }
}

extension SyncRecord {
    /// Claps come in threes, so one or two anchors were set by the player.
    var isManual: Bool { (1...2).contains(anchors.count) }
}
