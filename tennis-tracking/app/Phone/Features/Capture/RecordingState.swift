import Foundation
import TennisCore

/// Everything the screen shows from Start until the film is closed.
struct RecordingState: Equatable, Sendable {
    enum Stage: Sendable { case starting, filming, finishing }

    var stage = Stage.filming
    var startedAt: Date?
    var pause: CameraPause?
    var watch: WatchVerdict
    var watchHasRecorded = true
    /// The Watch had time to answer, and the alarm has sounded.
    var isWatchMissing = false
    var isCallingWatch = false
    /// Claps count only from here on.
    var watchSince: Date?
    var isOnWrongWrist = false
    var block: BlockCue?

    var warning: String?
    /// 0…1
    var battery: Double?
    var minutesLeft: Double?
    var droppedFrames = 0

    var signal: CourtSignal {
        CourtSignal(pause: pause, watch: watch, hasRecorded: watchHasRecorded, isMissing: isWatchMissing)
    }

    var title: String {
        switch stage {
        case .starting: return "Đang bắt đầu…"
        case .finishing: return "Đang đóng file video…"
        case .filming: return pause == nil ? "Đang quay" : "Camera đang dừng"
        }
    }

    /// Long enough to walk back to the phone, short enough not to stay in the way.
    func asksForClaps(at now: Date) -> Bool { watchSince.map { now.timeIntervalSince($0) < 60 } ?? false }
}
