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
    /// What the strokes of the list have in common, as it was when the screen opened.
    private let name: String

    init(review: ReviewModel, ids: [String], start: String) {
        self.review = review
        self.ids = ids
        index = ids.firstIndex(of: start) ?? 0
        name = Self.name(of: ids.compactMap(review.item))
    }

    var item: StrokeItem? { ids.indices.contains(index) ? review.item(ids[index]) : nil }
    var items: [StrokeItem] { ids.compactMap(review.item) }
    var title: String { "\(name) \(index + 1) trên \(ids.count)" }

    static func name(of items: [StrokeItem]) -> String {
        guard let first = items.first else { return "Cú" }
        if first.kind == .none { return "Nhịp bị loại" }
        if items.allSatisfy({ $0.outcome?.isMiss == true }) { return "Cú hỏng" }
        if items.allSatisfy(\.isMarked) { return "Cú đánh dấu" }
        return first.kind != .unknown && items.allSatisfy { $0.kind == first.kind } ? first.kind.shortTitle : "Cú"
    }

    func canMove(by step: Int) -> Bool { ids.indices.contains(index + step) }
    func move(by step: Int) { if canMove(by: step) { index += step } }
    func go(to id: String) { if let place = ids.firstIndex(of: id) { index = place } }

    /// A first result moves on to the next stroke. A corrected one stays, so that the change can be seen.
    func choose(_ outcome: ShotOutcome) async {
        guard chosen == nil, let item else { return }
        guard item.outcome == nil else { return await review.setOutcome(outcome, for: item) }
        chosen = outcome
        await review.setOutcome(outcome, for: item)
        try? await Task.sleep(for: OutcomeWalk.pause)
        chosen = nil
        if review.error == nil, self.item?.id == item.id { advance() }
    }

    func clearResult() async {
        if let item { await review.setOutcome(nil, for: item) }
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

    private func advance() { if canMove(by: 1) { move(by: 1) } else { isDone = true } }
}
