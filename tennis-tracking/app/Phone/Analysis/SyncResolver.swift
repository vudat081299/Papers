import Foundation
import TennisCore

enum SyncFailure: String, Codable, Equatable, Sendable {
    case noClaps, clapsDisagree, noVideoSound
}

/// Claps first; the rhythm of the strokes only when the claps give no offset at all.
enum SyncResolver {
    /// Both clocks count from a different boot, so strokes are aligned around the start of the two recordings.
    static let strokeSearchSeconds = 600.0
    /// Chance alone matches some hits. Counted against the Watch strokes, because the video also hears the other player.
    static let minimumMatchShare = 0.5

    static func resolve(watchClaps: [[Double]], videoClaps: [[Double]], watchStrokes: [Double], videoHits: [Double],
                        watchStart: Double, videoStart: Double) -> (record: SyncRecord, failure: SyncFailure?) {
        var record = ClockSync.fit(watch: watchClaps, video: videoClaps)
        guard record.anchors.isEmpty else {
            guard record.status != .failed else { return (record, .clapsDisagree) }
            record.strokeOffsetS = ClockSync.alignStrokes(watch: watchStrokes.map(record.toVideo), video: videoHits, maxShift: 1)?.offset
            return (record, nil)
        }
        let coarse = videoStart - watchStart
        if let result = ClockSync.alignStrokes(watch: watchStrokes.map { $0 + coarse }, video: videoHits, maxShift: strokeSearchSeconds),
           Double(result.matches) >= minimumMatchShare * Double(watchStrokes.count) {
            return (SyncRecord(a: 1, b: coarse + result.offset, status: .unverified), nil)
        }
        if !watchClaps.isEmpty, !videoClaps.isEmpty { return (record, .clapsDisagree) }
        return (record, videoHits.isEmpty ? .noVideoSound : .noClaps)
    }
}
