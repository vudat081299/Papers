import CoreGraphics
import TennisCore

/// What the phone sees and hears of the court, and what the Watch tells. Times are on the clock of the film.
/// Places are shares of the picture, counted from its top left.
enum SenseNews: Equatable, Sendable {
    /// The people found in one look; `nil`: the look failed.
    case people([CGRect]?, at: Double)
    case sound(CourtSound)
    /// Something small flew by.
    case ball(path: [CGPoint], at: Double)
    /// Every loud sound in this stretch was told.
    case heard(ClosedRange<Double>)
    /// Every ball seen flying in this stretch was told.
    case watched(ClosedRange<Double>)
    case swings(RecentSwings)
    /// What flew by lately, for the log.
    case flights(String)

    /// What of it tells of a ball in play.
    var signs: [BallSign] {
        switch self {
        case .sound(let sound): return [BallSign(t: sound.t, source: .sound, isSure: sound.isBall)]
        case .ball(_, let time): return [BallSign(t: time, source: .picture)]
        case .swings(let swings): return swings.times.map { BallSign(t: $0, source: .watch) }
        case .people, .heard, .watched, .flights: return []
        }
    }
}

/// Why no ball is looked for in the picture although the player wants it. Nothing is missed then, only not known.
enum BallPause: Equatable, Sendable {
    case noLines
    /// The phone moves, and with it everything in the picture.
    case moving
}

/// One sound loud enough to be a ball.
struct CourtSound: Equatable, Sendable {
    let t: Double
    /// dB below full scale.
    let loudness: Double
    /// How sure it is a sound of tennis, 0…1. `nil`: nobody could tell.
    let confidence: Double?
    /// Also when nobody could tell: what counts as no ball loses its pictures.
    let isBall: Bool

    init(_ hit: HitListener.Hit, confidence: Double?, _ options: CaptureOptions) {
        (t, loudness, self.confidence) = (hit.t, hit.loudness, confidence)
        isBall = !options.onlyTennisSounds || confidence ?? 1 >= options.minTennisConfidence
    }
}
