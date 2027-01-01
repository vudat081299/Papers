import Foundation
import TennisCore

/// One line of the review list: the model's stroke with the player's own label, result and place on court.
struct StrokeItem: Identifiable, Equatable, Hashable, Sendable {
    var id: String
    var tWatch: Double
    var tVideo: Double?
    var kind: StrokeKind
    var modelKind: StrokeKind?
    /// `nil` when the Watch was not on the racket hand: its rotation is then not the swing.
    var peakDPS: Double?
    var minute: Double
    var outcome: ShotOutcome?
    var depth: Double?
    var runMPS: Double?
    /// Heart beats a minute when it was hit.
    var bpm: Int?
    /// Folded to one end, because players change ends: see `Court.fold`.
    var place: Point2?
    /// Beyond the net, where running cannot be measured.
    var isFar = false
    /// Its clip can be shown, see `SessionBundle.filmed`.
    var isFilmed = false
    /// See `ShotRow.isDue`.
    var isDue = true
    var isCorrected: Bool
    /// The player tapped Mark on the Watch right after it.
    var isMarked = false
    var isToRecord: Bool { isFilmed && outcome == nil }
    /// Of the kinds the advice counts.
    var isGround: Bool { OutcomeQueue.ground.contains(kind) }
    var isAdded: Bool { modelKind == nil }
    /// `nil` without a place.
    var zone: StandingZone? { Advice.zone(depth) }

    func hash(into hasher: inout Hasher) { hasher.combine(id) }

    static func build(_ bundle: SessionBundle, rows: [ShotRow]) -> [StrokeItem] {
        let events = Dictionary(bundle.events.map { ($0.eventID, $0) }, uniquingKeysWith: { first, _ in first })
        let model = Dictionary((bundle.strokes?.strokes ?? []).map { ($0.eventID, $0.kind) }, uniquingKeysWith: { first, _ in first })
        let marked = Marks.strokes(bundle, rows: rows)
        let filmed = bundle.filmed
        let heart = bundle.manifest?.heart ?? []
        let labelled = Set(bundle.labels.map(\.eventID))
        let (times, track) = TrackSmoother.track(bundle.positions)
        return rows.compactMap { row in
            guard let event = events[row.eventID] else { return nil }
            // `ShotRow` keeps only the depth; the map also needs the sideways place.
            let place = event.tVideo.flatMap { TrackSmoother.position(at: $0, t: times, points: track) }
            return StrokeItem(id: row.eventID, tWatch: event.tWatch, tVideo: event.tVideo, kind: row.kind, modelKind: model[row.eventID],
                              peakDPS: bundle.info.measuresSwing ? row.swingDPS : nil, minute: row.minute, outcome: row.outcome,
                              depth: row.depthM, runMPS: row.runMPS, bpm: HeartRate.at(event.tWatch, in: heart), place: place.map(Court.fold),
                              isFar: place.map { Court.isFar(x: $0.x) } ?? false, isFilmed: filmed.contains(row.eventID), isDue: row.isDue, isCorrected: labelled.contains(row.eventID),
                              isMarked: marked.contains(row.eventID))
        }
    }

    /// Peaks that are not strokes, by the model or by the player, so a wrong rejection can be undone.
    static func rejected(_ bundle: SessionBundle) -> [StrokeItem] {
        let labels = Dictionary(bundle.labels.map { ($0.eventID, $0) }, uniquingKeysWith: { $1 })
        let filmed = bundle.filmed
        return (bundle.strokes?.strokes ?? []).compactMap { event in
            let label = labels[event.eventID]
            guard label?.deleted == true || (label?.kind ?? event.kind) == .none else { return nil }
            return StrokeItem(id: event.eventID, tWatch: event.tWatch, tVideo: event.tVideo, kind: .none, modelKind: event.kind,
                              peakDPS: bundle.info.measuresSwing ? event.peakDPS : nil, minute: (event.tWatch - bundle.startT) / 60,
                              isFilmed: filmed.contains(event.eventID), isCorrected: label != nil)
        }
    }
}

extension StrokeItem {
    /// The whole line for VoiceOver. `note`: instead of where it was hit.
    func spoken(note: String? = nil) -> String {
        var parts = [kind.title, "lúc \(Format.clock(minute * 60))"]
        if let note { parts.append(note) } else if let zone { parts.append(zone.title) }
        if kind != .none { parts.append(outcome.map { "kết quả " + $0.title } ?? "chưa chấm") }
        if isMarked { parts.append("đã đánh dấu") }
        return parts.joined(separator: ", ")
    }
}
