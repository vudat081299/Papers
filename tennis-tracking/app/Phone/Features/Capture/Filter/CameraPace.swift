import TennisCore

/// Decides from what is seen and heard whether the court is empty, so that the camera may take fewer pictures. In every doubt it says no.
/// The Watch has no say: it tells too late. Made anew whenever the camera begins again, because somebody may have turned it.
struct CameraPace {
    /// A look or a listener that stays silent for so much longer than planned has failed.
    private static let patience = 3.0

    private let options: CaptureOptions
    private let start: Double
    /// Pictures of a trial are kept whole.
    var isTrial = false
    private var hasSeenSomebody = false
    private var emptyLooks = 0
    private var lastLook = -Double.infinity
    private var lastBall = -Double.infinity
    private var heardUntil = -Double.infinity

    /// `start`: the time of the first picture.
    init(_ options: CaptureOptions, from start: Double) {
        self.options = options
        self.start = start
    }

    mutating func take(_ news: SenseNews) {
        switch news {
        case .people(let people, let time):
            lastLook = time
            emptyLooks = people?.isEmpty == true ? emptyLooks + 1 : 0
            hasSeenSomebody = hasSeenSomebody || people?.isEmpty == false
        case .sound(let sound): if sound.isBall { lastBall = max(lastBall, sound.t) }
        case .ball(_, let time): lastBall = max(lastBall, time)
        case .heard(let range): heardUntil = range.upperBound
        case .watched, .swings: break
        }
    }

    func isSlow(at now: Double) -> Bool {
        guard options.slowsCamera, !isTrial, now - start >= TennisConfig.playKeepFirst else { return false }
        // From a bad angle nobody is ever found; then an empty picture proves nothing.
        guard hasSeenSomebody, emptyLooks >= options.emptyLooks, now - lastLook <= Double(options.lookEveryS) + Self.patience else { return false }
        return now - lastBall > options.playEndS && now - heardUntil <= Self.patience
    }
}
