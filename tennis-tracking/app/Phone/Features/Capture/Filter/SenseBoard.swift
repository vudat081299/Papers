import CoreGraphics
import TennisCore

/// What the panel on the camera screen shows, at one moment on the clock of the film.
struct SenseReport: Equatable, Sendable {
    var now: Double
    /// Of the last look; `nil` when it failed.
    var people: [CGRect]?
    var lookedAt: Double?
    /// dB below full scale.
    var level: Double?
    var sound: CourtSound?
    var ballPath: [CGPoint] = []
    var ballAt: Double?
    var swingAt: Double?
    /// Every swing before this moment was told.
    var swingsUntil: Double?
    /// What tells that a play is on; empty in a rest.
    var playingBy: [BallSign.Source] = []
    /// Measured.
    var framesPerSecond = 0
    /// The camera slows down, or would if it were filming.
    var seemsEmpty = false
    /// `nil` when the film is written at once.
    var backlog: FilmBacklog?
}

/// Collects the news for the panel and for the log. It only knows this moment: the film is decided later, when the Watch had time to tell.
struct SenseBoard {
    private static let reportEveryS = 0.5
    private static let memory = 180.0

    private var rally: RallyState
    private var report = SenseReport(now: 0)
    private var pictures: [Double] = []
    private var lastReport = -Double.infinity

    init(_ options: CaptureOptions) { rally = RallyState(options) }

    /// Returns what is worth a line in the log: every new sign, and every sound that was none.
    mutating func take(_ news: SenseNews) -> [String] {
        switch news {
        case .people(let people, let time): (report.people, report.lookedAt) = (people, time)
        case .sound(let sound): report.sound = sound
        case .ball(let path, let time): (report.ballPath, report.ballAt) = (path, time)
        case .swings(let swings): (report.swingAt, report.swingsUntil) = (swings.times.max() ?? report.swingAt, swings.until)
        case .heard, .watched: break
        }
        return news.signs.filter { rally.add($0) }.map { sign in
            var line = "\(sign.isSure ? "sign" : "no ball"): \(sign.source.rawValue) at \(Self.text(sign.t))"
            if case .sound(let sound) = news { line += ", \(Int(sound.loudness)) dB, tennis \(sound.confidence.map { Self.text($0) } ?? "unknown")" }
            return line
        }
    }

    /// Asked with every picture; answers twice a second. `line`: a play began or ended.
    mutating func see(at now: Double, level: Double?, seemsEmpty: Bool = false, backlog: FilmBacklog? = nil) -> (report: SenseReport, line: String?)? {
        pictures.append(now)
        guard now - lastReport >= Self.reportEveryS || now < lastReport else { return nil }
        lastReport = now
        pictures.removeAll { $0 <= now - 1 || $0 > now }
        rally.forget(before: now - Self.memory)
        let wasPlaying = !report.playingBy.isEmpty
        report.now = now
        report.level = level
        report.seemsEmpty = seemsEmpty
        report.backlog = backlog
        report.framesPerSecond = pictures.count
        report.playingBy = rally.playing(at: now)
        let isPlaying = !report.playingBy.isEmpty
        return (report, isPlaying == wasPlaying ? nil : (isPlaying ? "play begins" : "play is over") + " at \(Self.text(now))")
    }

    private static func text(_ number: Double) -> String { String((number * 100).rounded() / 100) }
}
