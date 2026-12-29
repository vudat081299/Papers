import Foundation
import TennisCore

/// The swings that one swing is seen among: the last few of its kind, and what is usual for the kind in this session.
struct SwingCompany: Equatable, Sendable {
    /// More lines than this hide the one that matters.
    static let most = 5

    /// The oldest first.
    let earlier: [Swing]
    /// The middle half at every point of the curves, as in the numbers above them. Empty with too few strokes to call anything usual.
    let low: [Double?]
    let high: [Double?]

    var hasUsual: Bool { !low.isEmpty }

    /// `session`: all of the kind in the session of the stroke; `before`: the last ones of earlier sessions. Both in time order.
    /// `nil` when there is nothing to compare with.
    init?(of item: StrokeItem, session: [Swing], before: [Swing]) {
        earlier = (before + session.filter { $0.id != item.id && $0.tWatch < item.tWatch }).suffix(Self.most)
        let usual = SwingCurve.usual(session.map(\.curve))
        low = usual?.low ?? []
        high = usual?.high ?? []
        if earlier.isEmpty, usual == nil { return nil }
    }

    /// The slowest and the fastest of the earlier ones.
    var peaks: ClosedRange<Double>? {
        let all = earlier.map(\.peakDPS)
        return all.min().flatMap { low in all.max().map { low...$0 } }
    }
}

/// Finds the company of a stroke, and remembers it while the player goes from stroke to stroke.
@MainActor
final class SwingHistory {
    private let repository: SessionRepository
    private var file: CurveFile?
    private var before: [StrokeKind: [Swing]] = [:]

    init(repository: SessionRepository) { self.repository = repository }

    func company(of item: StrokeItem, in bundle: SessionBundle) async -> SwingCompany? {
        guard item.kind != .none, item.kind != .unknown, let place = bundle.swingPlace else { return nil }
        if file?.holds(bundle.namedStrokes.map(\.stroke)) != true { file = await repository.curves(bundle) }
        guard let file else { return nil }
        let session = bundle.swings(of: item.kind, in: file)
        let missing = SwingCompany.most - session.filter { $0.tWatch < item.tWatch }.count
        return SwingCompany(of: item, session: session, before: missing > 0 ? await earlier(item.kind, at: place, bundle.info) : [])
    }

    private func earlier(_ kind: StrokeKind, at place: SwingPlace, _ info: SessionInfo) async -> [Swing] {
        if let known = before[kind] { return known }
        let found = await repository.swings(of: kind, at: place, before: info, count: SwingCompany.most)
        // The player went on to another stroke before the search was over.
        if !Task.isCancelled { before[kind] = found }
        return found
    }
}
