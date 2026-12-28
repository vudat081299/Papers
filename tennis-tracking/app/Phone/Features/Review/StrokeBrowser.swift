import Foundation
import Observation
import TennisCore

/// One stroke after another out of a list, with what the player does to each.
@MainActor
@Observable
final class StrokeBrowser {
    let review: ReviewModel
    /// Fixed when the screen opens, so correcting a kind does not make the stroke jump out of a filtered list.
    private(set) var ids: [String]
    private(set) var index: Int
    /// The result just tapped; its button stays filled for a moment before the next stroke comes.
    private(set) var chosen: ShotOutcome?
    /// The player went past the last stroke.
    private(set) var isDone = false

    init(review: ReviewModel, ids: [String], start: String) {
        self.review = review
        self.ids = ids
        index = ids.firstIndex(of: start) ?? 0
    }

    var item: StrokeItem? { ids.indices.contains(index) ? review.item(ids[index]) : nil }
    var hasPrevious: Bool { index > 0 }
    var hasNext: Bool { index + 1 < ids.count }

    func previous() { if hasPrevious { index -= 1 } }
    func next() { if hasNext { index += 1 } }

    /// A first result moves on to the next stroke. A corrected one stays, so that the change can be seen; tapping it again clears it.
    func choose(_ outcome: ShotOutcome) async {
        guard chosen == nil, let item else { return }
        guard item.outcome == nil else { return await review.setOutcome(item.outcome == outcome ? nil : outcome, for: item) }
        chosen = outcome
        await review.setOutcome(outcome, for: item)
        try? await Task.sleep(for: OutcomeWalk.pause)
        chosen = nil
        if review.error == nil, self.item?.id == item.id { advance() }
    }

    func rename(_ kind: StrokeKind) async {
        if let item { await review.setKind(kind, for: [item]) }
    }

    func reject() async {
        guard let item else { return }
        await review.reject(item)
        guard review.error == nil else { return }
        // Nothing is left of a stroke added by hand, so there is nothing to come back to: the next one takes its place.
        if item.isAdded, let place = ids.firstIndex(of: item.id) {
            ids.remove(at: place)
            isDone = index >= ids.count
        } else {
            advance()
        }
    }

    private func advance() { if hasNext { next() } else { isDone = true } }
}
