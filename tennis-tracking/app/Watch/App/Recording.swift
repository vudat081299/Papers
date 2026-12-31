import Foundation
import TennisCore

/// The session being recorded, from the press of Start until its files are closed.
struct Recording {
    var info: SessionInfo
    /// `nil` until the first samples are here.
    var startedAt: Date?
    var progress = RecordingProgress()
    /// In session time.
    var marks: [Double] = []
    var cameraWarning: PhoneState.Warning?
    /// The iPhone's Stop came while the recording was still starting.
    var stopAsked = false
    /// A write that failed before the recording was announced as started.
    var earlyFailure: RecorderProblem?
    var hasWarnedBattery = false
    var hasToldMoved = false
    var paused = PausedPlay()
    var isStalled: Bool { progress.secondsWithoutSamples > RecorderLimits.stallSeconds }

    /// In session time.
    var recentSwings: RecentSwings? {
        guard info.measuresSwing, let until = progress.swingsUntil else { return nil }
        return RecentSwings(progress.swings, until: until)
    }

    var summary: PlaySummary { PlaySummary(progress: progress, marks: marks, measuresSwing: info.measuresSwing) }

    /// Returns `true` when the samples have just stopped coming.
    mutating func take(_ new: RecordingProgress) -> Bool {
        let wasStalled = isStalled
        progress = new
        return isStalled && !wasStalled
    }
}

/// The session that has just ended, for its last picture.
struct FinishedSession {
    let id: String
    let summary: PlaySummary
    /// Stop was pressed on the iPhone.
    var isByPhone = false
}
