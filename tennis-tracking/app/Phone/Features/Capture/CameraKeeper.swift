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
        /// The film has to be closed; the text is for the player.
        case gaveUp(String)
    }

    private enum Stage { case off, starting, filming }

    /// Why nothing is being filmed although the recording is open.
    private(set) var pause: CameraPause?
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
        loop?.cancel()
    }

    // MARK: What the camera and the phone report

    func interrupted(_ reason: CameraPause) {
        guard stage != .off else { return }
        // Leaving the app during a call reports twice; the first reason is the real one.
        if pause == nil { pause = reason }
        onEvent(.paused(reason))
    }

    func resumed() {
        guard stage != .off else { return }
        Log.note(.capture, "filming again")
        pause = nil
        restarts = 0
        onEvent(.changed)
    }

    func cameraFailed() async {
        guard stage != .off else { return }
        pause = pause ?? .unknown
        onEvent(.changed)
        restarts += 1
        guard restarts <= 3 else { return onEvent(.gaveUp(Self.stopped(because: "Camera gặp lỗi"))) }
        try? await Task.sleep(for: .seconds(2))
        if stage == .filming { await engine.start() }
    }

    func writerFailed(isFull: Bool) {
        onEvent(.gaveUp(Self.stopped(because: isFull ? "Bộ nhớ iPhone đã đầy" : "iPhone không ghi được video")))
    }

    func follow(_ verdict: CaptureSafety.Verdict, _ conditions: CaptureConditions) {
        guard stage == .filming else { return }
        if case .stop(let reason) = verdict {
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
        if stage == .filming { engine.pause(.background) }
    }

    func cameBack() {
        if stage == .filming, cooling == nil { Task { await engine.start() } }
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
