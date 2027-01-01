import Foundation

/// What the player can ask of the analysis, or is asked by it.
enum AnalysisRequest: Equatable {
    case start, stop, skipPlaces, calibrate, matchClock, merge, doWithoutWatch, joinAgain
    case pickWearer([Double])
}

/// What a session that is still worked on tells the player: where it stands, what that means and what can be done.
/// `nil` once it is done and nothing of the film was left out.
struct AnalysisStory: Equatable {
    /// What the words depend on besides the state.
    struct Session: Equatable {
        var hasVideo = false
        /// `nil` until they are found.
        var strokes: Int?
        var isClockMatched = false
        var hasPlays = false
        /// Filmed without a Watch: only the plays are looked for.
        var isFilmOnly = false
        /// It can go on as one filmed without a Watch.
        var canDoWithoutWatch = false
        /// The whole video has been looked at; only questions are left.
        var isLocated = false
        var videoStart = 0.0
        /// Another recording of the Watch could belong to this film.
        var hasPartners = false
        var filmParts = 1
        /// Why they stay apart, `nil` while they are still to be joined.
        var apart: JoinRefusal?
        /// Room to free before they can be joined.
        var missingBytes: Int64 = 0
        /// Video time from which the lines have to be marked again, because the phone was moved.
        var unmarkedAt: Double?
    }

    struct Step: Equatable, Identifiable {
        enum Progress { case done, running, waiting }
        let kind: AnalysisStep
        let progress: Progress
        /// Under its name: what it found, or where it stands.
        let detail: String
        var id: Int { kind.rawValue }
    }

    struct Choice: Equatable {
        let title: String
        let request: AnalysisRequest
    }

    let state: AnalysisState
    let session: Session
    private let timeLeft: String?

    init?(_ state: AnalysisState, session: Session, timeLeft: String? = nil) {
        guard state != .done || session.apart != nil || session.unmarkedAt != nil else { return nil }
        self.state = state
        self.session = session
        self.timeLeft = timeLeft
    }

    // MARK: Words

    var title: String {
        switch state {
        case .waitingForWatch: return "Đang chờ dữ liệu từ Watch"
        case .noVideo where session.isFilmOnly: return "Buổi này không quay được hình nào"
        case .noVideo: return "Buổi này chỉ có dữ liệu Watch"
        case .queued: return "Đang chờ phân tích"
        case .running(.join, _): return "Đang ghép các đoạn phim"
        case .running(.sync, _): return "Đang khớp giờ hai máy"
        case .running(.detect, _): return "Đang tìm từng cú"
        case .running(.plays, _): return "Đang tìm đoạn có bóng"
        case .running(.locate, _): return "Đang tìm chỗ bạn đứng"
        case .paused: return "Đã tạm dừng phân tích"
        case .needsCalibration: return "Cần bạn đánh dấu vạch sân"
        case .needsWearer: return "Đâu là bạn?"
        case .blocked: return "Chưa khớp được giờ hai máy"
        case .failed: return "Phân tích gặp lỗi"
        case .done: return session.apart == nil ? "Máy quay đã đổi chỗ" : "Mới phân tích một phần video"
        }
    }

    var words: String { [stateWords, apartWords].compactMap { $0 }.joined(separator: " ") }

    private var apartWords: String? {
        guard let apart = session.apart else { return nil }
        let parts = "Video của buổi này gồm \(session.filmParts) đoạn"
        let longest = "bây giờ chỉ đoạn dài nhất được phân tích."
        switch apart.reason {
        case .noRoom where session.missingBytes > 0: return parts + ". Máy cần thêm \(Format.bytes(session.missingBytes)) trống để ghép; " + longest
        case .noRoom: return parts + " chưa được ghép; " + longest
        case .unreadable: return parts + ", có đoạn chưa đọc được nên chưa ghép; " + longest
        case .differs: return parts + " khác cỡ hình hay cách nén nên không ghép được; chỉ đoạn dài nhất được phân tích."
        case .overlaps: return parts + " có giờ chồng lên nhau nên không ghép được; chỉ đoạn dài nhất được phân tích."
        }
    }

    private var stateWords: String? {
        switch state {
        case .waitingForWatch: return "Để hai máy gần nhau và mở app trên Watch. Dữ liệu còn trong Watch tới khi iPhone nhận đủ."
        case .noVideo where session.isFilmOnly: return "Không có gì để xem. Bạn có thể xoá buổi này bằng nút ba chấm."
        case .noVideo: return "App vẫn tìm được cú đánh, nhưng không có hình và chỗ đứng."
        case .queued: return "App phân tích từng buổi một, khi app đang mở."
        case .running: return "Rời app thì tạm dừng, mở lại thì làm tiếp."
        case .paused: return "Phần đã làm vẫn còn. Bấm làm tiếp khi bạn muốn."
        case .needsCalibration: return "Kéo vạch vàng vào nửa sân của bạn trên hình để app tính được chỗ đứng của bạn."
        case .needsWearer(let times):
            return session.isLocated ? "Còn \(times.count) chỗ app chưa chắc ai là bạn. Tới khi bạn trả lời, vị trí ở đó để trống."
                : "App cần bạn chỉ ra mình một lần, ở phút \(Format.clock((times.first ?? 0) - session.videoStart)). Chỗ nào chưa chắc sau đó sẽ hỏi gộp ở cuối."
        case .blocked(let reason), .failed(let reason): return reason
        case .done:
            return session.unmarkedAt.map { "Chỗ đứng để trống từ phút \(Format.clock($0 - session.videoStart)). Đánh dấu lại vạch sân thì app tính tiếp." }
        }
    }

    /// What comes after this, for a player who cannot record results yet.
    var next: String? {
        switch state {
        case .waitingForWatch, .queued, .running, .paused:
            return session.hasVideo && !session.isFilmOnly ? "Tìm xong cú và khớp được giờ là bạn chấm được ngay." : nil
        case .blocked: return "Trong lúc chờ, bạn vẫn xem và sửa được loại của từng cú. Khớp giờ xong mới có hình để chấm."
        default: return nil
        }
    }

    // MARK: Numbers

    /// `nil` when nothing is counted.
    var share: Double? {
        switch state {
        case .waitingForWatch(let received, let total?) where total > 0: return min(1, Double(received) / Double(total))
        case .running(_, let share): return min(1, max(0, share))
        default: return nil
        }
    }

    /// The large words in the ring, and the small ones under them.
    var count: (value: String, caption: String) {
        switch state {
        case .waitingForWatch(let received, let total): return (total.map { "\(received)/\($0)" } ?? "\(received)", "phần đã nhận")
        case .running(let step, _):
            let position = kinds.count < 2 ? "đã nghe" : "bước \((kinds.firstIndex(of: step) ?? 0) + 1) trên \(kinds.count)"
            return (Format.percent(share ?? 0), pace.map { $0.prefix(1).lowercased() + $0.dropFirst() } ?? position)
        default: return session.isFilmOnly ? ("–", "chưa tìm đoạn có bóng") : session.strokes.map { ("\($0)", "cú đã tìm thấy") } ?? ("–", "chưa tìm cú")
        }
    }

    /// Only the last step can say when everything will be ready.
    private var pace: String? {
        guard case .running(let step, _) = state, step == kinds.last else { return nil }
        return timeLeft
    }

    // MARK: What to do

    /// The main one first.
    var choices: [Choice] { stateChoices + (canJoinAgain ? [Choice(title: "Ghép lại", request: .joinAgain)] : []) }

    /// Parts that differ or overlap stay as they are.
    private var canJoinAgain: Bool {
        if case .running = state { return false }
        switch session.apart?.reason {
        case .noRoom: return session.missingBytes <= 0
        case .unreadable: return true
        case .differs, .overlaps, nil: return false
        }
    }

    private var stateChoices: [Choice] {
        switch state {
        case .waitingForWatch(let received, _):
            return (session.hasPartners ? [Choice(title: "Ghép với bản ghi khác của Watch", request: .merge)] : [])
                + (received == 0 && session.canDoWithoutWatch ? [Choice(title: "Không chờ Watch, chỉ tìm đoạn có bóng", request: .doWithoutWatch)] : [])
        case .running: return [Choice(title: "Tạm dừng", request: .stop)]
        case .paused: return [Choice(title: "Làm tiếp", request: .start)]
        case .needsCalibration: return [Choice(title: "Đánh dấu vạch sân", request: .calibrate)]
        case .needsWearer(let times): return [Choice(title: session.isLocated ? "Trả lời \(times.count) chỗ" : "Chỉ ra tôi", request: .pickWearer(times))]
        case .blocked: return [Choice(title: "Khớp giờ bằng tay", request: .matchClock), Choice(title: "Để app thử lại", request: .start)]
        case .failed: return [Choice(title: "Thử lại", request: .start)]
        case .done: return session.unmarkedAt == nil ? [] : [Choice(title: "Đánh dấu lại vạch", request: .calibrate)]
        case .noVideo, .queued: return []
        }
    }

    /// The strokes can be watched without places, so nobody has to answer.
    var canSkipPlaces: Bool {
        switch state {
        case .needsCalibration, .needsWearer: return true
        case .failed: return session.strokes != nil && session.hasVideo
        case .done: return session.unmarkedAt != nil
        default: return false
        }
    }

    /// The analysis stands still until the player does something.
    var isStopped: Bool {
        switch state {
        case .paused, .needsCalibration, .needsWearer, .blocked, .failed: return true
        case .waitingForWatch, .noVideo, .queued, .running, .done: return false
        }
    }

    // MARK: Steps

    var steps: [Step] { kinds.map { Step(kind: $0, progress: progress(of: $0), detail: detail(of: $0)) } }

    /// What is done for this session at all, in order.
    private var kinds: [AnalysisStep] {
        let join: [AnalysisStep] = session.filmParts > 1 && session.apart == nil ? [.join] : []
        if session.isFilmOnly { return join + [.plays] }
        return session.hasVideo ? join + [.sync, .detect, .plays, .locate] : join + [.detect]
    }

    private func progress(of step: AnalysisStep) -> Step.Progress {
        if case .running(step, _) = state { return .running }
        switch step {
        // Once it is done there is only one part.
        case .join: return .waiting
        case .sync: return session.isClockMatched ? .done : .waiting
        case .detect: return session.strokes == nil ? .waiting : .done
        case .plays: return session.hasPlays ? .done : .waiting
        case .locate: return session.isLocated ? .done : .waiting
        }
    }

    private func detail(of step: AnalysisStep) -> String {
        switch progress(of: step) {
        case .running: return "đang làm"
        case .waiting:
            switch (step, state) {
            case (.sync, .blocked): return "chưa khớp"
            case (.locate, .needsCalibration), (.locate, .needsWearer): return "chờ bạn"
            default: return "chưa làm"
            }
        case .done:
            switch step {
            case .sync: return "hai máy"
            case .detect: return "\(session.strokes ?? 0) cú"
            case .join, .plays, .locate: return "đã xong"
            }
        }
    }
}

extension AnalysisStory.Session {
    init(_ bundle: SessionBundle?, hasPartners: Bool = false, freeBytes: Int64? = Device.freeBytes) {
        self.init(hasVideo: bundle?.hasVideo == true, strokes: bundle.flatMap { $0.strokes == nil ? nil : $0.rows.count }, isClockMatched: bundle?.hasClips == true,
                  hasPlays: bundle?.plays != nil, isFilmOnly: bundle?.isFilmOnly == true, canDoWithoutWatch: bundle.map { $0.film != nil && $0.hasVideo } ?? false,
                  isLocated: bundle?.work.positionsDone == true, videoStart: bundle?.videoStart ?? 0, hasPartners: hasPartners)
        unmarkedAt = bundle?.unmarkedAt
        guard let bundle, bundle.filmParts > 1 else { return }
        filmParts = bundle.filmParts
        apart = bundle.work.joinRefused
        missingBytes = max(0, (apart?.bytes ?? 0) - (freeBytes ?? .max))
    }
}
