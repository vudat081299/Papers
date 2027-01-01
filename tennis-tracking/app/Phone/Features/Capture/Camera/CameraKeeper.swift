// Like the model, not part of the tests that run without Apple's frameworks.
import AVFoundation
import Observation

/// Keeps the camera filming between Start and Stop: notices when it stops by itself, says why, and brings it back.
@MainActor
@Observable
final class CameraKeeper {
    enum Event {
        case paused(CameraPause)
        /// Filming again, or the reason is known now.
        case changed
        /// Filming again after a pause of the player.
        case wentOn
        /// The film has to be closed; the text is for the player.
        case gaveUp(String)
    }

    private enum Stage { case off, starting, filming }

    /// Why nothing is being filmed although the recording is open.
    private(set) var pause: CameraPause?
    /// The player goes on, and no picture is in the film yet.
    private(set) var isOpening = false
    @ObservationIgnored private var stage = Stage.off
    /// Since when the phone has been cooling down.
    @ObservationIgnored private var cooling: Date?
    @ObservationIgnored private var restarts = 0
    @ObservationIgnored private var loop: Task<Void, Never>?
    @ObservationIgnored private let engine: CaptureEngine
    @ObservationIgnored private let onEvent: @MainActor (Event) -> Void

    init(engine: CaptureEngine, onEvent: @escaping @MainActor (Event) -> Void) {
        self.engine = engine
        self.onEvent = onEvent
    }

    /// Start was pressed; the film does not run yet.
    func prepare() {
        stage = .starting
        pause = nil
        isOpening = false
        cooling = nil
        restarts = 0
    }

    func begin() {
        stage = .filming
        loop = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(1))
                guard let self, self.stage == .filming else { return }
                await self.checkFrames()
            }
        }
    }

    func end() {
        stage = .off
        isOpening = false
        loop?.cancel()
    }

    // MARK: The player's pause

    /// Returns once the film can be looked at.
    func hold() async {
        guard stage == .filming else { return }
        pause = .player
        isOpening = false
        cooling = nil
        onEvent(.paused(.player))
        await engine.hold()
    }

    func goOn() async {
        guard stage == .filming, pause == .player else { return }
        pause = nil
        isOpening = true
        restarts = 0
        await engine.goOn()
    }

    // MARK: What the camera and the phone report

    func interrupted(_ reason: CameraPause) {
        guard stage != .off, pause != .player else { return }
        pause = CameraPause.reason(now: pause, new: reason)
        isOpening = false
        onEvent(.paused(reason))
    }

    func resumed() {
        // Paused again before this arrived.
        guard stage != .off, pause != .player else { return }
        Log.note(.capture, "filming again")
        let wentOn = isOpening
        pause = nil
        isOpening = false
        restarts = 0
        onEvent(wentOn ? .wentOn : .changed)
    }

    func cameraFailed() async {
        guard stage != .off, pause != .player else { return }
        pause = pause ?? .unknown
        isOpening = false
        onEvent(.changed)
        restarts += 1
        guard restarts <= 3 else { return onEvent(.gaveUp(Self.stopped(because: "Camera gặp lỗi"))) }
        try? await Task.sleep(for: .seconds(2))
        if stage == .filming, mayStart { await engine.start() }
    }

    /// The engine refuses too; here it keeps this class from believing that it films.
    private var mayStart: Bool { pause?.endsByItself ?? true }

    func writerFailed(isFull: Bool) {
        onEvent(.gaveUp(Self.stopped(because: isFull ? "Bộ nhớ iPhone đã đầy" : "iPhone không ghi được video")))
    }

    func follow(_ verdict: CaptureSafety.Verdict, _ conditions: CaptureConditions) {
        // Nothing is filmed in a pause, so nothing has to end; the player hears of it when going on.
        guard stage == .filming, mayStart else { return }
        if case .stop(let reason, _) = verdict {
            onEvent(.gaveUp(Self.stopped(because: reason)))
        } else if let since = cooling {
            guard CameraPause.canResumeAfterHeat(conditions, pausedFor: Date().timeIntervalSince(since)) else { return }
            cooling = nil
            Task { await engine.start() }
        } else if case .pause(let reason) = verdict {
            cooling = Date()
            engine.halt()
            engine.pause(reason)
        }
    }

    /// The system closes the encoder in the background, so the file is closed first.
    func leftApp() {
        if stage == .filming, mayStart { engine.pause(.background) }
    }

    func cameBack() {
        if stage == .filming, cooling == nil, mayStart { Task { await engine.start() } }
    }

    /// A camera can fail without a word; then the screen would claim to film.
    private func checkFrames() async {
        // Any other pause ends by itself and may last.
        guard pause == nil || (pause == .unknown && restarts > 0), engine.silence() > CaptureSafety.maxSecondsWithoutFrames else { return }
        Log.note(.capture, "no frames")
        engine.halt()
        engine.pause(.unknown)
        await cameraFailed()
    }

    private static func stopped(because reason: String) -> String { reason + " nên đã dừng quay. Phần đã quay vẫn còn." }
}
