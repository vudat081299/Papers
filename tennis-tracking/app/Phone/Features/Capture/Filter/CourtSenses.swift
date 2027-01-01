@preconcurrency import AVFoundation
import TennisCore

/// The only place that looks at the court and listens to it: before Start for the panel, then also for the film. What is switched off does not run.
/// Lives on the capture queue only.
final class CourtSenses: @unchecked Sendable {
    /// Between two looks at a court that seems empty: whoever comes back must not wait.
    private static let lookEveryWhenSlow = 1.0
    /// With two pictures a second, one that comes a trifle early must not cost half a second.
    private static let lookEarlyS = 0.1
    /// A ball is slow enough for every second picture at 60 a second.
    private static let watchEveryS = 1.0 / 31
    /// A longer break and the ball before it was another one.
    private static let longestBreak = 0.5

    private let queue: DispatchQueue
    private let onNews: (SenseNews) -> Void
    private let people = CourtWatcher()
    private let judge = SoundJudge()
    private let balls = BallWatcher()
    private var options = CaptureOptions()
    private var path: BallPath?
    private var tally = FlightTally()
    private var isStill: @Sendable () -> Bool = { true }
    private var sound = SoundSense()
    // The clock of the film can jump, also back, when another session begins.
    private var isLooking = false
    private var lastLook = -Double.infinity
    private var isWatching = false
    private var lastWatched = -Double.infinity
    /// Since when no ball could be missed.
    private var watchedSince: Double?

    /// `onNews` is called on `queue`.
    init(queue: DispatchQueue, onNews: @escaping (SenseNews) -> Void) {
        self.queue = queue
        self.onNews = onNews
    }

    var isOn: Bool { options.slowsCamera || options.looksForPlays }
    var level: Double? { sound.level }

    func use(_ options: CaptureOptions) { self.options = options }

    /// Only what flies over the court is a ball, so without its lines none is looked for.
    func use(_ calibration: CalibrationRecord?) { path = BallPath(calibration) }

    /// Asked before every picture that is searched, because a moving phone makes everything fly. Feeling it costs far less than the search.
    func use(stillness: @escaping @Sendable () -> Bool) { isStill = stillness }

    private(set) var ballPause: BallPause?

    // MARK: What comes in

    /// `isSlow`: the camera runs at the few pictures of an empty court.
    func see(_ sample: CMSampleBuffer, isSlow: Bool) {
        guard let pixels = CMSampleBufferGetImageBuffer(sample) else { return }
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        // Filming comes first on a hot phone, but an empty court must be left again.
        let isHot = ProcessInfo.processInfo.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue
        if options.slowsCamera, isSlow || !isHot { look(at: pixels, time, every: isSlow ? Self.lookEveryWhenSlow : Double(options.lookEveryS)) }
        if options.watchesBall, !isSlow, !isHot { watch(sample, time) }
    }

    func hear(_ sample: CMSampleBuffer) {
        guard options.listens, let piece = SoundPiece.values(sample) else { return }
        let hits = sound.hear(piece.values, rate: piece.rate, at: CMSampleBufferGetPresentationTimeStamp(sample).seconds, options)
        for hit in hits { ask(about: hit) }
        for hit in sound.overdue() { tell(hit, nil) }
        if let heard = sound.heard { onNews(.heard(heard)) }
    }

    func take(_ swings: RecentSwings) {
        if options.hearsWatch { onNews(.swings(swings)) }
    }

    // MARK: What comes out

    private func look(at pixels: CVPixelBuffer, _ time: Double, every seconds: Double) {
        guard !isLooking, abs(time - lastLook) >= seconds - Self.lookEarlyS else { return }
        lastLook = time
        isLooking = true
        people.look(at: pixels) { [weak self] found in
            self?.queue.async {
                self?.isLooking = false
                self?.onNews(.people(found, at: time))
            }
        }
    }

    private func watch(_ sample: CMSampleBuffer, _ time: Double) {
        guard !isWatching, abs(time - lastWatched) >= Self.watchEveryS else { return }
        let isNew = watchedSince == nil || abs(time - lastWatched) > Self.longestBreak
        if isNew { watchedSince = time }
        lastWatched = time
        guard let path else { return pause(.noLines) }
        guard isStill() else { return pause(.moving) }
        ballPause = nil
        isWatching = true
        balls.watch(sample, isNew: isNew) { [weak self] flights in
            self?.queue.async { self?.watched(flights, by: path, at: time) }
        }
    }

    /// The stretch stays unknown, and its pictures are kept when nothing else tells.
    private func pause(_ reason: BallPause) { (ballPause, watchedSince) = (reason, nil) }

    private func watched(_ flights: [BallWatcher.Flight]?, by path: BallPath, at time: Double) {
        isWatching = false
        guard let flights, let since = watchedSince else { return watchedSince = nil }
        let verdicts = path.verdicts(flights.map { ($0.points, $0.confidence, $0.seconds) })
        for (flight, verdict) in zip(flights, verdicts) { tally.add(verdict, of: flight.id) }
        if let line = tally.line(at: time) { onNews(.flights(line)) }
        // All of them are forgotten: a new request begins with the next picture.
        if verdicts.contains(.shake) { return watchedSince = nil }
        for (flight, verdict) in zip(flights, verdicts) where verdict == .ball {
            onNews(.ball(path: flight.points, at: min(max(flight.start, since), time)))
        }
        onNews(.watched(since...max(since, time)))
    }

    private func ask(about hit: HitListener.Hit) {
        guard options.onlyTennisSounds else { return tell(hit, nil) }
        let clip = sound.clip(around: hit)
        judge.judge(clip.samples, rate: clip.rate) { [weak self] confidence in
            self?.queue.async { self?.tell(hit, confidence) }
        }
    }

    private func tell(_ hit: HitListener.Hit, _ confidence: Double?) {
        if sound.close(hit) { onNews(.sound(CourtSound(hit, confidence: confidence, options))) }
    }
}
