import Foundation
import TennisCore

/// What becomes of pictures that wait.
enum FilmVerdict: Equatable, Sendable {
    case keep, drop, wait
    /// A rest: only so many pictures a second, with all the sound.
    case thin(perSecond: Int)
}

/// Pictures in memory whose verdict is not there yet.
struct FilmBacklog: Equatable, Sendable {
    let seconds: Double
    let bytes: Int
    var blocks: Int { Int((seconds / PlayFilter.blockS).rounded(.up)) }
}

/// Decides which pictures of the film are thinned out, a block of a minute at a time, once the Watch had time to tell its swings.
/// Whatever it cannot be sure of is kept whole: a picture that was left out is gone for good.
struct PlayFilter {
    static let blockS = 60.0
    /// The senses tell of a moment this much later at most.
    private static let sensesLateS = 3.0
    /// Longer than any picture waits.
    private static let memory = 180.0

    private let options: CaptureOptions
    private let start: Double
    private var rally: RallyState
    private var known: [BallSign.Source: Coverage] = [:]
    /// Nobody knows what the wrist did before the Watch first spoke: it may not have recorded yet.
    private var watchSince: Double?
    /// Kept whatever is heard: the turns of a trial.
    private var certain: [ClosedRange<Double>] = []
    private var trialStart: Double?

    /// `start`: the time of the first picture.
    init(_ options: CaptureOptions, from start: Double) {
        self.options = options
        self.start = start
        rally = RallyState(options)
    }

    /// From the end of a block to its verdict: the play around its last picture must be known to its end, and the Watch is waited for.
    static func waitS(_ options: CaptureOptions) -> Double {
        max(options.marginS + options.playEndS + sensesLateS, options.usesWatch ? options.watchWaitS : 0)
    }

    mutating func take(_ news: SenseNews) {
        news.signs.forEach { rally.add($0) }
        switch news {
        case .heard(let range): known[.sound, default: Coverage()].add(range)
        case .watched(let range): known[.picture, default: Coverage()].add(range)
        case .swings(let swings):
            let since = watchSince ?? swings.until
            watchSince = since
            known[.watch, default: Coverage()].add(min(max(since, swings.until - RecentSwings.seconds), swings.until)...swings.until)
        case .people, .sound, .ball: break
        }
    }

    /// A turn of a trial runs since `start`; `nil`: it is over at `now`.
    mutating func setTrial(since start: Double?, now: Double) {
        if start == nil, let begun = trialStart { certain.append(begun - options.marginS...max(begun, now) + options.marginS) }
        trialStart = start
    }

    mutating func forget(before now: Double) {
        rally.forget(before: now - Self.memory)
        certain.removeAll { $0.upperBound < now - Self.memory }
        for source in known.keys { known[source]?.forget(before: now - Self.memory) }
    }

    func verdict(_ group: ClosedRange<Double>, now: Double) -> FilmVerdict {
        if group.lowerBound < start + TennisConfig.playKeepFirst { return .keep }
        if let trialStart, group.upperBound >= trialStart - options.marginS { return .keep }
        if certain.contains(where: { $0.overlaps(group) }) { return .keep }
        let blockEnd = start + (((group.lowerBound - start) / Self.blockS).rounded(.down) + 1) * Self.blockS
        guard now >= blockEnd + Self.waitS(options) else { return .wait }
        let isRest = !rally.needs(group) && isKnown(group.lowerBound - options.marginS...group.upperBound + options.marginS)
        return isRest ? .thin(perSecond: options.restFPS) : .keep
    }

    /// Would a ball in this stretch have been noticed? The surest of the ways that are switched on has to say so.
    private func isKnown(_ range: ClosedRange<Double>) -> Bool {
        let source: BallSign.Source = options.usesSound ? .sound : options.usesPicture ? .picture : .watch
        return known[source]?.covers(range) == true
    }
}
