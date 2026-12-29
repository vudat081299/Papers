import Foundation

/// Everything known from Start until the film is closed. `scene` says what the screen makes of it.
struct FilmingState: Equatable, Sendable {
    enum Stage: Sendable { case starting, filming, finishing }

    var stage = Stage.filming
    var startedAt: Date?
    var pause: CameraPause?
    /// `nil`: filmed without one.
    var watch: WatchVerdict?
    var watchHasRecorded = true
    /// The Watch had time to answer, and the alarm has sounded.
    var isWatchMissing = false
    var isCallingWatch = false
    /// Claps count only from here on.
    var watchSince: Date?
    var isOnWrongWrist = false
    var turn: TrialTurn?

    var warning: String?
    /// 0…1
    var battery: Double?
    /// Until the storage is full, at the rate of the film.
    var minutesLeft: Double?
    var droppedFrames = 0
    /// What is stored so far when rests are left out; `nil` when everything is.
    var keptSeconds: Double?

    private static let clapSeconds = 60.0

    func scene(at now: Date) -> FilmingScene {
        switch stage {
        case .starting: return .busy("Đang bắt đầu…")
        case .finishing: return .busy("Đang đóng file video…")
        case .filming: break
        }
        let signal = CourtSignal(pause: pause, watch: watch, hasRecorded: watchHasRecorded, isMissing: isWatchMissing)
        switch signal.tone {
        case .alarm: return .alarm(signal)
        case .doubt: return .doubt(signal)
        case .waiting: return .filming(.waitForWatch(signal), turn)
        case .fine: return .filming(asksForClaps(at: now) ? .clap : nil, turn)
        }
    }

    /// The player can have the Watch asked again.
    var canCallWatch: Bool { if case .notRecording = watch { return true } else { return false } }

    /// Long enough to walk back to the phone, short enough not to stay in the way.
    private func asksForClaps(at now: Date) -> Bool { watchSince.map { now.timeIntervalSince($0) < Self.clapSeconds } ?? false }

    /// Nobody knows how long the battery lasts, so only its charge is said. The storage and the rate of the film are known.
    var supply: String? {
        let parts = [battery.map { "Pin \(Format.percent($0))" }, minutesLeft.map { "bộ nhớ đủ quay \(Format.spokenDuration($0 * 60))" },
                     droppedFrames > 0 ? "rớt \(droppedFrames) hình" : nil].compactMap { $0 }
        guard let first = parts.first else { return nil }
        return ([first.prefix(1).uppercased() + first.dropFirst()] + parts.dropFirst()).joined(separator: ", ")
    }

    /// Verdicts come some seconds late, so this is what is certain by now.
    func kept(at now: Date) -> String? {
        guard let keptSeconds, let startedAt else { return nil }
        let all = now.timeIntervalSince(startedAt)
        return "Giữ \(Format.spokenDuration(min(keptSeconds, all))) trong \(Format.spokenDuration(all))"
    }

    /// Below an alarm about the Watch: what still works. `nil` while the camera stands still.
    func stillFilming(at now: Date) -> String? {
        guard pause == nil, let startedAt else { return nil }
        return "iPhone vẫn quay, \(Format.clock(now.timeIntervalSince(startedAt)))." + (watch == .lost ? "" : " Có Watch thì mới tìm được từng cú.")
    }
}

/// What the screen shows while filming.
enum FilmingScene: Equatable, Sendable {
    /// Something the player may have to do before playing on.
    enum Prompt: Equatable, Sendable {
        /// Called a moment ago, no answer yet.
        case waitForWatch(CourtSignal)
        /// The first minute of the Watch's recording.
        case clap
    }

    /// Start or Stop was pressed and is being carried out.
    case busy(String)
    /// Nothing is wrong. Without a prompt and a turn: the player just plays.
    case filming(Prompt?, TrialTurn?)
    /// The camera stands still, or the Watch does not record.
    case alarm(CourtSignal)
    /// Nobody knows whether the Watch still records.
    case doubt(CourtSignal)

    /// Fills the whole screen, in place of the picture.
    var loud: CourtSignal? {
        switch self {
        case .alarm(let signal), .doubt(let signal): return signal
        case .busy, .filming: return nil
        }
    }

    /// The block of a trial, while nothing is in its way.
    var turn: TrialTurn? { if case .filming(_, let turn) = self { return turn } else { return nil } }
}
