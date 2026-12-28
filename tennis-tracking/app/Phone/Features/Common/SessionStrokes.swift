import Foundation

/// Some strokes of one session: enough to name them on a button and to open them.
struct SessionStrokes: Identifiable, Hashable, Sendable {
    /// The session.
    let id: String
    let date: Date?
    let count: Int
    /// With the ones already done, where `count` are the ones left to do.
    var total: Int?

    var day: String { date.map { "buổi " + Format.shortDay($0) } ?? "buổi cũ" }
    var shareDone: Double { total.map { 1 - Double(count) / Double(max(1, $0)) } ?? 0 }
}
