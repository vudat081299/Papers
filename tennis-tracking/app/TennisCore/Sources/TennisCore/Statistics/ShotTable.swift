import Foundation

public enum ShotTable {
    /// `strokes` come from the model; add hand-made ones with `StrokeEvent.manual` first, a label alone has no swing speed.
    /// `positions` are the raw sightings of `positions.json`. `startT` is the start of the session on the Watch clock.
    /// `filmed`: the strokes in the film; `nil` when nobody knows.
    public static func build(session: SessionInfo, strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord],
                             positions: [PositionRecord], startT: Double, filmed: Set<String>? = nil) -> [ShotRow] {
        let label = Dictionary(labels.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        let outcome = attach(outcomes, to: strokes)
        let (t, track) = TrackSmoother.track(positions)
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
                           recordedAt: outcome[stroke.eventID]?.updatedAt, filmed: filmed?.contains(stroke.eventID))
        }
    }

    /// The newest result of each stroke. A result whose stroke has another id since `strokes.json` was made anew goes to
    /// the nearest stroke without one, by `t_watch`.
    static func attach(_ outcomes: [OutcomeRecord], to strokes: [StrokeEvent]) -> [String: OutcomeRecord] {
        let newest = Dictionary(outcomes.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        let known = Set(strokes.map(\.eventID))
        var result = newest.filter { known.contains($0.key) }
        let lost = newest.values.compactMap { record in record.tWatch.map { (id: record.eventID, t: $0) } }.filter { !known.contains($0.id) }
        let free = strokes.filter { result[$0.eventID] == nil }.map { (id: $0.eventID, t: $0.tWatch) }
        for (old, new) in NearestStrokes.find(lost, among: free) { result[new] = newest[old] }
        return result
    }
}
