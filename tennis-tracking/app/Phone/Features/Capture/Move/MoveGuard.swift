// Like the model, not part of the tests that run without Apple's frameworks.
import AVFoundation
import Observation
import TennisCore

/// Notices while filming that the phone no longer stands where it was put. It only tells; the film and the lines are the model's.
@MainActor
@Observable
final class MoveGuard {
    private(set) var note: MoveNote?
    /// The picture that shows where the phone should stand.
    @ObservationIgnored private var reference: CGImage?
    /// Outlives a Stop, because the player may go on with the session. `nil`: nothing was filmed since the camera was set up.
    @ObservationIgnored private var judge: MoveJudge?
    /// The player is busy at the phone, and every touch shakes it.
    @ObservationIgnored private var isResting = false
    /// Asked once to look at the lines, the player is not asked again.
    @ObservationIgnored private var hasAsked = false
    /// Changes when a picture that is still being compared no longer matters.
    @ObservationIgnored private var round = 0
    @ObservationIgnored private var loop: Task<Void, Never>?
    @ObservationIgnored private let motion = MotionWatch()
    @ObservationIgnored private let engine: CaptureEngine
    /// Since when the old place is uncertain, and since when the phone stands still in the new one.
    @ObservationIgnored private let onMove: @MainActor (Double, Double) async -> Void

    init(engine: CaptureEngine, onMove: @escaping @MainActor (Double, Double) async -> Void) {
        self.engine = engine
        self.onMove = onMove
        engine.use(stillness: { [motion] in motion.isStill })
    }

    var isMoved: Bool { note?.isMoved == true }

    /// The lines were marked before Start: from now on balls are looked for, and only while the phone stands still.
    func wake() {
        if judge == nil { feel() }
    }

    // MARK: Around a film

    /// `time`: when it begins. `marked`: the picture the lines were marked on before Start.
    func begin(at time: Double, marked: CGImage?) {
        if judge == nil {
            judge = MoveJudge(at: time)
            reference = marked
            // What was felt before Start, on another clock, says nothing of the film.
            motion.stop()
            motion.forget()
        } else {
            judge?.comeBack(at: time)
        }
        isResting = false
        feel()
        loop = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(1))
                guard let self, !Task.isCancelled else { return }
                await self.look()
            }
        }
    }

    func end() {
        loop?.cancel()
        leave()
    }

    /// The camera was set up anew.
    func forget() {
        loop?.cancel()
        round += 1
        (judge, reference, note, hasAsked) = (nil, nil, nil, false)
        motion.stop()
        motion.forget()
    }

    /// The camera is off: by the player, for a call, or because the phone is too hot.
    func leave() {
        round += 1
        judge?.leave(at: engine.now())
        motion.stop()
    }

    func comeBack() {
        guard judge?.isAway == true else { return }
        judge?.comeBack(at: engine.now())
        feel()
    }

    func rest() {
        round += 1
        isResting = true
    }

    func goOn() { isResting = false }

    private func feel() {
        let now = engine.now()
        motion.start(ahead: now - ProcessInfo.processInfo.systemUptime)
    }

    // MARK: Looking

    private func look() async {
        guard !isResting, judge?.wantsPicture(motion.stillness, at: engine.now()) == true else { return }
        let round = round
        guard let picture = try? await engine.snapshot(), round == self.round else { return }
        guard let reference else { return use(picture, isSure: true) }
        let shift = await PictureMatch.compare(reference, picture.image)
        guard round == self.round else { return }
        Log.note(.capture, "place: \(shift.verdict.rawValue), \(shift.pixels.map { Format.number($0, digits: 1) } ?? "?") px")
        guard let finding = judge?.take(shift.verdict, at: picture.time, motion.stillness) else { return }
        motion.trust(upTo: picture.time)
        await conclude(finding, picture.image)
    }

    private func conclude(_ finding: MoveJudge.Finding, _ image: CGImage) async {
        switch finding {
        case .still: if note == .unsure { note = nil }
        case .unsure:
            if !hasAsked { note = note ?? .unsure }
            hasAsked = true
        case .moved(let from, let settled):
            reference = image
            hasAsked = false
            note = .moved
            await onMove(from, settled)
        }
    }

    private func use(_ picture: Snapshot, isSure: Bool) {
        reference = picture.image
        judge?.begin(at: picture.time, isSure: isSure)
        motion.trust(upTo: picture.time)
    }

    /// The film may end a few minutes after the last look. Its own pictures show how the phone stood before anybody reached for it.
    func lookBack(in folder: URL) async {
        guard let reference, let goodAt = judge?.goodAt, let film = ClosedFilm.all(in: folder, swings: []).last else { return }
        let (times, end) = (VideoParts.times(film.part, in: folder), film.start + film.duration)
        var looks: [(verdict: CameraShift.Verdict, time: Double)] = []
        var latest = reference
        for time in [end - 8, end - 4] where time > max(film.start, goodAt) {
            guard let still = try? await VideoStill.load(film.url, at: time, frames: times) else { return }
            latest = still.image
            let shift = await PictureMatch.compare(reference, still.image)
            looks.append((shift.verdict, still.time))
        }
        if let finding = judge?.end(looks) { await conclude(finding, latest) }
    }

    // MARK: The player at the phone

    /// The lines were marked anew on this picture. Returns since when the old place was uncertain, or `nil` when the phone had not moved since it was
    /// last looked at.
    func mark(on picture: Snapshot) async -> Double? {
        guard let from = judge?.mark(at: picture.time, motion.stillness) else { return nil }
        let old = reference
        round += 1
        reference = picture.image
        motion.trust(upTo: picture.time)
        (note, hasAsked) = (nil, false)
        guard let old else { return nil }
        return await PictureMatch.compare(old, picture.image).verdict == .still ? nil : from
    }

    /// The player looked at the lines, and they fit.
    func trustPlace() async {
        round += 1
        (note, hasAsked) = (nil, false)
        let round = round
        // The tap shook the phone.
        try? await Task.sleep(for: .milliseconds(700))
        guard let picture = try? await engine.snapshot(), round == self.round else { return }
        use(picture, isSure: true)
    }
}
