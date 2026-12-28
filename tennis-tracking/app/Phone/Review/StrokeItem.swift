import Foundation
import TennisCore

/// Where the player stood, by distance from the nearer baseline.
enum CourtZone: String, CaseIterable, Sendable {
    case net, inside, baseline, deep, unknown

    init(depth: Double?) {
        guard let depth else { self = .unknown; return }
        // The service line is 5.485 m inside the baseline.
        if depth <= -5.485 { self = .net } else if depth <= 0 { self = .inside } else { self = depth <= 1 ? .baseline : .deep }
    }

    var title: String {
        switch self {
        case .net: return "Gần lưới"
        case .inside: return "Trong sân"
        case .baseline: return "Sát vạch cuối"
        case .deep: return "Sau vạch hơn 1 m"
        case .unknown: return "Không có vị trí"
        }
    }
}

/// One line of the review list: the model's stroke with the player's own label, result and place on court.
struct StrokeItem: Identifiable, Equatable, Hashable, Sendable {
    var id: String
    var tWatch: Double
    var tVideo: Double?
    var kind: StrokeKind
    var modelKind: StrokeKind?
    var confidence: Double
    /// `nil` when the Watch was not on the racket hand: its rotation is then not the swing.
    var peakDPS: Double?
    var minute: Double
    var outcome: ShotOutcome?
    var depth: Double?
    var runMPS: Double?
    /// Folded to one end, because players change ends: see `HeatMap.fold`.
    var place: Point2?
    /// Beyond the net, where running cannot be measured.
    var isFar = false
    var isCorrected: Bool
    /// The player tapped Mark on the Watch right after it.
    var isMarked = false
    var isAdded: Bool { modelKind == nil }
    var zone: CourtZone { CourtZone(depth: depth) }

    static func == (a: StrokeItem, b: StrokeItem) -> Bool {
        a.id == b.id && a.kind == b.kind && a.outcome == b.outcome && a.isCorrected == b.isCorrected && a.tVideo == b.tVideo
            && a.depth == b.depth && a.peakDPS == b.peakDPS
    }

    func hash(into hasher: inout Hasher) { hasher.combine(id) }

    static func build(_ bundle: SessionBundle, rows: [ShotRow]) -> [StrokeItem] {
        let events = Dictionary(bundle.events.map { ($0.eventID, $0) }, uniquingKeysWith: { first, _ in first })
        let model = Dictionary((bundle.strokes?.strokes ?? []).map { ($0.eventID, $0.kind) }, uniquingKeysWith: { first, _ in first })
        let marked = Marks.strokes(bundle, rows: rows)
        let labelled = Set(bundle.labels.map(\.eventID))
        let seen = bundle.positions.compactMap { record in record.point.map { (t: record.tVideo, point: $0) } }.sorted { $0.t < $1.t }
        let times = seen.map(\.t)
        let track = TrackSmoother.smooth(t: times, points: seen.map(\.point))
        return rows.compactMap { row in
            guard let event = events[row.eventID] else { return nil }
            // `ShotRow` keeps only the depth; the map also needs the sideways place.
            let place = event.tVideo.flatMap { TrackSmoother.position(at: $0, t: times, points: track) }
            return StrokeItem(id: row.eventID, tWatch: event.tWatch, tVideo: event.tVideo, kind: row.kind, modelKind: model[row.eventID],
                              confidence: event.confidence, peakDPS: bundle.info.measuresSwing ? row.swingDPS : nil, minute: row.minute, outcome: row.outcome,
                              depth: row.depthM, runMPS: row.runMPS, place: place.map(HeatMap.fold),
                              isFar: place.map { Court.isFar(x: $0.x) } ?? false, isCorrected: labelled.contains(row.eventID),
                              isMarked: marked.contains(row.eventID))
        }
    }

    /// Peaks that are not strokes, by the model or by the player, so a wrong rejection can be undone.
    static func rejected(_ bundle: SessionBundle) -> [StrokeItem] {
        let labels = Dictionary(bundle.labels.map { ($0.eventID, $0) }, uniquingKeysWith: { $1 })
        return (bundle.strokes?.strokes ?? []).compactMap { event in
            let label = labels[event.eventID]
            guard label?.deleted == true || (label?.kind ?? event.kind) == .none else { return nil }
            return StrokeItem(id: event.eventID, tWatch: event.tWatch, tVideo: event.tVideo, kind: .none, modelKind: event.kind,
                              confidence: event.confidence, peakDPS: bundle.info.measuresSwing ? event.peakDPS : nil, minute: (event.tWatch - bundle.startT) / 60,
                              isCorrected: label != nil)
        }
    }
}
