import Foundation
import TennisCore

/// The four things to prepare, in order.
enum SetupStep: Int, CaseIterable, Identifiable, Sendable {
    case place, lines, watch, people
    var id: Int { rawValue }

    var title: String {
        switch self {
        case .place: return "Chỗ đặt"
        case .lines: return "Vạch sân"
        case .watch: return "Watch"
        case .people: return "Người và bài"
        }
    }
}

/// Everything the set-up screen shows.
struct SetupState: Equatable, Sendable {
    struct TrialChoice: Identifiable, Equatable, Sendable {
        let id: String
        let name: String
    }

    /// Why Start does nothing yet.
    enum Blocker: Equatable, Sendable {
        case camera, turn
        case unsafe(String)
        case step(SetupStep)

        var text: String {
            switch self {
            case .camera: return "Đang mở camera…"
            case .turn: return "Xoay ngang iPhone"
            case .unsafe(let reason): return "Chưa quay được: \(reason)"
            case .step(let step): return step == .people ? "Còn thiếu: mọi người đồng ý" : "Còn thiếu: \(step.title.lowercased())"
            }
        }
    }

    var isCameraReady = true
    /// The phone itself lies on its side, whatever the screen shows.
    var isLandscape = true
    var safety = CaptureSafety.Verdict.fine

    var place = CameraPlace.corner
    var corner = CourtGuide.Corner.right
    var racketHand = Hand.right
    var lens = CameraLens.ultraWide
    var hasLensChoice = true
    var framing: FramingCheck?
    var isCheckingFraming = false

    /// `nil`: the lines are marked later, on the video.
    var lines: LinesFit?
    /// Lines of an earlier time that may still fit, and how old they are.
    var oldLines: String?
    var isTakingStill = false
    var isFocusLocked = false

    var watch: WatchLine
    /// What the player should do about the Watch, besides the line itself.
    var watchAdvice: [String] = []
    /// One is paired and has the app, whether it answers or not.
    var hasWatch = true
    /// One is paired, but this app is not on it.
    var lacksWatchApp = false
    /// Only the iPhone will record: there is no Watch, or the player does without it.
    var withoutWatch = false
    /// Fewer pictures while nobody plays.
    var saves = false
    /// `nil`: the player does not want to see it.
    var senses: SenseState?

    /// The session stopped last can go on; when it began.
    var reopens: String?

    var hasConsent = false
    var drill = ""
    var recentDrills: [String] = []
    var trials: [TrialChoice] = []
    var trialID: String?
    /// The next block of the chosen trial.
    var turn: TrialTurn?

    var blocker: Blocker? {
        if !isCameraReady { return .camera }
        switch safety {
        case .pause(let pause): return .unsafe(pause.reason)
        case .stop(let reason, _): return .unsafe(reason)
        case .fine, .warn: break
        }
        if !isLandscape { return .turn }
        return hasConsent ? nil : .step(.people)
    }

    /// Everybody agreed when that session began.
    var canReopenNow: Bool {
        switch blocker {
        case nil, .step: return true
        case .camera, .turn, .unsafe: return false
        }
    }

    /// Chosen for a trial, which cannot be played now.
    var leavesTrial: Bool { withoutWatch && trialID != nil }
    /// The Watch does not answer, so the way without it is worth showing.
    var offersNoWatch: Bool { withoutWatch || watch.readiness != .good }

    /// Then only the sound tells of a ball.
    var savingWarning: String? { withoutWatch ? "Sân ồn thì đừng bật." : nil }

    /// The colour of a step; `nil` until something is known about it.
    func readiness(_ step: SetupStep) -> Severity? {
        switch step {
        case .place: return framing.map { $0.isGood ? .good : .warning }
        case .lines: return lines?.readiness
        case .watch where withoutWatch: return .info
        case .watch: return watchAdvice.isEmpty || watch.readiness == .error ? watch.readiness : .warning
        case .people: return hasConsent ? .good : nil
        }
    }

    /// Start works while the Watch does not answer, but then nobody should read that everything is ready.
    var title: String { blocker == nil && (withoutWatch || readiness(.watch) == .good) ? "Sẵn sàng" : "Chuẩn bị quay" }

    /// Over the picture: the last thing known about it, or how to turn the phone. `hasGuide`: the dashed lines are drawn.
    func pictureNote(hasGuide: Bool) -> String? {
        guard isCameraReady, isLandscape else { return nil }
        if let framing {
            guard framing.isGood else { return "Xem lại chỗ đặt" }
            return lines?.readiness == .good ? "Thấy đủ người, vạch sân đã khớp" : "Thấy đủ người chơi"
        }
        return lines == nil && hasGuide ? "Xoay máy cho vạch sân trùng khung đứt nét" : nil
    }

    func summary(_ step: SetupStep) -> String {
        switch step {
        case .place:
            if let framing { return framing.isGood ? "Thấy đủ người chơi" : "Xem lại chỗ đặt" }
            if place == .net { return "Cạnh \(corner.title(.net).lowercased()) lưới, cao 2–3 m" }
            return "Sau \(corner.title().lowercased()), cách vạch cuối \(CourtGuide.distance(lens)) m"
        case .lines: return lines?.summary ?? oldLines.map { "Có vạch cũ, đánh dấu \($0)" } ?? "Để sau, trên video ở nhà"
        case .watch where withoutWatch: return lacksWatchApp ? "Watch chưa cài app, buổi này sẽ không có từng cú" : "Quay không cần Watch"
        case .watch: return watch.readiness == .good && !watch.detail.isEmpty ? "\(watch.text), \(watch.detail.lowercased())" : watch.text
        case .people:
            guard hasConsent else { return "Bắt buộc, vì quay cả tiếng" }
            let trial = trials.first { $0.id == trialID }.map { "Phiên thử: \($0.name)" } ?? (trials.isEmpty ? "" : "Chưa chọn phiên thử")
            let play = [trial, drill].filter { !$0.isEmpty }
            return play.isEmpty ? "Mọi người đã đồng ý" : play.joined(separator: ", ")
        }
    }

    /// Names used before, newest first, for a tap instead of typing. None is chosen for the player: a wrong name spoils the comparison.
    static func recentDrills(_ names: [String?]) -> [String] {
        var seen: [String] = []
        for case let name? in names where !name.isEmpty && !seen.contains(name) { seen.append(name) }
        return Array(seen.prefix(6))
    }
}
