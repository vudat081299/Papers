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

    struct KindCount: Equatable {
        let kind: StrokeKind
        let count: Int
    }

    var stage: Stage
    var signal = LiveSignal.waiting
    /// `nil` before there is a picture.
    var delay: LiveDelay?
    /// The Watch would hear a request now.
    var isReachable = true
    var latest: LiveHit?
    var strokes = 0
    /// The same strokes by kind, in the order of the buttons; one that nobody could name is `.unknown`.
    var kinds: [KindCount] = []
    /// The Watch had been recording before this screen was opened, so `strokes` is not all of them.
    var joinedLate = false
    var bpm: Int?
    /// Of the recording.
    var seconds: Double?
    var measuresSwing = true
    /// What spoils the recording on the Watch.
    var trouble: String?
    /// `nil`: this app has no server.
    var web: LiveWeb?
    /// The numbers come from the simulator.
    var isMadeUp = false

    // MARK: Words

    var strokesCaption: String { joinedLate ? "cú từ lúc mở" : "cú" }

    /// The large words while there is no stroke to show.
    var waiting: String {
        switch signal {
        case .waiting: return "Đang chờ số đo từ Watch…"
        case .lost: return "Đưa iPhone lại gần Watch"
        case .stopped: return "Mở app trên Watch để ghi tiếp"
        case .good, .late, .recovered: return "Đánh một cú"
        }
    }

    /// Above the curve: what it is, or what becomes of the hole in it.
    var curveCaption: String {
        switch signal {
        case .lost, .recovered: return "Phần thiếu Watch sẽ gửi sau"
        case .stopped: return "Mở app trên Watch để ghi tiếp"
        case .waiting, .good, .late: return "Cổ tay xoay, \(Int(LiveScale.seconds)) giây gần nhất" + (delay.map { ", \($0.text)" } ?? "")
        }
    }

    /// Under the last stroke.
    var remark: String? {
        if let trouble { return trouble }
        guard !measuresSwing else { return nil }
        return "Watch không ở tay cầm vợt nên không có tốc độ vung."
    }

    var transfer: (title: String, detail: String)? {
        switch stage {
        case .stopping where !isReachable: return ("Chưa dừng được Watch", "Đang mất sóng. Watch dừng ngay khi nối lại; muốn nhanh thì bấm Stop trên Watch.")
        case .stopping: return ("Đang dừng Watch…", "Watch đóng bản ghi rồi gửi nốt phần cuối sang iPhone.")
        case .receiving(let received, let total):
            return ("Đang nhận nốt từ Watch", (total.map { "Đã nhận \(received) trên \($0) phần. " } ?? "") + "Để hai máy gần nhau. Đóng màn này thì phần còn lại vẫn tới.")
        case .finished: return ("Đã nhận đủ buổi này", "Đủ cả những đoạn mất sóng lúc đang xem.")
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
    /// The next packet should be here, and the picture has nothing more to draw. One packet may well get lost.
    case late
    /// Back again, with this many seconds missing in the picture.
    case recovered(Int)
    /// Nothing for this many seconds.
    case lost(Int)
    /// The Watch says that it does not record, but its session is still open there.
    case stopped

    /// How long a loss is still worth a word.
    static let recoveredFor = 8.0

    /// `heardAt`, `openedAt`, `now` on one clock. `hole`: the last stretch of samples that did not come, and when that was noticed.
    init(heardAt: Double?, openedAt: Double, hole: (seconds: Double, at: Double)?, every: LiveInterval, now: Double) {
        guard let heardAt else {
            self = now - openedAt < max(10, 3 * every.seconds) ? .waiting : .lost(Int(now - openedAt))
            return
        }
        let silence = now - heardAt
        // Longer than the pause around one packet that did not come.
        if silence >= max(2, 2 * every.seconds + 1) {
            self = .lost(Int(silence))
        } else if every != .fifth, silence >= 1.5 * every.seconds {
            self = .late
        } else if let hole, hole.seconds >= 1, now - hole.at < Self.recoveredFor {
            self = .recovered(Int(hole.seconds.rounded()))
        } else {
            self = .good
        }
    }

    var text: String {
        switch self {
        case .waiting: return "Watch đang ghi"
        case .good: return "Trực tiếp"
        case .late: return "Đang chờ Watch"
        case .recovered(let seconds): return "Đã nối lại, hở \(seconds) giây"
        case .lost(let seconds): return "Mất sóng \(seconds) giây"
        case .stopped: return "Đang chờ Watch ghi tiếp"
        }
    }
}
