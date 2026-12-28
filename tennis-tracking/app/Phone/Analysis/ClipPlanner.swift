import Foundation

struct ClipRange: Equatable, Sendable {
    var start: Double
    var end: Double
    var eventIDs: [String]
    var duration: Double { end - start }
    var span: ClosedRange<Double> { start...max(start, end) }
}

/// Clips are time ranges into the original video; nothing is cut out or copied.
enum ClipPlanner {
    static let before = 2.0
    static let after = 2.0

    /// The clip of one stroke, inside a video that lasts `duration`. `nil` when the stroke is outside the video.
    static func clip(id: String, at time: Double, duration: Double) -> ClipRange? {
        guard time >= 0, time <= duration else { return nil }
        return ClipRange(start: max(0, time - before), end: min(duration, time + after), eventIDs: [id])
    }

    /// Overlapping clips become one range that still names every stroke in it.
    static func merged(_ strokes: [(id: String, time: Double)], duration: Double) -> [ClipRange] {
        strokes.sorted { $0.time < $1.time }
            .compactMap { clip(id: $0.id, at: $0.time, duration: duration) }
            .reduce(into: []) { result, next in
                if let last = result.last, next.start <= last.end {
                    result[result.count - 1].end = max(last.end, next.end)
                    result[result.count - 1].eventIDs += next.eventIDs
                } else {
                    result.append(next)
                }
            }
    }
}
