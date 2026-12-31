import Foundation
import TennisCore

/// How often strokes of one group were missed.
struct MissRate: Equatable, Hashable, Identifiable, Sendable {
    let title: String
    let strokes: Int
    /// Counted out loud while there are too few strokes for a share.
    let misses: Int
    let share: Double?
    /// Where its missed strokes can be watched.
    var route: AnswersRoute?
    var id: String { title }

    init(_ title: String, strokes: Int, misses: Int) {
        (self.title, self.strokes, self.misses) = (title, strokes, misses)
        share = strokes < TennisConfig.adviceMinStrokes ? nil : Double(misses) / Double(strokes)
    }

    /// A share that is more than a count, for example one with other differences taken out.
    init(_ title: String, strokes: Int, share: Double, route: AnswersRoute? = nil) {
        (self.title, self.strokes, self.route) = (title, strokes, route)
        misses = Int((share * Double(strokes)).rounded())
        self.share = share
    }

    var text: String { share.map { "\(Format.percent($0)) của \(Format.count(strokes)) cú" } ?? "\(misses) trên \(strokes) cú" }
}

/// Miss rates of the four standing places, of one kind of stroke.
struct ZoneMisses: Equatable, Sendable {
    let kind: StrokeKind
    let places: [MissRate]

    /// `nil` when no stroke has both a place and a clear result.
    init?(_ kind: StrokeKind, _ strokes: [(zone: StandingZone?, outcome: ShotOutcome?)]) {
        self.kind = kind
        places = StandingZone.allCases.compactMap { zone in
            let known = strokes.filter { $0.zone == zone }.compactMap { $0.outcome?.isMiss }
            return known.isEmpty ? nil : MissRate(zone.title, strokes: known.count, misses: known.filter { $0 }.count)
        }
        if places.isEmpty { return nil }
    }
}

extension ZoneMisses {
    /// Whoever scores only a few strokes picks the misses, so nearly all that are due must have a result.
    init?(_ kind: StrokeKind, of items: [StrokeItem]) {
        let own = items.filter { $0.kind == kind }
        guard Double(own.filter { $0.outcome != nil }.count) >= TennisConfig.adviceScored * Double(own.filter(\.isDue).count) else { return nil }
        self.init(kind, own.map { ($0.zone, $0.outcome) })
    }
}
