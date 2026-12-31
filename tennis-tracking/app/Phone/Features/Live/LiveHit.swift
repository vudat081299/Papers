import TennisCore

/// A stroke on the live screen, from its first peak on.
struct LiveHit: Equatable, Sendable, Identifiable {
    var id: Double
    /// Session time.
    var t: Double
    /// `nil`: no name yet, or none to be had because samples are missing. `StrokeKind.none`: a swing the model does not take for a stroke.
    var kind: StrokeKind?
    var confidence: Double?
    /// `nil` when the Watch is not on the racket hand.
    var peakDPS: Double?
    /// Nothing about it changes any more.
    var isSettled: Bool

    /// Out of a swing at nothing no stroke is made, but whoever swung wants to see it.
    var isStroke: Bool { kind != StrokeKind.none }

    var title: String {
        switch kind {
        case nil: return "Cú"
        case StrokeKind.none?: return "Vung vợt"
        case .unknown?: return "Chưa rõ loại"
        case let kind?: return kind.title
        }
    }

    /// For the mark: whatever has no kind of its own has the same one.
    var shape: StrokeKind { kind ?? .unknown }
    var hasKind: Bool { ![nil, StrokeKind.none, .unknown].contains(kind) }

    func web(firstT: Double, clockOffset: Double) -> WebLive.Stroke {
        WebLive.Stroke(id: id, t: t, firstT: firstT, clockOffset: clockOffset, kind: isStroke ? kind : nil, confidence: isStroke ? confidence : nil, dps: peakDPS, settled: isSettled)
    }
}

extension WebLive {
    init(info: SessionInfo, isOver: Bool, every: LiveInterval, feed: LiveFeed, hits: [LiveHit]) {
        self.init(info: info, state: isOver ? .over : .playing, every: every, feed: feed, count: hits.strokeCount,
                  strokes: hits.suffix(Self.maxStrokes).map { $0.web(firstT: feed.firstT ?? $0.t, clockOffset: feed.clockOffset ?? 0) })
    }
}

extension [LiveHit] {
    /// Only settled ones: a number that goes back would look wrong.
    var strokeCount: Int { counted.count }

    /// Of the same strokes, only the kinds that were hit.
    var kindCounts: [LiveState.KindCount] {
        let counts = Dictionary(grouping: counted, by: \.shape).mapValues(\.count)
        return (StrokeKind.playable + [.unknown]).compactMap { kind in counts[kind].map { .init(kind: kind, count: $0) } }
    }

    private var counted: [LiveHit] { filter { $0.isSettled && $0.isStroke } }
}
