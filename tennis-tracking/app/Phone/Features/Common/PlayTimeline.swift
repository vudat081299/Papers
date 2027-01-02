import Foundation
import TennisCore

/// The parts of one session with a ball in play, as the screens show them. Only what is really in the film counts.
struct PlayTimeline: Equatable, Sendable {
    struct Play: Identifiable, Equatable, Sendable {
        /// Counted from 1, in the order they were played.
        let id: Int
        /// Seconds since the session began.
        let start: Double
        let end: Double
        /// `false` when a single sound is all there is.
        let isSure: Bool
        let strokes: Int
        /// Movie seconds. More than one when the filming broke off in between.
        let clips: [ClosedRange<Double>]
        /// How long there is something to see.
        var seconds: Double { clips.reduce(0) { $0 + $1.upperBound - $1.lowerBound } }
    }

    let plays: [Play]
    /// Length of the session, rests included, also those that were never stored.
    let seconds: Double
    /// Stretches that are stored, in seconds since the session began.
    let stored: [ClosedRange<Double>]
    /// Everything that is stored, in movie seconds.
    let film: [ClosedRange<Double>]
    /// Of these the plays and the first minute, which filming without the rests would have kept. On the clock of the frames.
    let worthKeeping: [ClosedRange<Double>]
    /// Time of day at which the session began.
    let startedAt: Date?
    /// How many balls were heard in each minute.
    let minutes: MinuteSeries
    /// The rests were left out or thinned while filming, or taken out since.
    let isShort: Bool
    /// Of the film, see `SessionBundle.frameSeconds`.
    let frameSeconds: Double
    /// Movie time zero, in seconds since the session began.
    private let movieStart: Double

    /// `nil` until the plays were looked for, and without a film.
    init?(_ bundle: SessionBundle) {
        guard let file = bundle.plays, let first = bundle.frames.first, let last = bundle.frames.last else { return nil }
        let film = FilmSpans(frames: bundle.frames, keeps: bundle.film?.keeps)
        let watchStart = bundle.sync.flatMap { $0.status == .failed ? nil : $0.toVideo(bundle.startT) }
        // The minutes of the strokes count from the start of the Watch when it was first.
        let zero = [first, bundle.film?.fromT, bundle.manifest == nil ? nil : watchStart].compactMap { $0 }.min() ?? first
        let pieces = file.plays.map { play in (play: play, clips: play.endT > play.startT ? film.parts(of: play.startT...play.endT) : []) }
        plays = pieces.filter { !$0.clips.isEmpty }.enumerated().map { index, piece in
            Play(id: index + 1, start: piece.clips[0].lowerBound - zero, end: piece.clips[piece.clips.count - 1].upperBound - zero, isSure: piece.play.sure,
                 strokes: piece.play.strokes, clips: piece.clips.map { $0.lowerBound - first ... $0.upperBound - first })
        }
        seconds = max(last, bundle.film?.toT ?? last) - zero
        stored = film.spans.map { $0.lowerBound - zero ... $0.upperBound - zero }
        self.film = film.spans.map { $0.lowerBound - first ... $0.upperBound - first }
        worthKeeping = Self.joined([first...first + TennisConfig.playKeepFirst] + pieces.flatMap(\.clips)).flatMap(film.parts)
        startedAt = bundle.work.clock.map { Date(timeIntervalSince1970: zero + $0.offset) }
        frameSeconds = bundle.frameSeconds
        isShort = bundle.film.map { $0.keeps != .all } ?? false
        minutes = MinuteSeries(minutes: seconds / 60, strokes: file.hits.map { (($0 - zero) / 60, false) })
        movieStart = first - zero
    }

    /// Of a session that is only on the web: there is no film to watch and no single sound, only when the ball was in play.
    init?(_ web: WebSession) {
        guard let found = web.plays, let whole = web.filmS ?? web.durationS else { return nil }
        plays = found.enumerated().map { Play(id: $0 + 1, start: $1.startS, end: $1.endS, isSure: $1.sure, strokes: 0, clips: [$1.startS...$1.endS]) }
        seconds = whole
        (stored, film, worthKeeping, movieStart) = ([], [], [], 0)
        startedAt = Timestamp.date(web.startedAt)
        minutes = .empty
        isShort = true
        frameSeconds = SessionBundle.usualFrameSeconds
    }

    private static func joined(_ ranges: [ClosedRange<Double>]) -> [ClosedRange<Double>] {
        ranges.sorted { $0.lowerBound < $1.lowerBound }.reduce(into: []) { result, range in
            guard let last = result.last, range.lowerBound <= last.upperBound else { return result.append(range) }
            result[result.count - 1] = last.lowerBound...max(last.upperBound, range.upperBound)
        }
    }

    // MARK: Lengths

    var playingSeconds: Double { plays.reduce(0) { $0 + $1.seconds } }
    var storedSeconds: Double { stored.reduce(0) { $0 + $1.upperBound - $1.lowerBound } }
    /// What would be left without the rests.
    var shortSeconds: Double { worthKeeping.reduce(0) { $0 + $1.upperBound - $1.lowerBound } }
    /// Part of the film that taking out the rests would save. `nil` when it is not worth the wait, or already done.
    var savedShare: Double? {
        guard !isShort, !plays.isEmpty, storedSeconds - shortSeconds >= 60 else { return nil }
        return 1 - shortSeconds / storedSeconds
    }

    // MARK: Words

    var headline: String { "\(Format.exactDuration(playingSeconds)) có bóng trong \(Format.exactDuration(seconds))" }

    /// The same for the middle of a ring, both lengths in one unit where they can be: 50 of 92 minutes.
    var number: (value: String, caption: String) {
        let whole = "trên " + (seconds < 600 ? Format.exactDuration(seconds) : "\(Int((seconds / 60).rounded())) phút")
        switch playingSeconds.rounded() {
        case ..<60: return (Format.number(playingSeconds), "giây có bóng\n\(whole)")
        case ..<600: return (Format.clock(playingSeconds.rounded()), "phút có bóng\n\(whole)")
        default: return (Format.number(playingSeconds / 60), "phút có bóng\n\(whole)")
        }
    }

    /// What the plays rest on, for a player who wonders why one is missing.
    static let method = ["App tìm bằng tiếng đập bóng và các cú của Watch, giữ thêm 3 giây trước và sau mỗi tiếng.",
                         "Tiếng gần giống, như đóng cửa hay bóng ở sân bên, có thể bị nhận nhầm. Đoạn chỉ có một tiếng được ghi là chưa chắc."]

    // MARK: Watching

    /// Every clip with the play it belongs to, one after another.
    var clips: [(range: ClosedRange<Double>, play: Int)] { plays.flatMap { play in play.clips.map { ($0, play.id) } } }

    /// Seconds since the session began, for a place in the movie.
    func sessionTime(ofMovie time: Double) -> Double { time + movieStart }

    func movieTime(ofSession second: Double) -> Double { second - movieStart }

    /// Time of day, to the second.
    func date(ofMovie time: Double) -> Date? { startedAt?.addingTimeInterval(sessionTime(ofMovie: time)) }
}
