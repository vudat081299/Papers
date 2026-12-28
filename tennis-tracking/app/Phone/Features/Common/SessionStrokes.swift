import Foundation

/// Some strokes of one session: enough to name them on a button and to open them.
struct SessionStrokes: Identifiable, Hashable, Sendable {
    /// The session.
    let id: String
    let date: Date?
    let count: Int

    var day: String { date.map { "buổi " + Format.shortDay($0) } ?? "buổi cũ" }
}
