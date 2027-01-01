import Foundation

/// Everything known from Start until the film is closed. `scene` says what the screen makes of it.
struct FilmingState: Equatable, Sendable {
    enum Stage: Sendable { case starting, filming, finishing }

    var stage = Stage.filming
    /// From here to now is what was filmed.
    var startedAt: Date?
    /// Up to here, while the player pauses.
    var pausedAt: Date?
    var pause: CameraPause?
    /// After a pause, until the first picture is in the film.
    var isOpening = false
    var canPause = false
    /// There is something to look at in the pause.
    var hasClosedFilm = false
    /// The Watch feels one swing after another although nothing is filmed.
    var playsWhilePaused = false
    /// `nil`: filmed without one.
    var watch: WatchVerdict?
    var watchHasRecorded = true
    /// The Watch had time to answer, and the alarm has sounded.
    var isWatchMissing = false
    var isCallingWatch = false
    /// Claps count only from here on.
    var watchSince: Date?
    var watchTroubles = WatchTroubles()
    var turn: TrialTurn?
    /// The phone no longer stands where it was put, or may not.
    var move: MoveNote?
    /// Court lines are drawn over the picture.
    var hasLines = false

    var warning: String?
    /// 0…1
    var battery: Double?
    /// Until the storage is full, at the rate of the film.
    var minutesLeft: Double?
    var droppedFrames = 0
    /// `nil` until the first pictures.
    var rate: FilmRate?
    /// What is stored whole so far when rests are thinned out; `nil` when everything is.
    var keptSeconds: Double?
    /// `nil`: the player does not want to see it.
    var senses: SenseState?

    private static let clapSeconds = 60.0

    func scene(at now: Date) -> FilmingScene {
        switch stage {
        case .starting: return .busy("Đang bắt đầu…")
        case .finishing: return .busy("Đang đóng file video…")
        case .filming: break
        }
        if isOpening { return .busy("Đang mở camera…") }
        if pause == .player { return .paused }
        let signal = CourtSignal(pause: pause, watch: watch, hasRecorded: watchHasRecorded, isMissing: isWatchMissing)
        switch signal.tone {
        case .alarm: return .alarm(signal)
        case .doubt: return .doubt(signal)
        case .waiting: return .filming(.waitForWatch(signal), turn)
        case .fine: return .filming(asksForClaps(at: now) ? .clap : nil, turn)
        }
    }

    /// May the screen go dark by itself? Nobody stands at the phone while it films, so no warning keeps the screen on; only what the player
    /// has just been asked for does, and a camera that does not film.
    func mayRest(at now: Date) -> Bool {
        guard pause == nil, turn == nil else { return false }
        switch scene(at: now) {
        case .filming(nil, _), .alarm, .doubt: return true
        case .filming, .busy, .paused: return false
        }
    }

    /// All that the dark screen says while it films: what is wrong, or else what the app sees.
    func darkLine(at now: Date) -> String? {
        let wrong = [scene(at: now).loud?.problems.first?.title, watchTroubles.urgent, warning, moveText].compactMap { $0 }
        return wrong.isEmpty ? senses?.shortLine : wrong.joined(separator: " · ")
    }

    /// The player can have the Watch asked again. Going on after a pause does that by itself.
    var canCallWatch: Bool {
        guard case .notRecording = watch else { return false }
        return pause != .player
    }

    func filmed(at now: Date) -> Double? { startedAt.map { max(0, (pausedAt ?? now).timeIntervalSince($0)) } }

    /// In a pause of the player: what else is at rest, and what is not.
    var pausedText: String {
        switch watch {
        case nil: return "Camera và micro đã tắt."
        case .recording, .separate: return "Camera đã tắt, Watch vẫn ghi."
        case .lost: return "Camera đã tắt. Chưa rõ Watch còn ghi không."
        case .notRecording: return "Camera và Watch đều không ghi."
        }
    }
    static let playsWhilePausedText = "Bạn đang đánh mà iPhone không quay."

    /// A dark screen looks like a locked phone, so what each of them does is said before it happens.
    static let lockText = "Màn tối vẫn quay. Đừng khoá máy."

    /// What the question of the Stop button explains: whom it stops, what to do for a mere break, and the claps while both devices can hear them.
    var stopText: String {
        [watch == nil ? "Buổi này sẽ kết thúc." : "Dừng cả iPhone và Watch.",
         canPause ? "Nghỉ một lúc thì bấm Tạm dừng." : nil,
         pause == nil && watch?.hasRecording == true ? "Nên vỗ tay ba cái trước khi Stop." : nil]
            .compactMap { $0 }.joined(separator: " ")
    }

    /// Without lines there is nothing to compare by eye, so an open question is not worth asking.
    var moveText: String? { move.flatMap { $0.isMoved || hasLines ? $0.text : nil } }

    /// Long enough to walk back to the phone, short enough not to stay in the way.
    private func asksForClaps(at now: Date) -> Bool { watchSince.map { now.timeIntervalSince($0) < Self.clapSeconds } ?? false }

    /// Nobody knows how long the battery lasts, so only its charge is said. The storage and the rate of the film are known.
    var supply: String? {
        let parts = [battery.map { "Pin \(Format.percent($0))" }, minutesLeft.map { "đủ chỗ \(Format.spokenDuration($0 * 60))" },
                     droppedFrames > 0 ? "rớt \(droppedFrames) hình" : nil].compactMap { $0 }
        guard let first = parts.first else { return nil }
        return ([first.prefix(1).uppercased() + first.dropFirst()] + parts.dropFirst()).joined(separator: ", ")
    }

    /// Verdicts come some seconds late, so this is what is certain by now.
    func kept(at now: Date) -> String? {
        guard let keptSeconds, let all = filmed(at: now) else { return nil }
        return "Đủ hình \(Format.spokenDuration(min(keptSeconds, all)))"
    }

    /// Below an alarm about the Watch: what still works. `nil` while the camera stands still.
    func stillFilming(at now: Date) -> String? {
        guard pause == nil, let seconds = filmed(at: now) else { return nil }
        return "iPhone vẫn quay, \(Format.clock(seconds))." + (watch == .lost ? "" : " Có Watch thì mới tìm được từng cú.")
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
    /// The player paused; nothing is wrong either.
    case paused
    /// The camera stands still, or the Watch does not record.
    case alarm(CourtSignal)
    /// Nobody knows whether the Watch still records.
    case doubt(CourtSignal)

    /// Fills the whole screen, in place of the picture.
    var loud: CourtSignal? {
        switch self {
        case .alarm(let signal), .doubt(let signal): return signal
        case .busy, .filming, .paused: return nil
        }
    }

    /// The block of a trial, while nothing is in its way.
    var turn: TrialTurn? { if case .filming(_, let turn) = self { return turn } else { return nil } }
}
