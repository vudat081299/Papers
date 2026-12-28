import Foundation
import TennisCore

enum SyncFailure: String, Codable, Equatable, Sendable {
    case noClaps, clapsDisagree, noVideoSound
}

/// What the two devices know about each other's clock, and why no match was found.
enum SyncResolver {
    /// The first sample and the first frame, and the real time of each clock where it is known.
    struct Starts: Sendable {
        var watch: Double
        var video: Double
        var watchClock: Double?
        var videoClock: ClockAnchor?
    }

    static func resolve(watchClaps: [[Double]], videoClaps: [[Double]], watchStrokes: [Double], videoHits: [Double],
                        starts: Starts) -> (record: SyncRecord, failure: SyncFailure?) {
        let known = starts.watchClock.flatMap { watch in starts.videoClock.map { watch - $0.offset } }
        let record = ClockSync.resolve(watchClaps: watchClaps, videoClaps: videoClaps, watchStrokes: watchStrokes, videoHits: videoHits,
                                       expected: known ?? starts.video - starts.watch, knowsRealTime: known != nil)
        guard record.status == .failed else { return (record, nil) }
        if !watchClaps.isEmpty, !videoClaps.isEmpty { return (record, .clapsDisagree) }
        return (record, videoHits.isEmpty ? .noVideoSound : .noClaps)
    }
}
