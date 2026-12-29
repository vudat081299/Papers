import Foundation
import TennisCore

/// Everything the live screen says at one moment.
struct LiveState: Equatable {
    enum Stage: Equatable {
        /// Nothing records. `problem`: why the last try failed.
        case ready(problem: String?)
        case opening
        case playing
        /// Stop was pressed and the Watch has not confirmed it.
        case stopping
        /// The recording is over; its last files are on their way.
        case receiving(received: Int, total: Int?)
        case finished
    }

    var stage: Stage
    var signal = LiveSignal.waiting
    /// The Watch would hear a request now.
    var isReachable = true
    var latest: LiveHit?
    var strokes = 0
    /// The Watch had been recording before this screen was opened, so `strokes` is not all of them.
    var joinedLate = false
    var bpm: Int?
    /// Of the recording.
    var seconds: Double?
    var measuresSwing = true
    /// `nil`: this app has no server.
    var web: LiveWeb?
    /// The numbers come from the simulator.
    var isMadeUp = false

    // MARK: Words

    var strokesCaption: String { joinedLate ? "cú từ lúc mở" : "cú" }

    /// The large words while there is no stroke to show.
    var waiting: String { signal == .waiting ? "Đang nối với Watch…" : "Đánh một cú" }

    /// Under the last stroke.
    var remark: String? {
        guard !measuresSwing else { return nil }
        return "Watch không ở tay cầm vợt nên không có tốc độ vung."
    }

    var transfer: (title: String, detail: String)? {
        switch stage {
        case .stopping where !isReachable: return ("Chưa dừng được Watch", "Đang mất sóng. Watch sẽ dừng khi nối lại, hoặc bấm Stop ngay trên Watch.")
        case .stopping: return ("Đang dừng Watch…", "Watch đóng bản ghi rồi gửi nốt phần cuối.")
        case .receiving(let received, let total):
            return ("Đang nhận nốt từ Watch", total.map { "Đã nhận \(received) trên \($0) phần." } ?? "Để hai máy gần nhau.")
        case .finished: return ("Đã nhận đủ buổi này", "Không mất mẫu nào trên đường gửi.")
        default: return nil
        }
    }

    var share: Double? {
        switch stage {
        case .receiving(let received, let total?) where total > 0: return min(1, Double(received) / Double(total))
        case .finished: return 1
        default: return nil
        }
    }
}

/// How the live way from the Watch is doing. Losing it loses nothing: the files bring every sample.
enum LiveSignal: Equatable {
    /// Nothing has come yet.
    case waiting
    case good
    /// Back again, with this many seconds missing in the picture.
    case recovered(Int)
    /// Nothing for this many seconds.
    case lost(Int)

    /// Longer than the pauses between two packets, even when one of them is late.
    static let lostAfter = 2.0
    /// How long a loss is still worth a word.
    static let recoveredFor = 8.0

    /// `heardAt`, `openedAt`, `now` on one clock. `hole`: the last stretch of samples that did not come, and when that was noticed.
    init(heardAt: Double?, openedAt: Double, hole: (seconds: Double, at: Double)?, now: Double) {
        guard let heardAt else {
            self = now - openedAt < 10 ? .waiting : .lost(Int(now - openedAt))
            return
        }
        let silence = now - heardAt
        if silence >= Self.lostAfter {
            self = .lost(Int(silence))
        } else if let hole, hole.seconds >= 1, now - hole.at < Self.recoveredFor {
            self = .recovered(Int(hole.seconds.rounded()))
        } else {
            self = .good
        }
    }

    var text: String {
        switch self {
        case .waiting: return "Đang nối với Watch"
        case .good: return "Trực tiếp"
        case .recovered(let seconds): return "Đã nối lại. \(seconds) giây thiếu sẽ tới bằng file."
        case .lost(let seconds): return "Mất sóng \(seconds) giây. Phần thiếu sẽ tới bằng file."
        }
    }
}
