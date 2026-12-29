import Foundation
import TennisCore

/// What the Watch measured at the moment of the video on screen.
struct Moment: Equatable, Sendable {
    /// `nil` when there is no number near this moment.
    var bpm: Int?
    var dps: Double?
    /// Seconds from the start of the session.
    var second: Double
}

/// Goes from the time of the video to the numbers of the Watch.
struct MomentReader: Equatable, Sendable {
    /// Whether the session has the number at all; without it the place for it is not shown.
    let hasHeart: Bool
    let hasSwing: Bool
    private let sync: SyncRecord
    private let videoStart: Double
    private let startT: Double
    private let heart: [HeartReading]

    /// `nil` while the clocks of the two devices are not matched.
    init?(_ bundle: SessionBundle) {
        guard let sync = bundle.sync, sync.status != .failed, let videoStart = bundle.videoStart else { return nil }
        self.sync = sync
        self.videoStart = videoStart
        startT = bundle.startT
        heart = bundle.manifest?.heart ?? []
        hasHeart = !heart.isEmpty
        hasSwing = bundle.swingPlace != nil
    }

    /// `time`: movie seconds. `curve`: the one under the video, which holds the wrist speed around this time.
    func at(_ time: Double, on curve: ClipCurve?) -> Moment {
        let watch = sync.toWatch(videoStart + time)
        return Moment(bpm: HeartRate.at(watch, in: heart), dps: hasSwing ? curve?.speed(at: time) : nil, second: watch - startT)
    }

    func spoken(_ moment: Moment) -> String {
        var words: [String] = []
        if hasHeart { words.append(moment.bpm.map { "nhịp tim \($0)" } ?? "không có nhịp tim") }
        if hasSwing { words.append(moment.dps.map { "cổ tay xoay \(Format.number($0)) độ mỗi giây" } ?? "không có tốc độ cổ tay") }
        return (words + ["phút \(Format.clock(moment.second))"]).joined(separator: ", ")
    }
}
