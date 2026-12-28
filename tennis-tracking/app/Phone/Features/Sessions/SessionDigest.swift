import Foundation
import TennisCore

/// What the row of an earlier session says about its results.
struct SessionDigest: Equatable, Sendable {
    /// Forehands that can be watched and have no result.
    let open: Int
    /// Of the forehands with a clear result; `nil` with too few of them.
    let shareIn: Double?

    init(_ session: SessionRows) {
        open = session.hasClips ? OutcomeQueue.forehands(session.rows).count : 0
        let misses = session.rows.filter { $0.kind == .forehand }.compactMap { $0.outcome?.isMiss }
        shareIn = misses.count < OutcomeTally.minForShare ? nil : Double(misses.filter { !$0 }.count) / Double(misses.count)
    }

    /// Results that are missing come first: they are what the player can change.
    var text: String? { open > 0 ? "còn \(open) cú" : shareIn.map { "vào \(Format.percent($0))" } }
    var spoken: String? { open > 0 ? "còn \(open) cú thuận tay chưa chấm" : shareIn.map { "thuận tay vào sân \(Format.percent($0))" } }
}
