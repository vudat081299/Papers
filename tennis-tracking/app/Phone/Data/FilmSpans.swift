import Foundation
import TennisCore

/// Stretches of a session that are really in the film. Between them the camera stood still, or a rest was left out.
struct FilmSpans: Equatable, Sendable {
    /// Pictures lost to a busy phone leave shorter gaps than this.
    static let longestPause = 0.5
    /// In a film whose rests or empty courts have few pictures, one a second at least.
    static let longestThinPause = 1.6

    /// On the clock of the frames, in time order.
    let spans: [ClosedRange<Double>]

    init(frames: [Double], keeps: FilmRecord.Keeps? = nil) {
        let longestPause = keeps == .thinned ? Self.longestThinPause : Self.longestPause
        var spans: [ClosedRange<Double>] = []
        guard var start = frames.first else {
            self.spans = []
            return
        }
        var last = start
        for time in frames.dropFirst() {
            if time - last > longestPause {
                spans.append(start...last)
                start = time
            }
            last = max(last, time)
        }
        self.spans = spans + [start...last]
    }

    var holes: [ClosedRange<Double>] { zip(spans, spans.dropFirst()).map { $0.upperBound...$1.lowerBound } }
    var seconds: Double { spans.reduce(0) { $0 + $1.upperBound - $1.lowerBound } }

    /// `reach`: this far from a picture still counts.
    func contains(_ time: Double, reach: Double = 0) -> Bool {
        let next = spans.partitioningIndex { $0.upperBound + reach >= time }
        return next < spans.count && spans[next].lowerBound - reach <= time
    }

    /// The parts of a stretch that are in the film.
    func parts(of range: ClosedRange<Double>) -> [ClosedRange<Double>] {
        spans.filter { $0.overlaps(range) }.map { $0.clamped(to: range) }.filter { $0.upperBound > $0.lowerBound }
    }
}
