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
    private(set) var calibration: CalibrationRecord? {
        didSet {
            if calibration == nil { marked = nil }
            engine.use(calibration)
        }
    }
    /// The picture they were marked on, or seen to fit.
    @ObservationIgnored private(set) var marked: CGImage?
    /// Where the focus is locked.
    @ObservationIgnored private(set) var lensPosition: Float?
    /// Horizontal, in degrees, of the format it films in.
    @ObservationIgnored private(set) var fieldOfView = 0.0
    /// How the picture is turned to stand upright.
    private(set) var rotation = 0
    private(set) var isTakingStill = false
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
            // The camera straightens the picture of the wide lens, which costs it some of the angle.
            fieldOfView = Double(device.isGeometricDistortionCorrectionEnabled ? device.activeFormat.geometricDistortionCorrectedVideoFieldOfView
                : device.activeFormat.videoFieldOfView)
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

    /// Where the phone stood when the lines were marked or the framing was checked, whichever was last.
    @ObservationIgnored private var seenFrom: CourtGuide.Stand?

    func stands(at stand: CourtGuide.Stand) {
        guard let seenFrom, stand.isElsewhere(than: seenFrom) else { return }
        (framing, calibration, self.seenFrom) = (nil, nil, nil)
    }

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

    /// Turned while lines are marked, the picture would no longer match them.
    func turn(to angle: CGFloat) {
        guard calibration == nil else { return }
        engine.setRotation(angle)
        rotation = Int(angle)
    }

    private func lock(_ locked: Bool, at position: Float? = nil) async throws {
        lensPosition = try await engine.setLocked(locked, at: position)
        isLocked = locked
        if !locked { calibration = nil }
    }

    func checkFraming(from stand: CourtGuide.Stand) async {
        isCheckingFraming = true
        defer { isCheckingFraming = false }
        do {
            let snapshot = try await engine.snapshot()
            framing = try await Task.detached { try FramingCheck.run(snapshot, lens: stand.lens, place: stand.place) }.value
            seenFrom = stand
        } catch {
            Log.fail(.capture, "check the picture", error)
            onProblem("Chưa kiểm tra được khung hình. Hãy thử lại.")
        }
    }

    /// A still picture to tap the lines on. Focus is locked first, because refocusing changes the scale. `position`: where it was locked when the
    /// lines were marked that are looked at again.
    func still(focusedAt position: Float? = nil) async -> Snapshot? {
        isTakingStill = true
        defer { isTakingStill = false }
        do {
            if !isLocked || position != nil { try await lock(true, at: position) }
            // The tap shook the phone, and the lens takes a moment as well.
            try await Task.sleep(for: .milliseconds(700))
            return try await engine.snapshot()
        } catch {
            Log.fail(.capture, "take a still", error)
            onProblem("Chưa chụp được khung hình. Hãy thử lại.")
            return nil
        }
    }

    func use(_ record: CalibrationRecord, on still: CGImage, from stand: CourtGuide.Stand) { (calibration, marked, seenFrom) = (record, still, stand) }
}
