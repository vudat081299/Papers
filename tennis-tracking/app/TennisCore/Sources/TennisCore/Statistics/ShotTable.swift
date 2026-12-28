import Foundation

public enum ShotTable {
    /// `strokes` come from the model; add hand-made ones with `StrokeEvent.manual` first, a label alone has no swing speed.
    /// `positions` are the raw sightings of `positions.json`. `startT` is the start of the session on the Watch clock.
    public static func build(session: SessionInfo, strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord],
                             positions: [PositionRecord], startT: Double) -> [ShotRow] {
        let label = Dictionary(labels.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        let outcome = attach(outcomes, to: strokes)
        let seen = positions.compactMap { record in record.point.map { (t: record.tVideo, point: $0) } }.sorted { $0.t < $1.t }
        let t = seen.map(\.t)
        let track = TrackSmoother.smooth(t: t, points: seen.map(\.point))
        return strokes.sorted { $0.tWatch < $1.tWatch }.compactMap { stroke in
            let own = label[stroke.eventID]
            let kind = own?.kind ?? stroke.kind
            guard own?.deleted != true, kind != .none else { return nil }
            let place = stroke.tVideo.flatMap { TrackSmoother.position(at: $0, t: t, points: track) }
            let isFar = place.map { Court.isFar(x: $0.x) } ?? false
            return ShotRow(eventID: stroke.eventID, sessionID: session.sessionID, kind: kind, swingDPS: stroke.peakDPS,
                           runMPS: isFar ? nil : stroke.tVideo.flatMap { TrackSmoother.runSpeed(at: $0, t: t, points: track) },
                           depthM: place.map { Court.depth(x: $0.x) },
                           minute: (stroke.tWatch - startT) / 60, outcome: outcome[stroke.eventID]?.outcome,
                           recordedAt: outcome[stroke.eventID]?.updatedAt)
        }
    }

    /// The newest result of each stroke. A result whose stroke has another id since `strokes.json` was made anew goes to
    /// the nearest stroke without one, by `t_watch`.
    private static func attach(_ outcomes: [OutcomeRecord], to strokes: [StrokeEvent]) -> [String: OutcomeRecord] {
        let newest = Dictionary(outcomes.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        let known = Set(strokes.map(\.eventID))
        var result = newest.filter { known.contains($0.key) }
        let free = strokes.filter { result[$0.eventID] == nil }
        let lost = newest.values.filter { !known.contains($0.eventID) }
        var pairs: [(gap: Double, stroke: StrokeEvent, record: OutcomeRecord)] = []
        for record in lost {
            guard let t = record.tWatch else { continue }
            for stroke in free where abs(stroke.tWatch - t) < TennisConfig.eventMatchSeconds {
                pairs.append((abs(stroke.tWatch - t), stroke, record))
            }
        }
        var used: Set<String> = []
        for pair in pairs.sorted(by: { ($0.gap, $0.stroke.tWatch, $0.record.eventID) < ($1.gap, $1.stroke.tWatch, $1.record.eventID) })
        where result[pair.stroke.eventID] == nil && !used.contains(pair.record.eventID) {
            result[pair.stroke.eventID] = pair.record
            used.insert(pair.record.eventID)
        }
        return result
    }
}
