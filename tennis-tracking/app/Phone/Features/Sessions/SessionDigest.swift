import Foundation
import TennisCore

/// What the row of an earlier session says about its results.
struct SessionDigest: Equatable, Sendable {
    /// Strokes that can be watched and have no result.
    let open: Int
    /// Of the kind with the most results; `nil` when no kind has enough of them.
    let rate: KindRate?

    /// Results that are missing come first: they are what the player can change.
    var text: String? { remaining ?? words(\.shortTitle) }
    var spoken: String? { remaining ?? words(\.title) }

    private var remaining: String? { open > 0 ? "còn \(open) cú chưa chấm" : nil }

    private func words(_ name: (StrokeKind) -> String) -> String? {
        rate.flatMap { rate in rate.share.map { "\(name(rate.kind).lowercased()) vào \(Format.percent($0))" } }
    }
}

extension SessionDigest {
    init(_ session: SessionRows) {
        self.init(open: OutcomeQueue.ground(session.filmedRows).count, rate: session.rates.first { $0.share != nil })
    }
}
