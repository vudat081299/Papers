import Foundation
import TennisCore

extension WatchStatus {
    /// What the iPhone is told every few seconds. `now`: this moment in session time. `last`: the session that can go on.
    @MainActor
    init(phase: WatchModel.Phase, recording: Recording?, problem: RecorderProblem?, battery: Double?, queued: Int, now: Double?,
         last: LastSession?, troubles: [WatchTrouble]) {
        let state: WatchState
        switch phase {
        case .launching, .ready: state = problem == nil ? .ready : .failed
        case .starting: state = .starting
        case .recording: state = .recording
        case .saving: state = .saving
        }
        let progress = recording?.progress ?? RecordingProgress()
        self.init(sessionID: recording?.info.sessionID ?? "", state: state, sampleCount: progress.sampleCount,
                  rateHz: phase == .recording ? progress.rateHz : 0, battery: battery ?? -1, queued: queued,
                  wrist: DeviceStatus.wrist, problem: problem?.message ?? "")
        if phase == .recording, let now { swings = recording?.recentSwings?.moved(by: Date().timeIntervalSince1970 - now) }
        self.troubles = troubles
        if phase == .recording, progress.gapCount > 0 { gaps = WatchGaps(count: progress.gapCount, seconds: progress.gapSeconds) }
        if state == .ready || state == .failed { lastSession = last?.info.sessionID }
    }
}
