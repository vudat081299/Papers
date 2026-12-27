import Foundation
import TennisCore

struct StrokeFilter: Equatable, Hashable, Sendable {
    enum Result: Hashable, Sendable {
        case recorded(ShotOutcome)
        case missing
    }

    var kinds: Set<StrokeKind> = []
    var zones: Set<CourtZone> = []
    var results: Set<Result> = []
    var onlyMarked = false
    /// Minutes from the start of the session.
    var minutes: ClosedRange<Double>?
    var cell: HeatMap.Cell?
    /// A fixed group of strokes, for a number that was tapped.
    var ids: Set<String>?

    var isEmpty: Bool { self == StrokeFilter() }

    var activeCount: Int {
        [!kinds.isEmpty, !zones.isEmpty, !results.isEmpty, onlyMarked, minutes != nil, cell != nil, ids != nil].filter { $0 }.count
    }

    func matches(_ item: StrokeItem) -> Bool {
        if !kinds.isEmpty, !kinds.contains(item.kind) { return false }
        if !zones.isEmpty, !zones.contains(item.zone) { return false }
        if !results.isEmpty, !results.contains(item.outcome.map(Result.recorded) ?? .missing) { return false }
        if onlyMarked, !item.isMarked { return false }
        if let minutes, !minutes.contains(item.minute) { return false }
        if let cell, item.place.map(HeatMap.Cell.init(containing:)) != cell { return false }
        if let ids, !ids.contains(item.id) { return false }
        return true
    }

    func apply(_ items: [StrokeItem]) -> [StrokeItem] { items.filter(matches) }
}
