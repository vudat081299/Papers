@preconcurrency import AVFoundation
import Observation
import TennisCore
import UIKit

/// State of the camera screen: set-up, recording, and closing the file.
@MainActor
@Observable
final class CaptureModel {
    enum Phase: Equatable {
        case preparing
        case denied(camera: Bool)
        case failed(String)
        case ready, starting, recording, finishing
        case finished(String)
    }

    struct Trialling: Equatable {
        var trial: Trial
        var index: Int
        /// Host time the running block began; `nil` between blocks.
        var startedAt: Double?
    }

    private(set) var phase: Phase = .preparing
    private(set) var info: SessionInfo?
    private(set) var startedAt: Date?
    private(set) var dropped = 0
    private(set) var isLandscape = false
    private(set) var isLocked = false
    private(set) var calibration: CalibrationRecord?
    private(set) var watchReply: String?
    private(set) var framing: FramingCheck?
    private(set) var isCheckingFraming = false
    private(set) var trialling: Trialling?
    var consentGiven = false
    var error: String?

    let monitor = DeviceMonitor()
    @ObservationIgnored let app: AppModel
    @ObservationIgnored private var engine: CaptureEngine!
    @ObservationIgnored private var device: AVCaptureDevice?
    @ObservationIgnored private var rotation: AVCaptureDevice.RotationCoordinator?
    @ObservationIgnored private var rotationWatch: [NSKeyValueObservation] = []
    @ObservationIgnored private weak var layer: AVCaptureVideoPreviewLayer?
    @ObservationIgnored private var watchLoop: Task<Void, Never>?
    @ObservationIgnored private var closing: UIBackgroundTaskIdentifier = .invalid

    init(app: AppModel) {
        self.app = app
        engine = CaptureEngine { [weak self] event in
            Task { @MainActor in self?.handle(event) }
        }
    }

    var session: AVCaptureSession { engine.session }
    var isRecording: Bool { phase == .recording }
    var isBusy: Bool { [.starting, .recording, .finishing].contains(phase) }
    var canStart: Bool { phase == .ready && isLandscape && consentGiven && !isStopVerdict }
    private var isStopVerdict: Bool { if case .stop = monitor.verdict { return true } else { return false } }

    // MARK: Opening and closing the screen

    func open() async {
        guard !isBusy else { return }
        phase = .preparing
        app.analysis.hold("camera")
        guard await Self.allowed(.video) else { phase = .denied(camera: true); return }
        guard await Self.allowed(.audio) else { phase = .denied(camera: false); return }
        do {
            let lens: CaptureEngine.Lens = app.settings.wideLens && CaptureEngine.Lens.hasUltraWide ? .ultraWide : .wide
            let camera = try await engine.configure(lens: lens)
            device = camera
            isLocked = false
            calibration = nil
            followRotation()
            await engine.run()
            phase = .ready
        } catch let failure as CaptureFailure {
            phase = .failed(failure.message)
        } catch {
            phase = .failed("Không mở được camera: \(error.localizedDescription)")
        }
        monitor.start { [weak self] verdict in
            guard let self, self.isRecording, case .stop(let reason) = verdict else { return }
            Task { await self.stop(reason: reason) }
        }
        ScreenAwake.set("camera", true)
    }

    func close() {
        guard !isBusy else { return }
        engine.halt()
        monitor.stop()
        rotationWatch = []
        ScreenAwake.set("camera", false)
        app.analysis.unhold("camera")
    }

    private static func allowed(_ type: AVMediaType) async -> Bool {
        switch AVCaptureDevice.authorizationStatus(for: type) {
        case .authorized: return true
        case .notDetermined: return await AVCaptureDevice.requestAccess(for: type)
        default: return false
        }
    }

    func attach(_ layer: AVCaptureVideoPreviewLayer) {
        self.layer = layer
        followRotation()
    }

    private func followRotation() {
        guard let device, let layer else { return }
        let coordinator = AVCaptureDevice.RotationCoordinator(device: device, previewLayer: layer)
        rotation = coordinator
        rotationWatch = [
            coordinator.observe(\.videoRotationAngleForHorizonLevelPreview, options: [.initial, .new]) { [weak self] _, _ in
                Task { @MainActor in self?.applyRotation() }
            },
            coordinator.observe(\.videoRotationAngleForHorizonLevelCapture, options: [.new]) { [weak self] _, _ in
                Task { @MainActor in self?.applyRotation() }
            },
        ]
    }

    private func applyRotation() {
        guard let rotation else { return }
        let preview = rotation.videoRotationAngleForHorizonLevelPreview
        if let connection = layer?.connection, connection.isVideoRotationAngleSupported(preview) { connection.videoRotationAngle = preview }
        let capture = rotation.videoRotationAngleForHorizonLevelCapture
        isLandscape = capture == 0 || capture == 180
        // Turning the picture now would no longer match the calibrated lines.
        if isLandscape, calibration == nil, !isBusy { engine.setRotation(capture) }
    }

    // MARK: Set-up

    func changeLens(wide: Bool) async {
        guard phase == .ready, wide != app.settings.wideLens else { return }
        app.settings.wideLens = wide
        await open()
    }

    func setLocked(_ locked: Bool) async {
        do {
            try await engine.setLocked(locked)
            isLocked = locked
            if !locked { calibration = nil }
        } catch {
            self.error = "Chưa khoá được nét và sáng. Hãy thử lại."
        }
    }

    func checkFraming() async {
        isCheckingFraming = true
        defer { isCheckingFraming = false }
        do {
            let snapshot = try await engine.snapshot()
            framing = try await Task.detached { try FramingCheck.run(snapshot) }.value
        } catch {
            self.error = "Chưa kiểm tra được khung hình. Hãy thử lại."
        }
    }

    /// A still picture to tap the lines on. Focus is locked first, because refocusing changes the scale.
    func freezeForCalibration() async -> Snapshot? {
        if !isLocked { await setLocked(true) }
        do {
            return try await engine.snapshot()
        } catch {
            self.error = "Chưa chụp được khung hình. Hãy thử lại."
            return nil
        }
    }

    func useCalibration(_ record: CalibrationRecord) async {
        calibration = record
        guard isRecording, let info else { return }
        do {
            try await app.repository.appendCalibration(record, session: info.sessionID)
        } catch {
            self.error = "Chưa lưu được lần hiệu chuẩn này."
        }
    }

    // MARK: Recording

    func start() async {
        guard canStart else { return }
        phase = .starting
        dropped = 0
        watchReply = nil
        let info = app.settings.newSession(phoneModel: PhoneModel.identifier)
        do {
            if !isLocked { try await engine.setLocked(true); isLocked = true }
            try await app.repository.create(info)
            if let calibration { try await app.repository.write([calibration], SessionStore.File.calibration, session: info.sessionID) }
            try await app.repository.updateWork(info.sessionID) { $0.recordingOpen = true }
            try await engine.startRecording(in: app.repository.folder(info.sessionID))
        } catch {
            try? await app.repository.delete(info.sessionID)
            phase = .ready
            self.error = "Chưa bắt đầu quay được: \(error.localizedDescription)"
            return
        }
        self.info = info
        startedAt = Date()
        phase = .recording
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
        followWatch(info)
    }

    /// The Watch may be opened after the phone has started, so the request is repeated until it records.
    private func followWatch(_ info: SessionInfo) {
        watchLoop = Task { [weak self] in
            var hasAsked = false
            var hasRecorded = false
            while !Task.isCancelled {
                guard let self else { return }
                let status = self.app.link.isFresh() ? self.app.link.status : nil
                if let status, status.state == .recording, status.sessionID == info.sessionID {
                    hasRecorded = true
                    self.watchReply = nil
                } else if let status, status.state == .recording, status.sessionID != info.sessionID, !status.sessionID.isEmpty {
                    let other = status.sessionID
                    try? await self.app.repository.updateWork(info.sessionID) { $0.watchSessionID = other }
                } else if !hasRecorded, !hasAsked || status == nil || status?.state == .ready, self.app.link.availability == .reachable {
                    hasAsked = true
                    let reply = await self.app.link.start(info)
                    self.watchReply = reply.ok ? nil : reply.reason
                }
                try? await Task.sleep(for: .seconds(6))
            }
        }
    }

    func stop(reason: String? = nil) async {
        guard phase == .recording, let info else { return }
        phase = .finishing
        closing = UIApplication.shared.beginBackgroundTask(withName: "close video")
        defer {
            if closing != .invalid { UIApplication.shared.endBackgroundTask(closing) }
            closing = .invalid
        }
        watchLoop?.cancel()
        if trialling?.startedAt != nil { await finishBlock() }
        trialling = nil
        var note = reason
        do {
            let result = try await engine.stopRecording()
            dropped = result.dropped
        } catch {
            note = note ?? "Video không đóng được bình thường. Phần đã lưu có thể vẫn dùng được."
        }
        // After the video, so closing the file never waits for the Watch.
        if app.link.availability == .reachable, app.link.status?.sessionID == info.sessionID { _ = await app.link.stop() }
        let (count, text) = (dropped, note)
        try? await app.repository.updateWork(info.sessionID) {
            $0.recordingOpen = false
            $0.droppedFrames = count
            $0.stopReason = text
        }
        let finalID = await app.recordingFinished(info.sessionID)
        phase = .finished(finalID)
        close()
    }

    func prepareNext() async {
        info = nil
        startedAt = nil
        consentGiven = false
        framing = nil
        phase = .ready
        await open()
    }

    private func handle(_ event: CaptureEngine.Event) {
        switch event {
        case .dropped(let count): dropped = count
        case .interrupted:
            engine.cancelSnapshots()
            if isRecording { Task { await stop(reason: "Camera bị ứng dụng khác hoặc cuộc gọi chiếm, nên đã dừng quay. Phần trước đó đã được lưu.") } }
        case .interruptionEnded: break
        case .failed(let text):
            engine.cancelSnapshots()
            if isRecording {
                Task { await stop(reason: "Camera gặp lỗi nên đã dừng quay: \(text)") }
            } else if phase == .ready {
                phase = .failed("Camera gặp lỗi: \(text)")
            }
        }
    }

    // MARK: Trial blocks

    func choose(_ trial: Trial?) {
        trialling = trial.flatMap { trial in trial.nextIndex.map { Trialling(trial: trial, index: $0) } }
    }

    func beginBlock() {
        guard isRecording, trialling?.startedAt == nil else { return }
        trialling?.startedAt = CMClockGetTime(CMClockGetHostTimeClock()).seconds
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }

    func finishBlock() async {
        guard var current = trialling, let start = current.startedAt, let info else { return }
        let end = CMClockGetTime(CMClockGetHostTimeClock()).seconds
        let block = BlockRecord(blockID: current.trial.blockID(current.index), trialID: current.trial.id, startT: start, endT: end, drill: current.trial.name,
                                arm: current.trial.order[current.index], plannedStrokes: current.trial.strokesPerBlock, plannedBlocks: current.trial.order.count)
        do {
            try await app.repository.appendBlock(block, session: info.sessionID)
        } catch {
            self.error = "Chưa lưu được lượt này. Hãy đánh lại lượt."
            trialling?.startedAt = nil
            return
        }
        current.trial.record(index: current.index, sessionID: info.sessionID)
        await app.save(current.trial)
        trialling = current.trial.nextIndex.map { Trialling(trial: current.trial, index: $0) }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }
}
