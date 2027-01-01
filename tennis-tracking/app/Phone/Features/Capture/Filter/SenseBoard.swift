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
    var ballPause: BallPause?
    var swingAt: Double?
    /// Every swing before this moment was told.
    var swingsUntil: Double?
    /// What tells that a play is on; empty in a rest.
    var playingBy: [BallSign.Source] = []
    /// Measured.
    var framesPerSecond = 0
    /// The camera slows down, or would if it were filming.
    var seemsEmpty = false
    /// Of the film that is being made.
    var rate: FilmRate?
    /// `nil` when the film is written at once.
    var backlog: FilmBacklog?
}

/// Collects the news for the panel and for the log. It only knows this moment: the film is decided later, when the Watch had time to tell.
struct SenseBoard {
    private static let reportEveryS = 0.5
    private static let memory = 180.0
    /// Fewer pictures than this share of what was set, for so long, and the phone does not keep up. Changing the rate takes a second.
    private static let (enough, patience) = (0.8, 3.0)
    /// A sense that has told nothing for so long is off, as in the heat, and then no rest is left out.
    private static let silence = 10.0

    private let options: CaptureOptions
    private var rally: RallyState
    private var report = SenseReport(now: 0)
    private var pictures: [Double] = []
    /// Those the film took.
    private var stored: [Double] = []
    /// Until when the surest sense knows whether there was a ball.
    private var knownUntil: Double?
    private var lastReport = -Double.infinity
    private var firstPicture: Double?
    private var shortSince: Double?

    /// Made anew with every film.
    init(_ options: CaptureOptions) {
        self.options = options
        rally = RallyState(options)
    }

    /// Returns what is worth a line in the log: every new sign, and every sound that was none.
    mutating func take(_ news: SenseNews) -> [String] {
        if case .flights(let line) = news { return [line] }
        switch news {
        case .people(let people, let time): (report.people, report.lookedAt) = (people, time)
        case .sound(let sound): report.sound = sound
        case .ball(let path, let time): (report.ballPath, report.ballAt) = (path, time)
        case .swings(let swings): (report.swingAt, report.swingsUntil) = (swings.times.max() ?? report.swingAt, swings.until)
        case .heard(let range): if options.usesSound { knownUntil = range.upperBound }
        case .watched(let range): if !options.usesSound { knownUntil = range.upperBound }
        case .flights: break
        }
        return news.signs.filter { rally.add($0) }.map { sign in
            var line = "\(sign.isSure ? "sign" : "no ball"): \(sign.source.rawValue) at \(Self.text(sign.t))"
            if case .sound(let sound) = news { line += ", \(Int(sound.loudness)) dB, tennis \(sound.confidence.map { Self.text($0) } ?? "unknown")" }
            return line
        }
    }

    /// Every part of the film keeps its first minute whole.
    mutating func newPart() { (firstPicture, shortSince, stored) = (nil, nil, []) }

    mutating func store(at time: Double) { stored.append(time) }

    /// Asked with every picture; answers twice a second. `thinsRests`: the film leaves pictures out now when nobody plays. `line`: a play began or ended.
    mutating func see(at now: Double, level: Double?, ballPause: BallPause? = nil, seemsEmpty: Bool = false, thinsRests: Bool = false,
                      backlog: FilmBacklog? = nil) -> (report: SenseReport, line: String?)? {
        pictures.append(now)
        firstPicture = firstPicture ?? now
        guard now - lastReport >= Self.reportEveryS || now < lastReport else { return nil }
        lastReport = now
        pictures.removeAll { $0 <= now - 1 || $0 > now }
        // This picture is stored after it was seen, so the one a second ago still counts.
        stored.removeAll { $0 < now - 1.001 || $0 > now }
        rally.forget(before: now - Self.memory)
        let wasPlaying = !report.playingBy.isEmpty
        report.now = now
        report.level = level
        report.ballPause = ballPause
        report.seemsEmpty = seemsEmpty
        report.backlog = backlog
        report.framesPerSecond = pictures.count
        report.playingBy = rally.playing(at: now)
        report.rate = rate(at: now, seemsEmpty: seemsEmpty, thinsRests: thinsRests)
        let isPlaying = !report.playingBy.isEmpty
        return (report, isPlaying == wasPlaying ? nil : (isPlaying ? "play begins" : "play is over") + " at \(Self.text(now))")
    }

    private mutating func rate(at now: Double, seemsEmpty: Bool, thinsRests: Bool) -> FilmRate {
        let wanted = options.framesPerSecond
        let isRest = thinsRests && now - (firstPicture ?? now) >= TennisConfig.playKeepFirst && !rally.needs(now...now)
            && knownUntil.map { now - $0 < Self.silence } == true
        if seemsEmpty {
            shortSince = nil
            return FilmRate(saved: isRest ? min(options.emptyFPS, options.restFPS) : options.emptyFPS, wanted: wanted, reason: .emptyCourt)
        }
        shortSince = Double(stored.count) < Self.enough * Double(wanted) ? shortSince ?? now : nil
        if isRest { return FilmRate(saved: options.restFPS, wanted: wanted, reason: .rest) }
        guard let shortSince, now - shortSince >= Self.patience else { return FilmRate(saved: wanted, wanted: wanted) }
        return FilmRate(saved: stored.count, wanted: wanted, reason: .slowPhone)
    }

    private static func text(_ number: Double) -> String { String((number * 100).rounded() / 100) }
}
