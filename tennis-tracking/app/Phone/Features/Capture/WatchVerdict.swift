import Foundation
import TennisCore

/// What the phone may claim about the Watch while it films. Anything not confirmed by the Watch itself is not a recording.
enum WatchVerdict: Equatable, Sendable {
    case recording
    /// It records under its own id; the two are joined afterwards.
    case separate(String)
    /// It was recording, or about to, when it was last heard. Nobody knows about now.
    case lost
    /// The text says why, or what to do.
    case notRecording(String)

    /// `status`: the last one received since this recording started, `nil` when there was none.
    static func judge(status: WatchStatus?, isFresh: Bool, availability: WatchLink.Availability, sessionID: String,
                      problem: String?) -> WatchVerdict {
        if let status, status.state == .recording, !status.sessionID.isEmpty {
            guard isFresh else { return .lost }
            return status.sessionID == sessionID ? .recording : .separate(status.sessionID)
        }
        if !isFresh, status?.state == .starting { return .lost }
        switch availability {
        case .unsupported: return .notRecording("Máy này không dùng được với Apple Watch.")
        case .notPaired: return .notRecording("Chưa ghép đôi Apple Watch với iPhone này.")
        case .appMissing: return .notRecording("iPhone chưa thấy app trên Watch. Mở app Tennis Tracking trên Watch; chưa cài thì cài trong app Watch trên iPhone.")
        case .unreachable, .reachable: break
        }
        if isFresh, let status {
            if !status.problem.isEmpty { return .notRecording(status.problem) }
            switch status.state {
            case .starting: return .notRecording("Watch đang bắt đầu…")
            case .saving: return .notRecording("Watch đang đóng bản ghi.")
            case .ready, .failed, .recording: return .notRecording(problem ?? "App trên Watch đang mở nhưng không ghi.")
            }
        }
        return .notRecording(problem ?? "Chưa liên lạc được với Watch. Hãy mở app Tennis Tracking trên Watch.")
    }

    /// The Watch only obeys a Stop for the session it records, which is its own when it was started first.
    static func idsToStop(status: WatchStatus?, isFresh: Bool, sessionID: String) -> [String] {
        guard isFresh, let status, status.state == .recording, !status.sessionID.isEmpty, status.sessionID != sessionID else { return [sessionID] }
        return [sessionID, status.sessionID]
    }

    var hasRecording: Bool {
        switch self {
        case .recording, .separate: return true
        case .lost, .notRecording: return false
        }
    }
}

extension WatchLink.Availability {
    /// One that could record, whether it answers now or not.
    var hasWatch: Bool {
        switch self {
        case .unsupported, .notPaired, .appMissing: return false
        case .unreachable, .reachable: return true
        }
    }
}
