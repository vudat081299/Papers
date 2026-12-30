@preconcurrency import AVFoundation
import Observation
import TennisCore

/// The camera before Start: may it be used, does it open, and what is prepared on it: focus, lines, framing. The lines can also be marked again while it films.
@MainActor
@Observable
final class CameraSetup {
    enum Opening {
        case ready(AVCaptureDevice)
        /// The player has not allowed the camera, or else the microphone.
        case denied(camera: Bool)
        case failed(String)
    }

    private(set) var isLocked = false
    private(set) var calibration: CalibrationRecord? { didSet { engine.use(calibration) } }
    private(set) var framing: FramingCheck?
    private(set) var isCheckingFraming = false
    @ObservationIgnored private let engine: CaptureEngine
    @ObservationIgnored private let onProblem: @MainActor (String) -> Void

    init(engine: CaptureEngine, onProblem: @escaping @MainActor (String) -> Void) {
        self.engine = engine
        self.onProblem = onProblem
    }

    func open(_ lens: CameraLens) async -> Opening {
        guard await Self.allowed(.video) else { return .denied(camera: true) }
        guard await Self.allowed(.audio) else { return .denied(camera: false) }
        do {
            let device = try await engine.configure(lens: lens)
            // It focuses by itself again, so lines marked before no longer fit.
            isLocked = false
            calibration = nil
            return .ready(device)
        } catch let failure as CaptureFailure {
            return .failed(failure.message)
        } catch {
            Log.fail(.capture, "open the camera", error)
            return .failed("Không mở được camera. " + ErrorText.advice(error))
        }
    }

    private static func allowed(_ type: AVMediaType) async -> Bool {
        switch AVCaptureDevice.authorizationStatus(for: type) {
        case .authorized: return true
        case .notDetermined: return await AVCaptureDevice.requestAccess(for: type)
        default: return false
        }
    }

    func forgetFraming() { framing = nil }

    /// Lines and people were seen from where the phone stood before.
    func moved() { (framing, calibration) = (nil, nil) }

    func setLocked(_ locked: Bool) async {
        do {
            try await lock(locked)
        } catch {
            Log.fail(.capture, "lock the focus", error)
            onProblem("Chưa khoá được nét. Hãy thử lại.")
        }
    }

    /// Filming never starts without it.
    func lockForFilming() async throws {
        if !isLocked { try await lock(true) }
    }

    private func lock(_ locked: Bool) async throws {
        try await engine.setLocked(locked)
        isLocked = locked
        if !locked { calibration = nil }
    }

    func checkFraming(lens: CameraLens, place: CameraPlace) async {
        isCheckingFraming = true
        defer { isCheckingFraming = false }
        do {
            let snapshot = try await engine.snapshot()
            framing = try await Task.detached { try FramingCheck.run(snapshot, lens: lens, place: place) }.value
        } catch {
            Log.fail(.capture, "check the picture", error)
            onProblem("Chưa kiểm tra được khung hình. Hãy thử lại.")
        }
    }

    /// A still picture to tap the lines on. Focus is locked first, because refocusing changes the scale.
    func still() async -> Snapshot? {
        if !isLocked { await setLocked(true) }
        do {
            return try await engine.snapshot()
        } catch {
            Log.fail(.capture, "take a still", error)
            onProblem("Chưa chụp được khung hình. Hãy thử lại.")
            return nil
        }
    }

    func use(_ record: CalibrationRecord) { calibration = record }
}
